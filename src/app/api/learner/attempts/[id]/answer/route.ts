
import { NextResponse } from "next/server";
import { getCurrentLearner } from "@/lib/auth";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type AnswerBody = {
  attemptQuestionId?: string;
  selectedOptionId?: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(
  request: Request,
  { params }: RouteContext,
) {
  try {
    const learner = await getCurrentLearner();

    if (!learner) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    const { id: attemptId } = await params;

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    if (!isRecord(body)) {
      return NextResponse.json(
        { message: "Invalid request body." },
        { status: 400 },
      );
    }

    const data = body as AnswerBody;

    if (
      typeof data.attemptQuestionId !== "string" ||
      !data.attemptQuestionId.trim()
    ) {
      return NextResponse.json(
        { message: "A valid question ID is required." },
        { status: 400 },
      );
    }

    if (
      data.selectedOptionId !== null &&
      (typeof data.selectedOptionId !== "string" ||
        !data.selectedOptionId.trim())
    ) {
      return NextResponse.json(
        { message: "A valid answer option is required." },
        { status: 400 },
      );
    }

    const attempt = await db.orm.public.Attempt
      .where({
        id: attemptId,
        learnerId: learner.id,
      })
      .first();

    if (!attempt) {
      return NextResponse.json(
        { message: "Assessment attempt not found." },
        { status: 404 },
      );
    }

    if (attempt.status !== "in_progress") {
      return NextResponse.json(
        { message: "This assessment attempt is no longer active." },
        { status: 409 },
      );
    }

    if (
      attempt.expiresAt &&
      new Date(attempt.expiresAt).getTime() <= Date.now()
    ) {
      await db.orm.public.Attempt
        .where({ id: attempt.id })
        .update({
          status: "expired",
          submittedAt: new Date(),
        });

      return NextResponse.json(
        {
          message: "Your assessment time has expired.",
          status: "expired",
        },
        { status: 410 },
      );
    }

    const attemptQuestion = await db.orm.public.AttemptQuestion
      .where({
        id: data.attemptQuestionId,
        attemptId: attempt.id,
      })
      .first();

    if (!attemptQuestion) {
      return NextResponse.json(
        {
          message:
            "This question does not belong to your assessment attempt.",
        },
        { status: 400 },
      );
    }

    let selectedOption = null;

    if (data.selectedOptionId !== null) {
      selectedOption =
        await db.orm.public.AttemptQuestionOption
          .where({
            id: data.selectedOptionId,
            attemptQuestionId: attemptQuestion.id,
          })
          .first();

      if (!selectedOption) {
        return NextResponse.json(
          {
            message:
              "The selected answer does not belong to this question.",
          },
          { status: 400 },
        );
      }
    }

    const existingAnswer = await db.orm.public.AttemptAnswer
      .where({
        attemptQuestionId: attemptQuestion.id,
      })
      .first();

    const answeredAt = selectedOption ? new Date() : null;

    if (existingAnswer) {
      await db.orm.public.AttemptAnswer
        .where({
          id: existingAnswer.id,
        })
        .update({
          selectedOptionId: selectedOption?.id ?? null,
          isCorrect: null,
          awardedMarks: null,
          answeredAt,
        });
    } else if (selectedOption) {
      await db.orm.public.AttemptAnswer.create({
        attemptQuestionId: attemptQuestion.id,
        selectedOptionId: selectedOption.id,
        isCorrect: null,
        awardedMarks: null,
        answeredAt,
      });
    }

    return NextResponse.json({
      message: selectedOption
        ? "Answer saved successfully."
        : "Answer cleared successfully.",
      answer: {
        attemptQuestionId: attemptQuestion.id,
        selectedOptionId: selectedOption?.id ?? null,
        answeredAt,
      },
    });
  } catch (error) {
    console.error("Save learner answer error:", error);

    return NextResponse.json(
      { message: "Unable to save your answer." },
      { status: 500 },
    );
  }
}
