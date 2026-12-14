
import { db } from "../src/prisma/db.ts";

async function listMathTopics() {
  await db.connect();

  try {
    const subject = await db.orm.public.Subject
      .where({ code: "MATH" })
      .first();

    if (!subject) {
      throw new Error("Mathematics subject not found.");
    }

    const topics = await db.orm.public.Topic
      .where({ subjectId: subject.id })
      .all();

    const sortedTopics = [...topics].sort((a, b) =>
      a.slug.localeCompare(b.slug)
    );

    console.log(`Total Mathematics topics: ${sortedTopics.length}\n`);

    for (const topic of sortedTopics) {
      console.log(`${topic.slug} | ${topic.name}`);
    }
  } finally {
    await db.close();
  }
}

listMathTopics().catch((error) => {
  console.error("Could not list Mathematics topics:", error);
  process.exitCode = 1;
});
