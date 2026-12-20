import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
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

export async function PATCH(
  request: NextRequest,
  { params }: RouteContext
) {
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

    const { id } = await params;

    if (!id.trim()) {
      return NextResponse.json(
        { message: "Invalid programme ID." },
        { status: 400 }
      );
    }

    const body: unknown = await request.json();

    if (!isRecord(body)) {
      return NextResponse.json(
        { message: "Invalid programme data." },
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

    const objectivesInput = body.objectives;
    const learningFeaturesInput = body.learningFeatures;
    const assessmentFeaturesInput = body.assessmentFeatures;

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

    const isActive = body.isActive;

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
      !isStringArray(examBodyIds) ||
      new Set(examBodyIds).size !== examBodyIds.length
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

    const updatedProgramme = await db.transaction(async (tx) => {
      const existingProgramme = await tx.orm.public.Programme
        .where({ id })
        .first();

      if (!existingProgramme) {
        throw new Error("PROGRAMME_NOT_FOUND");
      }

      if (slug !== existingProgramme.slug) {
        const duplicate = await tx.orm.public.Programme
          .where({ slug })
          .first();

        if (duplicate) {
          throw new Error("PROGRAMME_SLUG_EXISTS");
        }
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

      if (
        classLevelIds.some(
          (classLevelId) => !availableClassLevelIds.has(classLevelId)
        )
      ) {
        throw new Error("INVALID_CLASS_LEVEL");
      }

      const availableExamBodies = await tx.orm.public.ExamBody
        .select("id")
        .all();

      const availableExamBodyIds = new Set(
        availableExamBodies.map((item) => item.id)
      );

      if (
        examBodyIds.some(
          (examBodyId) => !availableExamBodyIds.has(examBodyId)
        )
      ) {
        throw new Error("INVALID_EXAM_BODY");
      }

      const programme = await tx.orm.public.Programme
        .where({ id })
        .update({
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

      if (!programme) {
        throw new Error("PROGRAMME_NOT_FOUND");
      }

      await tx.orm.public.ProgrammeClassLevel
        .where({ programmeId: id })
        .deleteAll();

      await tx.orm.public.ProgrammeExamBody
        .where({ programmeId: id })
        .deleteAll();

      await tx.orm.public.ProgrammeClassLevel.createAll(
        classLevelIds.map((classLevelId) => ({
          programmeId: id,
          classLevelId,
        }))
      );

      if (examBodyIds.length > 0) {
        await tx.orm.public.ProgrammeExamBody.createAll(
          examBodyIds.map((examBodyId) => ({
            programmeId: id,
            examBodyId,
          }))
        );
      }

      return programme;
    });

    return NextResponse.json({
      message: "Programme updated successfully.",
      programme: {
        ...updatedProgramme,
        price: Number(updatedProgramme.price),
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (message === "PROGRAMME_NOT_FOUND") {
      return NextResponse.json(
        { message: "Programme not found." },
        { status: 404 }
      );
    }

    if (message === "PROGRAMME_SLUG_EXISTS") {
      return NextResponse.json(
        { message: "A programme with this slug already exists." },
        { status: 409 }
      );
    }

    if (message === "SUBJECT_NOT_FOUND") {
      return NextResponse.json(
        { message: "The selected subject does not exist." },
        { status: 400 }
      );
    }

    if (message === "INVALID_CLASS_LEVEL") {
      return NextResponse.json(
        { message: "One or more selected class levels are invalid." },
        { status: 400 }
      );
    }

    if (message === "INVALID_EXAM_BODY") {
      return NextResponse.json(
        { message: "One or more selected exam bodies are invalid." },
        { status: 400 }
      );
    }

    console.error("Admin programme update error:", error);

    return NextResponse.json(
      { message: "Unable to update programme." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: RouteContext
) {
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

    const { id } = await params;

    if (!id.trim()) {
      return NextResponse.json(
        { message: "Invalid programme ID." },
        { status: 400 }
      );
    }

    await db.transaction(async (tx) => {
      const programme = await tx.orm.public.Programme
        .where({ id })
        .first();

      if (!programme) {
        throw new Error("PROGRAMME_NOT_FOUND");
      }

      const existingEnrollment = await tx.orm.public.Enrollment
        .where({ programmeId: id })
        .first();

      if (existingEnrollment) {
        throw new Error("PROGRAMME_HAS_ENROLLMENTS");
      }

      const deletedProgrammes = await tx.orm.public.Programme
        .where({ id })
        .deleteAll();

      if (deletedProgrammes.length === 0) {
        throw new Error("PROGRAMME_NOT_FOUND");
      }
    });

    return NextResponse.json({
      message: "Programme deleted successfully.",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (message === "PROGRAMME_NOT_FOUND") {
      return NextResponse.json(
        { message: "Programme not found." },
        { status: 404 }
      );
    }

    if (message === "PROGRAMME_HAS_ENROLLMENTS") {
      return NextResponse.json(
        {
          message:
            "This programme cannot be deleted because learners are enrolled in it. Deactivate it instead.",
        },
        { status: 409 }
      );
    }

    console.error("Admin programme deletion error:", error);

    return NextResponse.json(
      { message: "Unable to delete programme." },
      { status: 500 }
    );
  }
}
