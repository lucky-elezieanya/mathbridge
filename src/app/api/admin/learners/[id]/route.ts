
import { NextResponse } from "next/server";

import { getCurrentAdmin } from "@/lib/auth";
import {
  deleteStorageObject,
  getStorageBucketName,
} from "@/lib/storage/neon-storage";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function DELETE(
  _request: Request,
  context: RouteContext,
) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    const { id } = await context.params;

    if (!id) {
      return NextResponse.json(
        { message: "Invalid learner ID." },
        { status: 400 },
      );
    }

    // Remove restrictive learner references and collect report files
    // before deleting the user. Everything in this block is atomic.
    const result = await db.transaction(async (tx) => {
      const learner = await tx.orm.public.User
        .where({
          id,
          role: "learner",
        })
        .select("id", "fullName", "email")
        .first();

      if (!learner) {
        return null;
      }

      const reports = await tx.orm.public.ProgressReport
        .where({ learnerId: id })
        .select("storageBucket", "storageKey")
        .all();

      // Attempt children cascade from Attempt.
      await tx.orm.public.Attempt
        .where({ learnerId: id })
        .delete();

      // Deliveries and delivery events cascade from ProgressReport.
      await tx.orm.public.ProgressReport
        .where({ learnerId: id })
        .delete();

      // The remaining learner-owned records, including the profile,
      // enrolments, membership records and their events, are removed
      // through the User relations configured with onDelete: Cascade.
      await tx.orm.public.User
        .where({ id, role: "learner" })
        .delete();

      return {
        learner,
        reports,
      };
    });

    if (!result) {
      return NextResponse.json(
        { message: "Learner not found." },
        { status: 404 },
      );
    }

    // Database deletion has succeeded. Clean up only report objects
    // belonging to the configured storage bucket.
    let storageCleanupPending = 0;

    try {
      const bucketName = getStorageBucketName();

      const reportKeys = [
        ...new Set(
          result.reports
            .filter(
              (report) =>
                report.storageBucket === bucketName &&
                report.storageKey,
            )
            .map((report) => report.storageKey as string),
        ),
      ];

      const cleanupResults = await Promise.allSettled(
        reportKeys.map((key) => deleteStorageObject(key)),
      );

      storageCleanupPending = cleanupResults.filter(
        (item) => item.status === "rejected",
      ).length;

      if (storageCleanupPending > 0) {
        console.error(
          "Some learner report files could not be deleted:",
          cleanupResults.filter(
            (item) => item.status === "rejected",
          ),
        );
      }
    } catch (storageError) {
      storageCleanupPending = result.reports.filter(
        (report) =>
          report.storageKey &&
          report.storageBucket,
      ).length;

      console.error(
        "Learner report storage cleanup failed:",
        storageError,
      );
    }

    return NextResponse.json({
      message: storageCleanupPending
        ? "Learner deleted, but some report files could not be removed from storage."
        : "Learner and related records deleted successfully.",
      learner: {
        id: result.learner.id,
        fullName: result.learner.fullName,
        email: result.learner.email,
      },
      storageCleanupPending,
    });
  } catch (error) {
    console.error("Admin learner deletion error:", error);

    return NextResponse.json(
      {
        message:
          "Unable to delete learner. Please try again.",
      },
      { status: 500 },
    );
  }
}
