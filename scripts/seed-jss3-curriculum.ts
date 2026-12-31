
import { db } from "../src/prisma/db.ts";

const curriculumSections = [
  {
    name: "Number and Numeration",
    description: "Section A: Number and Numeration",
    subtopics: [
      "Whole Numbers and Numerical Expressions",
      "Number Bases and Binary Number System",
      "Addition of Binary Numbers",
      "Subtraction of Binary Numbers",
      "Multiplication of Binary Numbers",
      "Division of Binary Numbers",
      "Conversion Between Binary Numbers and Other Bases",
      "Rational and Non-Rational Numbers",
      "Factors, Multiples, HCF and LCM",
      "Fractions, Decimals and Percentages",
      "Ratio, Proportion and Rates",
      "Direct and Inverse Proportion",
      "Approximation and Estimation",
      "Standard Form",
      "Indices and Laws of Indices",
      "Modular Arithmetic",
    ],
  },
  {
    name: "Algebraic Processes",
    description: "Section B: Algebraic Processes",
    subtopics: [
      "Algebraic Expressions and Substitution",
      "Expressions Involving Brackets and Fractions",
      "Formation and Translation of Algebraic Expressions",
      "Factorisation of Algebraic Expressions",
      "Simple Equations Involving Fractions",
      "Linear Equations and Word Problems",
      "Simultaneous Linear Equations",
      "Graphical Solution of Simultaneous Linear Equations",
      "Solution of Simultaneous Equations by Elimination",
      "Solution of Simultaneous Equations by Substitution",
      "Change of Subject of Formulae",
      "Direct, Inverse, Joint and Partial Variation",
      "Algebraic Word Problems",
      "Linear Inequalities",
    ],
  },
  {
    name: "Geometry and Construction",
    description: "Section C: Geometry and Construction",
    subtopics: [
      "Angles and Parallel Lines",
      "Properties of Triangles",
      "Properties of Quadrilaterals and Polygons",
      "Similar Shapes",
      "Enlargement and Scale Factors",
      "Lengths, Areas and Volumes of Similar Figures",
      "Geometrical Constructions",
      "Construction of Angles and Plane Shapes",
      "Loci",
      "Bearings and Scale Drawings",
      "Circle Geometry",
    ],
  },
  {
    name: "Mensuration",
    description: "Section D: Mensuration",
    subtopics: [
      "Lengths and Perimeters",
      "Perimeter of Plane Figures",
      "Area of Triangles",
      "Area of Parallelograms",
      "Area of Trapeziums",
      "Area of Circles",
      "Area of Sectors",
      "Circumference of Circles",
      "Surface Areas of Solid Shapes",
      "Volumes of Solid Shapes",
      "Mensuration and Real-Life Word Problems",
    ],
  },
  {
    name: "Statistics and Probability",
    description: "Section E: Statistics and Probability",
    subtopics: [
      "Data Collection and Organisation",
      "Frequency Distribution Tables",
      "Measures of Central Tendency",
      "Mean, Median and Mode",
      "Range and Interpretation of Data",
      "Data Presentation",
      "Bar Charts and Pie Charts",
      "Elementary Probability",
      "Probability Experiments and Outcomes",
    ],
  },
  {
    name: "Introductory Trigonometry",
    description: "Section F: Introductory Trigonometry",
    subtopics: [
      "Trigonometric Ratios of Acute Angles",
      "Sine, Cosine and Tangent",
      "Applications of Trigonometric Ratios",
      "Trigonometry of Right-Angled Triangles",
      "Angles of Elevation and Depression",
      "Heights and Distances",
      "Measurement Using Clinometers",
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
        .where({ code: "JSS3" })
        .select("id", "name", "code")
        .first();

      if (!classLevel) {
        throw new Error('Class level "JSS3" was not found.');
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
        .map((section, index) => ({
          name: section.name,
          slug: slugify(section.name),
          description: section.description,
          sequence: index + 1,
          isCore: true,
          curriculumId: curriculum.id,
        }))
        .filter(
          (section) => !existingMajorSlugs.has(section.slug),
        );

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

      console.log("JSS3 Mathematics curriculum seeding completed.");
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
  console.error("JSS3 curriculum seeding failed:", error);
  process.exitCode = 1;
});
