
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    batchId: string;
  }>;
};

type DeliveryStatus =
  | "pending"
  | "sending"
  | "sent"
  | "failed";

const STALE_DELIVERY_MINUTES = 15;
const MAX_RECOVERIES_PER_REQUEST = 20;

const RECOVERY_FAILURE_REASON =
  "The email sending operation exceeded the recovery timeout. Its delivery outcome is unknown. Check the Resend delivery history before retrying.";

function errorResponse(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

async function synchronizeBatchStatus(
  batchId: string,
  reportIds: string[],
): Promise<{
  deliveryCounts: Record<DeliveryStatus, number>;
  batchStatus: "generated" | "partially_sent" | "sent";
}> {
  const deliveries = await db.orm.public.ProgressReportDelivery
    .where((delivery) => delivery.reportId.in(reportIds))
    .select("status")
    .all();

  const deliveryCounts: Record<DeliveryStatus, number> = {
    pending: 0,
    sending: 0,
    sent: 0,
    failed: 0,
  };

  for (const delivery of deliveries) {
    const status = delivery.status as DeliveryStatus;

    if (Object.prototype.hasOwnProperty.call(deliveryCounts, status)) {
      deliveryCounts[status] += 1;
    }
  }

  let batchStatus: "generated" | "partially_sent" | "sent" =
    "generated";

  if (
    deliveries.length === reportIds.length &&
    deliveryCounts.sent === reportIds.length
  ) {
    batchStatus = "sent";
  } else if (deliveryCounts.sent > 0) {
    batchStatus = "partially_sent";
  }

  await db.orm.public.ProgressReportBatch
    .where({ id: batchId })
    .update({ status: batchStatus });

  return {
    deliveryCounts,
    batchStatus,
  };
}

export async function POST(
  request: NextRequest,
  { params }: RouteContext,
) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return errorResponse("Unauthorized.", 401);
    }

    const origin = request.headers.get("origin");

    if (origin && origin !== new URL(request.url).origin) {
      return errorResponse("Invalid request origin.", 403);
    }

    const { batchId } = await params;

    if (!batchId?.trim()) {
      return errorResponse(
        "A report batch ID is required.",
        400,
      );
    }

    const batch = await db.orm.public.ProgressReportBatch
      .where({ id: batchId })
      .select("id")
      .first();

    if (!batch) {
      return errorResponse(
        "Progress report batch not found.",
        404,
      );
    }

    const reports = await db.orm.public.ProgressReport
      .where({ batchId })
      .select("id")
      .all();

    if (reports.length === 0) {
      return errorResponse(
        "This batch contains no learner reports.",
        409,
      );
    }

    const reportIds = reports.map((report) => report.id);

    const deliveries = await db.orm.public.ProgressReportDelivery
      .where((delivery) =>
        delivery.reportId.in(reportIds),
      )
      .select("id", "reportId", "status", "lastAttemptAt")
      .all();

    const cutoffTime =
      Date.now() - STALE_DELIVERY_MINUTES * 60 * 1000;

    const staleDeliveries = deliveries
      .filter((delivery) => {
        if (
          delivery.status !== "sending" ||
          !delivery.lastAttemptAt
        ) {
          return false;
        }

        const lastAttemptTime =
          new Date(delivery.lastAttemptAt).getTime();

        return (
          Number.isFinite(lastAttemptTime) &&
          lastAttemptTime <= cutoffTime
        );
      })
      .slice(0, MAX_RECOVERIES_PER_REQUEST);

    let recoveredCount = 0;
    let skippedCount = 0;

    for (const delivery of staleDeliveries) {
      try {
        const recovered = await db.transaction(async (tx) => {
          // Recheck the state inside the transaction.
          const currentDelivery =
            await tx.orm.public.ProgressReportDelivery
              .where({
                id: delivery.id,
                status: "sending",
              })
              .select("id")
              .first();

          if (!currentDelivery) {
            return false;
          }

          // The conditional update prevents a delivery that has
          // already changed state from being recovered.
          await tx.orm.public.ProgressReportDelivery
            .where({
              id: delivery.id,
              status: "sending",
            })
            .update({
              status: "failed",
              failureReason: RECOVERY_FAILURE_REASON,
            });

          // Confirm the recovery state before recording its event.
          const recoveredDelivery =
            await tx.orm.public.ProgressReportDelivery
              .where({
                id: delivery.id,
                status: "failed",
                failureReason: RECOVERY_FAILURE_REASON,
              })
              .select("id")
              .first();

          if (!recoveredDelivery) {
            return false;
          }

          await tx.orm.public.ProgressReportDeliveryEvent.create({
            deliveryId: delivery.id,
            eventType: "recovery_required",
            message:
              "Delivery exceeded the 15-minute sending timeout. Its outcome is unknown and requires administrator review.",
            failureReason: RECOVERY_FAILURE_REASON,
            actorUserId: admin.id,
          });

          return true;
        });

        if (recovered) {
          recoveredCount += 1;
        } else {
          skippedCount += 1;
        }
      } catch (error) {
        console.error(
          `Unable to recover delivery ${delivery.id}:`,
          error,
        );

        skippedCount += 1;
      }
    }

    const {
      deliveryCounts,
      batchStatus,
    } = await synchronizeBatchStatus(batchId, reportIds);

    // Determine whether more stale deliveries remain beyond
    // the maximum number processed in this request.
    const hasMoreStaleDeliveries = deliveries.some(
      (delivery) => {
        if (
          delivery.status !== "sending" ||
          !delivery.lastAttemptAt
        ) {
          return false;
        }

        const lastAttemptTime =
          new Date(delivery.lastAttemptAt).getTime();

        return (
          Number.isFinite(lastAttemptTime) &&
          lastAttemptTime <= cutoffTime &&
          !staleDeliveries.some(
            (item) => item.id === delivery.id,
          )
        );
      },
    );

    return NextResponse.json({
      message:
        recoveredCount > 0
          ? "Stale deliveries have been recovered and require administrator review."
          : "No stale deliveries required recovery.",
      batchId,
      recoveredCount,
      skippedCount,
      staleThresholdMinutes: STALE_DELIVERY_MINUTES,
      hasMore: hasMoreStaleDeliveries,
      deliveryCounts,
      batchStatus,
      nextAction:
        recoveredCount > 0
          ? "Review the delivery history and confirm whether the emails were accepted before retrying."
          : null,
    });
  } catch (error) {
    console.error(
      "Progress report delivery recovery error:",
      error,
    );

    return errorResponse(
      "Unable to recover stale progress report deliveries.",
      500,
    );
  }
}
