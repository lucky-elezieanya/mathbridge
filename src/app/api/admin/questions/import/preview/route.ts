
import { connection, NextRequest, NextResponse } from "next/server";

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

type ImportTopic = {
  id: string;
  name: string;
  slug: string;
  curriculumTopicId: string;
};

type ImportCurriculumTopic = {
  id: string;
  name: string;
  slug: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeText(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function normalizeSlug(value: string) {
  return value.trim().toLowerCase();
}

function isDifficulty(value: unknown): value is QuestionDifficulty {
  return (
    value === "beginner" ||
    value === "intermediate" ||
    value === "advanced"
  );
}

export async function POST(request: NextRequest) {
  await connection();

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

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid import data." },
        { status: 400 },
      );
    }

    if (!isRecord(body)) {
      return NextResponse.json(
        { message: "Invalid import data." },
        { status: 400 },
      );
    }

    if (
      typeof body.classLevelId !== "string" ||
      !body.classLevelId.trim()
    ) {
      return NextResponse.json(
        { message: "Select a class level before importing questions." },
        { status: 400 },
      );
    }

    if (
      typeof body.subjectId !== "string" ||
      !body.subjectId.trim()
    ) {
      return NextResponse.json(
        { message: "Select a subject before importing questions." },
        { status: 400 },
      );
    }

    if (!Array.isArray(body.questions) || body.questions.length === 0) {
      return NextResponse.json(
        { message: "The JSON file must contain at least one question." },
        { status: 400 },
      );
    }

    if (body.questions.length > 500) {
      return NextResponse.json(
        {
          message:
            "Import files cannot contain more than 500 questions at once.",
        },
        { status: 400 },
      );
    }

    const classLevelId = body.classLevelId.trim();
    const subjectId = body.subjectId.trim();

    const classLevel = await db.orm.public.ClassLevel
      .where({ id: classLevelId })
      .select("id", "name")
      .first();

    if (!classLevel) {
      return NextResponse.json(
        { message: "The selected class level does not exist." },
        { status: 400 },
      );
    }

    const subject = await db.orm.public.Subject
      .where({ id: subjectId })
      .select("id", "name")
      .first();

    if (!subject) {
      return NextResponse.json(
        { message: "The selected subject does not exist." },
        { status: 400 },
      );
    }

    const curriculum = await db.orm.public.Curriculum
      .where({
        classLevelId: classLevel.id,
        subjectId: subject.id,
      })
      .select("id")
      .first();

    if (!curriculum) {
      return NextResponse.json(
        {
          message:
            "No curriculum is configured for the selected class level and subject.",
        },
        { status: 400 },
      );
    }

    const curriculumTopics = await db.orm.public.CurriculumTopic
      .where({ curriculumId: curriculum.id })
      .select("id", "name", "slug")
      .all() as ImportCurriculumTopic[];

    const curriculumTopicIds = curriculumTopics.map((item) => item.id);

    const topics: ImportTopic[] = curriculumTopicIds.length > 0
      ? await db.orm.public.Topic
          .where((item) => item.curriculumTopicId.in(curriculumTopicIds))
          .select(
            "id",
            "name",
            "slug",
            "curriculumTopicId",
          )
          .all()
      : [];

    const topicIds = topics.map((topic) => topic.id);

    const existingQuestions = topicIds.length > 0
      ? await db.orm.public.Question
          .where((question) => question.topicId.in(topicIds))
          .select("prompt", "topicId")
          .all()
      : [];

    const curriculumTopicById = new Map(
      curriculumTopics.map((item) => [item.id, item]),
    );

    const curriculumTopicBySlug = new Map(
      curriculumTopics.map((item) => [
        normalizeSlug(item.slug),
        item,
      ]),
    );

    const topicsBySlug = new Map<string, ImportTopic[]>();

    for (const topic of topics) {
      const slug = normalizeSlug(topic.slug);
      const matches = topicsBySlug.get(slug) ?? [];

      matches.push(topic);
      topicsBySlug.set(slug, matches);
    }

    const existingQuestionKeys = new Set(
      existingQuestions.map(
        (question) =>
          `${question.topicId}:${normalizeText(question.prompt)}`,
      ),
    );

    const fileQuestionKeys = new Set<string>();

    const preview = body.questions.map(
      (rawQuestion: unknown, index: number) => {
        const errors: string[] = [];

        if (!isRecord(rawQuestion)) {
          return {
            index,
            valid: false,
            duplicate: false,
            errors: ["Question must be a JSON object."],
          };
        }

        const question = rawQuestion as ImportQuestion;

        if (
          typeof question.topicSlug !== "string" ||
          !question.topicSlug.trim()
        ) {
          errors.push("A topicSlug is required.");
        }

        const topicMatches =
          typeof question.topicSlug === "string"
            ? topicsBySlug.get(normalizeSlug(question.topicSlug)) ?? []
            : [];

        const topic =
          topicMatches.length === 1
            ? topicMatches[0]
            : undefined;

        if (
          typeof question.topicSlug === "string" &&
          question.topicSlug.trim() &&
          topicMatches.length === 0
        ) {
          errors.push(
            `Topic "${question.topicSlug}" does not exist under ${subject.name} for ${classLevel.name}.`,
          );
        } else if (topicMatches.length > 1) {
          errors.push(
            `Topic slug "${question.topicSlug}" is ambiguous within the selected curriculum.`,
          );
        }

        if (
          typeof question.prompt !== "string" ||
          !question.prompt.trim()
        ) {
          errors.push("Question prompt is required.");
        }

        if (!isDifficulty(question.difficulty)) {
          errors.push(
            "Difficulty must be beginner, intermediate, or advanced.",
          );
        }

        if (
          typeof question.marks !== "number" ||
          !Number.isFinite(question.marks) ||
          question.marks <= 0 ||
          question.marks > 999999.99
        ) {
          errors.push("Marks must be a positive number.");
        }

        if (
          question.explanation !== undefined &&
          question.explanation !== null &&
          typeof question.explanation !== "string"
        ) {
          errors.push("Explanation must be text.");
        }

        if (
          !isRecord(question.source) ||
          typeof question.source.label !== "string" ||
          !question.source.label.trim() ||
          typeof question.source.reference !== "string" ||
          !question.source.reference.trim() ||
          (
            question.source.year !== undefined &&
            question.source.year !== null &&
            (
              typeof question.source.year !== "number" ||
              !Number.isInteger(question.source.year) ||
              question.source.year < 1900 ||
              question.source.year > 2100
            )
          )
        ) {
          errors.push(
            "Source must contain a label, reference, and an optional valid year.",
          );
        }

        if (
          !Array.isArray(question.options) ||
          question.options.length !== 4
        ) {
          errors.push("Exactly four answer options are required.");
        }

        let validOptions: Array<{
          label: string;
          position: number;
          isCorrect: boolean;
        }> = [];

        if (Array.isArray(question.options)) {
          validOptions = question.options.map((option: unknown) => {
            if (!isRecord(option)) {
              errors.push("An answer option is invalid.");

              return {
                label: "",
                position: 0,
                isCorrect: false,
              };
            }

            if (
              typeof option.label !== "string" ||
              !option.label.trim()
            ) {
              errors.push("Every answer option must have a label.");
            }

            if (
              typeof option.position !== "number" ||
              !Number.isInteger(option.position) ||
              option.position < 1 ||
              option.position > 4
            ) {
              errors.push(
                "Option positions must be integers from 1 to 4.",
              );
            }

            if (typeof option.isCorrect !== "boolean") {
              errors.push("Every option must specify isCorrect.");
            }

            return {
              label:
                typeof option.label === "string"
                  ? option.label.trim()
                  : "",
              position:
                typeof option.position === "number"
                  ? option.position
                  : 0,
              isCorrect: option.isCorrect === true,
            };
          });

          const positions = validOptions.map(
            (option) => option.position,
          );

          if (
            positions.length !== 4 ||
            new Set(positions).size !== 4 ||
            positions.some(
              (position) => position < 1 || position > 4,
            )
          ) {
            errors.push(
              "Options must have unique positions from 1 to 4.",
            );
          }

          if (
            validOptions.filter((option) => option.isCorrect).length !== 1
          ) {
            errors.push("Exactly one answer must be marked correct.");
          }
        }

        const resolvedCurriculumTopicIds: string[] = [];

        if (
          !Array.isArray(question.curriculumSlugs) ||
          question.curriculumSlugs.length === 0 ||
          !question.curriculumSlugs.every(
            (slug) =>
              typeof slug === "string" && slug.trim().length > 0,
          )
        ) {
          errors.push("At least one valid curriculumSlug is required.");
        } else {
          const normalizedSlugs = question.curriculumSlugs.map(
            (slug: string) => normalizeSlug(slug),
          );

          if (
            new Set(normalizedSlugs).size !== normalizedSlugs.length
          ) {
            errors.push("Duplicate curriculumSlugs were provided.");
          }

          for (const slug of normalizedSlugs) {
            const mapping = curriculumTopicBySlug.get(slug);

            if (!mapping) {
              errors.push(
                `Curriculum topic "${slug}" does not exist in the selected curriculum.`,
              );
            } else {
              resolvedCurriculumTopicIds.push(mapping.id);
            }
          }
        }

        if (topic) {
          const parentCurriculumTopic = curriculumTopicById.get(
            topic.curriculumTopicId,
          );

          if (!parentCurriculumTopic) {
            errors.push(
              `The parent curriculum topic for "${topic.name}" could not be found.`,
            );
          }
        }

        let duplicate = false;

        // Only check and register duplicates after the other validations pass.
        if (
          errors.length === 0 &&
          topic &&
          typeof question.prompt === "string"
        ) {
          const key = `${topic.id}:${normalizeText(question.prompt)}`;

          if (
            existingQuestionKeys.has(key) ||
            fileQuestionKeys.has(key)
          ) {
            duplicate = true;
            errors.push(
              "Duplicate question: the same normalized prompt already exists for this topic or appears earlier in this file.",
            );
          } else {
            fileQuestionKeys.add(key);
          }
        }

        return {
          index,
          valid: errors.length === 0,
          duplicate,
          errors,
          topic: topic
            ? {
                id: topic.id,
                name: topic.name,
                slug: topic.slug,
              }
            : null,
          prompt:
            typeof question.prompt === "string"
              ? question.prompt.trim()
              : "",
          difficulty: isDifficulty(question.difficulty)
            ? question.difficulty
            : null,
          marks:
            typeof question.marks === "number"
              ? question.marks
              : null,
          curriculumSlugs: Array.isArray(question.curriculumSlugs)
            ? question.curriculumSlugs
            : [],
          resolvedCurriculumTopicIds,
          options: validOptions.sort(
            (a, b) => a.position - b.position,
          ),
        };
      },
    );

    const validCount = preview.filter((item) => item.valid).length;
    const invalidCount = preview.length - validCount;
    const duplicateCount = preview.filter(
      (item) => item.duplicate,
    ).length;

    return NextResponse.json({
      message: "Import preview completed.",
      classLevel: {
        id: classLevel.id,
        name: classLevel.name,
      },
      subject: {
        id: subject.id,
        name: subject.name,
      },
      summary: {
        total: preview.length,
        valid: validCount,
        invalid: invalidCount,
        duplicates: duplicateCount,
        importable: validCount,
      },
      questions: preview,
    });
  } catch (error) {
    console.error("Question import preview error:", error);

    return NextResponse.json(
      { message: "Unable to validate the question import file." },
      { status: 500 },
    );
  }
}
