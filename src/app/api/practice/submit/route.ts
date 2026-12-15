
import { NextResponse } from "next/server";
import { db } from "@/prisma/db";

export async function POST(request: Request) {
  let body;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 }
    );
  }

  const { questionIds, answers } = body ?? {};

  if (
    !Array.isArray(questionIds) ||
    questionIds.length === 0 ||
    questionIds.length > 100 ||
    !questionIds.every(
      (id: unknown) => typeof id === "string"
    ) ||
    new Set(questionIds).size !== questionIds.length
  ) {
    return NextResponse.json(
      { error: "Invalid question list." },
      { status: 400 }
    );
  }

  if (
    !answers ||
    typeof answers !== "object" ||
    Array.isArray(answers)
  ) {
    return NextResponse.json(
      { error: "Invalid submitted answers." },
      { status: 400 }
    );
  }

  try {
    const publishedQuestions = await db.orm.public.Question
      .where({ status: "published" })
      .include("options")
      .include("topic")
      .all();

    const questionMap = new Map(
      publishedQuestions.map((question) => [
        question.id,
        question,
      ])
    );

    const questions = questionIds.map(
      (id: string) => questionMap.get(id)
    );

    if (questions.some((question) => !question)) {
      return NextResponse.json(
        { error: "Some quiz questions are unavailable." },
        { status: 400 }
      );
    }

    const validQuestions = questions.filter(
      (question) => question !== undefined
    );

    for (const question of validQuestions) {
      const selectedOptionId = answers[question.id];

      if (
        selectedOptionId !== undefined &&
        selectedOptionId !== null &&
        (
          typeof selectedOptionId !== "string" ||
          !question.options.some(
            (option) => option.id === selectedOptionId
          )
        )
      ) {
        return NextResponse.json(
          { error: "An invalid answer option was submitted." },
          { status: 400 }
        );
      }
    }

    let score = 0;
    let totalMarks = 0;

    const results = validQuestions.map((question) => {
      const correctOption = question.options.find(
        (option) => option.isCorrect
      );

      const selectedOptionId =
        typeof answers[question.id] === "string"
          ? answers[question.id]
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
      totalQuestions: validQuestions.length,
      correctAnswers: results.filter(
        (result) => result.isCorrect
      ).length,
      results,
    });
  } catch (error) {
    console.error("Quiz submission error:", error);

    return NextResponse.json(
      { error: "Unable to mark this quiz. Please try again." },
      { status: 500 }
    );
  }
}
