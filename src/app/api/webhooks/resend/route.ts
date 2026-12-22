
import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { db } from "@/prisma/db";

type ResendWebhookPayload = {
  type: string;
  created_at?: string;
  data: {
    email_id?: string;
    to?: string[];
    subject?: string;
    tags?: Record<string, string>;
    created_at?: string;
    bounce?: {
      message?: string;
      type?: string;
      subType?: string;
    };
  };
};

type DeliveryStatus =
  | "pending"
  | "sending"
  | "sent"
  | "failed";

const RECOVERY_FAILURE_REASON =
  "The email sending operation exceeded the recovery timeout. Its delivery outcome is unknown. Check the Resend delivery history before retrying.";

function errorResponse(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

function getWebhookPayload(
  value: unknown,
): ResendWebhookPayload | null {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return null;
  }

  const payload = value as Record<string, unknown>;
  const data = payload.data;

  if (
    typeof payload.type !== "string" ||
    !payload.type.startsWith("email.") ||
    !data ||
    typeof data !== "object" ||
    Array.isArray(data)
  ) {
    return null;
  }

  return value as ResendWebhookPayload;
}

function getFailureReason(
  payload: ResendWebhookPayload,
): string {
  const bounceMessage = payload.data.bounce?.message;

  if (
    typeof bounceMessage === "string" &&
    bounceMessage.trim()
  ) {
    return bounceMessage.slice(0, 1000);
  }

  if (payload.type === "email.bounced") {
    return "The recipient's email address bounced.";
  }

  return "Resend reported an email delivery failure.";
}

function getEventMessage(eventType: string): string {
  const messages: Record<string, string> = {
    "email.sent":
      "Resend accepted the progress report email.",
    "email.delivered":
      "The recipient's mail server accepted the email.",
    "email.bounced":
      "The progress report email bounced.",
    "email.failed":
      "Resend reported an email sending failure.",
    "email.delivery_delayed":
      "Email delivery has been delayed.",
    "email.complained":
      "The recipient reported the email as spam.",
  };

  return messages[eventType] ?? "Resend email event received.";
}

async function syncBatchStatus(
  deliveryId: string,
): Promise<void> {
  const delivery =
    await db.orm.public.ProgressReportDelivery
      .where({ id: deliveryId })
      .select("reportId")
      .first();

  if (!delivery) {
    throw new Error(
      "Cannot synchronize batch status: delivery not found.",
    );
  }

  const report = await db.orm.public.ProgressReport
    .where({ id: delivery.reportId })
    .select("batchId")
    .first();

  if (!report) {
    throw new Error(
      "Cannot synchronize batch status: report not found.",
    );
  }

  const reports = await db.orm.public.ProgressReport
    .where({ batchId: report.batchId })
    .select("id")
    .all();

  if (reports.length === 0) {
    return;
  }

  const reportIds = reports.map((item) => item.id);

  const deliveries =
    await db.orm.public.ProgressReportDelivery
      .where((item) => item.reportId.in(reportIds))
      .select("status")
      .all();

  const counts: Record<DeliveryStatus, number> = {
    pending: 0,
    sending: 0,
    sent: 0,
    failed: 0,
  };

  for (const item of deliveries) {
    const status = item.status as DeliveryStatus;

    if (Object.prototype.hasOwnProperty.call(counts, status)) {
      counts[status] += 1;
    }
  }

  let batchStatus: "generated" | "partially_sent" | "sent" =
    "generated";

  if (
    deliveries.length === reports.length &&
    counts.sent === reports.length
  ) {
    batchStatus = "sent";
  } else if (counts.sent > 0) {
    batchStatus = "partially_sent";
  }

  await db.orm.public.ProgressReportBatch
    .where({ id: report.batchId })
    .update({ status: batchStatus });
}

