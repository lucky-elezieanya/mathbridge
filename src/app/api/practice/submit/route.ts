import { connection, NextResponse } from "next/server";
import { getCurrentLearner } from "@/lib/auth";
import { db } from "@/prisma/db";

export async function POST(request: Request) {
  await connection();

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 },
    );
  }

  const { questionIds, answers, classLevelId } =
    (body ?? {}) as {
      questionIds?: unknown;
      answers?: unknown;
      classLevelId?: unknown;
    };

  if (
    !Array.isArray(questionIds) ||
    questionIds.length === 0 ||
    questionIds.length > 100 ||
    !questionIds.every(
      (id) => typeof id === "string" && id.trim().length > 0,
    ) ||
    new Set(questionIds).size !== questionIds.length
  ) {
    return NextResponse.json(
      { error: "Invalid question list." },
      { status: 400 },
    );
  }

  if (
    !answers ||
    typeof answers !== "object" ||
    Array.isArray(answers)
  ) {
    return NextResponse.json(
      { error: "Invalid submitted answers." },
      { status: 400 },
    );
  }

  const ids = questionIds as string[];
  const submittedAnswers = answers as Record<string, unknown>;

  if (
    Object.keys(submittedAnswers).some(
      (id) => !ids.includes(id),
    )
  ) {
    return NextResponse.json(
      { error: "Answers contain unknown questions." },
      { status: 400 },
    );
  }

  try {
    // Signed-in learners must use their assigned class.
    const learner = await getCurrentLearner();

    let effectiveClassLevelId: string;

    if (learner) {
      if (!learner.currentClassLevelId) {
        return NextResponse.json(
          { error: "Your account has no assigned class." },
          { status: 403 },
        );
      }

      effectiveClassLevelId = learner.currentClassLevelId;
    } else {
      // Public visitors must identify the class selected
      // when starting their public practice quiz.
      if (
        typeof classLevelId !== "string" ||
        !classLevelId.trim()
      ) {
        return NextResponse.json(
          { error: "A valid class level is required." },
          { status: 400 },
        );
      }

      effectiveClassLevelId = classLevelId.trim();
    }

    // Only mark published questions mapped to the effective class.
    const publishedQuestions = await db.orm.public.Question
      .where((question) => question.id.in(ids))
      .where({ status: "published" })
      .where((question) =>
        question.curriculumLinks.some((link) =>
          link.curriculumTopic.some((curriculumTopic) =>
            curriculumTopic.curriculum.some({
              classLevelId: effectiveClassLevelId,
            }),
          ),
        ),
      )
      .include("options")
      .include("topic")
      .all();

    if (publishedQuestions.length !== ids.length) {
      return NextResponse.json(
        { error: "Some quiz questions are unavailable." },
        { status: 400 },
      );
    }

    const questionMap = new Map(
      publishedQuestions.map((question) => [
        question.id,
        question,
      ]),
    );

    // Preserve the question order supplied by the quiz.
    const questions = ids.map((id) => questionMap.get(id)!);

    // Validate submitted option IDs against their respective questions.
    for (const question of questions) {
      const selectedOptionId = submittedAnswers[question.id];

      if (
        selectedOptionId !== undefined &&
        selectedOptionId !== null &&
        (
          typeof selectedOptionId !== "string" ||
          !question.options.some(
            (option) => option.id === selectedOptionId,
          )
        )
      ) {
        return NextResponse.json(
          { error: "An invalid answer option was submitted." },
          { status: 400 },
        );
      }
    }

    let score = 0;
    let totalMarks = 0;

    const results = questions.map((question) => {
      const correctOption = question.options.find(
        (option) => option.isCorrect,
      );

      const selectedOptionId =
        typeof submittedAnswers[question.id] === "string"
          ? submittedAnswers[question.id] as string
          : null;

      const isCorrect =
        !!correctOption &&
        selectedOptionId === correctOption.id;

      const marks = Number(question.marks);

      totalMarks += marks;

      if (isCorrect) {
        score += marks;
      }

      return {
        questionId: question.id,
        prompt: question.prompt,
        topic: question.topic.name,
        marks,
        explanation: question.explanation,
        selectedOptionId,
        correctOptionId: correctOption?.id ?? null,
        correctOptionLabel: correctOption?.label ?? null,
        isCorrect,
      };
    });

    const percentage =
      totalMarks > 0
        ? Math.round((score / totalMarks) * 100)
        : 0;

    return NextResponse.json({
      score,
      totalMarks,
      percentage,
      totalQuestions: questions.length,
      correctAnswers: results.filter(
        (result) => result.isCorrect,
      ).length,
      results,
    });
  } catch (error) {
    console.error("Quiz submission error:", error);

    return NextResponse.json(
      { error: "Unable to mark this quiz. Please try again." },
      { status: 500 },
    );
  }
}