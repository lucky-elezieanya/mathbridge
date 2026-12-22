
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

    // Verify that the report batch exists.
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

    // Retrieve report IDs and their immutable learner snapshots.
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

    // Resolve and validate every recipient before writing anything.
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

    // Find delivery records that have already been prepared.
    const existingDeliveries = await db.orm.public.ProgressReportDelivery
      .where((delivery) => delivery.reportId.in(reportIds))
      .select("id", "reportId", "status")
      .all();

    const existingReportIds = new Set(
      existingDeliveries.map((delivery) => delivery.reportId),
    );

    const missingDeliveries = reportRecipients.filter(
      (item) => !existingReportIds.has(item.reportId),
    );

    let createdCount = 0;

    if (missingDeliveries.length > 0) {
      // Create delivery records and their initial audit events
      // in one transaction.
      await db.transaction(async (tx) => {
        await tx.orm.public.ProgressReportDelivery.createAll(
          missingDeliveries.map((item) => ({
            reportId: item.reportId,
            recipientEmail: item.recipientEmail!,
            idempotencyKey: `progress-report:${item.reportId}`,
            requestedById: admin.id,
          })),
        );

        // Retrieve the newly created records so their generated IDs
        // can be used for the corresponding audit events.
        const createdDeliveries = await tx.orm.public.ProgressReportDelivery
          .where((delivery) =>
            delivery.reportId.in(
              missingDeliveries.map((item) => item.reportId),
            ),
          )
          .select("id", "reportId")
          .all();

        if (createdDeliveries.length !== missingDeliveries.length) {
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
    }

    // Retrieve the final delivery state, including records that
    // existed before this request.
    const deliveries = await db.orm.public.ProgressReportDelivery
      .where((delivery) => delivery.reportId.in(reportIds))
      .select("id", "reportId", "recipientEmail", "status", "attemptCount")
      .all();

    const statusCounts = {
      pending: 0,
      sending: 0,
      sent: 0,
      failed: 0,
    };

    for (const delivery of deliveries) {
      switch (delivery.status) {
        case "pending":
          statusCounts.pending += 1;
          break;
        case "sending":
          statusCounts.sending += 1;
          break;
        case "sent":
          statusCounts.sent += 1;
          break;
        case "failed":
          statusCounts.failed += 1;
          break;
      }
    }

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
