
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
  _request: NextRequest,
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

    const question = await db.orm.public.Question
      .where({ id })
      .include("options")
      .include("curriculumLinks")
      .include("topic")
      .first();

    if (!question) {
      return NextResponse.json(
        { message: "Question not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      question: {
        id: question.id,
        prompt: question.prompt,
        explanation: question.explanation,
        difficulty: question.difficulty,
        status: question.status,
        marks: Number(question.marks),
        topicId: question.topicId,
        topicName: question.topic.name,
        sourceLabel: question.sourceLabel,
        sourceYear: question.sourceYear,
        sourceReference: question.sourceReference,

        options: question.options
          .sort((a, b) => a.position - b.position)
          .map((option) => ({
            id: option.id,
            label: option.label,
            position: option.position,
            isCorrect: option.isCorrect,
          })),

        curriculumTopicIds: question.curriculumLinks.map(
          (link) => link.curriculumTopicId,
        ),
      },
    });
  } catch (error) {
    console.error("Admin question retrieval error:", error);

    return NextResponse.json(
      { message: "Unable to retrieve question." },
      { status: 500 },
    );
  }
}
