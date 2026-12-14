
import { db } from "../src/prisma/db.ts";

const waecTopicSlugs = [
  // Number and Numeration
  "binary-number-system",
  "addition-of-binary-numbers",
  "subtraction-of-binary-numbers",
  "multiplication-of-binary-numbers",
  "modular-arithmetic",
  "fractions",
  "operations-on-fractions",
  "decimals",
  "approximations",
  "decimal-places",
  "significant-figures",
  "indices-and-powers",
  "laws-of-indices",
  "logarithms",
  "sequences-and-series",
  "arithmetic-progression",
  "geometric-progression",
  "nth-term-of-a-sequence",
  "sets",
  "set-notation-and-types",
  "union-and-intersection-of-sets",
  "complement-of-sets",
  "venn-diagrams",
  "logical-reasoning",
  "simple-and-compound-statements",
  "truth-tables",
  "implication-and-negation",
  "rational-and-non-rational-numbers",
  "surds",
  "matrices-and-determinants",
  "types-and-order-of-matrices",
  "addition-and-subtraction-of-matrices",
  "multiplication-of-matrices",
  "determinants-of-matrices",
  "ratios-and-proportions",
  "percentages",
  "money-and-financial-arithmetic",
  "simple-interest",
  "compound-interest",
  "depreciation",
  "amortisation",
  "annuities",
  "shares-and-stocks",
  "bonds-and-debentures",
  "variation",
  "direct-variation",
  "inverse-variation",
  "joint-and-partial-variation",

  // Algebraic Processes
  "mathematical-expressions",
  "factorisation",
  "factorisation-by-common-factors",
  "factorisation-of-quadratic-expressions",
  "simple-equations",
  "simultaneous-linear-equations",
  "simple-equations-involving-fractions",
  "formulae-and-substitution",
  "change-of-subject-of-formula",
  "quadratic-equations",
  "solving-quadratic-equations",
  "quadratic-formula",
  "formation-of-quadratic-equations",
  "applications-of-quadratic-equations",
  "quadratic-graphs",
  "drawing-quadratic-graphs",
  "roots-from-quadratic-graphs",
  "linear-inequalities",
  "inequalities-in-one-variable",
  "algebraic-fractions",
  "simplification-of-algebraic-fractions",
  "operations-on-algebraic-fractions",
  "functions-and-relations",
  "types-of-functions",
  "binary-operations",

  // Mensuration
  "length-and-distance",
  "perimeter",
  "pythagoras-theorem",
  "area",
  "area-of-plane-figures",
  "area-of-triangles",
  "area-of-parallelograms",
  "area-of-trapeziums",
  "area-of-circles-and-sectors",
  "surface-area-of-solids",
  "surface-area-of-cylinders",
  "surface-area-of-cones",
  "surface-area-of-spheres",
  "surface-area-of-pyramids-and-prisms",
  "volumes-of-solids",
  "volume-of-cylinders",
  "volume-of-cones",
  "volume-of-spheres",
  "volume-of-pyramids-and-prisms",
  "volumes-of-similar-solids",
  "longitude-and-latitude",

  // Plane Geometry
  "angles",
  "plane-shapes",
  "polygons",
  "similar-shapes",
  "circles",
  "circle-theorems",
  "geometrical-construction",
  "bisection-of-lines-and-angles",
  "construction-of-angles",
  "construction-of-triangles",
  "loci",

  // Coordinate Geometry
  "coordinate-geometry",
  "cartesian-coordinates",
  "gradient-of-a-straight-line",
  "distance-between-two-coordinates",
  "midpoint-of-a-line-segment",
  "equation-of-a-straight-line",

  // Trigonometry
  "trigonometry",
  "sine-and-cosine-of-angles",
  "tangent-of-an-angle",
  "applications-of-trigonometry",
  "pythagoras-theorem",

  // Introductory Calculus
  "introductory-calculus",
  "differentiation",
  "differentiation-of-algebraic-functions",
  "integration",
  "integration-of-algebraic-functions",

  // Statistics and Probability
  "everyday-statistics",
  "frequency-distribution",
  "grouped-frequency-tables",
  "bar-charts",
  "pie-charts",
  "histograms",
  "frequency-polygons",
  "cumulative-frequency",
  "ogive-curves",
  "mean",
  "median",
  "mode",
  "measures-of-dispersion",
  "range",
  "quartiles-and-interquartile-range",
  "variance",
  "standard-deviation",
  "mean-deviation",
  "probability-and-chance",

  // Vectors and Transformation
  "vectors",
  "magnitude-of-a-vector",
  "equal-and-parallel-vectors",
  "addition-and-subtraction-of-vectors",
  "scalar-multiplication-of-vectors",
  "cartesian-components-of-vectors",
  "geometrical-transformations",
  "reflection",
  "rotation",
  "translation",
];

async function seedSS3Curriculum() {
  await db.connect();

  try {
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
        throw new Error(
          "Mathematics, SS3 or WAEC record was not found."
        );
      }

      const allTopics = await tx.orm.public.Topic
        .where({ subjectId: subject.id })
        .all();

      const topicBySlug = new Map(
        allTopics.map((topic) => [topic.slug, topic])
      );

      const uniqueSlugs = [...new Set(waecTopicSlugs)];

      const missingSlugs = uniqueSlugs.filter(
        (slug) => !topicBySlug.has(slug)
      );

      if (missingSlugs.length > 0) {
        console.log("Topics requiring addition or slug correction:");

        for (const slug of missingSlugs) {
          console.log(`- ${slug}`);
        }

        throw new Error(
          `${missingSlugs.length} WAEC topic slugs are missing. No mappings were inserted.`
        );
      }

      const records = uniqueSlugs.map((slug, index) => ({
        classLevelId: classLevel.id,
        examBodyId: examBody.id,
        topicId: topicBySlug.get(slug)!.id,
        sequence: index + 1,
        isCore: true,
      }));

      await tx.orm.public.CurriculumTopic.createAll(records, {
        onConflict: "skip",
        conflictOn: [
          "classLevelId",
          "examBodyId",
          "topicId",
        ],
      });

      console.log("SS3 WAEC curriculum mapping completed.");
      console.log(`Unique topics processed: ${records.length}`);
    });
  } finally {
    await db.close();
  }
}

seedSS3Curriculum().catch((error) => {
  console.error("SS3 WAEC curriculum mapping failed:", error);
  process.exitCode = 1;
});
