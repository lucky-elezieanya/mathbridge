
import { db } from "../src/prisma/db.ts";

type TopicNode = {
  name: string;
  slug: string;
  description?: string;
  children?: TopicNode[];
};

const topicGroups: TopicNode[] = [
  {
    name: "Number and Numeration",
    slug: "number-and-numeration",
    description: "Numbers, their properties and representations.",
    children: [
      { name: "Whole Numbers", slug: "whole-numbers" },
      { name: "Place Value and Number Representation", slug: "place-value-and-number-representation" },
      { name: "Factors and Multiples", slug: "factors-and-multiples" },
      {
        name: "Fractions",
        slug: "fractions",
        children: [
          { name: "Types of Fractions", slug: "types-of-fractions" },
          { name: "Equivalent Fractions", slug: "equivalent-fractions" },
          { name: "Comparing and Ordering Fractions", slug: "comparing-and-ordering-fractions" },
          { name: "Operations on Fractions", slug: "operations-on-fractions" },
        ],
      },
      { name: "Decimals", slug: "decimals" },
      { name: "Ratios and Proportions", slug: "ratios-and-proportions" },
      { name: "Percentages", slug: "percentages" },
      { name: "Indices and Powers", slug: "indices-and-powers" },
    ],
  },
  {
    name: "Basic Operations",
    slug: "basic-operations",
    description: "Fundamental arithmetic operations and their applications.",
    children: [
      { name: "Addition and Subtraction", slug: "addition-and-subtraction" },
      { name: "Multiplication", slug: "multiplication" },
      { name: "Division", slug: "division" },
      { name: "Order of Operations (BODMAS)", slug: "order-of-operations-bodmas" },
      { name: "Estimation and Approximation", slug: "estimation-and-approximation" },
      { name: "Mental Arithmetic", slug: "mental-arithmetic" },
      { name: "Word Problems", slug: "word-problems" },
    ],
  },
  {
    name: "Algebraic Processes",
    slug: "algebraic-processes",
    description: "Patterns, mathematical expressions and simple equations.",
    children: [
      { name: "Number Patterns", slug: "number-patterns" },
      { name: "Mathematical Expressions", slug: "mathematical-expressions" },
      { name: "Open Sentences", slug: "open-sentences" },
      { name: "Simple Equations", slug: "simple-equations" },
      { name: "Finding Unknown Numbers", slug: "finding-unknown-numbers" },
    ],
  },
  {
    name: "Measurement and Geometry",
    slug: "measurement-and-geometry",
    description: "Measurement, shapes, space and geometric relationships.",
    children: [
      { name: "Money and Financial Arithmetic", slug: "money-and-financial-arithmetic" },
      { name: "Length and Distance", slug: "length-and-distance" },
      { name: "Mass and Weight", slug: "mass-and-weight" },
      { name: "Time", slug: "time" },
      { name: "Temperature", slug: "temperature" },
      { name: "Perimeter", slug: "perimeter" },
      { name: "Area", slug: "area" },
      { name: "Volume and Capacity", slug: "volume-and-capacity" },
      { name: "Speed", slug: "speed" },
      { name: "Plane Shapes", slug: "plane-shapes" },
      { name: "Three-Dimensional Shapes", slug: "three-dimensional-shapes" },
      { name: "Angles", slug: "angles" },
      { name: "Circles", slug: "circles" },
      { name: "Polygons", slug: "polygons" },
      { name: "Scale Drawing", slug: "scale-drawing" },
    ],
  },
  {
    name: "Everyday Statistics",
    slug: "everyday-statistics",
    description: "Collecting, organising, interpreting and analysing data.",
    children: [
      { name: "Data Collection", slug: "data-collection" },
      { name: "Tables and Data Presentation", slug: "tables-and-data-presentation" },
      { name: "Pictograms", slug: "pictograms" },
      { name: "Bar Charts", slug: "bar-charts" },
      { name: "Mean", slug: "mean" },
      { name: "Median", slug: "median" },
      { name: "Mode", slug: "mode" },
      { name: "Probability and Chance", slug: "probability-and-chance" },
    ],
  },
];

async function seedTopics() {
  await db.connect();

  try {
    await db.transaction(async (tx) => {
     const subject = await tx.orm.public.Subject.upsert({
          create: {
            name: "Mathematics",
            code: "MATH",
          },
          update: {
            name: "Mathematics",
          },
          conflictOn: { code: "MATH" },
        });

      if (!subject) {
        throw new Error(
          "Mathematics subject not found. Run the main seed script first.",
        );
      }

      let createdOrUpdated = 0;

      async function saveTopic(
        node: TopicNode,
        parentTopicId: string | null,
        sortOrder: number,
      ) {
        const topic = await tx.orm.public.Topic.upsert({
          create: {
            name: node.name,
            slug: node.slug,
            description: node.description,
            sortOrder,
            subjectId: subject.id,
            parentTopicId,
          },
          update: {
            name: node.name,
            description: node.description,
            sortOrder,
            parentTopicId,
          },
          conflictOn: {
            subjectId: subject.id,
            slug: node.slug,
          },
        });

        createdOrUpdated++;

        for (let i = 0; i < (node.children ?? []).length; i++) {
          await saveTopic(node.children![i], topic.id, i + 1);
        }
      }

      for (let i = 0; i < topicGroups.length; i++) {
        await saveTopic(topicGroups[i], null, i + 1);
      }

      console.log("Common Entrance topic hierarchy seeded.");
      console.log(`Topics created or updated: ${createdOrUpdated}`);
    });
  } finally {
    await db.close();
  }
}

seedTopics().catch((error) => {
  console.error("Topic seeding failed:", error);
  process.exitCode = 1;
});
