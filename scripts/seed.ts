
import { db } from "../src/prisma/db";

async function seed() {
  await db.connect();

  try {
    await db.transaction(async (tx) => {
      // 1. Subject
      const mathematics = await tx.orm.public.Subject.upsert({
        create: {
          name: "Mathematics",
          code: "MATH",
        },
        update: {
          name: "Mathematics",
        },
        conflictOn: { code: "MATH" },
      });

      // 2. Class levels
      const classLevelData = [
        { name: "Basic 5", code: "BASIC_5", sortOrder: 5 },
        { name: "Basic 6", code: "BASIC_6", sortOrder: 6 },
        { name: "JSS3", code: "JSS3", sortOrder: 9 },
        { name: "SS3", code: "SS3", sortOrder: 12 },
      ];

      const classLevels = {};

      for (const item of classLevelData) {
        classLevels[item.code] =
          await tx.orm.public.ClassLevel.upsert({
            create: item,
            update: {
              name: item.name,
              sortOrder: item.sortOrder,
            },
            conflictOn: { code: item.code },
          });
      }

      // 3. Examination bodies
      const examBodyData = [
        {
          name: "Common Entrance",
          code: "COMMON_ENTRANCE",
          description: "Common Entrance examination preparation.",
        },
        {
          name: "NECO BECE",
          code: "NECO_BECE",
          description: "National Examinations Council Basic Education Certificate Examination.",
        },
        {
          name: "Anambra State BECE",
          code: "ANAMBRA_BECE",
          description: "Anambra State Basic Education Certificate Examination.",
        },
        {
          name: "WAEC",
          code: "WAEC",
          description: "West African Examinations Council.",
        },
        {
          name: "NECO",
          code: "NECO",
          description: "National Examinations Council.",
        },
      ];

      const examBodies = {};

      for (const item of examBodyData) {
        examBodies[item.code] =
          await tx.orm.public.ExamBody.upsert({
            create: item,
            update: {
              name: item.name,
              description: item.description,
            },
            conflictOn: { code: item.code },
          });
      }

      // 4. Programmes
      const programmeData = [
        {
          name: "Common Entrance Mathematics",
          slug: "common-entrance-mathematics",
          description:
            "Mathematics preparation for learners in Basic 5 and Basic 6 preparing for Common Entrance examinations.",
          isActive: true,
          subjectId: mathematics.id,
        },
        {
          name: "Junior WAEC Mathematics",
          slug: "junior-waec-mathematics",
          description:
            "JSS3 Mathematics preparation for NECO BECE and Anambra State BECE examinations.",
          isActive: true,
          subjectId: mathematics.id,
        },
        {
          name: "SS3 Mathematics",
          slug: "ss3-mathematics",
          description:
            "Senior secondary Mathematics preparation for WAEC and NECO examinations.",
          isActive: true,
          subjectId: mathematics.id,
        },
      ];

      const programmes = {};

      for (const item of programmeData) {
        programmes[item.slug] =
          await tx.orm.public.Programme.upsert({
            create: item,
            update: {
              name: item.name,
              description: item.description,
              isActive: item.isActive,
              subjectId: mathematics.id,
            },
            conflictOn: { slug: item.slug },
          });
      }

      // 5. Programme-class relationships
      await tx.orm.public.ProgrammeClassLevel.createAll(
        [
          {
            programmeId: programmes["common-entrance-mathematics"].id,
            classLevelId: classLevels["BASIC_5"].id,
          },
          {
            programmeId: programmes["common-entrance-mathematics"].id,
            classLevelId: classLevels["BASIC_6"].id,
          },
          {
            programmeId: programmes["junior-waec-mathematics"].id,
            classLevelId: classLevels["JSS3"].id,
          },
          {
            programmeId: programmes["ss3-mathematics"].id,
            classLevelId: classLevels["SS3"].id,
          },
        ],
        {
          onConflict: "skip",
          conflictOn: ["programmeId", "classLevelId"],
        },
      );

      // 6. Programme-examination relationships
      await tx.orm.public.ProgrammeExamBody.createAll(
        [
          {
            programmeId: programmes["common-entrance-mathematics"].id,
            examBodyId: examBodies["COMMON_ENTRANCE"].id,
          },
          {
            programmeId: programmes["junior-waec-mathematics"].id,
            examBodyId: examBodies["NECO_BECE"].id,
          },
          {
            programmeId: programmes["junior-waec-mathematics"].id,
            examBodyId: examBodies["ANAMBRA_BECE"].id,
          },
          {
            programmeId: programmes["ss3-mathematics"].id,
            examBodyId: examBodies["WAEC"].id,
          },
          {
            programmeId: programmes["ss3-mathematics"].id,
            examBodyId: examBodies["NECO"].id,
          },
        ],
        {
          onConflict: "skip",
          conflictOn: ["programmeId", "examBodyId"],
        },
      );

      console.log("MathBridge database seed completed.");
      console.log("Subject: 1");
      console.log("Class levels: 4");
      console.log("Examination bodies: 5");
      console.log("Programmes: 3");
      console.log("Programme relationships: 9");
    });
  } finally {
    await db.close();
  }
}

seed().catch((error) => {
  console.error("Database seeding failed:", error);
  process.exitCode = 1;
});
