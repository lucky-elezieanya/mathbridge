
import { NextResponse } from "next/server";
import { getCurrentLearner } from "@/lib/auth";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(
  _request: Request,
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

    const { id } = await params;

    const attempt = await db.orm.public.Attempt
      .where({
        id,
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
        {
          message: "This assessment attempt is no longer active.",
          status: attempt.status,
        },
        { status: 409 },
      );
    }

    // Enforce expiry using the server's clock.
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

    const attemptQuestions = await db.orm.public.AttemptQuestion
      .where({ attemptId: attempt.id })
      .orderBy((question) => question.position.asc())
      .all();

    if (attemptQuestions.length === 0) {
      return NextResponse.json(
        { message: "No questions were found for this attempt." },
        { status: 400 },
      );
    }

    const attemptQuestionIds = attemptQuestions.map(
      (question) => question.id,
    );

    const [options, answers] = await Promise.all([
      db.orm.public.AttemptQuestionOption
        .where((option) =>
          option.attemptQuestionId.in(attemptQuestionIds),
        )
        .orderBy((option) => option.position.asc())
        .all(),

      db.orm.public.AttemptAnswer
        .where((answer) =>
          answer.attemptQuestionId.in(attemptQuestionIds),
        )
        .all(),
    ]);

    const optionsByQuestion = new Map<
      string,
      typeof options
    >();

    for (const option of options) {
      const existing =
        optionsByQuestion.get(option.attemptQuestionId) ?? [];

      existing.push(option);

      optionsByQuestion.set(
        option.attemptQuestionId,
        existing,
      );
    }

    const answersByQuestion = new Map(
      answers.map((answer) => [
        answer.attemptQuestionId,
        answer,
      ]),
    );

    const questions = attemptQuestions.map((question) => {
      const savedAnswer = answersByQuestion.get(question.id);

      return {
        id: question.id,
        position: question.position,
        prompt: question.promptSnapshot,
        marks: Number(question.marksSnapshot),

        options: (
          optionsByQuestion.get(question.id) ?? []
        ).map((option) => ({
          id: option.id,
          label: option.labelSnapshot,
          position: option.position,
        })),

        selectedOptionId:
          savedAnswer?.selectedOptionId ?? null,
      };
    });

    const remainingSeconds = attempt.expiresAt
      ? Math.max(
          0,
          Math.floor(
            (new Date(attempt.expiresAt).getTime() -
              Date.now()) /
              1000,
          ),
        )
      : null;

    return NextResponse.json({
      attempt: {
        id: attempt.id,
        assessmentId: attempt.assessmentId,
        status: attempt.status,
        startedAt: attempt.startedAt,
        expiresAt: attempt.expiresAt,
        remainingSeconds,
        questions,
      },
    });
  } catch (error) {
    console.error("GET learner attempt error:", error);

    return NextResponse.json(
      { message: "Unable to load your assessment attempt." },
      { status: 500 },
    );
  }
}
