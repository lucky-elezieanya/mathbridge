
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
    children: [
      {
        name: "Rational and Non-Rational Numbers",
        slug: "rational-and-non-rational-numbers",
      },
      {
        name: "Binary Number System",
        slug: "binary-number-system",
      },
      {
        name: "Laws of Indices",
        slug: "laws-of-indices",
      },
      {
        name: "Square Roots",
        slug: "square-roots",
      },
    ],
  },
  {
    name: "Basic Operations",
    slug: "basic-operations",
    children: [
      {
        name: "Operations in Base Two",
        slug: "operations-in-base-two",
        children: [
          { name: "Addition of Binary Numbers", slug: "addition-of-binary-numbers" },
          { name: "Subtraction of Binary Numbers", slug: "subtraction-of-binary-numbers" },
          { name: "Multiplication of Binary Numbers", slug: "multiplication-of-binary-numbers" },
          { name: "Division of Binary Numbers", slug: "division-of-binary-numbers" },
        ],
      },
      {
        name: "Approximations",
        slug: "approximations",
        children: [
          { name: "Decimal Places", slug: "decimal-places" },
          { name: "Significant Figures", slug: "significant-figures" },
        ],
      },
    ],
  },
  {
    name: "Algebraic Processes",
    slug: "algebraic-processes",
    children: [
      {
        name: "Factorisation",
        slug: "factorisation",
        children: [
          { name: "Factorisation by Common Factors", slug: "factorisation-by-common-factors" },
          { name: "Factorisation of Quadratic Expressions", slug: "factorisation-of-quadratic-expressions" },
          { name: "Difference of Two Squares", slug: "difference-of-two-squares" },
        ],
      },
      {
        name: "Simple Equations Involving Fractions",
        slug: "simple-equations-involving-fractions",
      },
      {
        name: "Simultaneous Linear Equations",
        slug: "simultaneous-linear-equations",
        children: [
          { name: "Elimination Method", slug: "simultaneous-equations-elimination" },
          { name: "Substitution Method", slug: "simultaneous-equations-substitution" },
          { name: "Graphical Method", slug: "simultaneous-equations-graphical-method" },
        ],
      },
      {
        name: "Formulae and Substitution",
        slug: "formulae-and-substitution",
        children: [
          { name: "Change of Subject of a Formula", slug: "change-of-subject-of-formula" },
        ],
      },
      {
        name: "Variation",
        slug: "variation",
        children: [
          { name: "Direct Variation", slug: "direct-variation" },
          { name: "Inverse Variation", slug: "inverse-variation" },
          { name: "Joint and Partial Variation", slug: "joint-and-partial-variation" },
        ],
      },
    ],
  },
  {
    name: "Measurement and Geometry",
    slug: "measurement-and-geometry",
    children: [
      {
        name: "Similar Shapes",
        slug: "similar-shapes",
        children: [
          { name: "Scale Factor", slug: "scale-factor" },
          { name: "Enlargement and Reduction", slug: "enlargement-and-reduction" },
        ],
      },
      {
        name: "Trigonometry",
        slug: "trigonometry",
        children: [
          { name: "Tangent of an Angle", slug: "tangent-of-an-angle" },
          { name: "Sine and Cosine of Angles", slug: "sine-and-cosine-of-angles" },
          { name: "Applications of Trigonometry", slug: "applications-of-trigonometry" },
        ],
      },
      {
        name: "Geometrical Construction",
        slug: "geometrical-construction",
        children: [
          { name: "Bisection of Lines and Angles", slug: "bisection-of-lines-and-angles" },
          { name: "Construction of Angles", slug: "construction-of-angles" },
          { name: "Construction of Triangles", slug: "construction-of-triangles" },
        ],
      },
      {
        name: "Pythagoras Theorem",
        slug: "pythagoras-theorem",
      },
      {
        name: "Coordinate Geometry",
        slug: "coordinate-geometry",
        children: [
          { name: "Cartesian Coordinates", slug: "cartesian-coordinates" },
          { name: "Graphs of Linear Equations", slug: "graphs-of-linear-equations" },
        ],
      },
      {
        name: "Area of Plane Figures",
        slug: "area-of-plane-figures",
        children: [
          { name: "Area of Triangles", slug: "area-of-triangles" },
          { name: "Area of Parallelograms", slug: "area-of-parallelograms" },
          { name: "Area of Trapeziums", slug: "area-of-trapeziums" },
          { name: "Area of Circles and Sectors", slug: "area-of-circles-and-sectors" },
        ],
      },
    ],
  },
  {
    name: "Everyday Statistics",
    slug: "everyday-statistics",
    children: [
      {
        name: "Measures of Central Tendency",
        slug: "measures-of-central-tendency",
      },
      {
        name: "Pie Charts",
        slug: "pie-charts",
      },
      {
        name: "Histograms",
        slug: "histograms",
      },
    ],
  },
];

async function seedJSS3Topics() {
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

      let count = 0;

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

        count++;

        for (let i = 0; i < (node.children ?? []).length; i++) {
          await saveTopic(node.children![i], topic.id, i + 1);
        }
      }

      for (const group of topicGroups) {
        const parent = await tx.orm.public.Topic
          .where({
            subjectId: subject.id,
            slug: group.slug,
          })
          .first();

        if (!parent) {
          throw new Error(`Parent topic missing: ${group.slug}`);
        }

        for (let i = 0; i < (group.children ?? []).length; i++) {
          await saveTopic(group.children![i], parent.id, i + 1);
        }
      }

      console.log("JSS3 topic additions completed.");
      console.log(`Topics created or updated: ${count}`);
    });
  } finally {
    await db.close();
  }
}

seedJSS3Topics().catch((error) => {
  console.error("JSS3 topic seeding failed:", error);
  process.exitCode = 1;
});
