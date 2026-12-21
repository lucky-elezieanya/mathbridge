
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;

type RouteContext = {
  params: Promise<{
    batchId: string;
  }>;
};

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

    const offset = (page - 1) * pageSize;

    if (!Number.isSafeInteger(offset)) {
      return errorResponse(
        "The requested page is too large.",
        400,
      );
    }

    // Retrieve the batch and its teaching class.
    const batch = await db.orm.public.ProgressReportBatch
      .include("teachingClass", (teachingClass) =>
        teachingClass.select("id", "name"),
      )
      .where({ id: batchId })
      .first();

    if (!batch) {
      return errorResponse(
        "Progress report batch not found.",
        404,
      );
    }

    // Retrieve report snapshots. The learner's identity and
    // profile details come from reportData, not the live User row.
    const rows = await db.orm.public.ProgressReport
      .where({ batchId })
      .select(
        "id",
        "learnerId",
        "status",
        "reportData",
        "storageProvider",
        "storageBucket",
        "storageKey",
        "mimeType",
        "fileSizeBytes",
        "checksumSha256",
        "generatedAt",
        "createdAt",
      )
      .orderBy([
        (report) => report.generatedAt.asc(),
        (report) => report.id.asc(),
      ])
      .limit(pageSize + 1)
      .offset(offset)
      .all();

    const hasMore = rows.length > pageSize;
    const reports = rows.slice(0, pageSize);

    return NextResponse.json({
      batch: {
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
        updatedAt: batch.updatedAt.toISOString(),
      },
      reports: reports.map((report) => ({
        id: report.id,
        learnerId: report.learnerId,
        status: report.status,
        reportData: report.reportData,
        pdf: {
          storageProvider: report.storageProvider,
          storageBucket: report.storageBucket,
          storageKey: report.storageKey,
          mimeType: report.mimeType,
          fileSizeBytes: report.fileSizeBytes,
          checksumSha256: report.checksumSha256,
          available: Boolean(
            report.storageProvider &&
            report.storageKey &&
            report.mimeType,
          ),
        },
        generatedAt: report.generatedAt.toISOString(),
        createdAt: report.createdAt.toISOString(),
      })),
      pagination: {
        page,
        pageSize,
        hasMore,
        nextPage: hasMore ? page + 1 : null,
      },
    });
  } catch (error) {
    console.error("Progress report batch details error:", error);

    return errorResponse(
      "Unable to retrieve progress report batch.",
      500,
    );
  }
}
