
import { db } from "../src/prisma/db.ts";

const classTopicMap = {
  BASIC_5: [
    "whole-numbers",
    "place-value-and-number-representation",
    "factors-and-multiples",
    "types-of-fractions",
    "equivalent-fractions",
    "comparing-and-ordering-fractions",
    "decimals",
    "ratios-and-proportions",
    "percentages",
    "addition-and-subtraction",
    "multiplication",
    "division",
    "order-of-operations-bodmas",
    "estimation-and-approximation",
    "mental-arithmetic",
    "word-problems",
    "number-patterns",
    "open-sentences",
    "finding-unknown-numbers",
    "money-and-financial-arithmetic",
    "length-and-distance",
    "mass-and-weight",
    "time",
    "temperature",
    "perimeter",
    "area",
    "volume-and-capacity",
    "plane-shapes",
    "three-dimensional-shapes",
    "circles",
    "data-collection",
    "tables-and-data-presentation",
    "pictograms",
    "bar-charts",
    "mean",
    "mode",
    "probability-and-chance",
  ],

  BASIC_6: [
    "whole-numbers",
    "place-value-and-number-representation",
    "factors-and-multiples",
    "types-of-fractions",
    "equivalent-fractions",
    "comparing-and-ordering-fractions",
    "operations-on-fractions",
    "decimals",
    "ratios-and-proportions",
    "percentages",
    "indices-and-powers",
    "addition-and-subtraction",
    "multiplication",
    "division",
    "order-of-operations-bodmas",
    "estimation-and-approximation",
    "mental-arithmetic",
    "word-problems",
    "number-patterns",
    "mathematical-expressions",
    "open-sentences",
    "simple-equations",
    "finding-unknown-numbers",
    "money-and-financial-arithmetic",
    "length-and-distance",
    "mass-and-weight",
    "time",
    "temperature",
    "perimeter",
    "area",
    "volume-and-capacity",
    "speed",
    "plane-shapes",
    "three-dimensional-shapes",
    "angles",
    "circles",
    "polygons",
    "data-collection",
    "tables-and-data-presentation",
    "bar-charts",
    "mean",
    "median",
    "mode",
    "probability-and-chance",
  ],
};

async function seedCommonEntranceCurriculum() {
  await db.connect();

  try {
    await db.transaction(async (tx) => {
      const subject = await tx.orm.public.Subject
        .where({ code: "MATH" })
        .first();

      const commonEntrance = await tx.orm.public.ExamBody
        .where({ code: "COMMON_ENTRANCE" })
        .first();

      if (!subject || !commonEntrance) {
        throw new Error(
          "Mathematics or Common Entrance record is missing. Run the main seed script first.",
        );
      }

      const classLevels = {
        BASIC_5: await tx.orm.public.ClassLevel
          .where({ code: "BASIC_5" })
          .first(),

        BASIC_6: await tx.orm.public.ClassLevel
          .where({ code: "BASIC_6" })
          .first(),
      };

      if (!classLevels.BASIC_5 || !classLevels.BASIC_6) {
        throw new Error("Basic 5 or Basic 6 class level is missing.");
      }

      const topics = await tx.orm.public.Topic
        .where({ subjectId: subject.id })
        .all();

      const topicBySlug = new Map(
        topics.map((topic) => [topic.slug, topic]),
      );

      const curriculumRecords = [];
      let sequence = 1;

      for (const [classCode, topicSlugs] of Object.entries(classTopicMap)) {
        const classLevel = classLevels[classCode as keyof typeof classLevels];

        for (const slug of topicSlugs) {
          const topic = topicBySlug.get(slug);

          if (!topic) {
            throw new Error(
              `Topic "${slug}" was not found. Run the topic seed script first.`,
            );
          }

          curriculumRecords.push({
            classLevelId: classLevel!.id,
            examBodyId: commonEntrance.id,
            topicId: topic.id,
            sequence,
            isCore: true,
          });

          sequence++;
        }
      }

      await tx.orm.public.CurriculumTopic.createAll(
        curriculumRecords,
        {
          onConflict: "skip",
          conflictOn: [
            "classLevelId",
            "examBodyId",
            "topicId",
          ],
        },
      );

      console.log("Common Entrance curriculum mapping completed.");
      console.log(
        `Basic 5 topics: ${classTopicMap.BASIC_5.length}`,
      );
      console.log(
        `Basic 6 topics: ${classTopicMap.BASIC_6.length}`,
      );
      console.log(
        `Total curriculum mappings: ${curriculumRecords.length}`,
      );
    });
  } finally {
    await db.close();
  }
}

seedCommonEntranceCurriculum().catch((error) => {
  console.error("Curriculum mapping failed:", error);
  process.exitCode = 1;
});
