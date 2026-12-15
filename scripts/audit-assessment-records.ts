
import { db } from "../src/prisma/db.ts";

async function main() {
  await db.connect();

  try {
    const classLevels = await db.orm.public.ClassLevel.all();
    const subjects = await db.orm.public.Subject.all();
    const examBodies = await db.orm.public.ExamBody.all();
    const topics = await db.orm.public.Topic.all();

    console.log("\nCLASS LEVELS");
    for (const item of classLevels) {
      console.log(item.id, item.name, item.code);
    }

    console.log("\nSUBJECTS");
    for (const item of subjects) {
      console.log(item.id, item.name, item.code);
    }

    console.log("\nEXAM BODIES");
    for (const item of examBodies) {
      console.log(item.id, item.name, item.code);
    }

    console.log("\nFRACTIONS TOPIC");
    for (const item of topics.filter(
      (topic) => topic.slug === "fractions"
    )) {
      console.log(item.id, item.name, item.slug);
    }
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
