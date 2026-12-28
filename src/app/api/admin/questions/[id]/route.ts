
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
      .include("options", (options) =>
        options.include("media", (media) =>
          media.include("mediaAsset", (asset) =>
            asset.select(
              "id",
              "originalFileName",
              "mimeType",
              "fileSizeBytes",
              "width",
              "height",
            ),
          ),
        ),
      )
      .include("media", (media) =>
        media.include("mediaAsset", (asset) =>
          asset.select(
            "id",
            "originalFileName",
            "mimeType",
            "fileSizeBytes",
            "width",
            "height",
          ),
        ),
      )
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

        media: question.media
          .sort((a, b) => a.position - b.position)
          .map((item) => ({
            id: item.id,
            mediaAssetId: item.mediaAssetId,
            position: item.position,
            altText: item.altText,
            caption: item.caption,
            originalFileName: item.mediaAsset?.originalFileName,
            mimeType: item.mediaAsset?.mimeType,
            fileSizeBytes: item.mediaAsset?.fileSizeBytes,
            width: item.mediaAsset?.width,
            height: item.mediaAsset?.height,
          })),

        options: question.options
          .sort((a, b) => a.position - b.position)
          .map((option) => ({
            id: option.id,
            label: option.label,
            position: option.position,
            isCorrect: option.isCorrect,

            media: option.media
              .sort((a, b) => a.position - b.position)
              .map((item) => ({
                id: item.id,
                mediaAssetId: item.mediaAssetId,
                position: item.position,
                altText: item.altText,
                caption: item.caption,
                originalFileName: item.mediaAsset?.originalFileName,
                mimeType: item.mediaAsset?.mimeType,
                fileSizeBytes: item.mediaAsset?.fileSizeBytes,
                width: item.mediaAsset?.width,
                height: item.mediaAsset?.height,
              })),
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

type UpdateQuestionBody = {
  prompt?: unknown;
  explanation?: unknown;
  topicId?: unknown;
  difficulty?: unknown;
  marks?: unknown;
  sourceLabel?: unknown;
  sourceYear?: unknown;
  sourceReference?: unknown;
  options?: unknown;
  curriculumTopicIds?: unknown;
};

type EditableOption = {
  id: string;
  label: string;
  isCorrect: boolean;
  position: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function PUT(
  request: NextRequest,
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

    const origin = request.headers.get("origin");

    if (origin && origin !== new URL(request.url).origin) {
      return NextResponse.json(
        { message: "Invalid request origin." },
        { status: 403 },
      );
    }

    const { id } = await context.params;
    const body: unknown = await request.json();

    if (!isRecord(body)) {
      return NextResponse.json(
        { message: "Invalid question data." },
        { status: 400 },
      );
    }

    const data = body as UpdateQuestionBody;

    if (typeof data.prompt !== "string" || !data.prompt.trim()) {
      return NextResponse.json(
        { message: "Question prompt is required." },
        { status: 400 },
      );
    }

    const prompt = data.prompt.trim();

    if (typeof data.topicId !== "string" || !data.topicId.trim()) {
      return NextResponse.json(
        { message: "Select a question topic." },
        { status: 400 },
      );
    }

    const difficulties = ["beginner", "intermediate", "advanced"];

    if (
      typeof data.difficulty !== "string" ||
      !difficulties.includes(data.difficulty)
    ) {
      return NextResponse.json(
        { message: "Select a valid difficulty." },
        { status: 400 },
      );
    }

    if (
      typeof data.marks !== "number" ||
      !Number.isFinite(data.marks) ||
      data.marks <= 0 ||
      data.marks > 999999.99
    ) {
      return NextResponse.json(
        { message: "Marks must be a positive number." },
        { status: 400 },
      );
    }

    if (
      data.explanation !== undefined &&
      data.explanation !== null &&
      typeof data.explanation !== "string"
    ) {
      return NextResponse.json(
        { message: "Explanation must be text." },
        { status: 400 },
      );
    }

    if (
      data.sourceLabel !== undefined &&
      data.sourceLabel !== null &&
      typeof data.sourceLabel !== "string"
    ) {
      return NextResponse.json(
        { message: "Source label must be text." },
        { status: 400 },
      );
    }

    if (
      data.sourceReference !== undefined &&
      data.sourceReference !== null &&
      typeof data.sourceReference !== "string"
    ) {
      return NextResponse.json(
        { message: "Source reference must be text." },
        { status: 400 },
      );
    }

    if (
      data.sourceYear !== undefined &&
      data.sourceYear !== null &&
      (
        typeof data.sourceYear !== "number" ||
        !Number.isInteger(data.sourceYear) ||
        data.sourceYear < 1900 ||
        data.sourceYear > 2100
      )
    ) {
      return NextResponse.json(
        { message: "Enter a valid source year." },
        { status: 400 },
      );
    }

    if (!Array.isArray(data.options) || data.options.length !== 4) {
      return NextResponse.json(
        { message: "Exactly four answer options are required." },
        { status: 400 },
      );
    }

    const options: EditableOption[] = [];

    for (let index = 0; index < data.options.length; index++) {
      const option = data.options[index];

      if (
        !isRecord(option) ||
        typeof option.id !== "string" ||
        !option.id.trim() ||
        typeof option.label !== "string" ||
        !option.label.trim() ||
        typeof option.isCorrect !== "boolean"
      ) {
        return NextResponse.json(
          { message: `Invalid answer option ${index + 1}.` },
          { status: 400 },
        );
      }

      options.push({
        id: option.id,
        label: option.label.trim(),
        isCorrect: option.isCorrect,
        position: index + 1,
      });
    }

    if (new Set(options.map((option) => option.id)).size !== 4) {
      return NextResponse.json(
        { message: "Answer option IDs must be unique." },
        { status: 400 },
      );
    }

    if (options.filter((option) => option.isCorrect).length !== 1) {
      return NextResponse.json(
        { message: "Exactly one answer must be marked correct." },
        { status: 400 },
      );
    }

    if (
      !Array.isArray(data.curriculumTopicIds) ||
      data.curriculumTopicIds.length === 0 ||
      !data.curriculumTopicIds.every(
        (value) => typeof value === "string" && value.trim(),
      )
    ) {
      return NextResponse.json(
        { message: "Select at least one valid curriculum mapping." },
        { status: 400 },
      );
    }

    const curriculumTopicIds = [
      ...new Set(data.curriculumTopicIds as string[]),
    ];

    const result = await db.transaction(async (tx) => {
      const question = await tx.orm.public.Question
        .where({ id })
        .include("options")
        .first();

      if (!question) {
        throw new Error("QUESTION_NOT_FOUND");
      }

      const existingOptionIds = new Set(
        question.options.map((option) => option.id),
      );

      if (
        question.options.length !== 4 ||
        options.some((option) => !existingOptionIds.has(option.id)) ||
        options.length !== existingOptionIds.size
      ) {
        throw new Error("OPTION_MISMATCH");
      }

      const topic = await tx.orm.public.Topic
        .where({ id: data.topicId as string })
        .first();

      if (!topic) {
        throw new Error("INVALID_TOPIC");
      }

const parentCurriculumTopic = await tx.orm.public.CurriculumTopic
  .where({ id: topic.curriculumTopicId })
  .first();

if (!parentCurriculumTopic) {
  throw new Error("INVALID_TOPIC");
}

const mappings = await tx.orm.public.CurriculumTopic
  .where({ curriculumId: parentCurriculumTopic.curriculumId })
  .select("id")
  .all();

const validMappingIds = new Set(
  mappings.map((mapping) => mapping.id),
);

if (
  curriculumTopicIds.some(
    (mappingId) => !validMappingIds.has(mappingId),
  )
) {
  throw new Error("INVALID_CURRICULUM");
}

      await tx.orm.public.Question.where({ id }).update({
        prompt,
        explanation:
          typeof data.explanation === "string"
            ? data.explanation.trim() || null
            : null,
        difficulty: data.difficulty as
          | "beginner"
          | "intermediate"
          | "advanced",
        marks: String(data.marks),
        sourceLabel:
          typeof data.sourceLabel === "string"
            ? data.sourceLabel.trim() || null
            : null,
        sourceYear:
          typeof data.sourceYear === "number"
            ? data.sourceYear
            : null,
        sourceReference:
          typeof data.sourceReference === "string"
            ? data.sourceReference.trim() || null
            : null,
        topicId: topic.id,
      });

      for (const option of options) {
        await tx.orm.public.QuestionOption
          .where({
            id: option.id,
            questionId: id,
          })
          .update({
            label: option.label,
            position: option.position,
            isCorrect: option.isCorrect,
          });
      }

      await tx.orm.public.QuestionCurriculum
        .where({ questionId: id })
        .deleteAll();

     await tx.orm.public.QuestionCurriculum.createAll(
  curriculumTopicIds.map((curriculumTopicId) => ({
    questionId: id,
    curriculumTopicId,
  })),
);

      return { id, prompt };
    });

    return NextResponse.json({
      message: "Question updated successfully.",
      question: result,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (message === "QUESTION_NOT_FOUND") {
      return NextResponse.json(
        { message: "Question not found." },
        { status: 404 },
      );
    }

    if (message === "OPTION_MISMATCH") {
      return NextResponse.json(
        {
          message:
            "The answer options have changed. Reload the question before editing.",
        },
        { status: 409 },
      );
    }

    if (
      message === "INVALID_TOPIC" ||
      message === "INVALID_CURRICULUM"
    ) {
      return NextResponse.json(
        { message: "Invalid topic or curriculum selection." },
        { status: 400 },
      );
    }

    console.error("Admin question update error:", error);

    return NextResponse.json(
      { message: "Unable to update question." },
      { status: 500 },
    );
  }
}


export async function DELETE(
  request: NextRequest,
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

    const origin = request.headers.get("origin");

    if (origin && origin !== new URL(request.url).origin) {
      return NextResponse.json(
        { message: "Invalid request origin." },
        { status: 403 },
      );
    }

    const { id } = await context.params;

    const result = await db.transaction(async (tx) => {
      const question = await tx.orm.public.Question
        .where({ id })
        .include("assessmentLinks")
        .include("attemptQuestions")
        .first();

      if (!question) {
        throw new Error("QUESTION_NOT_FOUND");
      }

      const isProtected =
        question.assessmentLinks.length > 0 ||
        question.attemptQuestions.length > 0;

      if (isProtected) {
        return {
          deleted: false,
          protected: true,
        };
      }

      await tx.orm.public.Question
        .where({ id })
        .deleteAll();

      return {
        deleted: true,
        protected: false,
      };
    });

    if (result.protected) {
      return NextResponse.json(
        {
          message:
            "This question cannot be deleted because it is linked to an assessment or has learner attempt history.",
          deleted: false,
          protected: true,
        },
        { status: 409 },
      );
    }

    return NextResponse.json({
      message: "Question deleted successfully.",
      deleted: true,
      deletedCount: 1,
      protectedCount: 0,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (message === "QUESTION_NOT_FOUND") {
      return NextResponse.json(
        { message: "Question not found." },
        { status: 404 },
      );
    }

    console.error("Admin question deletion error:", error);

    return NextResponse.json(
      { message: "Unable to delete question." },
      { status: 500 },
    );
  }
}
