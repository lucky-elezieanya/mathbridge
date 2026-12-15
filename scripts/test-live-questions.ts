
import { db } from "../src/prisma/db.ts";

async function main() {
  await db.connect();

  try {
    const questions = await db.orm.public.Question
      .where({ status: "published" })
      .include("options")
      .include("topic")
      .all();

    console.log("\n========== LIVE QUESTION TEST ==========");
    console.log("Published questions:", questions.length);

    for (const question of questions) {
      console.log("\nTopic:", question.topic.name);
      console.log("Prompt:", question.prompt);
      console.log("Difficulty:", question.difficulty);
      console.log("Options:");

      [...question.options]
        .sort((a, b) => a.position - b.position)
        .forEach((option, index) => {
          console.log(
            `${String.fromCharCode(65 + index)}. ${option.label}`
          );
        });
    }
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error("Live question test failed:", error);
  process.exitCode = 1;
});
