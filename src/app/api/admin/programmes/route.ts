import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) => typeof item === "string" && item.trim().length > 0
    )
  );
}

function normalizeStringArray(value: string[]) {
  return value.map((item) => item.trim());
}

function normalizeSlug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function isValidCheckoutUrl(value: string) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

export async function GET() {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 }
      );
    }

    const [
      programmes,
      programmeClassLevels,
      programmeExamBodies,
      subjects,
      classLevels,
      examBodies,
    ] = await Promise.all([
      db.orm.public.Programme
        .select(
          "id",
          "name",
          "shortName",
          "slug",
          "category",
          "description",
          "introduction",
          "objectives",
          "learningFeatures",
          "assessmentFeatures",
          "price",
          "isActive",
          "checkoutUrl",
          "subjectId",
          "createdAt",
          "updatedAt"
        )
        .include("subject", (subject) =>
          subject.select("id", "name", "code")
        )
        .orderBy((programme) => programme.createdAt.desc())
        .all(),

      db.orm.public.ProgrammeClassLevel
        .select("programmeId", "classLevelId")
        .all(),

      db.orm.public.ProgrammeExamBody
        .select("programmeId", "examBodyId")
        .all(),

      db.orm.public.Subject
        .select("id", "name", "code")
        .orderBy((subject) => subject.name.asc())
        .all(),

      db.orm.public.ClassLevel
        .select("id", "name", "code", "sortOrder")
        .orderBy((classLevel) => classLevel.sortOrder.asc())
        .all(),

      db.orm.public.ExamBody
        .select("id", "name", "code")
        .orderBy((examBody) => examBody.name.asc())
        .all(),
    ]);

    const programmeData = programmes.map((programme) => ({
      ...programme,
      price: Number(programme.price),
      objectives: programme.objectives ?? [],
      learningFeatures: programme.learningFeatures ?? [],
      assessmentFeatures: programme.assessmentFeatures ?? [],
      classLevels: programmeClassLevels
        .filter((item) => item.programmeId === programme.id)
        .map((item) =>
          classLevels.find((level) => level.id === item.classLevelId) ?? null
        )
        .filter((item) => item !== null),
      examBodies: programmeExamBodies
        .filter((item) => item.programmeId === programme.id)
        .map((item) =>
          examBodies.find((body) => body.id === item.examBodyId) ?? null
        )
        .filter((item) => item !== null),
    }));

    return NextResponse.json({
      programmes: programmeData,
      filters: {
        subjects,
        classLevels,
        examBodies,
      },
    });
  } catch (error) {
    console.error("GET /api/admin/programmes error:", error);

    return NextResponse.json(
      { message: "Unable to fetch programmes." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 }
      );
    }

    const origin = request.headers.get("origin");

    if (origin && origin !== new URL(request.url).origin) {
      return NextResponse.json(
        { message: "Invalid request origin." },
        { status: 403 }
      );
    }

    const body: unknown = await request.json();

    if (!isRecord(body)) {
      return NextResponse.json(
        { message: "Invalid request body." },
        { status: 400 }
      );
    }

    const name =
      typeof body.name === "string" ? body.name.trim() : "";

    const shortName =
      typeof body.shortName === "string" ? body.shortName.trim() : "";

    const slugInput =
      typeof body.slug === "string" && body.slug.trim()
        ? body.slug
        : name;

    const slug = normalizeSlug(slugInput);

    const category =
      typeof body.category === "string" ? body.category.trim() : "";

    const description =
      typeof body.description === "string" ? body.description.trim() : "";

    const introduction =
      typeof body.introduction === "string" ? body.introduction.trim() : "";

    const objectivesInput = body.objectives ?? [];
    const learningFeaturesInput = body.learningFeatures ?? [];
    const assessmentFeaturesInput = body.assessmentFeatures ?? [];

    const subjectId =
      typeof body.subjectId === "string" ? body.subjectId.trim() : "";

    const classLevelIds = body.classLevelIds;
    const examBodyIds = body.examBodyIds;

    const priceInput =
      typeof body.price === "string" || typeof body.price === "number"
        ? String(body.price).trim()
        : "";

    const checkoutUrl =
      typeof body.checkoutUrl === "string" ? body.checkoutUrl.trim() : "";

    const isActive =
      body.isActive === undefined ? true : body.isActive;

    if (!name || name.length > 150) {
      return NextResponse.json(
        { message: "Enter a programme name of no more than 150 characters." },
        { status: 400 }
      );
    }

    if (!shortName || shortName.length > 100) {
      return NextResponse.json(
        { message: "Enter a short programme name of no more than 100 characters." },
        { status: 400 }
      );
    }

    if (!slug || slug.length > 120) {
      return NextResponse.json(
        { message: "Enter a valid programme slug." },
        { status: 400 }
      );
    }

    if (!category || category.length > 100) {
      return NextResponse.json(
        { message: "Enter a programme category of no more than 100 characters." },
        { status: 400 }
      );
    }

    if (!subjectId) {
      return NextResponse.json(
        { message: "Select a subject." },
        { status: 400 }
      );
    }

    if (
      !isStringArray(classLevelIds) ||
      classLevelIds.length === 0 ||
      new Set(classLevelIds).size !== classLevelIds.length
    ) {
      return NextResponse.json(
        { message: "Select at least one valid class level." },
        { status: 400 }
      );
    }

    if (
      examBodyIds !== undefined &&
      (!isStringArray(examBodyIds) ||
        new Set(examBodyIds).size !== examBodyIds.length)
    ) {
      return NextResponse.json(
        { message: "Select valid exam bodies." },
        { status: 400 }
      );
    }

    if (
      !isStringArray(objectivesInput) ||
      !isStringArray(learningFeaturesInput) ||
      !isStringArray(assessmentFeaturesInput)
    ) {
      return NextResponse.json(
        { message: "Programme content lists must contain valid, non-empty text entries." },
        { status: 400 }
      );
    }

    const objectives = normalizeStringArray(objectivesInput);
    const learningFeatures = normalizeStringArray(learningFeaturesInput);
    const assessmentFeatures = normalizeStringArray(assessmentFeaturesInput);

    const selectedExamBodyIds = (examBodyIds ?? []) as string[];

    if (!/^\d{1,8}(\.\d{1,2})?$/.test(priceInput)) {
      return NextResponse.json(
        { message: "Enter a valid price with no more than two decimal places." },
        { status: 400 }
      );
    }

    const price = Number(priceInput);

    if (!Number.isFinite(price) || price <= 0) {
      return NextResponse.json(
        { message: "Programme price must be greater than zero." },
        { status: 400 }
      );
    }

    if (checkoutUrl && !isValidCheckoutUrl(checkoutUrl)) {
      return NextResponse.json(
        { message: "Enter a valid HTTPS checkout URL." },
        { status: 400 }
      );
    }

    if (typeof isActive !== "boolean") {
      return NextResponse.json(
        { message: "Invalid programme status." },
        { status: 400 }
      );
    }

    if (description.length > 1000 || introduction.length > 3000) {
      return NextResponse.json(
        { message: "Programme description or introduction is too long." },
        { status: 400 }
      );
    }

    const allContent = [
      ...objectives,
      ...learningFeatures,
      ...assessmentFeatures,
    ];

    if (allContent.some((item) => item.length > 500)) {
      return NextResponse.json(
        { message: "Each programme content entry must not exceed 500 characters." },
        { status: 400 }
      );
    }

    if (
      objectives.length > 30 ||
      learningFeatures.length > 30 ||
      assessmentFeatures.length > 30
    ) {
      return NextResponse.json(
        { message: "Each programme content list can contain at most 30 entries." },
        { status: 400 }
      );
    }

    const result = await db.transaction(async (tx) => {
      const existingProgramme = await tx.orm.public.Programme
        .where({ slug })
        .first();

      if (existingProgramme) {
        throw new Error("PROGRAMME_SLUG_EXISTS");
      }

      const subject = await tx.orm.public.Subject
        .where({ id: subjectId })
        .first();

      if (!subject) {
        throw new Error("SUBJECT_NOT_FOUND");
      }

      const availableClassLevels = await tx.orm.public.ClassLevel
        .select("id")
        .all();

      const availableClassLevelIds = new Set(
        availableClassLevels.map((item) => item.id)
      );

      if (classLevelIds.some((id) => !availableClassLevelIds.has(id))) {
        throw new Error("INVALID_CLASS_LEVEL");
      }

      const availableExamBodies = await tx.orm.public.ExamBody
        .select("id")
        .all();

      const availableExamBodyIds = new Set(
        availableExamBodies.map((item) => item.id)
      );

      if (
        selectedExamBodyIds.some((id) => !availableExamBodyIds.has(id))
      ) {
        throw new Error("INVALID_EXAM_BODY");
      }

      const programme = await tx.orm.public.Programme.create({
        name,
        shortName,
        slug,
        category,
        description: description || null,
        introduction: introduction || null,
        objectives,
        learningFeatures,
        assessmentFeatures,
        subjectId,
        price: priceInput,
        checkoutUrl: checkoutUrl || null,
        isActive,
      });

      await tx.orm.public.ProgrammeClassLevel.createAll(
        classLevelIds.map((classLevelId) => ({
          programmeId: programme.id,
          classLevelId,
        }))
      );

      if (selectedExamBodyIds.length > 0) {
        await tx.orm.public.ProgrammeExamBody.createAll(
          selectedExamBodyIds.map((examBodyId) => ({
            programmeId: programme.id,
            examBodyId,
          }))
        );
      }

      return programme;
    });

    return NextResponse.json(
      {
        message: "Programme created successfully.",
        programme: {
          ...result,
          price: Number(result.price),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "PROGRAMME_SLUG_EXISTS") {
        return NextResponse.json(
          { message: "A programme with this slug already exists." },
          { status: 409 }
        );
      }

      if (error.message === "SUBJECT_NOT_FOUND") {
        return NextResponse.json(
          { message: "The selected subject does not exist." },
          { status: 400 }
        );
      }

      if (error.message === "INVALID_CLASS_LEVEL") {
        return NextResponse.json(
          { message: "One or more selected class levels are invalid." },
          { status: 400 }
        );
      }

      if (error.message === "INVALID_EXAM_BODY") {
        return NextResponse.json(
          { message: "One or more selected exam bodies are invalid." },
          { status: 400 }
        );
      }
    }

    console.error("POST /api/admin/programmes error:", error);

    return NextResponse.json(
      { message: "Unable to create programme." },
      { status: 500 }
    );
  }
}
