
import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(
  request: Request,
  { params }: RouteContext,
) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    const { id } = await params;
    const body: unknown = await request.json();

    if (!isRecord(body) || typeof body.action !== "string") {
      return NextResponse.json(
        { message: "Invalid publishing action." },
        { status: 400 },
      );
    }

    const action = body.action;

    if (
      action !== "check" &&
      action !== "publish" &&
      action !== "unpublish" &&
      action !== "archive"
    ) {
      return NextResponse.json(
        { message: "Invalid publishing action." },
        { status: 400 },
      );
    }

    const assessment = await db.orm.public.Assessment
      .where({ id })
      .first();

    if (!assessment) {
      return NextResponse.json(
        { message: "Assessment not found." },
        { status: 404 },
      );
    }

    // Archive an assessment.
    if (action === "archive") {
      await db.orm.public.Assessment
        .where({ id })
        .update({ status: "archived" });

      return NextResponse.json({
        message: "Assessment archived successfully.",
        status: "archived",
      });
    }

    // Return a published assessment to draft.
    if (action === "unpublish") {
      if (assessment.status !== "published") {
        return NextResponse.json(
          {
            message: "Only published assessments can be unpublished.",
          },
          { status: 400 },
        );
      }

      await db.orm.public.Assessment
        .where({ id })
        .update({ status: "draft" });

      return NextResponse.json({
        message: "Assessment unpublished successfully. It is now a draft.",
        status: "draft",
      });
    }

    // Validate assessment readiness.
    const issues: string[] = [];

    if (!assessment.title.trim()) {
      issues.push("Assessment title is required.");
    }

    if (!assessment.classLevelId) {
      issues.push("A class level must be selected.");
    }

    if (!assessment.subjectId) {
      issues.push("A subject must be selected.");
    }

    if (assessment.selectionMode === "fixed") {
      const assessmentQuestions = await db.orm.public.AssessmentQuestion
        .where({ assessmentId: id })
        .all();

      if (assessmentQuestions.length === 0) {
        issues.push("Select at least one question for this assessment.");
      } else {
        const questionIds = assessmentQuestions.map(
          (item) => item.questionId,
        );

        const publishedQuestions = await db.orm.public.Question
          .where({ status: "published" })
          .where((question) => question.id.in(questionIds))
          .all();

        if (publishedQuestions.length !== questionIds.length) {
          issues.push(
            "Some selected questions are no longer published. Review the Questions tab.",
          );
        }
      }
    } else {
      const configuredTopics = await db.orm.public.AssessmentTopic
        .where({ assessmentId: id })
        .all();

      if (configuredTopics.length === 0) {
        issues.push("Configure at least one topic for random selection.");
      }

      if (
        assessment.questionCount === null ||
        assessment.questionCount < 1 ||
        assessment.questionCount > 100
      ) {
        issues.push(
          "Set a valid random question count between 1 and 100 in Settings.",
        );
      }

      if (configuredTopics.length > 0) {
        const topicIds = configuredTopics.map((item) => item.topicId);

        const availableQuestions = await db.orm.public.Question
          .where({ status: "published" })
          .where((question) => question.topicId.in(topicIds))
          .all();

        if (
          assessment.questionCount !== null &&
          availableQuestions.length < assessment.questionCount
        ) {
          issues.push(
            `Only ${availableQuestions.length} published questions are available across the configured topics, but ${assessment.questionCount} are required.`,
          );
        }
      }
    }

    if (issues.length > 0) {
      return NextResponse.json(
        {
          message: "Assessment is not ready to be published.",
          issues,
        },
        { status: 400 },
      );
    }

    // Readiness checks must never change assessment status.
    if (action === "check") {
      return NextResponse.json({
        message: "Assessment passed all publishing checks.",
        ready: true,
        status: assessment.status,
      });
    }

    // Publish only after an explicit publish action.
    await db.orm.public.Assessment
      .where({ id })
      .update({ status: "published" });

    return NextResponse.json({
      message: "Assessment published successfully.",
      status: "published",
    });
  } catch (error) {
    console.error("POST assessment publishing error:", error);

    return NextResponse.json(
      { message: "Unable to update assessment publishing status." },
      { status: 500 },
    );
  }
}
