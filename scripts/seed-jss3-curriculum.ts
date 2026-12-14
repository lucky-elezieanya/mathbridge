
import { db } from "../src/prisma/db.ts";

const jss3TopicSlugs = [
  "rational-and-non-rational-numbers",
  "binary-number-system",
  "laws-of-indices",
  "square-roots",
  "addition-of-binary-numbers",
  "subtraction-of-binary-numbers",
  "multiplication-of-binary-numbers",
  "division-of-binary-numbers",
  "decimal-places",
  "significant-figures",
  "factorisation-by-common-factors",
  "factorisation-of-quadratic-expressions",
  "difference-of-two-squares",
  "simple-equations-involving-fractions",
  "simultaneous-equations-elimination",
  "simultaneous-equations-substitution",
  "simultaneous-equations-graphical-method",
  "change-of-subject-of-formula",
  "direct-variation",
  "inverse-variation",
  "joint-and-partial-variation",
  "scale-factor",
  "enlargement-and-reduction",
  "tangent-of-an-angle",
  "sine-and-cosine-of-angles",
  "applications-of-trigonometry",
  "bisection-of-lines-and-angles",
  "construction-of-angles",
  "construction-of-triangles",
  "pythagoras-theorem",
  "cartesian-coordinates",
  "graphs-of-linear-equations",
  "area-of-triangles",
  "area-of-parallelograms",
  "area-of-trapeziums",
  "area-of-circles-and-sectors",
  "measures-of-central-tendency",
  "pie-charts",
  "histograms",
];

async function seedJSS3Curriculum() {
  await db.connect();

  try {
    await db.transaction(async (tx) => {
      const subject = await tx.orm.public.Subject
        .where({ code: "MATH" })
        .first();

      const classLevel = await tx.orm.public.ClassLevel
        .where({ code: "JSS3" })
        .first();

      if (!subject) {
        throw new Error("Mathematics subject not found.");
      }

      if (!classLevel) {
        throw new Error("JSS3 class level not found.");
      }

      const topics = await tx.orm.public.Topic
        .where({ subjectId: subject.id })
        .all();

      const topicBySlug = new Map(
        topics.map((topic) => [topic.slug, topic]),
      );

      const missingTopics = jss3TopicSlugs.filter(
        (slug) => !topicBySlug.has(slug),
      );

      if (missingTopics.length > 0) {
        throw new Error(
          `Missing topics: ${missingTopics.join(", ")}`,
        );
      }

      const examBodyCodes = [
        "NECO_BECE",
        "ANAMBRA_BECE",
      ];

      let totalMappings = 0;

      for (const examBodyCode of examBodyCodes) {
        const examBody = await tx.orm.public.ExamBody
          .where({ code: examBodyCode })
          .first();

        if (!examBody) {
          throw new Error(
            `Examination body not found: ${examBodyCode}`,
          );
        }

        const records = jss3TopicSlugs.map((slug, index) => {
          const topic = topicBySlug.get(slug)!;

          return {
            classLevelId: classLevel.id,
            examBodyId: examBody.id,
            topicId: topic.id,
            sequence: index + 1,
            isCore: true,
          };
        });

        await tx.orm.public.CurriculumTopic.createAll(
          records,
          {
            onConflict: "skip",
            conflictOn: [
              "classLevelId",
              "examBodyId",
              "topicId",
            ],
          },
        );

        totalMappings += records.length;

        console.log(
          `${examBodyCode}: ${records.length} topic mappings processed.`,
        );
      }

      console.log("\nJSS3 curriculum mapping completed.");
      console.log(`Total mappings processed: ${totalMappings}`);
    });
  } finally {
    await db.close();
  }
}

seedJSS3Curriculum().catch((error) => {
  console.error("JSS3 curriculum mapping failed:", error);
  process.exitCode = 1;
});
