
import { db } from "../src/prisma/db.ts";

const curriculumSections = [
  {
    name: "Number and Numeration",
    description: "Section A: Number and Numeration",
    subtopics: [
      "Number Bases",
      "Modular Arithmetic",
      "Fractions, Decimals and Approximations",
      "Indices",
      "Logarithms",
      "Sequence and Series",
      "Sets",
      "Logical Reasoning",
      "Integers and Rational Numbers",
      "Surds (Radicals)",
      "Matrices and Determinants",
      "Ratio, Proportions and Rates",
      "Percentages and Financial Arithmetic",
      "Variation",
    ],
  },
  {
    name: "Algebraic Processes",
    description: "Section B: Algebraic Processes",
    subtopics: [
      "Algebraic Expressions",
      "Simple Operations on Algebraic Expressions",
      "Solution of Linear Equations",
      "Change of Subject of a Formula / Relation",
      "Quadratic Equations",
      "Graphs of Linear and Quadratic Functions",
      "Linear Inequalities",
      "Algebraic Fractions",
    ],
  },
  {
    name: "Mensuration",
    description: "Section C: Mensuration",
    subtopics: [
      "Lengths and Perimeters",
      "Areas of Plane Shapes",
      "Surface Areas and Volumes of Solid Shapes",
    ],
  },
  {
    name: "Plane Geometry",
    description: "Section D: Plane Geometry",
    subtopics: [
      "Angles and Parallel Lines",
      "Triangles and Polygons",
      "Circles (Chord and Angle Theorems)",
      "Geometrical Constructions and Loci",
    ],
  },
  {
    name: "Coordinate Geometry, Vectors and Transformations",
    description:
      "Section E: Coordinate Geometry, Vectors and Transformations",
    subtopics: [
      "Coordinate Geometry of Straight Lines",
      "Vectors in Two Dimensions",
      "Transformations in the Cartesian Plane",
    ],
  },
  {
    name: "Trigonometry",
    description: "Section F: Trigonometry",
    subtopics: [
      "Trigonometric Ratios and Graphs",
      "Sine and Cosine Rules, Elevation, Depression and Bearings",
    ],
  },
  {
    name: "Introductory Calculus",
    description: "Section G: Introductory Calculus",
    subtopics: [
      "Differentiation of Algebraic Functions",
      "Integration of Simple Algebraic Functions",
    ],
  },
  {
    name: "Statistics and Probability",
    description: "Section H: Statistics and Probability",
    subtopics: [
      "Statistics and Data Representation",
      "Probability",
    ],
  },
] as const;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function seedCurriculum() {
  await db.connect();

  try {
    await db.transaction(async (tx) => {
      const classLevel = await tx.orm.public.ClassLevel
        .where({ code: "SS3" })
        .select("id", "name", "code")
        .first();

      if (!classLevel) {
        throw new Error('Class level "SS3" was not found.');
      }

      const subject = await tx.orm.public.Subject
        .where({ code: "MATH" })
        .select("id", "name", "code")
        .first();

      if (!subject) {
        throw new Error('Subject "MATH" was not found.');
      }

      let curriculum = await tx.orm.public.Curriculum
        .where({
          classLevelId: classLevel.id,
          subjectId: subject.id,
        })
        .select("id")
        .first();

      if (!curriculum) {
        curriculum = await tx.orm.public.Curriculum.create({
          classLevelId: classLevel.id,
          subjectId: subject.id,
        });
      }

      // Fetch existing major topics for this curriculum.
      const existingMajorTopics = await tx.orm.public.CurriculumTopic
        .where({ curriculumId: curriculum.id })
        .select("id", "slug")
        .all();

      const existingMajorSlugs = new Set(
        existingMajorTopics.map((item) => item.slug),
      );

      // Create only missing major topics.
      const missingMajorTopics = curriculumSections
        .filter((section) => !existingMajorSlugs.has(slugify(section.name)))
        .map((section, index) => ({
          name: section.name,
          slug: slugify(section.name),
          description: section.description,
          sequence: curriculumSections.indexOf(section) + 1,
          isCore: true,
          curriculumId: curriculum.id,
        }));

      if (missingMajorTopics.length > 0) {
        await tx.orm.public.CurriculumTopic.createAll(
          missingMajorTopics,
        );
      }

      // Fetch all major topics, including newly created ones.
      const majorTopics = await tx.orm.public.CurriculumTopic
        .where({ curriculumId: curriculum.id })
        .select("id", "slug")
        .all();

      const majorTopicMap = new Map(
        majorTopics.map((item) => [item.slug, item.id]),
      );

      // Fetch existing subtopics in one query.
      const majorTopicIds = majorTopics.map((item) => item.id);

      const existingSubtopics = majorTopicIds.length
        ? await tx.orm.public.Topic
            .where((topic) =>
              topic.curriculumTopicId.in(majorTopicIds),
            )
            .select("id", "slug", "curriculumTopicId")
            .all()
        : [];

      const existingSubtopicKeys = new Set(
        existingSubtopics.map(
          (item) => `${item.curriculumTopicId}:${item.slug}`,
        ),
      );

      // Prepare missing subtopics.
      const missingSubtopics = curriculumSections.flatMap(
        (section) => {
          const curriculumTopicId = majorTopicMap.get(
            slugify(section.name),
          );

          if (!curriculumTopicId) {
            throw new Error(
              `Major topic "${section.name}" could not be resolved.`,
            );
          }

          return section.subtopics
            .map((name, index) => ({
              name,
              slug: slugify(name),
              description: undefined,
              sortOrder: index + 1,
              curriculumTopicId,
            }))
            .filter(
              (topic) =>
                !existingSubtopicKeys.has(
                  `${curriculumTopicId}:${topic.slug}`,
                ),
            );
        },
      );

      if (missingSubtopics.length > 0) {
        await tx.orm.public.Topic.createAll(
          missingSubtopics.map(
            ({ description, ...topic }) => topic,
          ),
        );
      }

      console.log("SS3 Mathematics curriculum seeding completed.");
      console.log(`Class level: ${classLevel.name}`);
      console.log(`Subject: ${subject.name}`);
      console.log(
        `Major topics created: ${missingMajorTopics.length}`,
      );
      console.log(
        `Subtopics created: ${missingSubtopics.length}`,
      );
      console.log(
        `Existing major topics preserved: ${existingMajorTopics.length}`,
      );
      console.log(
        `Existing subtopics preserved: ${existingSubtopics.length}`,
      );
    });
  } finally {
    await db.close();
  }
}

seedCurriculum().catch((error) => {
  console.error("Curriculum seeding failed:", error);
  process.exitCode = 1;
});
