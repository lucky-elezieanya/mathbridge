
import { createHash, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

import {
  deleteStorageObject,
  uploadStorageObject,
} from "@/lib/storage/neon-storage";

import { generateProgressReportPdf } from "@/lib/progress-reports/pdf";
import type { ProgressReportData } from "@/lib/progress-reports/calculation";

type RouteContext = {
  params: Promise<{
    batchId: string;
  }>;
};

type FailedReport = {
  reportId: string;
  message: string;
};

function errorResponse(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

function isValidReportData(
  value: unknown,
): value is ProgressReportData {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  const data = value as Record<string, unknown>;

  return (
    data.schemaVersion === 1 &&
    typeof data.learner === "object" &&
    data.learner !== null &&
    typeof data.class === "object" &&
    data.class !== null &&
    typeof data.period === "object" &&
    data.period !== null &&
    typeof data.summary === "object" &&
    data.summary !== null &&
    Array.isArray(data.assessments) &&
    typeof data.topics === "object" &&
    data.topics !== null &&
    typeof data.generatedAt === "string"
  );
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

    if (!batchId || batchId.length > 100) {
      return errorResponse("Invalid progress report batch ID.", 400);
    }

    const bucket = process.env.NEON_STORAGE_BUCKET;

    if (!bucket?.trim()) {
      return errorResponse(
        "Progress report storage is not configured.",
        500,
      );
    }

    const batch = await db.orm.public.ProgressReportBatch
      .where((item) => item.id.eq(batchId))
      .select("id")
      .first();

    if (!batch) {
      return errorResponse("Progress report batch not found.", 404);
    }

    const reports = await db.orm.public.ProgressReport
      .where((report) => report.batchId.eq(batchId))
      .select(
        "id",
        "reportData",
        "storageProvider",
        "storageBucket",
        "storageKey",
        "mimeType",
        "fileSizeBytes",
        "checksumSha256",
      )
      .orderBy((report) => report.generatedAt.asc())
      .all();

    if (reports.length === 0) {
      return errorResponse(
        "This batch does not contain any learner reports.",
        404,
      );
    }

    let generatedCount = 0;
    let failedCount = 0;

    const failures: FailedReport[] = [];

    for (const report of reports) {
      let uploadedKey: string | null = null;

      try {
        if (!isValidReportData(report.reportData)) {
          throw new Error("The saved report data is invalid.");
        }

        const pdf = await generateProgressReportPdf(
          report.reportData,
        );

        if (pdf.byteLength === 0) {
          throw new Error("PDF generation returned an empty file.");
        }

        const checksumSha256 = createHash("sha256")
          .update(pdf)
          .digest("hex");

        // A unique key ensures that an existing PDF remains intact
        // until its replacement has been successfully saved.
        const storageKey =
          `progress-reports/${batchId}/${report.id}/${randomUUID()}.pdf`;

        await uploadStorageObject({
          key: storageKey,
          body: pdf,
          contentType: "application/pdf",
          cacheControl: "private, no-store",
        });

        uploadedKey = storageKey;

        await db.orm.public.ProgressReport
          .where((item) => item.id.eq(report.id))
          .update({
            storageProvider: "neon",
            storageBucket: bucket,
            storageKey,
            mimeType: "application/pdf",
            fileSizeBytes: pdf.byteLength,
            checksumSha256,
          });

        generatedCount++;

        // Remove the previous object only after the new object
        // and its database metadata have been saved successfully.
        if (
          report.storageKey &&
          report.storageProvider === "neon" &&
          report.storageBucket === bucket &&
          report.storageKey !== storageKey
        ) {
          try {
            await deleteStorageObject(report.storageKey);
          } catch (cleanupError) {
            console.error(
              `Could not remove previous PDF for report ${report.id}:`,
              cleanupError,
            );
          }
        }

        uploadedKey = null;
      } catch (error) {
        failedCount++;

        console.error(
          `Progress report PDF generation failed for report ${report.id}:`,
          error,
        );

        failures.push({
          reportId: report.id,
          message: "PDF generation or storage failed.",
        });

        // Remove a newly uploaded object if its database update failed.
        if (uploadedKey) {
          try {
            await deleteStorageObject(uploadedKey);
          } catch (cleanupError) {
            console.error(
              `Could not clean up failed PDF upload for report ${report.id}:`,
              cleanupError,
            );
          }
        }
      }
    }

    return NextResponse.json({
      message:
        failedCount === 0
          ? "All learner report PDFs were generated successfully."
          : "PDF generation completed with some failures.",
      summary: {
        total: reports.length,
        generated: generatedCount,
        failed: failedCount,
      },
      failures,
    });
  } catch (error) {
    console.error("Progress report PDF generation error:", error);

    return errorResponse(
      "Unable to generate progress report PDFs.",
      500,
    );
  }
}
