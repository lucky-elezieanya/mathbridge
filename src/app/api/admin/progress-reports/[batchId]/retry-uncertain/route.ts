
import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    batchId: string;
  }>;
};

const RECOVERY_FAILURE_REASON =
  "The email sending operation exceeded the recovery timeout. Its delivery outcome is unknown. Check the Resend delivery history before retrying.";

const REQUIRED_CONFIRMATION =
  "resend_history_checked_and_no_email_was_accepted";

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

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return errorResponse("Invalid JSON request body.", 400);
    }

    if (
      !body ||
      typeof body !== "object" ||
      !("deliveryId" in body) ||
      typeof body.deliveryId !== "string" ||
      !body.deliveryId.trim()
    ) {
      return errorResponse(
        "A valid delivery ID is required.",
        400,
      );
    }

    if (
      !("confirmation" in body) ||
      body.confirmation !== REQUIRED_CONFIRMATION
    ) {
      return errorResponse(
        "You must explicitly confirm that you checked Resend and verified that the email was not accepted.",
        400,
      );
    }

    const deliveryId = body.deliveryId.trim();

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

    const delivery = await db.orm.public.ProgressReportDelivery
      .where({ id: deliveryId })
      .select(
        "id",
        "reportId",
        "status",
        "failureReason",
      )
      .first();

    if (!delivery) {
      return errorResponse(
        "Delivery record not found.",
        404,
      );
    }

    const report = await db.orm.public.ProgressReport
      .where({
        id: delivery.reportId,
        batchId,
      })
      .select("id")
      .first();

    if (!report) {
      return errorResponse(
        "The delivery does not belong to this report batch.",
        404,
      );
    }

    if (
      delivery.status !== "failed" ||
      delivery.failureReason !== RECOVERY_FAILURE_REASON
    ) {
      return errorResponse(
        "This delivery is not awaiting uncertain-outcome reconciliation. Refresh the delivery records before proceeding.",
        409,
      );
    }

    const newIdempotencyKey =
      `progress-report:${delivery.reportId}:${randomUUID()}`;

    // Only the exact recovery-flagged failure can be authorized.
    // The status, failure reason and idempotency key are updated together.
    const plan = db.sql.public.ProgressReportDelivery
      .update((record, fns) => ({
        status: fns.raw`'pending'`.returns("pg/text@1"),
        idempotencyKey: fns.raw`${newIdempotencyKey}`.returns("pg/text@1"),
        failureReason: fns.raw`NULL`.returns("pg/text@1"),
      }))
      .where((record, fns) =>
        fns.and(
          fns.eq(record.id, deliveryId),
          fns.eq(record.status, "failed"),
          fns.eq(
            record.failureReason,
            RECOVERY_FAILURE_REASON,
          ),
        ),
      )
      .returning("id")
      .build();

    const updated = await db.query(plan);

    if (updated.length === 0) {
      return errorResponse(
        "This delivery has already changed. Refresh the delivery records before attempting another action.",
        409,
      );
    }

    // Record the administrator's explicit authorization.
    try {
      await db.orm.public.ProgressReportDeliveryEvent.create({
        deliveryId,
        eventType: "uncertain_retry_authorized",
        message:
          "Administrator explicitly confirmed checking Resend delivery history and verifying that the email was not accepted. The uncertain delivery was authorized for retry with a fresh provider idempotency key.",
        actorUserId: admin.id,
      });

      await db.orm.public.ProgressReportDeliveryEvent.create({
        deliveryId,
        eventType: "pending",
        message:
          "Uncertain delivery returned to the pending queue following administrator authorization.",
        actorUserId: admin.id,
      });
    } catch (eventError) {
      console.error(
        `Unable to record uncertain retry authorization for ${deliveryId}:`,
        eventError,
      );

      return errorResponse(
        "The delivery was returned to pending, but its audit events could not be recorded. Do not authorize another retry. Refresh the delivery records and inspect the event history.",
        500,
      );
    }

    return NextResponse.json({
      message:
        "The uncertain delivery has been authorized for retry and returned to the pending queue.",
      batchId,
      deliveryId,
      status: "pending",
      nextAction:
        "Call the batch send endpoint to process the pending delivery.",
    });
  } catch (error) {
    console.error(
      "Uncertain progress report retry error:",
      error,
    );

    return errorResponse(
      "Unable to authorize the uncertain progress report delivery retry.",
      500,
    );
  }
}
