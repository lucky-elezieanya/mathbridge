import { connection } from "next/server";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

const BATCH_STATUSES = [
  "generated",
  "partially_sent",
  "sent",
] as const;

const PERIOD_TYPES = ["weekly", "monthly"] as const;

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;

function errorResponse(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

function parsePositiveInteger(
  value: string | null,
  fallback: number,
): number | null {
  if (value === null) {
    return fallback;
  }

  if (!/^\d+$/.test(value)) {
    return null;
  }

  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return null;
  }

  return parsed;
}

export async function GET(request: NextRequest) {
  await connection()
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return errorResponse("Unauthorized.", 401);
    }

    const searchParams = request.nextUrl.searchParams;

    const page = parsePositiveInteger(
      searchParams.get("page"),
      1,
    );

    const requestedPageSize = parsePositiveInteger(
      searchParams.get("pageSize"),
      DEFAULT_PAGE_SIZE,
    );

    if (page === null || requestedPageSize === null) {
      return errorResponse(
        "Invalid pagination parameters.",
        400,
      );
    }

    const pageSize = Math.min(
      requestedPageSize,
      MAX_PAGE_SIZE,
    );

    const teachingClassId =
      searchParams.get("teachingClassId")?.trim() || null;

    const periodTypeInput = searchParams.get("periodType");
    const statusInput = searchParams.get("status");

    if (
      periodTypeInput !== null &&
      !PERIOD_TYPES.includes(
        periodTypeInput as (typeof PERIOD_TYPES)[number],
      )
    ) {
      return errorResponse(
        "Invalid reporting period type.",
        400,
      );
    }

    if (
      statusInput !== null &&
      !BATCH_STATUSES.includes(
        statusInput as (typeof BATCH_STATUSES)[number],
      )
    ) {
      return errorResponse(
        "Invalid report batch status.",
        400,
      );
    }

    const periodType = periodTypeInput as
      | (typeof PERIOD_TYPES)[number]
      | null;

    const status = statusInput as
      | (typeof BATCH_STATUSES)[number]
      | null;

    const offset = (page - 1) * pageSize;

    if (!Number.isSafeInteger(offset)) {
      return errorResponse(
        "The requested page is too large.",
        400,
      );
    }

    let batchesQuery = db.orm.public.ProgressReportBatch;

    if (teachingClassId) {
      batchesQuery = batchesQuery.where({
        teachingClassId,
      });
    }

    if (periodType) {
      batchesQuery = batchesQuery.where({
        periodType,
      });
    }

    if (status) {
      batchesQuery = batchesQuery.where({
        status,
      });
    }

    // Fetch one additional row to determine whether another
    // page exists without running a separate count query.
    const rows = await batchesQuery
      .include("teachingClass", (teachingClass) =>
        teachingClass.select("id", "name"),
      )
      .select(
        "id",
        "teachingClassId",
        "periodType",
        "periodStart",
        "periodEnd",
        "version",
        "status",
        "learnerCount",
        "generatedReportCount",
        "noActivityCount",
        "generatedAt",
        "createdAt",
      )
      .orderBy([
        (batch) => batch.generatedAt.desc(),
        (batch) => batch.id.desc(),
      ])
      .limit(pageSize + 1)
      .offset(offset)
      .all();

    const hasMore = rows.length > pageSize;
    const batches = rows.slice(0, pageSize);

    return NextResponse.json({
      batches: batches.map((batch) => ({
        id: batch.id,
        teachingClass: {
          id: batch.teachingClass?.id ?? batch.teachingClassId,
          name: batch.teachingClass?.name ?? "Unknown class",
        },
        periodType: batch.periodType,
        periodStart: batch.periodStart.toISOString(),
        periodEnd: batch.periodEnd.toISOString(),
        version: batch.version,
        status: batch.status,
        learnerCount: batch.learnerCount,
        generatedReportCount: batch.generatedReportCount,
        noActivityCount: batch.noActivityCount,
        generatedAt: batch.generatedAt.toISOString(),
        createdAt: batch.createdAt.toISOString(),
      })),
      pagination: {
        page,
        pageSize,
        hasMore,
        nextPage: hasMore ? page + 1 : null,
      },
    });
  } catch (error) {
    console.error("Progress report batch listing error:", error);

    return errorResponse(
      "Unable to retrieve progress report batches.",
      500,
    );
  }
}
