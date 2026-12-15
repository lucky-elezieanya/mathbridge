
import { db } from "../src/prisma/db.ts";

async function auditQuestionBank() {
  await db.connect();

  try {
    const questions = await db.orm.public.Question.all();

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

    const curriculumTopicIds = new Set(
      curriculumTopics.map((item) => item.id),
    );

    const counts = {
      draft: 0,
      review: 0,
      published: 0,
      archived: 0,
    };

    const issues: string[] = [];

    let validOptions = 0;
    let validCurriculumLinks = 0;

    for (const question of questions) {
      counts[question.status]++;

      const options = await db.orm.public.QuestionOption
        .where({ questionId: question.id })
        .all();

      const links = await db.orm.public.QuestionCurriculum
        .where({ questionId: question.id })
        .all();

      const correctCount = options.filter(
        (option) => option.isCorrect,
      ).length;

      const optionsValid =
        options.length === 4 && correctCount === 1;

      if (optionsValid) {
        validOptions++;
      } else {
        issues.push(
          `Invalid options: ${question.prompt}`,
        );
      }

      const ss3WaecLinks = links.filter((link) =>
        curriculumTopicIds.has(link.curriculumTopicId),
      );

      if (ss3WaecLinks.length > 0) {
        validCurriculumLinks++;
      } else {
        issues.push(
          `Missing SS3 WAEC link: ${question.prompt}`,
        );
      }
    }

    console.log("\n========== QUESTION BANK AUDIT ==========");

    console.log("\nTotal questions:", questions.length);

    console.log("\nStatus breakdown:");
    console.log("Draft:", counts.draft);
    console.log("Review:", counts.review);
    console.log("Published:", counts.published);
    console.log("Archived:", counts.archived);

    console.log("\nOption validation:");
    console.log("Questions with exactly four options and one correct answer:",
      `${validOptions}/${questions.length}`,
    );

    console.log("\nCurriculum validation:");
    console.log("Questions linked to SS3 WAEC:",
      `${validCurriculumLinks}/${questions.length}`,
    );

    console.log("\nIssues found:", issues.length);

    if (issues.length > 0) {
      console.log("\nIssue details:");
      issues.forEach((issue, index) => {
        console.log(`${index + 1}. ${issue}`);
      });
    }

    console.log("\n=========================================\n");
  } finally {
    await db.close();
  }
}

auditQuestionBank().catch((error) => {
  console.error("Question bank audit failed:", error);
  process.exitCode = 1;
});
