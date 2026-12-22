
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    batchId: string;
  }>;
};

function errorResponse(message: string, status: number) {
  return NextResponse.json({ message }, { status });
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
      .select("id", "reportId", "status")
      .all();

    const failedDeliveries = deliveries.filter(
      (delivery) => delivery.status === "failed",
    );

    let retriedCount = 0;
    let skippedCount = 0;

    for (const delivery of failedDeliveries) {
      // Only a currently failed delivery can be reset.
      // The conditional update prevents a concurrent request
      // from resetting a delivery that has already changed state.
      const plan = db.sql.public.ProgressReportDelivery
       .update((record, fns) => ({
          status: fns.raw`'pending'`.returns("pg/text@1"),
        }))
        .where((record, fns) =>
          fns.and(
            fns.eq(record.id, delivery.id),
            fns.eq(record.status, "failed"),
          ),
        )
        .returning("id")
        .build();

      const updated = await db.query(plan);

      if (updated.length === 0) {
        skippedCount += 1;
        continue;
      }
      if (updated.length > 0) {
        await db.orm.public.ProgressReportDelivery
          .where({ id: delivery.id })
          .update({
            failureReason: null,
          });
      }

      retriedCount += 1;

      try {
        await db.orm.public.ProgressReportDeliveryEvent.create({
          deliveryId: delivery.id,
          eventType: "retry_requested",
          message:
            "Administrator requested a retry of the failed progress report email.",
          actorUserId: admin.id,
        });

        await db.orm.public.ProgressReportDeliveryEvent.create({
          deliveryId: delivery.id,
          eventType: "pending",
          message:
            "Failed delivery returned to the pending queue.",
          actorUserId: admin.id,
        });
      } catch (eventError) {
        // The delivery is already pending. Keep it retryable,
        // and log the audit-history persistence problem.
        console.error(
          `Unable to record retry events for ${delivery.id}:`,
          eventError,
        );
      }
    }

    const finalDeliveries = await db.orm.public.ProgressReportDelivery
      .where((delivery) =>
        delivery.reportId.in(reportIds),
      )
      .select("status")
      .all();

    const deliveryCounts = {
      pending: 0,
      sending: 0,
      sent: 0,
      failed: 0,
    };

    for (const delivery of finalDeliveries) {
      deliveryCounts[
        delivery.status as keyof typeof deliveryCounts
      ] += 1;
    }

    let batchStatus: "generated" | "partially_sent" | "sent" =
      "generated";

    if (deliveryCounts.sent === reports.length) {
      batchStatus = "sent";
    } else if (deliveryCounts.sent > 0) {
      batchStatus = "partially_sent";
    }

    await db.orm.public.ProgressReportBatch
      .where({ id: batchId })
      .update({ status: batchStatus });

    return NextResponse.json({
      message:
        retriedCount > 0
          ? "Failed deliveries have been returned to the pending queue."
          : "There are no failed deliveries to retry.",
      batchId,
      retriedCount,
      skippedCount,
      deliveryCounts,
      batchStatus,
      nextAction:
        retriedCount > 0
          ? "Call the batch send endpoint to process the pending deliveries."
          : null,
    });
  } catch (error) {
    console.error(
      "Progress report delivery retry error:",
      error,
    );

    return errorResponse(
      "Unable to retry failed progress report deliveries.",
      500,
    );
  }
}
