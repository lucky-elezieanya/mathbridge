
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";
import {
  getProgressReportPeriod,
  membershipOverlapsPeriod,
} from "@/lib/progress-reports/period";
import {
  calculateProgressReport,
  type ReportAttempt,
  type ReportClass,
  type ReportLearner,
} from "@/lib/progress-reports/calculation";

type GenerateRequest = {
  teachingClassId: string;
  periodType: "weekly" | "monthly";
  date: string;
};

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function errorResponse(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

export async function POST(request: NextRequest) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return errorResponse("Unauthorized.", 401);
    }

    const origin = request.headers.get("origin");

    if (origin && origin !== new URL(request.url).origin) {
      return errorResponse("Invalid request origin.", 403);
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return errorResponse("Invalid request body.", 400);
    }

    if (!isRecord(body)) {
      return errorResponse("Invalid request body.", 400);
    }

    const teachingClassId = body.teachingClassId;
    const periodType = body.periodType;
    const date = body.date;

    if (
      typeof teachingClassId !== "string" ||
      !teachingClassId.trim()
    ) {
      return errorResponse("A teaching class is required.", 400);
    }

    if (periodType !== "weekly" && periodType !== "monthly") {
      return errorResponse("Invalid reporting period type.", 400);
    }

    if (typeof date !== "string") {
      return errorResponse("A reporting date is required.", 400);
    }

    let period;

    try {
      period = getProgressReportPeriod(periodType, date);
    } catch (error) {
      return errorResponse(
        error instanceof Error
          ? error.message
          : "Invalid reporting period.",
        400,
      );
    }

    // Load the class and its academic context.
    const teachingClass = await db.orm.public.TeachingClass
      .include("programme", (programme) =>
        programme
          .include("subject")
          .select("id", "name", "subjectId"),
      )
      .include("classLevel", (classLevel) =>
        classLevel.select("id", "name"),
      )
      .where({ id: teachingClassId })
      .first();

    if (!teachingClass) {
      return errorResponse("Teaching class not found.", 404);
    }

    const reportClass: ReportClass = {
      id: teachingClass.id,
      name: teachingClass.name,
      programmeName: teachingClass.programme.name,
      classLevelName: teachingClass.classLevel.name,
      subjectName: teachingClass.programme.subject.name,
    };

    const classLevelId = teachingClass.classLevelId;
    const subjectId = teachingClass.programme.subjectId;

    // Load memberships that started before the reporting period ends.
    // Memberships ending before or exactly at periodStart are excluded
    // using the overlap helper.
    const memberships = await db.orm.public.ClassMembership
      .include("learner", (learner) =>
        learner
          .include("learnerProfile")
          .select("id", "fullName", "email"),
      )
      .where({ classId: teachingClassId })
      .where((membership) =>
        membership.joinedAt.lt(period.periodEnd),
      )
      .all();

    const eligibleMemberships = memberships.filter((membership) =>
      membershipOverlapsPeriod(
        membership.joinedAt,
        membership.leftAt,
        period.periodStart,
        period.periodEnd,
      ),
    );

    const learners: ReportLearner[] = eligibleMemberships.map(
      (membership) => ({
        id: membership.learner.id,
        fullName: membership.learner.fullName,
        email: membership.learner.email,
        guardianName:
          membership.learner.learnerProfile?.guardianName ?? null,
        guardianEmail:
          membership.learner.learnerProfile?.guardianEmail ?? null,
      }),
    );

    const learnerIds = learners.map((learner) => learner.id);

    // Assessments are matched to the teaching class's academic level
    // and programme subject. Their current publication status is not
    // used because historical attempts may belong to archived assessments.
    const assessments = await db.orm.public.Assessment
      .select("id")
      .where({ classLevelId, subjectId })
      .all();

    const assessmentIds = assessments.map((assessment) => assessment.id);

    const attempts: ReportAttempt[] =
      learnerIds.length > 0 && assessmentIds.length > 0
        ? await db.orm.public.Attempt
            .include("assessment", (assessment) =>
              assessment.select("id", "title", "mode"),
            )
            .include("questions", (questions) =>
              questions
                .include("answer")
                .select(
                  "id",
                  "marksSnapshot",
                  "topicIdSnapshot",
                  "topicNameSnapshot",
                ),
            )
            .where((attempt) =>
              attempt.learnerId.in(learnerIds),
            )
            .where((attempt) =>
              attempt.assessmentId.in(assessmentIds),
            )
            .where((attempt) =>
              attempt.status.in(["submitted", "expired"]),
            )
            .where((attempt) =>
              attempt.submittedAt.gte(period.periodStart),
            )
            .where((attempt) =>
              attempt.submittedAt.lt(period.periodEnd),
            )
            .where((attempt) =>
              attempt.totalMarks.isNotNull(),
            )
            .where((attempt) =>
              attempt.score.isNotNull(),
            )
            .where((attempt) =>
              attempt.percentage.isNotNull(),
            )
            .all() as ReportAttempt[]
        : [];

    // Group attempts once rather than repeatedly scanning the full list
    // for every learner.
    const attemptsByLearner = new Map<string, ReportAttempt[]>();

    for (const attempt of attempts) {
      const learnerAttempts =
        attemptsByLearner.get(attempt.learnerId) ?? [];

      learnerAttempts.push(attempt);
      attemptsByLearner.set(attempt.learnerId, learnerAttempts);
    }

    const generatedAt = new Date();

    const reportEntries = learners.map((learner) => {
      const learnerAttempts =
        attemptsByLearner.get(learner.id) ?? [];

      const reportData = calculateProgressReport({
        learner,
        teachingClass: reportClass,
        period: {
          type: period.periodType,
          start: period.startDate,
          end: period.endDate,
        },
        attempts: learnerAttempts,
        generatedAt,
      });

      return {
        learnerId: learner.id,
        status:
          learnerAttempts.length > 0
            ? "generated" as const
            : "no_activity" as const,
        reportData,
      };
    });

    const noActivityCount = reportEntries.filter(
      (report) => report.status === "no_activity",
    ).length;

    // Create a new immutable batch version and all its reports
    // in one transaction.
    const result = await db.transaction(async (tx) => {
      const latestBatch = await tx.orm.public.ProgressReportBatch
        .where({
          teachingClassId,
          periodType,
          periodStart: period.periodStart,
          periodEnd: period.periodEnd,
        })
        .orderBy((batch) => batch.version.desc())
        .first();

      const version = (latestBatch?.version ?? 0) + 1;

      const batch = await tx.orm.public.ProgressReportBatch.create({
        teachingClassId,
        periodType,
        periodStart: period.periodStart,
        periodEnd: period.periodEnd,
        version,
        status: "generated",
        learnerCount: learners.length,
        generatedReportCount: reportEntries.length,
        noActivityCount,
        generatedById: admin.id,
        generatedAt,
      });

      if (reportEntries.length > 0) {
        await tx.orm.public.ProgressReport.createAll(
          reportEntries.map((report) => ({
            batchId: batch.id,
            learnerId: report.learnerId,
            status: report.status,
            reportData: report.reportData,
            generatedAt,
          })),
        );
      }

      return {
        batchId: batch.id,
        version,
        learnerCount: learners.length,
        generatedReportCount: reportEntries.length,
        noActivityCount,
        period: {
          type: period.periodType,
          start: period.startDate,
          end: period.endDate,
        },
      };
    });

    return NextResponse.json(
      {
        message: "Progress reports generated successfully.",
        batch: result,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Progress report generation error:", error);

    return errorResponse(
      "Unable to generate progress reports.",
      500,
    );
  }
}
