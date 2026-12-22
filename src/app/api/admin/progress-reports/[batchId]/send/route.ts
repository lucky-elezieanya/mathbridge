
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { downloadStorageObject } from "@/lib/storage/neon-storage";
import { sendProgressReportEmail } from "@/lib/email/resend";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    batchId: string;
  }>;
};

type ReportSnapshot = {
  learner?: {
    fullName?: unknown;
    email?: unknown;
  };
  class?: {
    name?: unknown;
  };
  period?: {
    type?: unknown;
    start?: unknown;
    end?: unknown;
    timeZone?: unknown;
  };
};

type DeliveryStatus =
  | "pending"
  | "sending"
  | "sent"
  | "failed";

const MAX_DELIVERIES_PER_REQUEST = 20;

function errorResponse(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

function getReportSnapshot(data: unknown): ReportSnapshot | null {
  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data)
  ) {
    return null;
  }

  return data as ReportSnapshot;
}

function getPeriodLabel(snapshot: ReportSnapshot): string {
  const period = snapshot.period;

  if (
    !period ||
    typeof period.start !== "string" ||
    typeof period.end !== "string"
  ) {
    throw new Error("The report has invalid period information.");
  }

  const start = new Date(period.start);
  const end = new Date(period.end);

  if (
    !Number.isFinite(start.getTime()) ||
    !Number.isFinite(end.getTime()) ||
    end.getTime() <= start.getTime()
  ) {
    throw new Error("The report has invalid reporting dates.");
  }

  // The reporting period has an exclusive end.
  // Subtract one millisecond to display its final included date.
  const finalIncludedDate = new Date(end.getTime() - 1);

  const formatter = new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Lagos",
  });

  const periodType =
    period.type === "weekly"
      ? "Weekly"
      : period.type === "monthly"
        ? "Monthly"
        : "Progress";

  return `${periodType}: ${formatter.format(start)} – ${formatter.format(finalIncludedDate)}`;
}

function makePdfFilename(learnerName: string): string {
  const safeName = learnerName
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();

  return `${safeName || "learner"}-progress-report.pdf`;
}

function getErrorMessage(error: unknown): string {
  const message =
    error instanceof Error
      ? error.message
      : "An unexpected email delivery error occurred.";

  return message.slice(0, 1000);
}

async function recordDeliveryFailure(
  deliveryId: string,
  adminId: string,
  reason: string,
): Promise<void> {
  try {
    await db.orm.public.ProgressReportDelivery
      .where({ id: deliveryId })
      .update({
        status: "failed",
        failureReason: reason,
      });

    await db.orm.public.ProgressReportDeliveryEvent.create({
      deliveryId,
      eventType: "failed",
      message: "Progress report email delivery failed.",
      failureReason: reason,
      actorUserId: adminId,
    });
  } catch (error) {
    console.error(
      `Unable to record failure for delivery ${deliveryId}:`,
      error,
    );
  }
}

