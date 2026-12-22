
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

async function claimDelivery(
  deliveryId: string,
): Promise<{ id: string; attemptCount: number } | null> {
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

/**
 * Records a failure that is known to have happened before
 * the email provider was called.
 *
 * The conditional update prevents this operation from
 * overwriting a delivery already reconciled by a webhook.
 */
async function recordKnownFailure(
  deliveryId: string,
  adminId: string,
  reason: string,
): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.orm.public.ProgressReportDelivery
      .where({
        id: deliveryId,
        status: "sending",
      })
      .update({
        status: "failed",
        failureReason: reason,
      });

    await tx.orm.public.ProgressReportDeliveryEvent.create({
      deliveryId,
      eventType: "failed",
      message:
        "Progress report preparation failed before the email provider was called.",
      failureReason: reason,
      actorUserId: adminId,
    });
  });
}

/**
 * A provider request exception does not prove that the email
 * was rejected. Keep the delivery in sending so that the
 * recovery and webhook reconciliation processes can resolve it.
 */
async function recordUncertainOutcome(
  deliveryId: string,
  adminId: string,
  reason: string,
): Promise<void> {
  await db.orm.public.ProgressReportDeliveryEvent.create({
    deliveryId,
    eventType: "provider_outcome_unknown",
    message:
      "The email provider request returned an error. The email may have been accepted, so the delivery remains in sending pending reconciliation.",
    failureReason: reason,
    actorUserId: adminId,
  });
}

/**
 * Persist provider acceptance without overwriting a confirmed
 * failure already recorded by a webhook.
 */
async function recordProviderAcceptance(
  deliveryId: string,
  providerMessageId: string,
  adminId: string,
): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.orm.public.ProgressReportDelivery
      .where({
        id: deliveryId,
        status: "sending",
      })
      .update({
        status: "sent",
        provider: "resend",
        providerMessageId,
        sentAt: new Date(),
        failureReason: null,
      });

    await tx.orm.public.ProgressReportDeliveryEvent.create({
      deliveryId,
      eventType: "sent",
      providerMessageId,
      message: "Resend accepted the progress report email.",
      actorUserId: adminId,
    });
  });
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
      )
      .all();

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
      const {
        deliveryCounts,
        batchStatus,
      } = await synchronizeBatchStatus(batchId, reportIds);

      return NextResponse.json({
        message: "There are no pending report deliveries.",
        batchId,
        processedCount: 0,
        sentCount: 0,
        failedCount: 0,
        uncertainCount: 0,
        skippedCount: 0,
        remainingPendingCount: deliveryCounts.pending,
        hasMore: deliveryCounts.pending > 0,
        deliveryCounts,
        batchStatus,
      });
    }

    const deliveryBatch = pendingDeliveries.slice(
      0,
      MAX_DELIVERIES_PER_REQUEST,
    );

    let sentCount = 0;
    let failedCount = 0;
    let uncertainCount = 0;
    let skippedCount = 0;

    for (const delivery of deliveryBatch) {
      const report = reportMap.get(delivery.reportId);

      if (!report) {
        skippedCount += 1;
        continue;
      }

      // Claim only a pending delivery. Concurrent requests cannot
      // claim the same delivery successfully.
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

        try {
          await recordKnownFailure(
            delivery.id,
            admin.id,
            "Unable to record the sending event.",
          );
        } catch (failureError) {
          console.error(
            `Unable to record failure for ${delivery.id}:`,
            failureError,
          );
        }

        failedCount += 1;
        continue;
      }

      let learnerName: string;
      let className: string;
      let periodLabel: string;
      let pdfBytes: Uint8Array;

      // All preparation happens before calling Resend.
      // These failures are known not to have sent an email.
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

        const snapshotLearnerName = snapshot.learner?.fullName;
        const snapshotEmail = snapshot.learner?.email;
        const snapshotClassName = snapshot.class?.name;

        if (
          typeof snapshotLearnerName !== "string" ||
          !snapshotLearnerName.trim() ||
          typeof snapshotClassName !== "string" ||
          !snapshotClassName.trim() ||
          typeof snapshotEmail !== "string" ||
          snapshotEmail.trim().toLowerCase() !==
            delivery.recipientEmail.trim().toLowerCase()
        ) {
          throw new Error(
            "The learner or recipient information in the report snapshot is invalid.",
          );
        }

        learnerName = snapshotLearnerName;
        className = snapshotClassName;
        periodLabel = getPeriodLabel(snapshot);

        pdfBytes = await downloadStorageObject(report.storageKey);
      } catch (error) {
        const reason = getErrorMessage(error);

        console.error(
          `Progress report preparation failed for ${delivery.id}:`,
          error,
        );

        try {
          await recordKnownFailure(
            delivery.id,
            admin.id,
            reason,
          );
        } catch (failureError) {
          console.error(
            `Unable to persist preparation failure for ${delivery.id}:`,
            failureError,
          );
        }

        failedCount += 1;
        continue;
      }

      // Keep the provider call isolated. Any exception here has
      // an uncertain outcome and must not trigger an automatic retry.
      let providerMessageId: string;

      try {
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

        if (
          typeof providerMessageId !== "string" ||
          !providerMessageId.trim()
        ) {
          throw new Error(
            "The email provider did not return a valid message ID.",
          );
        }
      } catch (error) {
        const reason = getErrorMessage(error);

        console.error(
          `Uncertain Resend outcome for delivery ${delivery.id}:`,
          error,
        );

        try {
          await recordUncertainOutcome(
            delivery.id,
            admin.id,
            reason,
          );
        } catch (eventError) {
          console.error(
            `Unable to record uncertain provider outcome for ${delivery.id}:`,
            eventError,
          );
        }

        // Leave the delivery in sending. The recovery endpoint
        // will flag it for administrator review after 15 minutes.
        uncertainCount += 1;
        continue;
      }

      // Resend returned a message ID. Persist the provider acceptance.
      try {
        await recordProviderAcceptance(
          delivery.id,
          providerMessageId,
          admin.id,
        );

        sentCount += 1;
      } catch (persistenceError) {
        console.error(
          `Resend accepted email ${providerMessageId}, but its delivery state could not be saved for ${delivery.id}:`,
          persistenceError,
        );

        // Do not mark failed. A webhook can reconcile the state,
        // or stale-delivery recovery can flag it for review.
        uncertainCount += 1;
      }
    }

    const {
      deliveryCounts,
      batchStatus,
    } = await synchronizeBatchStatus(batchId, reportIds);

    const remainingPendingCount = deliveryCounts.pending;

    return NextResponse.json({
      message: "Progress report delivery processing completed.",
      batchId,
      processedCount:
        sentCount + failedCount + uncertainCount + skippedCount,
      sentCount,
      failedCount,
      uncertainCount,
      skippedCount,
      remainingPendingCount,
      hasMore: remainingPendingCount > 0,
      deliveryCounts,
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
