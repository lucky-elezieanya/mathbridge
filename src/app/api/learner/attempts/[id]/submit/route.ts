
import { NextResponse } from "next/server";
import { getCurrentLearner } from "@/lib/auth";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function POST(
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

    const { id: attemptId } = await params;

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
        {
          message: "This assessment attempt has already ended.",
          status: attempt.status,
        },
        { status: 409 },
      );
    }

    const now = new Date();

    const hasExpired =
      attempt.expiresAt !== null &&
      new Date(attempt.expiresAt).getTime() <= now.getTime();

    const attemptQuestions =
      await db.orm.public.AttemptQuestion
        .where({ attemptId: attempt.id })
        .orderBy((question) => question.position.asc())
        .all();

    if (attemptQuestions.length === 0) {
      return NextResponse.json(
        { message: "No questions were found for this attempt." },
        { status: 400 },
      );
    }

    const questionIds = attemptQuestions.map(
      (question) => question.id,
    );

    const [options, answers] = await Promise.all([
      db.orm.public.AttemptQuestionOption
        .where((option) =>
          option.attemptQuestionId.in(questionIds),
        )
        .all(),

      db.orm.public.AttemptAnswer
        .where((answer) =>
          answer.attemptQuestionId.in(questionIds),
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

    let totalMarks = 0;
    let score = 0;

    const answerUpdates: {
      id: string;
      isCorrect: boolean;
      awardedMarks: string;
    }[] = [];

    for (const question of attemptQuestions) {
      const marks = Number(question.marksSnapshot);

      if (!Number.isFinite(marks) || marks < 0) {
        throw new Error("INVALID_QUESTION_MARKS");
      }

      totalMarks += marks;

      const answer = answersByQuestion.get(question.id);

      if (!answer?.selectedOptionId) {
        continue;
      }

      const questionOptions =
        optionsByQuestion.get(question.id) ?? [];

      const selectedOption = questionOptions.find(
        (option) => option.id === answer.selectedOptionId,
      );

      if (!selectedOption) {
        continue;
      }

      const isCorrect = selectedOption.isCorrectSnapshot;
      const awardedMarks = isCorrect ? marks : 0;

      score += awardedMarks;

      answerUpdates.push({
        id: answer.id,
        isCorrect,
        awardedMarks: String(awardedMarks),
      });
    }

    const percentage =
      totalMarks > 0
        ? Number(((score / totalMarks) * 100).toFixed(2))
        : 0;

    const elapsedSeconds = Math.max(
      0,
      Math.floor(
        (now.getTime() -
          new Date(attempt.startedAt).getTime()) /
          1000,
      ),
    );

    const timeSpentSeconds = attempt.expiresAt
      ? Math.min(
          elapsedSeconds,
          Math.max(
            0,
            Math.floor(
              (new Date(attempt.expiresAt).getTime() -
                new Date(attempt.startedAt).getTime()) /
                1000,
            ),
          ),
        )
      : elapsedSeconds;

    const assessment = await db.orm.public.Assessment
      .where({ id: attempt.assessmentId })
      .first();

    if (!assessment) {
      return NextResponse.json(
        { message: "Assessment not found." },
        { status: 404 },
      );
    }

    await db.transaction(async (tx) => {
      for (const update of answerUpdates) {
        await tx.orm.public.AttemptAnswer
          .where({ id: update.id })
          .update({
            isCorrect: update.isCorrect,
            awardedMarks: update.awardedMarks,
          });
      }

      await tx.orm.public.Attempt
        .where({
          id: attempt.id,
          learnerId: learner.id,
          status: "in_progress",
        })
        .update({
          status: hasExpired ? "expired" : "submitted",
          submittedAt: now,
          totalMarks: String(totalMarks),
          score: String(score),
          percentage: String(percentage),
          timeSpentSeconds,
        });
    });

    return NextResponse.json({
      message: hasExpired
        ? "Your assessment time expired. Your answers have been submitted."
        : "Assessment submitted successfully.",
      result: {
        attemptId: attempt.id,
        status: hasExpired ? "expired" : "submitted",
        totalMarks,
        score,
        percentage,
        timeSpentSeconds,
        showSolutions:
          assessment.showSolutionsAfterSubmission,
      },
    });
  } catch (error) {
    console.error("Submit assessment attempt error:", error);

    return NextResponse.json(
      { message: "Unable to submit your assessment." },
      { status: 500 },
    );
  }
}
