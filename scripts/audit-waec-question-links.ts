
import { db } from "../src/prisma/db.ts";

const SS3_ID = "01a27650-049c-737d-b9c4-aa038cca74b4";
const WAEC_ID = "01a27650-074f-7082-85fe-60e4765222cb";
const FRACTIONS_ID = "01a2765c-8cd5-74b7-83a5-e8967b05d4d4";

async function main() {
  await db.connect();

  try {
    const curriculumTopics = await db.orm.public.CurriculumTopic
      .where({
        classLevelId: SS3_ID,
        examBodyId: WAEC_ID,
      })
      .all();

    const fractionsMapping = curriculumTopics.find(
      (item) => item.topicId === FRACTIONS_ID
    );

    const publishedQuestions = await db.orm.public.Question
      .where({ status: "published" })
      .include("topic")
      .all();

    const questionLinks = await db.orm.public.QuestionCurriculum.all();

    console.log("\nSS3 WAEC CURRICULUM");
    console.log("===================");

    console.log(`Mapped topics: ${curriculumTopics.length}`);
    console.log(
      `Fractions mapped: ${fractionsMapping ? "YES" : "NO"}`
    );

    if (fractionsMapping) {
      console.log(`Fractions curriculum ID: ${fractionsMapping.id}`);
      console.log(`Sequence: ${fractionsMapping.sequence}`);

      const linkedQuestionIds = questionLinks
        .filter(
          (link) => link.curriculumTopicId === fractionsMapping.id
        )
        .map((link) => link.questionId);

      console.log(
        `Questions linked to SS3 WAEC Fractions: ${linkedQuestionIds.length}`
      );
    }

    console.log("\nPUBLISHED QUESTIONS");
    console.log("===================");

    for (const question of publishedQuestions) {
      const curriculumLinks = questionLinks.filter(
        (link) => link.questionId === question.id
      );

      console.log({
        id: question.id,
        topic: question.topic.name,
        topicId: question.topicId,
        curriculumLinks: curriculumLinks.length,
        linkedToSS3WAEC: curriculumLinks.some((link) =>
          curriculumTopics.some(
            (item) => item.id === link.curriculumTopicId
          )
        ),
      });
    }
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
