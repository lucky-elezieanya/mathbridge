
import { db } from "../src/prisma/db.ts";

async function main() {
  await db.connect();

  try {
    const assessments = await db.orm.public.Assessment.all();

    const publishedQuestions = await db.orm.public.Question
      .where({ status: "published" })
      .all();

    console.log("\nASSESSMENT AUDIT");
    console.log("================");

    console.log(`Total assessments: ${assessments.length}`);
    console.log(`Published questions: ${publishedQuestions.length}`);

    for (const assessment of assessments) {
      const topics = await db.orm.public.AssessmentTopic
        .where({ assessmentId: assessment.id })
        .all();

      const fixedQuestions = await db.orm.public.AssessmentQuestion
        .where({ assessmentId: assessment.id })
        .all();

      console.log("\n------------------------");
      console.log(`Title: ${assessment.title}`);
      console.log(`Slug: ${assessment.slug}`);
      console.log(`Status: ${assessment.status}`);
      console.log(`Mode: ${assessment.mode}`);
      console.log(`Selection: ${assessment.selectionMode}`);
      console.log(`Question count: ${assessment.questionCount}`);
      console.log(`Configured topics: ${topics.length}`);
      console.log(`Fixed questions: ${fixedQuestions.length}`);
      console.log(`Exam body ID: ${assessment.examBodyId ?? "None"}`);
    }
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
