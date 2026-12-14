
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { db } from "../src/prisma/db.ts";

const DATA_DIR = path.join(process.cwd(), "data/questions");

const difficulties = ["beginner", "intermediate", "advanced"];

function validateQuestion(question: any, file: string, index: number) {
  const location = `${file}, question ${index + 1}`;

  if (!question || typeof question !== "object") {
    throw new Error(`${location}: Invalid question object.`);
  }

  if (
    typeof question.topicSlug !== "string" ||
    !question.topicSlug.trim()
  ) {
    throw new Error(`${location}: topicSlug is required.`);
  }

  if (
    typeof question.prompt !== "string" ||
    !question.prompt.trim()
  ) {
    throw new Error(`${location}: prompt is required.`);
  }

  if (!difficulties.includes(question.difficulty)) {
    throw new Error(
      `${location}: difficulty must be beginner, intermediate, or advanced.`,
    );
  }

  if (
    typeof question.marks !== "number" ||
    !Number.isFinite(question.marks) ||
    question.marks <= 0
  ) {
    throw new Error(`${location}: marks must be a positive number.`);
  }

  if (
    question.explanation !== undefined &&
    question.explanation !== null &&
    typeof question.explanation !== "string"
  ) {
    throw new Error(`${location}: explanation must be text or null.`);
  }

  if (!Array.isArray(question.options) || question.options.length !== 4) {
    throw new Error(`${location}: exactly four options are required.`);
  }

  const positions = question.options.map((option: any) => option.position);

  if (
    positions.some((position: number) => !Number.isInteger(position)) ||
    [...positions].sort((a, b) => a - b).join(",") !== "1,2,3,4"
  ) {
    throw new Error(`${location}: option positions must be 1, 2, 3, and 4.`);
  }

  for (const option of question.options) {
    if (
      typeof option.label !== "string" ||
      !option.label.trim()
    ) {
      throw new Error(`${location}: every option needs a label.`);
    }

    if (typeof option.isCorrect !== "boolean") {
      throw new Error(`${location}: isCorrect must be true or false.`);
    }
  }

  const correctAnswers = question.options.filter(
    (option: any) => option.isCorrect,
  ).length;

  if (correctAnswers !== 1) {
    throw new Error(
      `${location}: exactly one option must be correct.`,
    );
  }

  if (
    question.source !== undefined &&
    question.source !== null &&
    typeof question.source !== "object"
  ) {
    throw new Error(`${location}: source must be an object or null.`);
  }

  return question;
}

async function importQuestions() {
  await db.connect();

  try {
    const files = (await readdir(DATA_DIR))
      .filter((file) => file.endsWith(".json"))
      .sort();

    if (files.length === 0) {
      console.log("No JSON question files found in data/questions.");
      return;
    }

    const questions: any[] = [];

    for (const file of files) {
      const filePath = path.join(DATA_DIR, file);
      const content = await readFile(filePath, "utf8");
      const parsed = JSON.parse(content);

      const records = Array.isArray(parsed) ? parsed : [parsed];

      records.forEach((question, index) => {
        questions.push(validateQuestion(question, file, index));
      });
    }

    let imported = 0;
    let skipped = 0;

    await db.transaction(async (tx) => {
      const mathematics = await tx.orm.public.Subject
        .where({ code: "MATH" })
        .first();

      if (!mathematics) {
        throw new Error("Mathematics subject was not found.");
      }

      for (const question of questions) {
        const topic = await tx.orm.public.Topic
          .where({
            subjectId: mathematics.id,
            slug: question.topicSlug,
          })
          .first();

        if (!topic) {
          throw new Error(
            `Topic not found: ${question.topicSlug}`,
          );
        }

        const existing = await tx.orm.public.Question
          .where({
            topicId: topic.id,
            prompt: question.prompt,
          })
          .first();

        if (existing) {
          skipped++;
          continue;
        }

        const source = question.source ?? {};

        const created = await tx.orm.public.Question.create({
          prompt: question.prompt,
          explanation: question.explanation ?? null,
          difficulty: question.difficulty,
          marks: question.marks,
          sourceLabel: source.label ?? null,
          sourceYear: source.year ?? null,
          sourceReference: source.reference ?? null,
          topicId: topic.id,
          status: "draft",
        });

        await tx.orm.public.QuestionOption.createAll(
          question.options.map((option: any) => ({
            questionId: created.id,
            label: option.label,
            position: option.position,
            isCorrect: option.isCorrect,
          })),
        );

        imported++;
      }
    });

    console.log("Question import completed.");
    console.log(`Files processed: ${files.length}`);
    console.log(`Questions processed: ${questions.length}`);
    console.log(`Questions imported: ${imported}`);
    console.log(`Duplicates skipped: ${skipped}`);
    console.log("All imported questions have DRAFT status.");
  } finally {
    await db.close();
  }
}

importQuestions().catch((error) => {
  console.error("Question import failed:", error);
  process.exitCode = 1;
});
