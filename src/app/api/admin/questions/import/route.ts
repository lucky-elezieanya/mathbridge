
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type QuestionDifficulty = "beginner" | "intermediate" | "advanced";

type ImportQuestion = {
  topicSlug?: unknown;
  curriculumSlugs?: unknown;
  prompt?: unknown;
  difficulty?: unknown;
  marks?: unknown;
  explanation?: unknown;
  source?: unknown;
  options?: unknown;
};

type ImportError = {
  question: number;
  message: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeText(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function normalizeSlug(value: string) {
  return value.trim().toUpperCase();
}

function isDifficulty(value: unknown): value is QuestionDifficulty {
  return (
    value === "beginner" ||
    value === "intermediate" ||
    value === "advanced"
  );
}

function validateQuestion(
  raw: unknown,
  index: number,
): {
  prompt: string;
  topicSlug: string;
  curriculumSlugs: string[];
  difficulty: QuestionDifficulty;
  marks: number;
  explanation: string | null;
  sourceLabel: string | null;
  sourceYear: number | null;
  sourceReference: string | null;
  options: Array<{
    label: string;
    position: number;
    isCorrect: boolean;
  }>;
} {
  if (!isRecord(raw)) {
    throw new Error(`Question ${index + 1} must be an object.`);
  }

  const question = raw as ImportQuestion;

  if (
    typeof question.prompt !== "string" ||
    !question.prompt.trim()
  ) {
    throw new Error(`Question ${index + 1}: prompt is required.`);
  }

  if (
    typeof question.topicSlug !== "string" ||
    !question.topicSlug.trim()
  ) {
    throw new Error(`Question ${index + 1}: topicSlug is required.`);
  }

  if (!isDifficulty(question.difficulty)) {
    throw new Error(`Question ${index + 1}: invalid difficulty.`);
  }

  if (
    typeof question.marks !== "number" ||
    !Number.isFinite(question.marks) ||
    question.marks <= 0 ||
    question.marks > 999999.99
  ) {
    throw new Error(`Question ${index + 1}: marks must be positive.`);
  }

  if (
    question.explanation !== undefined &&
    question.explanation !== null &&
    typeof question.explanation !== "string"
  ) {
    throw new Error(`Question ${index + 1}: explanation must be text.`);
  }

  if (
    !isRecord(question.source) ||
    typeof question.source.label !== "string" ||
    !question.source.label.trim() ||
    typeof question.source.reference !== "string" ||
    !question.source.reference.trim()
  ) {
    throw new Error(
      `Question ${index + 1}: source must contain a label and reference.`,
    );
  }

  if (
    question.source.year !== undefined &&
    question.source.year !== null &&
    (
      typeof question.source.year !== "number" ||
      !Number.isInteger(question.source.year) ||
      question.source.year < 1900 ||
      question.source.year > 2100
    )
  ) {
    throw new Error(`Question ${index + 1}: invalid source year.`);
  }

  if (
    !Array.isArray(question.curriculumSlugs) ||
    question.curriculumSlugs.length === 0 ||
    !question.curriculumSlugs.every(
      (slug) => typeof slug === "string" && slug.trim().length > 0,
    )
  ) {
    throw new Error(
      `Question ${index + 1}: at least one curriculumSlug is required.`,
    );
  }

  const curriculumSlugs = question.curriculumSlugs.map(
    (slug: string) => normalizeSlug(slug),
  );

  if (new Set(curriculumSlugs).size !== curriculumSlugs.length) {
    throw new Error(
      `Question ${index + 1}: duplicate curriculumSlugs were provided.`,
    );
  }

  if (!Array.isArray(question.options) || question.options.length !== 4) {
    throw new Error(
      `Question ${index + 1}: exactly four options are required.`,
    );
  }

  const options = question.options.map((option: unknown) => {
    if (!isRecord(option)) {
      throw new Error(`Question ${index + 1}: invalid answer option.`);
    }

    if (
      typeof option.label !== "string" ||
      !option.label.trim()
    ) {
      throw new Error(`Question ${index + 1}: option label is required.`);
    }

    if (
      typeof option.position !== "number" ||
      !Number.isInteger(option.position) ||
      option.position < 1 ||
      option.position > 4
    ) {
      throw new Error(
        `Question ${index + 1}: option positions must be from 1 to 4.`,
      );
    }

    if (typeof option.isCorrect !== "boolean") {
      throw new Error(
        `Question ${index + 1}: every option must specify isCorrect.`,
      );
    }

    return {
      label: option.label.trim(),
      position: option.position,
      isCorrect: option.isCorrect,
    };
  });

  const positions = options.map((option) => option.position);

  if (new Set(positions).size !== 4) {
    throw new Error(
      `Question ${index + 1}: option positions must be unique.`,
    );
  }

  if (options.filter((option) => option.isCorrect).length !== 1) {
    throw new Error(
      `Question ${index + 1}: exactly one option must be correct.`,
    );
  }

  return {
    prompt: question.prompt.trim(),
    topicSlug: question.topicSlug.trim().toLowerCase(),
    curriculumSlugs,
    difficulty: question.difficulty,
    marks: question.marks,
    explanation:
      typeof question.explanation === "string"
        ? question.explanation.trim() || null
        : null,
    sourceLabel: question.source.label.trim(),
    sourceYear:
      typeof question.source.year === "number"
        ? question.source.year
        : null,
    sourceReference: question.source.reference.trim(),
    options: options.sort((a, b) => a.position - b.position),
  };
}

export async function POST(request: NextRequest) {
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

    const body: unknown = await request.json();

    if (!isRecord(body)) {
      return NextResponse.json(
        { message: "Invalid import data." },
        { status: 400 },
      );
    }

    if (
      typeof body.subjectId !== "string" ||
      !body.subjectId.trim()
    ) {
      return NextResponse.json(
        { message: "Select a subject before importing." },
        { status: 400 },
      );
    }

    if (!Array.isArray(body.questions) || body.questions.length === 0) {
      return NextResponse.json(
        { message: "No questions were provided." },
        { status: 400 },
      );
    }

    if (body.questions.length > 500) {
      return NextResponse.json(
        { message: "A maximum of 500 questions can be imported at once." },
        { status: 400 },
      );
    }

    const errors: ImportError[] = [];

    const validatedQuestions: Array<{
      index: number;
      question: ReturnType<typeof validateQuestion>;
    }> = [];

    for (const [index, rawQuestion] of body.questions.entries()) {
      try {
        validatedQuestions.push({
          index,
          question: validateQuestion(rawQuestion, index),
        });
      } catch (error) {
        errors.push({
          question: index + 1,
          message:
            error instanceof Error
              ? error.message
              : `Question ${index + 1}: invalid question data.`,
        });
      }
    }

    const result = await db.transaction(async (tx) => {
      const subject = await tx.orm.public.Subject
        .where({ id: body.subjectId as string })
        .first();

      if (!subject) {
        throw new Error("The selected subject does not exist.");
      }

      const topics = await tx.orm.public.Topic
        .where({ subjectId: subject.id })
        .select("id", "name", "slug")
        .all();

      const topicBySlug = new Map(
        topics.map((topic) => [topic.slug.toLowerCase(), topic]),
      );

      const topicIds = topics.map((topic) => topic.id);

      if (topicIds.length === 0) {
        throw new Error("No topics exist for the selected subject.");
      }

      const [
        mappings,
        classLevels,
        examBodies,
        existingQuestions,
      ] = await Promise.all([
        tx.orm.public.CurriculumTopic
          .where((item) => item.topicId.in(topicIds))
          .select("id", "topicId", "classLevelId", "examBodyId")
          .all(),

        tx.orm.public.ClassLevel
          .select("id", "code")
          .all(),

        tx.orm.public.ExamBody
          .select("id", "code")
          .all(),

        tx.orm.public.Question
          .where((question) => question.topicId.in(topicIds))
          .select("id", "prompt", "topicId")
          .all(),
      ]);

      const classLevelById = new Map(
        classLevels.map((item) => [item.id, item]),
      );

      const examBodyById = new Map(
        examBodies.map((item) => [item.id, item]),
      );

      const curriculumByTopicAndSlug = new Map<
        string,
        { id: string; topicId: string }
      >();

      for (const mapping of mappings) {
        const classLevel = classLevelById.get(mapping.classLevelId);
        const examBody = examBodyById.get(mapping.examBodyId);

        if (!classLevel || !examBody) {
          continue;
        }

        const slug = normalizeSlug(
          `${classLevel.code}-${examBody.code}`,
        );

        curriculumByTopicAndSlug.set(
          `${mapping.topicId}:${slug}`,
          {
            id: mapping.id,
            topicId: mapping.topicId,
          },
        );
      }

      const existingKeys = new Set(
        existingQuestions.map(
          (question) =>
            `${question.topicId}:${normalizeText(question.prompt)}`,
        ),
      );

      const fileKeys = new Set<string>();

      const importItems: Array<{
        question: ReturnType<typeof validateQuestion>;
        topic: (typeof topics)[number];
        curriculumTopicIds: string[];
      }> = [];

      for (const item of validatedQuestions) {
        const { index, question } = item;

        try {
          const topic = topicBySlug.get(question.topicSlug);

          if (!topic) {
            throw new Error(
              `Topic "${question.topicSlug}" does not exist under ${subject.name}.`,
            );
          }

          const key = `${topic.id}:${normalizeText(question.prompt)}`;

          if (existingKeys.has(key)) {
            throw new Error(
              `Duplicate question already exists for topic "${topic.name}".`,
            );
          }

          if (fileKeys.has(key)) {
            throw new Error(
              "Duplicate prompt appears more than once in this import file.",
            );
          }

          const curriculumTopicIds: string[] = [];

          for (const slug of question.curriculumSlugs) {
            const mapping = curriculumByTopicAndSlug.get(
              `${topic.id}:${slug}`,
            );

            if (!mapping) {
              throw new Error(
                `Curriculum "${slug}" is not assigned to topic "${topic.name}".`,
              );
            }

            curriculumTopicIds.push(mapping.id);
          }

          fileKeys.add(key);

          importItems.push({
            question,
            topic,
            curriculumTopicIds,
          });
        } catch (error) {
          errors.push({
            question: index + 1,
            message:
              error instanceof Error
                ? `Question ${index + 1}: ${error.message}`
                : `Question ${index + 1}: unable to validate question.`,
          });
        }
      }

      const imported: Array<{
        id: string;
        prompt: string;
        topicName: string;
      }> = [];

      for (const item of importItems) {
        const question = await tx.orm.public.Question.create({
          prompt: item.question.prompt,
          explanation: item.question.explanation,
          difficulty: item.question.difficulty,
          marks: String(item.question.marks),
          sourceLabel: item.question.sourceLabel,
          sourceYear: item.question.sourceYear,
          sourceReference: item.question.sourceReference,
          topicId: item.topic.id,
          createdById: admin.id,
          status: "draft",
        });

        await tx.orm.public.QuestionOption.createAll(
          item.question.options.map((option) => ({
            questionId: question.id,
            ...option,
          })),
        );

        for (const curriculumTopicId of item.curriculumTopicIds) {
          await tx.orm.public.QuestionCurriculum.create({
            questionId: question.id,
            curriculumTopicId,
          });
        }

        imported.push({
          id: question.id,
          prompt: question.prompt,
          topicName: item.topic.name,
        });
      }

      return imported;
    });

    const skipped = errors.length;

    return NextResponse.json(
      {
        message:
          result.length > 0
            ? `${result.length} question(s) imported successfully as drafts. ${skipped} question(s) skipped.`
            : `No questions were imported. ${skipped} question(s) skipped.`,
        summary: {
          total: body.questions.length,
          imported: result.length,
          skipped,
          status: "draft",
        },
        questions: result,
        errors,
      },
      { status: result.length > 0 ? 201 : 200 },
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to import questions.";

    if (
      message === "The selected subject does not exist." ||
      message === "No topics exist for the selected subject."
    ) {
      return NextResponse.json(
        { message },
        { status: 400 },
      );
    }

    console.error("Admin question import error:", error);

    return NextResponse.json(
      {
        message:
          "Unable to import questions. No questions were committed.",
      },
      { status: 500 },
    );
  }
}
