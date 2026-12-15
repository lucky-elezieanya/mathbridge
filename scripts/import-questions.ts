
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { db } from "../src/prisma/db.ts";

const DATA_DIR = path.join(process.cwd(), "data/questions");

const difficulties = ["beginner", "intermediate", "advanced"] as const;

type Difficulty = (typeof difficulties)[number];

type CurriculumTarget = {
  classLevelCode: string;
  examBodyCode: string;
};

type QuestionOptionInput = {
  label: string;
  position: number;
  isCorrect: boolean;
};

type QuestionInput = {
  topicSlug: string;
  curriculumSlugs?: string[];
  prompt: string;
  difficulty: Difficulty;
  marks: number;
  explanation: string | null;
  source: {
    label: string | null;
    year: number | null;
    reference: string | null;
  };
  options: QuestionOptionInput[];
};

const CURRICULUM_TARGETS_BY_FILE: Record<string, CurriculumTarget[]> = {
  "fractions.json": [
    { classLevelCode: "SS3", examBodyCode: "WAEC" },
  ],
  "indices-and-powers.json": [
    { classLevelCode: "SS3", examBodyCode: "WAEC" },
  ],
  "place-value-and-number-representation.json": [
    { classLevelCode: "SS3", examBodyCode: "WAEC" },
  ],
  "surds.json": [
    { classLevelCode: "SS3", examBodyCode: "WAEC" },
  ],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateQuestion(
  value: unknown,
  file: string,
  index: number,
): QuestionInput {
  const location = `${file}, question ${index + 1}`;

  if (!isRecord(value)) {
    throw new Error(`${location}: Invalid question object.`);
  }

  if (
    typeof value.topicSlug !== "string" ||
    !value.topicSlug.trim()
  ) {
    throw new Error(`${location}: topicSlug is required.`);
  }

    if (
    value.curriculumSlugs !== undefined &&
    (
      !Array.isArray(value.curriculumSlugs) ||
      value.curriculumSlugs.length === 0 ||
      !value.curriculumSlugs.every(
        (slug) => typeof slug === "string" && slug.trim().length > 0,
      )
    )
  ) {
    throw new Error(
      `${location}: curriculumSlugs must be a non-empty array of topic slugs.`,
    );
  }

  const curriculumSlugs = value.curriculumSlugs as string[] | undefined;

  if (
    typeof value.prompt !== "string" ||
    !value.prompt.trim()
  ) {
    throw new Error(`${location}: prompt is required.`);
  }

  if (
    typeof value.difficulty !== "string" ||
    !difficulties.includes(value.difficulty as Difficulty)
  ) {
    throw new Error(
      `${location}: difficulty must be beginner, intermediate, or advanced.`,
    );
  }

  if (
    typeof value.marks !== "number" ||
    !Number.isFinite(value.marks) ||
    value.marks <= 0
  ) {
    throw new Error(`${location}: marks must be a positive number.`);
  }

  if (
    value.explanation !== undefined &&
    value.explanation !== null &&
    typeof value.explanation !== "string"
  ) {
    throw new Error(`${location}: explanation must be text or null.`);
  }

  if (!Array.isArray(value.options) || value.options.length !== 4) {
    throw new Error(`${location}: exactly four options are required.`);
  }

  const options: QuestionOptionInput[] = value.options.map(
    (option: unknown) => {
      if (!isRecord(option)) {
        throw new Error(`${location}: Invalid option object.`);
      }

      if (
        typeof option.label !== "string" ||
        !option.label.trim()
      ) {
        throw new Error(`${location}: every option needs a label.`);
      }

      if (
        typeof option.position !== "number" ||
        !Number.isInteger(option.position)
      ) {
        throw new Error(`${location}: option position must be an integer.`);
      }

      if (typeof option.isCorrect !== "boolean") {
        throw new Error(`${location}: isCorrect must be true or false.`);
      }

      return {
        label: option.label,
        position: option.position,
        isCorrect: option.isCorrect,
      };
    },
  );

  const positions = options
    .map((option) => option.position)
    .sort((a, b) => a - b);

  if (positions.join(",") !== "1,2,3,4") {
    throw new Error(`${location}: option positions must be 1, 2, 3, and 4.`);
  }

  if (options.filter((option) => option.isCorrect).length !== 1) {
    throw new Error(`${location}: exactly one option must be correct.`);
  }

  let source = {
    label: null as string | null,
    year: null as number | null,
    reference: null as string | null,
  };

  if (value.source !== undefined && value.source !== null) {
    if (!isRecord(value.source)) {
      throw new Error(`${location}: source must be an object or null.`);
    }

    const { label, year, reference } = value.source;

    if (label !== undefined && label !== null && typeof label !== "string") {
      throw new Error(`${location}: source.label must be text or null.`);
    }

    if (
      year !== undefined &&
      year !== null &&
      (typeof year !== "number" || !Number.isInteger(year))
    ) {
      throw new Error(`${location}: source.year must be an integer or null.`);
    }

    if (
      reference !== undefined &&
      reference !== null &&
      typeof reference !== "string"
    ) {
      throw new Error(`${location}: source.reference must be text or null.`);
    }

    source = {
      label: (label as string | null | undefined) ?? null,
      year: (year as number | null | undefined) ?? null,
      reference: (reference as string | null | undefined) ?? null,
    };
  }

  return {
    topicSlug: value.topicSlug,
    curriculumSlugs,
    prompt: value.prompt,
    difficulty: value.difficulty as Difficulty,
    marks: value.marks,
    explanation: (value.explanation as string | null | undefined) ?? null,
    source,
    options,
  };
}

async function importQuestions() {
  await db.connect();

  try {
    const files = (await readdir(DATA_DIR))
      .filter((file) => file.endsWith(".json"))
      .sort();

    if (files.length === 0) {
      console.log("No JSON question files found.");
      return;
    }

    const questions: {
      file: string;
      question: QuestionInput;
      targets: CurriculumTarget[];
    }[] = [];

    for (const file of files) {
      const targets = CURRICULUM_TARGETS_BY_FILE[file];

      if (!targets || targets.length === 0) {
        throw new Error(
          `No curriculum targets configured for ${file}.`,
        );
      }

      const content = await readFile(path.join(DATA_DIR, file), "utf8");
      const parsed: unknown = JSON.parse(content);
      const records = Array.isArray(parsed) ? parsed : [parsed];

      records.forEach((record: unknown, index: number) => {
        questions.push({
          file,
          question: validateQuestion(record, file, index),
          targets,
        });
      });
    }

    let imported = 0;
    let skipped = 0;
    let linksCreated = 0;
    let linksAlreadyPresent = 0;

    await db.transaction(async (tx) => {
      const mathematics = await tx.orm.public.Subject
        .where({ code: "MATH" })
        .first();

      if (!mathematics) {
        throw new Error("Mathematics subject was not found.");
      }

      const classLevelCache = new Map<string, string>();
      const examBodyCache = new Map<string, string>();

      for (const item of questions) {
        const { question, file, targets } = item;
        const location = `${file}: ${question.topicSlug}`;

        const topic = await tx.orm.public.Topic
          .where({
            subjectId: mathematics.id,
            slug: question.topicSlug,
          })
          .first();

        if (!topic) {
          throw new Error(`Topic not found: ${location}`);
        }

        let existing = await tx.orm.public.Question
          .where({
            topicId: topic.id,
            prompt: question.prompt,
          })
          .first();

        if (existing) {
          skipped++;
        } else {
          existing = await tx.orm.public.Question.create({
            prompt: question.prompt,
            explanation: question.explanation,
            difficulty: question.difficulty,
            marks: String(question.marks),
            sourceLabel: question.source.label,
            sourceYear: question.source.year,
            sourceReference: question.source.reference,
            topicId: topic.id,
            status: "draft",
          });

          await tx.orm.public.QuestionOption.createAll(
            question.options.map((option) => ({
              questionId: existing!.id,
              label: option.label,
              position: option.position,
              isCorrect: option.isCorrect,
            })),
          );

          imported++;
        }

                const curriculumSlugs =
          question.curriculumSlugs ?? [question.topicSlug];

        for (const curriculumSlug of curriculumSlugs) {
          for (const target of targets) {
            let classLevelId = classLevelCache.get(target.classLevelCode);

            if (!classLevelId) {
              const classLevel = await tx.orm.public.ClassLevel
                .where({ code: target.classLevelCode })
                .first();

              if (!classLevel) {
                throw new Error(
                  `Class level not found: ${target.classLevelCode}`,
                );
              }

              classLevelId = classLevel.id;
              classLevelCache.set(target.classLevelCode, classLevelId);
            }

            let examBodyId = examBodyCache.get(target.examBodyCode);

            if (!examBodyId) {
              const examBody = await tx.orm.public.ExamBody
                .where({ code: target.examBodyCode })
                .first();

              if (!examBody) {
                throw new Error(
                  `Exam body not found: ${target.examBodyCode}`,
                );
              }

              examBodyId = examBody.id;
              examBodyCache.set(target.examBodyCode, examBodyId);
            }

            const curriculumTopicRecord = await tx.orm.public.Topic
              .where({
                subjectId: mathematics.id,
                slug: curriculumSlug,
              })
              .first();

            if (!curriculumTopicRecord) {
              throw new Error(
                `Curriculum topic not found: ${curriculumSlug}`,
              );
            }

            const curriculumTopic = await tx.orm.public.CurriculumTopic
              .where({
                classLevelId,
                examBodyId,
                topicId: curriculumTopicRecord.id,
              })
              .first();

            if (!curriculumTopic) {
              throw new Error(
                `Curriculum mapping not found: ${curriculumSlug}, ` +
                `${target.classLevelCode} ${target.examBodyCode}.`,
              );
            }

            const existingLink = await tx.orm.public.QuestionCurriculum
              .where({
                questionId: existing.id,
                curriculumTopicId: curriculumTopic.id,
              })
              .first();

            if (existingLink) {
              linksAlreadyPresent++;
              continue;
            }

            await tx.orm.public.QuestionCurriculum.create({
              questionId: existing.id,
              curriculumTopicId: curriculumTopic.id,
            });

            linksCreated++;
          }
        }
      }
    });

    console.log("\nQuestion import and curriculum linking completed.");
    console.log(`Files processed: ${files.length}`);
    console.log(`Questions processed: ${questions.length}`);
    console.log(`New questions imported: ${imported}`);
    console.log(`Existing questions skipped: ${skipped}`);
    console.log(`New curriculum links created: ${linksCreated}`);
    console.log(`Existing curriculum links retained: ${linksAlreadyPresent}`);
    console.log("All newly imported questions have DRAFT status.");
  } finally {
    await db.close();
  }
}

importQuestions().catch((error) => {
  console.error("Question import failed:", error);
  process.exitCode = 1;
});
