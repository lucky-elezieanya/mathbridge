
import { db } from "../src/prisma/db.ts";

const topicsToAdd = [
  // Number and Numeration
  { slug: "integers", name: "Integers", parent: "number-and-numeration" },
  { slug: "standard-form", name: "Standard Form", parent: "number-and-numeration" },
  { slug: "error-and-approximation", name: "Errors and Approximation", parent: "number-and-numeration" },

  // Ratio, proportion and rates
  { slug: "rates", name: "Rates", parent: "number-and-numeration" },
  { slug: "foreign-exchange", name: "Foreign Exchange", parent: "number-and-numeration" },
  { slug: "financial-partnerships", name: "Financial Partnerships", parent: "number-and-numeration" },

  // Algebraic Processes
  { slug: "graphs-of-linear-equations", name: "Graphs of Linear Equations", parent: "algebraic-processes" },
  { slug: "interpretation-of-graphs", name: "Interpretation of Graphs", parent: "algebraic-processes" },

  // Financial arithmetic
  { slug: "commission", name: "Commission", parent: "money-and-financial-arithmetic" },
  { slug: "discount", name: "Discount", parent: "money-and-financial-arithmetic" },
  { slug: "profit-and-loss", name: "Profit and Loss", parent: "money-and-financial-arithmetic" },
  { slug: "hire-purchase", name: "Hire Purchase", parent: "money-and-financial-arithmetic" },

  // Mensuration and trigonometry
  { slug: "bearings", name: "Bearings", parent: "measurement-and-geometry" },
  { slug: "elevation-and-depression", name: "Angles of Elevation and Depression", parent: "measurement-and-geometry" },
];

const invalidSlugs = [
  // Ghana-specific content
  "modular-arithmetic",
  "logical-reasoning",
  "simple-and-compound-statements",
  "truth-tables",
  "implication-and-negation",
  "binary-operations",
  "functions-and-relations",
  "types-of-functions",
  "equation-of-a-straight-line",

  // Matrices and determinants
  "matrices-and-determinants",
  "types-and-order-of-matrices",
  "addition-and-subtraction-of-matrices",
  "multiplication-of-matrices",
  "determinants-of-matrices",

  // Calculus
  "introductory-calculus",
  "differentiation",
  "differentiation-of-algebraic-functions",
  "integration",
  "integration-of-algebraic-functions",

  // Advanced financial topics outside this syllabus
  "amortisation",
  "annuities",
  "bonds-and-debentures",
  "shares-and-stocks",

  // Ghana-specific vectors section
  "vectors",
  "addition-and-subtraction-of-vectors",
  "cartesian-components-of-vectors",
  "equal-and-parallel-vectors",
  "magnitude-of-a-vector",
  "scalar-multiplication-of-vectors",
];

async function main() {
  await db.transaction(async (tx) => {
    const subject = await tx.orm.public.Subject
      .where({ code: "MATH" })
      .first();

    const classLevel = await tx.orm.public.ClassLevel
      .where({ code: "SS3" })
      .first();

    const examBody = await tx.orm.public.ExamBody
      .where({ code: "WAEC" })
      .first();

    if (!subject || !classLevel || !examBody) {
      throw new Error("Mathematics, SS3, or WAEC record not found.");
    }

    const parentIds = new Map<string, string>();

    for (const parentSlug of [
      ...new Set(topicsToAdd.map((topic) => topic.parent)),
    ]) {
      const parent = await tx.orm.public.Topic
        .where({
          subjectId: subject.id,
          slug: parentSlug,
        })
        .first();

      if (!parent) {
        throw new Error(
          `Required parent topic not found: ${parentSlug}. No changes committed.`,
        );
      }

      parentIds.set(parentSlug, parent.id);
    }

    // Create missing topics or reuse existing topics by subject + slug.
    const resolvedTopics = new Map<string, string>();

    for (const topic of topicsToAdd) {
      const parentTopicId = parentIds.get(topic.parent)!;

      const savedTopic = await tx.orm.public.Topic.upsert({
        create: {
          subjectId: subject.id,
          parentTopicId,
          slug: topic.slug,
          name: topic.name,
          sortOrder: 0,
        },
        update: {
          name: topic.name,
          parentTopicId,
        },
        conflictOn: {
          subjectId: subject.id,
          slug: topic.slug,
        },
      });

      resolvedTopics.set(topic.slug, savedTopic.id);
    }

    // Remove only the specified SS3-WAEC associations.
    // The shared Topic records themselves are never deleted.
    let removedMappings = 0;

    for (const slug of invalidSlugs) {
      const topic = await tx.orm.public.Topic
        .where({
          subjectId: subject.id,
          slug,
        })
        .first();

      if (!topic) continue;

 const deleted = await tx.orm.public.CurriculumTopic
      .where({
        classLevelId: classLevel.id,
        examBodyId: examBody.id,
        topicId: topic.id,
      })
      .deleteAll();

    removedMappings += deleted.length;
    }

    // Add the newly required topics to SS3-WAEC.
    const mappingRecords = [...resolvedTopics.entries()].map(
      ([, topicId], index) => ({
        classLevelId: classLevel.id,
        examBodyId: examBody.id,
        topicId,
        sequence: 200 + index,
        isCore: true,
      }),
    );

    const createdMappings = await tx.orm.public.CurriculumTopic.createAll(
      mappingRecords,
      {
        onConflict: "skip",
        conflictOn: ["classLevelId", "examBodyId", "topicId"],
      },
    );

    console.log("SS3 WAEC correction completed.");
    console.log(`New topic records resolved: ${resolvedTopics.size}`);
    console.log(`Existing SS3-WAEC mappings removed: ${removedMappings}`);
    console.log(`New curriculum mappings inserted: ${createdMappings.length}`);
  });
}

main().catch((error) => {
  console.error("SS3 WAEC correction failed:", error);
  process.exitCode = 1;
});
