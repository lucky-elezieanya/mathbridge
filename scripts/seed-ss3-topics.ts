
import { db } from "../src/prisma/db.ts";

type TopicNode = {
  name: string;
  slug: string;
  children?: TopicNode[];
};

const topicGroups: TopicNode[] = [
  {
    name: "Number and Numeration",
    slug: "number-and-numeration",
    children: [
      { name: "Logarithms", slug: "logarithms" },
      { name: "Modular Arithmetic", slug: "modular-arithmetic" },
      { name: "Surds", slug: "surds" },
      {
        name: "Sequences and Series",
        slug: "sequences-and-series",
        children: [
          { name: "Arithmetic Progression", slug: "arithmetic-progression" },
          { name: "Geometric Progression", slug: "geometric-progression" },
          { name: "Nth Term of a Sequence", slug: "nth-term-of-a-sequence" },
          { name: "Sum of Series", slug: "sum-of-series" },
        ],
      },
      {
        name: "Sets",
        slug: "sets",
        children: [
          { name: "Set Notation and Types of Sets", slug: "set-notation-and-types" },
          { name: "Union and Intersection of Sets", slug: "union-and-intersection-of-sets" },
          { name: "Complement of Sets", slug: "complement-of-sets" },
          { name: "Venn Diagrams", slug: "venn-diagrams" },
        ],
      },
      {
        name: "Logical Reasoning",
        slug: "logical-reasoning",
        children: [
          { name: "Simple and Compound Statements", slug: "simple-and-compound-statements" },
          { name: "Truth Tables", slug: "truth-tables" },
          { name: "Implication and Negation", slug: "implication-and-negation" },
        ],
      },
    ],
  },
  {
    name: "Algebraic Processes",
    slug: "algebraic-processes",
    children: [
      {
        name: "Matrices and Determinants",
        slug: "matrices-and-determinants",
        children: [
          { name: "Types and Order of Matrices", slug: "types-and-order-of-matrices" },
          { name: "Addition and Subtraction of Matrices", slug: "addition-and-subtraction-of-matrices" },
          { name: "Multiplication of Matrices", slug: "multiplication-of-matrices" },
          { name: "Transpose of a Matrix", slug: "transpose-of-a-matrix" },
          { name: "Determinants of Matrices", slug: "determinants-of-matrices" },
          { name: "Inverse of a Matrix", slug: "inverse-of-a-matrix" },
          { name: "Solving Equations Using Matrices", slug: "solving-equations-using-matrices" },
        ],
      },
      {
        name: "Algebraic Fractions",
        slug: "algebraic-fractions",
        children: [
          { name: "Simplification of Algebraic Fractions", slug: "simplification-of-algebraic-fractions" },
          { name: "Operations on Algebraic Fractions", slug: "operations-on-algebraic-fractions" },
        ],
      },
      {
        name: "Linear Inequalities",
        slug: "linear-inequalities",
        children: [
          { name: "Inequalities in One Variable", slug: "inequalities-in-one-variable" },
          { name: "Graphical Linear Inequalities", slug: "graphical-linear-inequalities" },
        ],
      },
      {
        name: "Quadratic Equations",
        slug: "quadratic-equations",
        children: [
          { name: "Solving Quadratic Equations", slug: "solving-quadratic-equations" },
          { name: "Quadratic Formula", slug: "quadratic-formula" },
          { name: "Formation of Quadratic Equations", slug: "formation-of-quadratic-equations" },
          { name: "Applications of Quadratic Equations", slug: "applications-of-quadratic-equations" },
        ],
      },
      {
        name: "Quadratic Graphs",
        slug: "quadratic-graphs",
        children: [
          { name: "Drawing Quadratic Graphs", slug: "drawing-quadratic-graphs" },
          { name: "Roots of Quadratic Equations from Graphs", slug: "roots-from-quadratic-graphs" },
        ],
      },
      {
        name: "Functions and Relations",
        slug: "functions-and-relations",
        children: [
          { name: "Domain and Range", slug: "domain-and-range" },
          { name: "Types of Functions", slug: "types-of-functions" },
          { name: "Composite Functions", slug: "composite-functions" },
          { name: "Inverse Functions", slug: "inverse-functions" },
        ],
      },
      {
        name: "Binary Operations",
        slug: "binary-operations",
        children: [
          { name: "Closure and Commutative Properties", slug: "closure-and-commutative-properties" },
          { name: "Associative and Distributive Properties", slug: "associative-and-distributive-properties" },
          { name: "Identity and Inverse Elements", slug: "identity-and-inverse-elements" },
        ],
      },
    ],
  },
  {
    name: "Measurement and Geometry",
    slug: "measurement-and-geometry",
    children: [
      {
        name: "Circle Theorems",
        slug: "circle-theorems",
        children: [
          { name: "Angles in the Same Segment", slug: "angles-in-the-same-segment" },
          { name: "Angle in a Semicircle", slug: "angle-in-a-semicircle" },
          { name: "Angles at the Centre and Circumference", slug: "angles-at-centre-and-circumference" },
          { name: "Angles in Opposite Segments", slug: "angles-in-opposite-segments" },
          { name: "Tangent and Radius Theorem", slug: "tangent-and-radius-theorem" },
          { name: "Alternate Segment Theorem", slug: "alternate-segment-theorem" },
        ],
      },
      {
        name: "Loci",
        slug: "loci",
        children: [
          { name: "Locus Equidistant from Two Points", slug: "locus-equidistant-from-two-points" },
          { name: "Locus Equidistant from Two Lines", slug: "locus-equidistant-from-two-lines" },
          { name: "Locus at a Fixed Distance from a Point", slug: "locus-fixed-distance-from-point" },
          { name: "Locus at a Fixed Distance from a Line", slug: "locus-fixed-distance-from-line" },
        ],
      },
      {
        name: "Surface Area of Solids",
        slug: "surface-area-of-solids",
        children: [
          { name: "Surface Area of Cylinders", slug: "surface-area-of-cylinders" },
          { name: "Surface Area of Cones", slug: "surface-area-of-cones" },
          { name: "Surface Area of Spheres", slug: "surface-area-of-spheres" },
          { name: "Surface Area of Pyramids and Prisms", slug: "surface-area-of-pyramids-and-prisms" },
        ],
      },
      {
        name: "Volumes of Solids",
        slug: "volumes-of-solids",
        children: [
          { name: "Volume of Cylinders", slug: "volume-of-cylinders" },
          { name: "Volume of Cones", slug: "volume-of-cones" },
          { name: "Volume of Spheres", slug: "volume-of-spheres" },
          { name: "Volume of Pyramids and Prisms", slug: "volume-of-pyramids-and-prisms" },
          { name: "Volumes of Similar Solids", slug: "volumes-of-similar-solids" },
        ],
      },
      {
        name: "Longitude and Latitude",
        slug: "longitude-and-latitude",
        children: [
          { name: "Latitude and Longitude", slug: "latitude-and-longitude" },
          { name: "Distance Along a Meridian", slug: "distance-along-a-meridian" },
          { name: "Distance Along a Parallel of Latitude", slug: "distance-along-a-parallel" },
          { name: "Time Differences Between Longitudes", slug: "time-differences-between-longitudes" },
        ],
      },
    ],
  },
  {
    name: "Coordinate Geometry",
    slug: "coordinate-geometry",
    children: [
      { name: "Gradient of a Straight Line", slug: "gradient-of-a-straight-line" },
      { name: "Distance Between Two Coordinates", slug: "distance-between-two-coordinates" },
      { name: "Midpoint of a Line Segment", slug: "midpoint-of-a-line-segment" },
      { name: "Equation of a Straight Line", slug: "equation-of-a-straight-line" },
      { name: "Intercepts of a Straight Line", slug: "intercepts-of-a-straight-line" },
    ],
  },
  {
    name: "Introductory Calculus",
    slug: "introductory-calculus",
    children: [
      {
        name: "Differentiation",
        slug: "differentiation",
        children: [
          { name: "First Principles of Differentiation", slug: "first-principles-of-differentiation" },
          { name: "Differentiation of Algebraic Functions", slug: "differentiation-of-algebraic-functions" },
          { name: "Applications of Differentiation", slug: "applications-of-differentiation" },
          { name: "Rates of Change", slug: "rates-of-change" },
          { name: "Maximum and Minimum Values", slug: "maximum-and-minimum-values" },
        ],
      },
      {
        name: "Integration",
        slug: "integration",
        children: [
          { name: "Integration of Algebraic Functions", slug: "integration-of-algebraic-functions" },
          { name: "Definite and Indefinite Integrals", slug: "definite-and-indefinite-integrals" },
          { name: "Applications of Integration", slug: "applications-of-integration" },
        ],
      },
    ],
  },
  {
    name: "Financial Arithmetic",
    slug: "financial-arithmetic",
    children: [
      { name: "Simple Interest", slug: "simple-interest" },
      { name: "Compound Interest", slug: "compound-interest" },
      { name: "Depreciation", slug: "depreciation" },
      { name: "Amortisation", slug: "amortisation" },
      { name: "Annuities", slug: "annuities" },
      { name: "Shares and Stocks", slug: "shares-and-stocks" },
      { name: "Bonds and Debentures", slug: "bonds-and-debentures" },
      { name: "Taxation and Value Added Tax", slug: "taxation-and-value-added-tax" },
    ],
  },
  {
    name: "Vectors and Transformations",
    slug: "vectors-and-transformations",
    children: [
      {
        name: "Vectors",
        slug: "vectors",
        children: [
          { name: "Magnitude of a Vector", slug: "magnitude-of-a-vector" },
          { name: "Equal and Parallel Vectors", slug: "equal-and-parallel-vectors" },
          { name: "Addition and Subtraction of Vectors", slug: "addition-and-subtraction-of-vectors" },
          { name: "Scalar Multiplication of Vectors", slug: "scalar-multiplication-of-vectors" },
          { name: "Cartesian Components of Vectors", slug: "cartesian-components-of-vectors" },
        ],
      },
      {
        name: "Geometrical Transformations",
        slug: "geometrical-transformations",
        children: [
          { name: "Reflection", slug: "reflection" },
          { name: "Rotation", slug: "rotation" },
          { name: "Translation", slug: "translation" },
          { name: "Enlargement", slug: "enlargement" },
        ],
      },
    ],
  },
  {
    name: "Everyday Statistics",
    slug: "everyday-statistics",
    children: [
      {
        name: "Frequency Distribution",
        slug: "frequency-distribution",
        children: [
          { name: "Grouped Frequency Tables", slug: "grouped-frequency-tables" },
          { name: "Cumulative Frequency", slug: "cumulative-frequency" },
          { name: "Frequency Polygons", slug: "frequency-polygons" },
          { name: "Ogive Curves", slug: "ogive-curves" },
        ],
      },
      {
        name: "Measures of Dispersion",
        slug: "measures-of-dispersion",
        children: [
          { name: "Range", slug: "range" },
          { name: "Quartiles and Interquartile Range", slug: "quartiles-and-interquartile-range" },
          { name: "Variance", slug: "variance" },
          { name: "Standard Deviation", slug: "standard-deviation" },
          { name: "Mean Deviation", slug: "mean-deviation" },
        ],
      },
    ],
  },
];

async function seedSS3Topics() {
  await db.connect();

  try {
    await db.transaction(async (tx) => {
      const subject = await tx.orm.public.Subject
        .where({ code: "MATH" })
        .first();

      if (!subject) {
        throw new Error("Mathematics subject not found.");
      }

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
            sortOrder,
            subjectId: subject.id,
            parentTopicId,
          },
          update: {
            name: node.name,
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

        const parentTopic = parent ?? await tx.orm.public.Topic.upsert({
          create: {
            name: group.name,
            slug: group.slug,
            sortOrder: 100,
            subjectId: subject.id,
            parentTopicId: null,
          },
          update: {
            name: group.name,
          },
          conflictOn: {
            subjectId: subject.id,
            slug: group.slug,
          },
        });

        for (let i = 0; i < (group.children ?? []).length; i++) {
          await saveTopic(group.children![i], parentTopic.id, i + 1);
        }
      }

      console.log("SS3 topic additions completed.");
      console.log(`Topics created or updated: ${count}`);
    });
  } finally {
    await db.close();
  }
}

seedSS3Topics().catch((error) => {
  console.error("SS3 topic seeding failed:", error);
  process.exitCode = 1;
});
