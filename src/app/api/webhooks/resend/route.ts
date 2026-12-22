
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

    // Preserve the original body for signature verification.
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

    // Ignore emails that were not created by our report service.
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

    const failureReason = isFailureEvent
      ? getFailureReason(payload)
      : null;

    const eventMessage = getEventMessage(eventType);

    try {
      await db.transaction(async (tx) => {
        // Recording the event and applying its state transition
        // happen in the same transaction.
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
          // Acceptance must never reverse a confirmed failure.
          // Each update is conditional on the current database state.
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
        } else if (isFailureEvent) {
          // A later bounce or failure supersedes an earlier
          // acceptance event.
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
          // Delayed and complaint events are recorded without
          // changing the delivery status.
          await tx.orm.public.ProgressReportDelivery
            .where({ id: deliveryId })
            .update(updateMetadata);
        }
      });
    } catch (error) {
      // A concurrent duplicate may have inserted this event first.
      const duplicate =
        await db.orm.public.ProgressReportDeliveryEvent
          .where({ providerEventId: svixId })
          .select("id")
          .first();

      if (duplicate) {
        return NextResponse.json({
          success: true,
          duplicate: true,
          message: "Webhook event was already processed.",
        });
      }

      // Do not acknowledge an event that was not persisted.
      throw error;
    }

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
