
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

export async function GET(
  _request: Request,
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

    const assessment = await db.orm.public.Assessment
      .where({ id })
      .first();

    if (!assessment) {
      return NextResponse.json(
        { message: "Assessment not found." },
        { status: 404 },
      );
    }

    const configuredTopics = await db.orm.public.AssessmentTopic
      .where({ assessmentId: id })
      .all();

    const topicIds = configuredTopics.map((item) => item.topicId);

    const assessmentQuestions = await db.orm.public.AssessmentQuestion
      .where({ assessmentId: id })
      .orderBy((item) => item.position.asc())
      .all();

    const selectedQuestionIds = assessmentQuestions.map(
      (item) => item.questionId,
    );

    const availableQuestions = topicIds.length > 0
      ? await db.orm.public.Question
          .where({ status: "published" })
          .where((question) => question.topicId.in(topicIds))
          .include("topic")
          .all()
      : [];

    return NextResponse.json({
      selectionMode: assessment.selectionMode,
      topics: configuredTopics.length,
      selectedQuestionIds,
      questions: availableQuestions.map((question) => ({
        id: question.id,
        prompt: question.prompt,
        difficulty: question.difficulty,
        marks: Number(question.marks),
        topicId: question.topicId,
        topicName: question.topic?.name ?? "Untitled topic",
      })),
      selectedCount: selectedQuestionIds.length,
      availableCount: availableQuestions.length,
    });
  } catch (error) {
    console.error("GET assessment questions error:", error);

    return NextResponse.json(
      { message: "Unable to load assessment questions." },
      { status: 500 },
    );
  }
}

export async function PUT(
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

    const assessment = await db.orm.public.Assessment
      .where({ id })
      .first();

    if (!assessment) {
      return NextResponse.json(
        { message: "Assessment not found." },
        { status: 404 },
      );
    }

    if (assessment.selectionMode !== "fixed") {
      return NextResponse.json(
        {
          message:
            "Fixed question selection is only available for fixed assessments.",
        },
        { status: 400 },
      );
    }

    const body: unknown = await request.json();

    if (!isRecord(body) || !Array.isArray(body.questionIds)) {
      return NextResponse.json(
        { message: "Invalid question selection." },
        { status: 400 },
      );
    }

    if (body.questionIds.length > 100) {
      return NextResponse.json(
        { message: "An assessment cannot contain more than 100 questions." },
        { status: 400 },
      );
    }

    const questionIds = body.questionIds;

    if (
      questionIds.some(
        (questionId) =>
          typeof questionId !== "string" || !questionId.trim(),
      )
    ) {
      return NextResponse.json(
        { message: "Every question must have a valid ID." },
        { status: 400 },
      );
    }

    const validQuestionIds = questionIds as string[];

    if (new Set(validQuestionIds).size !== validQuestionIds.length) {
      return NextResponse.json(
        { message: "Duplicate questions are not allowed." },
        { status: 400 },
      );
    }

    if (validQuestionIds.length > 0) {
      const configuredTopics = await db.orm.public.AssessmentTopic
        .where({ assessmentId: id })
        .all();

      const topicIds = configuredTopics.map((item) => item.topicId);

      if (topicIds.length === 0) {
        return NextResponse.json(
          {
            message:
              "Configure at least one assessment topic before selecting questions.",
          },
          { status: 400 },
        );
      }

      const eligibleQuestions = await db.orm.public.Question
        .where({ status: "published" })
        .where((question) => question.id.in(validQuestionIds))
        .where((question) => question.topicId.in(topicIds))
        .all();

      const eligibleQuestionIds = new Set(
        eligibleQuestions.map((question) => question.id),
      );

      const invalidQuestion = validQuestionIds.find(
        (questionId) => !eligibleQuestionIds.has(questionId),
      );

      if (invalidQuestion) {
        return NextResponse.json(
          {
            message:
              "One or more selected questions are unpublished or do not belong to the assessment's configured topics.",
          },
          { status: 400 },
        );
      }
    }

    await db.transaction(async (tx) => {
      await tx.orm.public.AssessmentQuestion
        .where({ assessmentId: id })
        .delete();

      if (validQuestionIds.length > 0) {
        await tx.orm.public.AssessmentQuestion.createAll(
          validQuestionIds.map((questionId, index) => ({
            assessmentId: id,
            questionId,
            position: index + 1,
          })),
        );
      }
    });

    return NextResponse.json({
      message: "Assessment questions saved successfully.",
      selectedCount: validQuestionIds.length,
      questionIds: validQuestionIds,
    });
  } catch (error) {
    console.error("PUT assessment questions error:", error);

    return NextResponse.json(
      { message: "Unable to save assessment questions." },
      { status: 500 },
    );
  }
}
