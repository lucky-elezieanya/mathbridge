
import { db } from "../src/prisma/db.ts";

async function main() {
  const subject = await db.orm.public.Subject
    .where({ code: "MATH" })
    .first();

  const classLevel = await db.orm.public.ClassLevel
    .where({ code: "SS3" })
    .first();

  const examBody = await db.orm.public.ExamBody
    .where({ code: "WAEC" })
    .first();

  if (!subject || !classLevel || !examBody) {
    throw new Error("Mathematics, SS3, or WAEC record not found.");
  }

  const topics = await db.orm.public.Topic
    .where({ subjectId: subject.id })
    .all();

  const mappings = await db.orm.public.CurriculumTopic
    .where({
      classLevelId: classLevel.id,
      examBodyId: examBody.id,
    })
    .all();

  const topicsById = new Map(topics.map((topic) => [topic.id, topic]));

  const grouped = new Map<string, typeof mappings>();

  for (const mapping of mappings) {
    const topic = topicsById.get(mapping.topicId);

    if (!topic) {
      console.log(`WARNING: Missing topic record for ${mapping.topicId}`);
      continue;
    }

    const parent = topic.parentTopicId
      ? topicsById.get(topic.parentTopicId)
      : undefined;

    const groupName = parent?.name ?? "(No parent topic)";

    if (!grouped.has(groupName)) {
      grouped.set(groupName, []);
    }

    grouped.get(groupName)!.push(mapping);
  }

  console.log("\n===== SS3 WAEC CURRICULUM AUDIT =====");
  console.log(`Total mapped topics: ${mappings.length}`);
  console.log(`Available Mathematics topics: ${topics.length}`);

  for (const [groupName, groupMappings] of grouped) {
    console.log(`\n--- ${groupName} (${groupMappings.length}) ---`);

    const entries = groupMappings
      .map((mapping) => topicsById.get(mapping.topicId)!)
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const topic of entries) {
      console.log(`  ${topic.slug} | ${topic.name}`);
    }
  }

  console.log("\n===== END OF AUDIT =====");
}

main().catch((error) => {
  console.error("Audit failed:", error);
  process.exitCode = 1;
});