export async function POST(request: NextRequest) {
  try {
    const webhookSecret = process.env.RESEND_WEBHOOK_SECRET;
    const apiKey = process.env.RESEND_API_KEY;

    if (!webhookSecret || !apiKey) {
      console.error(
        "Resend webhook configuration is incomplete.",
      );

      return errorResponse(
        "Webhook service is not configured.",
        500,
      );
    }

    const payloadText = await request.text();

    const svixId = request.headers.get("svix-id");
    const svixTimestamp = request.headers.get("svix-timestamp");
    const svixSignature = request.headers.get("svix-signature");

    if (!svixId || !svixTimestamp || !svixSignature) {
      return errorResponse(
        "Missing webhook signature headers.",
        400,
      );
    }

    const resend = new Resend(apiKey);

    let verifiedPayload: unknown;

    try {
      verifiedPayload = resend.webhooks.verify({
        payload: payloadText,
        headers: {
          id: svixId,
          timestamp: svixTimestamp,
          signature: svixSignature,
        },
        webhookSecret,
      });
    } catch {
      console.warn(
        "Rejected Resend webhook with invalid signature.",
      );

      return errorResponse(
        "Invalid webhook signature.",
        400,
      );
    }

    const payload = getWebhookPayload(verifiedPayload);

    if (!payload) {
      return errorResponse(
        "Invalid Resend webhook payload.",
        400,
      );
    }

    const deliveryId = payload.data.tags?.delivery_id;

    if (!deliveryId) {
      return NextResponse.json({
        success: true,
        ignored: true,
        message:
          "This email is not a MathBridge progress report.",
      });
    }

    const providerMessageId = payload.data.email_id;

    if (
      typeof providerMessageId !== "string" ||
      !providerMessageId.trim()
    ) {
      return errorResponse(
        "The webhook does not contain a valid email ID.",
        400,
      );
    }

    const eventType = payload.type;

    const isAcceptedEvent =
      eventType === "email.sent" ||
      eventType === "email.delivered";

    const isDeliveryConfirmed =
      eventType === "email.delivered";

    const isFailureEvent =
      eventType === "email.bounced" ||
      eventType === "email.failed";

    const isKnownEvent =
      isAcceptedEvent ||
      isFailureEvent ||
      eventType === "email.delivery_delayed" ||
      eventType === "email.complained";

    if (!isKnownEvent) {
      return NextResponse.json({
        success: true,
        ignored: true,
        message: "Unsupported email event.",
      });
    }

    const delivery =
      await db.orm.public.ProgressReportDelivery
        .where({ id: deliveryId })
        .select("id")
        .first();

    if (!delivery) {
      return errorResponse(
        "Progress report delivery not found.",
        404,
      );
    }

    const existingEvent =
      await db.orm.public.ProgressReportDeliveryEvent
        .where({ providerEventId: svixId })
        .select("id")
        .first();

    if (existingEvent) {
      await syncBatchStatus(deliveryId);

      return NextResponse.json({
        success: true,
        duplicate: true,
        message: "Webhook event was already processed.",
      });
    }

    const failureReason = isFailureEvent
      ? getFailureReason(payload)
      : null;

    const eventMessage = getEventMessage(eventType);

    try {
      await db.transaction(async (tx) => {
        await tx.orm.public.ProgressReportDeliveryEvent.create({
          deliveryId,
          providerEventId: svixId,
          eventType,
          providerMessageId,
          message: eventMessage,
          failureReason,
        });

        const updateMetadata = {
          provider: "resend",
          providerMessageId,
        };

        if (isAcceptedEvent) {
          const acceptableStatuses: DeliveryStatus[] = [
            "pending",
            "sending",
          ];

          for (const status of acceptableStatuses) {
            await tx.orm.public.ProgressReportDelivery
              .where({
                id: deliveryId,
                status,
              })
              .update({
                ...updateMetadata,
                status: "sent",
                sentAt: new Date(),
                failureReason: null,
              });
          }

          // A confirmed delivery can resolve a recovery timeout.
          // An email.sent event cannot do this because it does not
          // confirm acceptance by the recipient's mail server.
          if (isDeliveryConfirmed) {
            await tx.orm.public.ProgressReportDelivery
              .where({
                id: deliveryId,
                status: "failed",
                failureReason: RECOVERY_FAILURE_REASON,
              })
              .update({
                ...updateMetadata,
                status: "sent",
                sentAt: new Date(),
                failureReason: null,
              });
          }
        } else if (isFailureEvent) {
          const failureStatuses: DeliveryStatus[] = [
            "pending",
            "sending",
            "sent",
          ];

          for (const status of failureStatuses) {
            await tx.orm.public.ProgressReportDelivery
              .where({
                id: deliveryId,
                status,
              })
              .update({
                ...updateMetadata,
                status: "failed",
                failureReason,
              });
          }
        } else {
          await tx.orm.public.ProgressReportDelivery
            .where({ id: deliveryId })
            .update(updateMetadata);
        }
      });
    } catch (error) {
      const duplicate =
        await db.orm.public.ProgressReportDeliveryEvent
          .where({ providerEventId: svixId })
          .select("id")
          .first();

      if (duplicate) {
        await syncBatchStatus(deliveryId);

        return NextResponse.json({
          success: true,
          duplicate: true,
          message: "Webhook event was already processed.",
        });
      }

      throw error;
    }

    await syncBatchStatus(deliveryId);

    return NextResponse.json({
      success: true,
      processed: true,
      eventType,
      deliveryId,
    });
  } catch (error) {
    console.error(
      "Resend webhook processing error:",
      error,
    );

    return errorResponse(
      "Unable to process Resend webhook.",
      500,
    );
  }
}