async function claimDelivery(
  deliveryId: string,
): Promise<{ id: string; attemptCount: number } | null> {
  // Atomically claim only a pending delivery.
  // PostgreSQL increments attemptCount directly.
  const plan = db.sql.public.ProgressReportDelivery
    .update((delivery, fns) => ({
      status: fns.raw`'sending'`.returns("pg/text@1"),
      attemptCount: fns.raw`${delivery.attemptCount} + 1`.returns(
        "pg/int4@1",
      ),
      lastAttemptAt: fns.raw`CURRENT_TIMESTAMP`.returns(
        "pg/timestamptz-date@1",
      ),
    }))
    .where((delivery, fns) =>
      fns.and(
        fns.eq(delivery.id, deliveryId),
        fns.eq(delivery.status, "pending"),
      ),
    )
    .returning("id", "attemptCount")
    .build();

  const claimed = await db.query(plan);

  return claimed[0] ?? null;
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
      .select(
        "id",
        "reportData",
        "storageProvider",
        "storageBucket",
        "storageKey",
        "mimeType",
      )
      .all();

    if (reports.length === 0) {
      return errorResponse(
        "This batch contains no learner reports.",
        409,
      );
    }

    const reportIds = reports.map((report) => report.id);

    const deliveries = await db.orm.public.ProgressReportDelivery
      .where((delivery) => delivery.reportId.in(reportIds))
      .select(
        "id",
        "reportId",
        "recipientEmail",
        "status",
        "idempotencyKey",
        "attemptCount",
      )
      .all();

    // Every report must have a prepared delivery record.
    if (deliveries.length !== reports.length) {
      return errorResponse(
        "Some reports have not been prepared for delivery. Prepare deliveries before sending.",
        409,
      );
    }

    const reportMap = new Map(
      reports.map((report) => [report.id, report]),
    );

    const pendingDeliveries = deliveries.filter(
      (delivery) => delivery.status === "pending",
    );

    if (pendingDeliveries.length === 0) {
      return NextResponse.json({
        message: "There are no pending report deliveries.",
        batchId,
        processedCount: 0,
        sentCount: 0,
        failedCount: 0,
        skippedCount: 0,
      });
    }

    const deliveryBatch = pendingDeliveries.slice(
      0,
      MAX_DELIVERIES_PER_REQUEST,
    );

    let sentCount = 0;
    let failedCount = 0;
    let skippedCount = 0;

    for (const delivery of deliveryBatch) {
      const report = reportMap.get(delivery.reportId);

      if (!report) {
        skippedCount += 1;
        continue;
      }

      // Claim the delivery before doing any external work.
      const claimed = await claimDelivery(delivery.id);

      if (!claimed) {
        skippedCount += 1;
        continue;
      }

      try {
        await db.orm.public.ProgressReportDeliveryEvent.create({
          deliveryId: delivery.id,
          eventType: "sending",
          message: "Progress report email sending started.",
          actorUserId: admin.id,
        });
      } catch (error) {
        console.error(
          `Unable to record sending event for ${delivery.id}:`,
          error,
        );

        await recordDeliveryFailure(
          delivery.id,
          admin.id,
          "Unable to record the sending event.",
        );

        failedCount += 1;
        continue;
      }

      let providerMessageId: string;

      // Failures before or during the provider request are recorded
      // as failed. The same idempotency key is reused on retry.
      try {
        if (
          report.storageProvider !== "neon" ||
          !report.storageKey ||
          report.mimeType !== "application/pdf"
        ) {
          throw new Error(
            "The learner's progress report PDF is not available.",
          );
        }

        const configuredBucket = process.env.NEON_STORAGE_BUCKET;

        if (
          !configuredBucket ||
          report.storageBucket !== configuredBucket
        ) {
          throw new Error(
            "The report PDF storage bucket does not match the configured bucket.",
          );
        }

        const snapshot = getReportSnapshot(report.reportData);

        if (!snapshot) {
          throw new Error("Invalid progress report snapshot.");
        }

        const learnerName = snapshot.learner?.fullName;
        const snapshotEmail = snapshot.learner?.email;
        const className = snapshot.class?.name;

        if (
          typeof learnerName !== "string" ||
          !learnerName.trim() ||
          typeof className !== "string" ||
          !className.trim() ||
          typeof snapshotEmail !== "string" ||
          snapshotEmail.trim().toLowerCase() !==
            delivery.recipientEmail.trim().toLowerCase()
        ) {
          throw new Error(
            "The learner or recipient information in the report snapshot is invalid.",
          );
        }

        const periodLabel = getPeriodLabel(snapshot);

        const pdfBytes = await downloadStorageObject(
          report.storageKey,
        );

        const result = await sendProgressReportEmail({
        deliveryId: delivery.id,
        recipientEmail: delivery.recipientEmail,
        learnerName,
        className,
        periodLabel,
        pdfBytes,
        filename: makePdfFilename(learnerName),
        idempotencyKey: delivery.idempotencyKey,
      });

        providerMessageId = result.providerMessageId;
      } catch (error) {
        const reason = getErrorMessage(error);

        console.error(
          `Progress report email failed for ${delivery.id}:`,
          error,
        );

        await recordDeliveryFailure(
          delivery.id,
          admin.id,
          reason,
        );

        failedCount += 1;
        continue;
      }

      // The provider accepted the email. Persist success separately
      // so a database error cannot incorrectly mark it as failed.
      try {
        await db.orm.public.ProgressReportDelivery
          .where({ id: delivery.id })
          .update({
            status: "sent",
            provider: "resend",
            providerMessageId,
            sentAt: new Date(),
            failureReason: null,
          });

        sentCount += 1;

        try {
          await db.orm.public.ProgressReportDeliveryEvent.create({
            deliveryId: delivery.id,
            eventType: "sent",
            providerMessageId,
            message: "Resend accepted the progress report email.",
            actorUserId: admin.id,
          });
        } catch (eventError) {
          console.error(
            `Email sent but success event could not be recorded for ${delivery.id}:`,
            eventError,
          );
        }
      } catch (persistenceError) {
        // Do not mark this delivery failed: Resend already accepted
        // the email. Leave it in SENDING for reconciliation.
        console.error(
          `Email accepted but delivery state could not be saved for ${delivery.id}:`,
          persistenceError,
        );

        failedCount += 1;
      }
    }

    // Recalculate the batch status from the complete delivery state.
    const finalDeliveries = await db.orm.public.ProgressReportDelivery
      .where((delivery) => delivery.reportId.in(reportIds))
      .select("status")
      .all();

    const finalStatusCounts: Record<DeliveryStatus, number> = {
      pending: 0,
      sending: 0,
      sent: 0,
      failed: 0,
    };

    for (const delivery of finalDeliveries) {
      finalStatusCounts[delivery.status as DeliveryStatus] += 1;
    }

    let batchStatus: "generated" | "partially_sent" | "sent" =
      "generated";

    if (finalStatusCounts.sent === reports.length) {
      batchStatus = "sent";
    } else if (finalStatusCounts.sent > 0) {
      batchStatus = "partially_sent";
    }

    await db.orm.public.ProgressReportBatch
      .where({ id: batchId })
      .update({ status: batchStatus });

    const remainingPendingCount =
      finalStatusCounts.pending;

    return NextResponse.json({
      message: "Progress report delivery processing completed.",
      batchId,
      processedCount: sentCount + failedCount + skippedCount,
      sentCount,
      failedCount,
      skippedCount,
      remainingPendingCount,
      hasMore: remainingPendingCount > 0,
      deliveryCounts: finalStatusCounts,
      batchStatus,
    });
  } catch (error) {
    console.error(
      "Progress report sending error:",
      error,
    );

    return errorResponse(
      "Unable to process progress report deliveries.",
      500,
    );
  }
}
