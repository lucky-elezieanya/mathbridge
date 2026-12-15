import { db } from "../src/prisma/db.ts";

async function checkCurriculum() {
  await db.connect();

  try {
    const classLevel = await db.orm.public.ClassLevel
      .where({ code: "SS3" })
      .first();

    const examBody = await db.orm.public.ExamBody
      .where({ code: "WAEC" })
      .first();

    const mathematics = await db.orm.public.Subject
      .where({ code: "MATH" })
      .first();

    if (!classLevel || !examBody || !mathematics) {
      throw new Error("Required academic records were not found.");
    }

    const topic = await db.orm.public.Topic
      .where({
        subjectId: mathematics.id,
        slug: "place-value-and-number-representation",
      })
      .first();

    console.log("\nTarget topic:");
    console.log(topic);

    const curriculumTopics = await db.orm.public.CurriculumTopic
      .where({
        classLevelId: classLevel.id,
        examBodyId: examBody.id,
      })
      .all();

    console.log("\nMatching SS3 WAEC curriculum topics:");

    for (const item of curriculumTopics) {
      const curriculumTopic = await db.orm.public.Topic
        .where({ id: item.topicId })
        .first();

      if (
        curriculumTopic?.name.toLowerCase().includes("number") ||
        curriculumTopic?.slug.includes("number") ||
        curriculumTopic?.slug.includes("place")
      ) {
        console.log({
          curriculumTopicId: item.id,
          topicId: item.topicId,
          name: curriculumTopic.name,
          slug: curriculumTopic.slug,
          sequence: item.sequence,
        });
      }
    }

    if (topic) {
      const existingMapping = curriculumTopics.find(
        (item) => item.topicId === topic.id,
      );

      console.log("\nDirect mapping:");
      console.log(existingMapping ?? "NO SS3 WAEC MAPPING");
    }
  } finally {
    await db.close();
  }
}

checkCurriculum().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
