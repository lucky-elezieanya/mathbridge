
import { NextRequest, NextResponse } from "next/server";

import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";
import { createStorageDownloadUrl } from "@/lib/storage/neon-storage";

type RouteContext = {
  params: Promise<{
    batchId: string;
    reportId: string;
  }>;
};

const DOWNLOAD_URL_EXPIRY = 300;

function errorResponse(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

export async function GET(
  _request: NextRequest,
  { params }: RouteContext,
) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return errorResponse("Unauthorized.", 401);
    }

    const { batchId, reportId } = await params;

    if (
      !batchId ||
      !reportId ||
      batchId.length > 100 ||
      reportId.length > 100
    ) {
      return errorResponse("Invalid report or batch ID.", 400);
    }

    const report = await db.orm.public.ProgressReport
      .where((item) => item.id.eq(reportId))
      .select(
        "id",
        "batchId",
        "storageProvider",
        "storageBucket",
        "storageKey",
        "mimeType",
        "fileSizeBytes",
      )
      .first();

    if (!report || report.batchId !== batchId) {
      return errorResponse("Progress report not found.", 404);
    }

    const configuredBucket = process.env.NEON_STORAGE_BUCKET;

    if (
      !configuredBucket ||
      report.storageProvider !== "neon" ||
      report.storageBucket !== configuredBucket ||
      !report.storageKey ||
      report.mimeType !== "application/pdf"
    ) {
      return errorResponse(
        "This report does not have an available PDF.",
        409,
      );
    }

    const downloadUrl = await createStorageDownloadUrl(
      report.storageKey,
      DOWNLOAD_URL_EXPIRY,
    );

    return NextResponse.json({
      message: "PDF download link generated successfully.",
      downloadUrl,
      expiresIn: DOWNLOAD_URL_EXPIRY,
      file: {
        mimeType: report.mimeType,
        fileSizeBytes: report.fileSizeBytes,
      },
    });
  } catch (error) {
    console.error("Progress report PDF download error:", error);

    return errorResponse(
      "Unable to retrieve the progress report PDF.",
      500,
    );
  }
}
