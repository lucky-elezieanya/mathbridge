
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    batchId: string;
  }>;
};

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;

function errorResponse(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

function parsePositiveInteger(
  value: string | null,
  fallback: number,
  maximum: number,
): number {
  if (!value) return fallback;

  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 1) {
    return fallback;
  }

  return Math.min(parsed, maximum);
}

export async function GET(
  request: NextRequest,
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

    const searchParams = request.nextUrl.searchParams;

    const page = parsePositiveInteger(
      searchParams.get("page"),
      1,
      Number.MAX_SAFE_INTEGER,
    );

    const pageSize = parsePositiveInteger(
      searchParams.get("pageSize"),
      DEFAULT_PAGE_SIZE,
      MAX_PAGE_SIZE,
    );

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

    // Get report IDs belonging to this batch.
    const reports = await db.orm.public.ProgressReport
      .where({ batchId })
      .select("id")
      .all();

    if (reports.length === 0) {
      return NextResponse.json({
        batchId,
        deliveries: [],
        deliveryCounts: {
          pending: 0,
          sending: 0,
          sent: 0,
          failed: 0,
        },
        pagination: {
          page,
          pageSize,
          total: 0,
          totalPages: 0,
          hasMore: false,
        },
      });
    }

    const reportIds = reports.map((report) => report.id);

    const allDeliveries = await db.orm.public.ProgressReportDelivery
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
        "requestedById",
        "createdAt",
        "updatedAt",
      )
      .all();

    const deliveryCounts = {
      pending: 0,
      sending: 0,
      sent: 0,
      failed: 0,
    };

    for (const delivery of allDeliveries) {
      if (delivery.status in deliveryCounts) {
        deliveryCounts[
          delivery.status as keyof typeof deliveryCounts
        ] += 1;
      }
    }

    // Sort newest delivery records first.
    const sortedDeliveries = [...allDeliveries].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime(),
    );

    const total = sortedDeliveries.length;
    const offset = (page - 1) * pageSize;

    const pageDeliveries = sortedDeliveries.slice(
      offset,
      offset + pageSize,
    );

    const deliveryIds = pageDeliveries.map(
      (delivery) => delivery.id,
    );

    const events =
      deliveryIds.length > 0
        ? await db.orm.public.ProgressReportDeliveryEvent
            .where((event) => event.deliveryId.in(deliveryIds))
            .select(
              "id",
              "deliveryId",
              "eventType",
              "occurredAt",
              "providerMessageId",
              "message",
              "failureReason",
              "actorUserId",
            )
            .all()
        : [];

    const eventsByDelivery = new Map<
      string,
      typeof events
    >();

    for (const event of events) {
      const existing =
        eventsByDelivery.get(event.deliveryId) ?? [];

      existing.push(event);
      eventsByDelivery.set(event.deliveryId, existing);
    }

    const deliveries = pageDeliveries.map((delivery) => {
      const deliveryEvents = [
        ...(eventsByDelivery.get(delivery.id) ?? []),
      ].sort(
        (a, b) =>
          new Date(a.occurredAt).getTime() -
          new Date(b.occurredAt).getTime(),
      );

      return {
        ...delivery,
        events: deliveryEvents,
      };
    });

    const totalPages = Math.ceil(total / pageSize);

    return NextResponse.json({
      batchId,
      deliveries,
      deliveryCounts,
      pagination: {
        page,
        pageSize,
        total,
        totalPages,
        hasMore: page < totalPages,
      },
    });
  } catch (error) {
    console.error(
      "Progress report delivery history error:",
      error,
    );

    return errorResponse(
      "Unable to retrieve progress report delivery history.",
      500,
    );
  }
}
