
import { db } from "../src/prisma/db.ts";

const letters = ["A", "B", "C", "D"];

async function auditQuestionBank() {
  await db.connect();

  try {
    const questions = await db.orm.public.Question
      .where({
        prompt: "Evaluate 3/4 + 1/2.",
      })
      .all();

    if (questions.length === 0) {
      console.log("Test question not found.");
      return;
    }

    for (const question of questions) {
      const topic = await db.orm.public.Topic
        .where({ id: question.topicId })
        .first();

      const options = await db.orm.public.QuestionOption
        .where({ questionId: question.id })
        .all();

      const orderedOptions = [...options].sort(
        (a, b) => a.position - b.position,
      );

      console.log("\n========== QUESTION AUDIT ==========");
      console.log("Question:", question.prompt);
      console.log("Topic:", topic?.name ?? "Unknown");
      console.log("Difficulty:", question.difficulty);
      console.log("Marks:", question.marks);
      console.log("Status:", question.status);
      console.log("Explanation:", question.explanation);

      console.log("\nOptions:");

      orderedOptions.forEach((option) => {
        const letter = letters[option.position - 1] ?? "?";
        console.log(
          `${letter}. ${option.label}${option.isCorrect ? " [CORRECT]" : ""}`,
        );
      });

      const correctCount = options.filter(
        (option) => option.isCorrect,
      ).length;

      console.log("\nValidation:");
      console.log("Exactly four options:", options.length === 4);
      console.log("Exactly one correct answer:", correctCount === 1);
      console.log("====================================\n");
    }
  } finally {
    await db.close();
  }
}

auditQuestionBank().catch((error) => {
  console.error("Question bank audit failed:", error);
  process.exitCode = 1;
});
