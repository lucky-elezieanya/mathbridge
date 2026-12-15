import { db } from "../src/prisma/db.ts";

async function main() {
  await db.connect();

  try {
    const questions = await db.orm.public.Question
      .where({ prompt: "Evaluate 3/4 + 1/2." })
      .all();

    if (questions.length !== 1) {
      throw new Error(
        `Expected exactly one test question, found ${questions.length}`
      );
    }

    const question = questions[0];

    await db.orm.public.Question
      .where({ id: question.id })
      .update({ status: "published" });

    console.log("Test question published successfully.");
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error("Publishing failed:", error);
  process.exitCode = 1;
});
