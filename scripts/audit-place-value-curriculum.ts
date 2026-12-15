import { readFile } from "node:fs/promises";
import path from "node:path";
import { db } from "../src/prisma/db.ts";

const filePath = path.join(
  process.cwd(),
  "data/questions/place-value-and-number-representation.json",
);

const questions = JSON.parse(await readFile(filePath, "utf8"));

const slugs = [
  ...new Set(
    questions.flatMap((question: { curriculumSlugs?: string[] }) =>
      question.curriculumSlugs ?? [],
    ),
  ),
].sort();

const subjectId = "01a27650-01bd-7419-940a-589a1ec99628";
const classLevelId = "01a27650-049c-737d-b9c4-aa038cca74b4";
const examBodyId = "01a27650-074f-7082-85fe-60e4765222cb";

await db.connect();

try {
  const missing: string[] = [];

  for (const slug of slugs) {
    const topic = await db.orm.public.Topic
      .where({ subjectId, slug })
      .first();

    if (!topic) {
      missing.push(`${slug} — Topic not found`);
      continue;
    }

    const mapping = await db.orm.public.CurriculumTopic
      .where({ classLevelId, examBodyId, topicId: topic.id })
      .first();

    if (!mapping) {
      missing.push(`${slug} — SS3 WAEC mapping not found`);
    } else {
      console.log(`✓ ${slug}`);
    }
  }

  console.log(`\nQuestions: ${questions.length}`);
  console.log(`Unique curriculum slugs: ${slugs.length}`);

  if (missing.length) {
    console.error("\nMissing mappings:");
    missing.forEach((item) => console.error(`✗ ${item}`));
    process.exitCode = 1;
  } else {
    console.log("\nAll curriculum slugs have valid SS3 WAEC mappings.");
  }
} finally {
  await db.close();
}
