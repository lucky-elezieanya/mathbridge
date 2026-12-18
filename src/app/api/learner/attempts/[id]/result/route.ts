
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

    const assessment = await db.orm.public.Assessment
      .where({ id: attempt.assessmentId })
      .first();

    if (!assessment) {
      return NextResponse.json(
        { message: "Assessment not found." },
        { status: 404 },
      );
    }

    const now = new Date();

    const expiredByClock =
      attempt.expiresAt !== null &&
      new Date(attempt.expiresAt).getTime() <= now.getTime();

    if (
      attempt.status === "in_progress" &&
      !expiredByClock
    ) {
      return NextResponse.json(
        {
          message:
            "You must submit your assessment before viewing your results.",
        },
        { status: 409 },
      );
    }

    if (
      attempt.status !== "submitted" &&
      attempt.status !== "expired" &&
      !expiredByClock
    ) {
      return NextResponse.json(
        {
          message: "Results are not available for this attempt.",
          status: attempt.status,
        },
        { status: 409 },
      );
    }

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
        .orderBy((option) => option.position.asc())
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

    // Recover grading for expired attempts that were marked
    // expired before the submission endpoint could grade them.
    const needsGrading =
      attempt.totalMarks === null &&
      (attempt.status === "expired" || expiredByClock);

    let totalMarks = Number(attempt.totalMarks ?? 0);
    let score = Number(attempt.score ?? 0);
    let percentage = Number(attempt.percentage ?? 0);

    if (needsGrading) {
      totalMarks = 0;
      score = 0;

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

        if (!answer?.selectedOptionId) continue;

        const questionOptions =
          optionsByQuestion.get(question.id) ?? [];

        const selectedOption = questionOptions.find(
          (option) => option.id === answer.selectedOptionId,
        );

        if (!selectedOption) continue;

        const isCorrect = selectedOption.isCorrectSnapshot;
        const awardedMarks = isCorrect ? marks : 0;

        score += awardedMarks;

        answerUpdates.push({
          id: answer.id,
          isCorrect,
          awardedMarks: String(awardedMarks),
        });
      }

      percentage =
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
          .where({ id: attempt.id })
          .update({
            status: "expired",
            submittedAt: attempt.submittedAt ?? now,
            totalMarks: String(totalMarks),
            score: String(score),
            percentage: String(percentage),
            timeSpentSeconds,
          });
      });
    }

    const showSolutions =
      assessment.showSolutionsAfterSubmission;

    const questions = showSolutions
      ? attemptQuestions.map((question) => {
          const questionOptions =
            optionsByQuestion.get(question.id) ?? [];

          const answer = answersByQuestion.get(question.id);

          return {
            id: question.id,
            position: question.position,
            prompt: question.promptSnapshot,
            explanation: question.explanationSnapshot,
            marks: Number(question.marksSnapshot),
            selectedOptionId:
              answer?.selectedOptionId ?? null,
            isCorrect: answer?.isCorrect ?? null,
            awardedMarks:
              answer?.awardedMarks === null ||
              answer?.awardedMarks === undefined
                ? 0
                : Number(answer.awardedMarks),
            options: questionOptions.map((option) => ({
              id: option.id,
              label: option.labelSnapshot,
              position: option.position,
              isCorrect: option.isCorrectSnapshot,
            })),
          };
        })
      : [];

    return NextResponse.json({
      result: {
        attemptId: attempt.id,
        assessmentId: attempt.assessmentId,
        assessmentTitle: assessment.title,
        status: needsGrading ? "expired" : attempt.status,
        startedAt: attempt.startedAt,
        submittedAt: needsGrading
          ? attempt.submittedAt ?? now
          : attempt.submittedAt,
        totalMarks,
        score,
        percentage,
        timeSpentSeconds:
          needsGrading
            ? Math.max(
                0,
                Math.floor(
                  (Math.min(
                    now.getTime(),
                    attempt.expiresAt
                      ? new Date(attempt.expiresAt).getTime()
                      : now.getTime(),
                  ) -
                    new Date(attempt.startedAt).getTime()) /
                    1000,
                ),
              )
            : attempt.timeSpentSeconds,
        showSolutions,
        questions,
      },
    });
  } catch (error) {
    console.error("GET assessment result error:", error);

    return NextResponse.json(
      { message: "Unable to load assessment results." },
      { status: 500 },
    );
  }
}
