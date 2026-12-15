
import { db } from "../src/prisma/db.ts";

const SS3_ID = "01a27650-049c-737d-b9c4-aa038cca74b4";
const WAEC_ID = "01a27650-074f-7082-85fe-60e4765222cb";

const TEST_TOPIC_SLUGS = ["fractions", "surds"];

async function main() {
  await db.connect();

  try {
    const topics = await db.orm.public.Topic.all();

    const selectedTopics = topics.filter((topic) =>
      TEST_TOPIC_SLUGS.includes(topic.slug)
    );

    const curriculumTopics = await db.orm.public.CurriculumTopic
      .where({
        classLevelId: SS3_ID,
        examBodyId: WAEC_ID,
      })
      .all();

    const publishedQuestions = await db.orm.public.Question
      .where({ status: "published" })
      .all();

    const existingLinks = await db.orm.public.QuestionCurriculum.all();

    let created = 0;

    for (const topic of selectedTopics) {
      const curriculumTopic = curriculumTopics.find(
        (item) => item.topicId === topic.id
      );

      if (!curriculumTopic) {
        console.log(`No SS3 WAEC mapping found for ${topic.name}.`);
        continue;
      }

      const questions = publishedQuestions.filter(
        (question) => question.topicId === topic.id
      );

      for (const question of questions) {
        const alreadyLinked = existingLinks.some(
          (link) =>
            link.questionId === question.id &&
            link.curriculumTopicId === curriculumTopic.id
        );

        if (alreadyLinked) continue;

        await db.orm.public.QuestionCurriculum.create({
          questionId: question.id,
          curriculumTopicId: curriculumTopic.id,
        });

        created++;

        console.log(`Linked: ${topic.name} — ${question.id}`);
      }
    }

    console.log(`\nNew curriculum links created: ${created}`);
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
