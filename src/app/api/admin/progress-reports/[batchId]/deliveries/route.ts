
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    batchId: string;
  }>;
};

type ReportSnapshot = {
  learner?: {
    email?: unknown;
  };
};

type DeliveryStatus =
  | "pending"
  | "sending"
  | "sent"
  | "failed";

function errorResponse(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

function getRecipientEmail(reportData: unknown): string | null {
  if (
    !reportData ||
    typeof reportData !== "object" ||
    Array.isArray(reportData)
  ) {
    return null;
  }

  const snapshot = reportData as ReportSnapshot;
  const email = snapshot.learner?.email;

  if (typeof email !== "string") {
    return null;
  }

  const normalizedEmail = email.trim();

  if (
    !normalizedEmail ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
  ) {
    return null;
  }

  return normalizedEmail;
}

async function getDeliveriesForReports(reportIds: string[]) {
  if (reportIds.length === 0) {
    return [];
  }

  return db.orm.public.ProgressReportDelivery
    .where((delivery) => delivery.reportId.in(reportIds))
    .select(
      "id",
      "reportId",
      "recipientEmail",
      "status",
      "provider",
      "providerMessageId",
      "attemptCount",
      "lastAttemptAt",
      "sentAt",
      "failureReason",
      "createdAt",
      "updatedAt",
    )
    .all();
}

async function getDeliveryEvents(deliveryIds: string[]) {
  if (deliveryIds.length === 0) {
    return [];
  }

  return db.orm.public.ProgressReportDeliveryEvent
    .where((event) => event.deliveryId.in(deliveryIds))
    .select(
      "id",
      "deliveryId",
      "eventType",
      "occurredAt",
      "providerEventId",
      "providerMessageId",
      "message",
      "failureReason",
      "actorUserId",
    )
    .include("actor", (actor) =>
      actor.select("id", "fullName"),
    )
    .all();
}

function getDeliveryStatusCounts(
  deliveries: { status: string }[],
): Record<DeliveryStatus, number> {
  const counts: Record<DeliveryStatus, number> = {
    pending: 0,
    sending: 0,
    sent: 0,
    failed: 0,
  };

  for (const delivery of deliveries) {
    if (
      Object.prototype.hasOwnProperty.call(
        counts,
        delivery.status,
      )
    ) {
      counts[delivery.status as DeliveryStatus] += 1;
    }
  }

  return counts;
}

async function getBatchAndReportIds(batchId: string) {
  const batch = await db.orm.public.ProgressReportBatch
    .where({ id: batchId })
    .select("id")
    .first();

  if (!batch) {
    return null;
  }

  const reports = await db.orm.public.ProgressReport
    .where({ batchId })
    .select("id")
    .all();

  return {
    batch,
    reportIds: reports.map((report) => report.id),
  };
}

function sortEvents<T extends {
  occurredAt: Date;
  id: string;
}>(events: T[]): T[] {
  return [...events].sort((a, b) => {
    const timeDifference =
      new Date(a.occurredAt).getTime() -
      new Date(b.occurredAt).getTime();

    if (timeDifference !== 0) {
      return timeDifference;
    }

    return a.id.localeCompare(b.id);
  });
}

/**
 * Read delivery records and their complete audit history.
 * This endpoint does not modify delivery records.
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteContext,
) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return errorResponse("Unauthorized.", 401);
    }

    const { batchId } = await params;

    if (!batchId?.trim()) {
      return errorResponse(
        "A report batch ID is required.",
        400,
      );
    }

    const batchData = await getBatchAndReportIds(batchId);

    if (!batchData) {
      return errorResponse(
        "Progress report batch not found.",
        404,
      );
    }

    const { reportIds } = batchData;

    const deliveries = await getDeliveriesForReports(reportIds);

    const deliveryIds = deliveries.map(
      (delivery) => delivery.id,
    );

    const events = await getDeliveryEvents(deliveryIds);

    const eventsByDeliveryId = new Map<
      string,
      typeof events
    >();

    for (const event of events) {
      const existingEvents =
        eventsByDeliveryId.get(event.deliveryId) ?? [];

      existingEvents.push(event);

      eventsByDeliveryId.set(
        event.deliveryId,
        existingEvents,
      );
    }

    const statusCounts = getDeliveryStatusCounts(deliveries);

    const deliveryReportIds = new Set(
      deliveries.map((delivery) => delivery.reportId),
    );

    const missingDeliveryCount = reportIds.filter(
      (reportId) => !deliveryReportIds.has(reportId),
    ).length;

    return NextResponse.json({
      message:
        "Progress report delivery records and event history retrieved successfully.",
      batchId,
      totalReports: reportIds.length,
      deliveryCount: deliveries.length,
      missingDeliveryCount,
      statusCounts,
      deliveries: deliveries.map((delivery) => ({
        id: delivery.id,
        reportId: delivery.reportId,
        recipientEmail: delivery.recipientEmail,
        status: delivery.status,
        provider: delivery.provider,
        providerMessageId: delivery.providerMessageId,
        attemptCount: delivery.attemptCount,
        lastAttemptAt: delivery.lastAttemptAt
          ? new Date(delivery.lastAttemptAt).toISOString()
          : null,
        sentAt: delivery.sentAt
          ? new Date(delivery.sentAt).toISOString()
          : null,
        failureReason: delivery.failureReason,
        createdAt: new Date(delivery.createdAt).toISOString(),
        updatedAt: new Date(delivery.updatedAt).toISOString(),
        events: sortEvents(
          eventsByDeliveryId.get(delivery.id) ?? [],
        ).map((event) => ({
          id: event.id,
          eventType: event.eventType,
          occurredAt: new Date(
            event.occurredAt,
          ).toISOString(),
          providerEventId: event.providerEventId,
          providerMessageId: event.providerMessageId,
          message: event.message,
          failureReason: event.failureReason,
          actorUserId: event.actorUserId,
          actor: event.actor
            ? {
                id: event.actor.id,
                fullName: event.actor.fullName,
              }
            : null,
        })),
      })),
      eventCount: events.length,
    });
  } catch (error) {
    console.error(
      "Progress report delivery retrieval error:",
      error,
    );

    return errorResponse(
      "Unable to retrieve progress report deliveries.",
      500,
    );
  }
}

/**
 * Prepare missing delivery records.
 */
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
      .select("id", "reportData")
      .all();

    if (reports.length === 0) {
      return errorResponse(
        "This batch does not contain any learner reports.",
        409,
      );
    }

    // Validate every recipient before creating any delivery records.
    const reportRecipients = reports.map((report) => ({
      reportId: report.id,
      recipientEmail: getRecipientEmail(report.reportData),
    }));

    const invalidReports = reportRecipients.filter(
      (item) => !item.recipientEmail,
    );

    if (invalidReports.length > 0) {
      return NextResponse.json(
        {
          message:
            "Some reports have missing or invalid learner email addresses. No delivery records were prepared.",
          invalidReportCount: invalidReports.length,
          invalidReportIds: invalidReports.map(
            (item) => item.reportId,
          ),
        },
        { status: 409 },
      );
    }

    const reportIds = reports.map((report) => report.id);

    const existingDeliveries =
      await db.orm.public.ProgressReportDelivery
        .where((delivery) => delivery.reportId.in(reportIds))
        .select("reportId")
        .all();

    const existingReportIds = new Set(
      existingDeliveries.map((delivery) => delivery.reportId),
    );

    const missingDeliveries = reportRecipients.filter(
      (item) => !existingReportIds.has(item.reportId),
    );

    let createdCount = 0;

    if (missingDeliveries.length > 0) {
      try {
        await db.transaction(async (tx) => {
          await tx.orm.public.ProgressReportDelivery.createAll(
            missingDeliveries.map((item) => ({
              reportId: item.reportId,
              recipientEmail: item.recipientEmail!,
              idempotencyKey: `progress-report:${item.reportId}`,
              requestedById: admin.id,
            })),
          );

          const createdDeliveries =
            await tx.orm.public.ProgressReportDelivery
              .where((delivery) =>
                delivery.reportId.in(
                  missingDeliveries.map((item) => item.reportId),
                ),
              )
              .select("id", "reportId")
              .all();

          if (
            createdDeliveries.length !== missingDeliveries.length
          ) {
            throw new Error(
              "Unable to verify all newly prepared delivery records.",
            );
          }

          await tx.orm.public.ProgressReportDeliveryEvent.createAll(
            createdDeliveries.map((delivery) => ({
              deliveryId: delivery.id,
              eventType: "pending",
              message: "Progress report delivery prepared.",
              actorUserId: admin.id,
            })),
          );

          createdCount = createdDeliveries.length;
        });
      } catch (transactionError) {
        // A concurrent request may have created the same records.
        // Check the database before treating this as a genuine failure.
        const reconciledDeliveries =
          await getDeliveriesForReports(reportIds);

        const reconciledReportIds = new Set(
          reconciledDeliveries.map((delivery) => delivery.reportId),
        );

        const allDeliveriesExist = reportIds.every((reportId) =>
          reconciledReportIds.has(reportId),
        );

        if (!allDeliveriesExist) {
          throw transactionError;
        }

        // Another request successfully prepared the missing records.
        // Its transaction also created their initial audit events.
        createdCount = 0;
      }
    }

    const deliveries = await getDeliveriesForReports(reportIds);
    const statusCounts = getDeliveryStatusCounts(deliveries);

    return NextResponse.json({
      message:
        createdCount > 0
          ? "Progress report deliveries prepared successfully."
          : "All progress report deliveries were already prepared.",
      batchId,
      totalReports: reports.length,
      createdCount,
      existingCount: deliveries.length - createdCount,
      deliveryCount: deliveries.length,
      statusCounts,
      deliveries: deliveries.map((delivery) => ({
        id: delivery.id,
        reportId: delivery.reportId,
        recipientEmail: delivery.recipientEmail,
        status: delivery.status,
        attemptCount: delivery.attemptCount,
      })),
    });
  } catch (error) {
    console.error(
      "Progress report delivery preparation error:",
      error,
    );

    return errorResponse(
      "Unable to prepare progress report deliveries.",
      500,
    );
  }
}