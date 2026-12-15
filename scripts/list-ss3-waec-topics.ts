import { db } from "../src/prisma/db.ts";

async function listTopics() {
  await db.connect();

  try {
    const classLevel = await db.orm.public.ClassLevel
      .where({ code: "SS3" })
      .first();

    const examBody = await db.orm.public.ExamBody
      .where({ code: "WAEC" })
      .first();

    if (!classLevel || !examBody) {
      throw new Error("SS3 or WAEC record not found.");
    }

    const curriculumTopics = await db.orm.public.CurriculumTopic
      .where({
        classLevelId: classLevel.id,
        examBodyId: examBody.id,
      })
      .all();

    const topics = [];

    for (const item of curriculumTopics) {
      const topic = await db.orm.public.Topic
        .where({ id: item.topicId })
        .first();

      if (topic) {
        topics.push({
          sequence: item.sequence,
          name: topic.name,
          slug: topic.slug,
        });
      }
    }

    topics.sort((a, b) => a.sequence - b.sequence);

    console.log(`Total SS3 WAEC curriculum topics: ${topics.length}\n`);

    for (const topic of topics) {
      console.log(
        `${String(topic.sequence).padStart(3, "0")}. ${topic.name} (${topic.slug})`,
      );
    }
  } finally {
    await db.close();
  }
}

listTopics().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
