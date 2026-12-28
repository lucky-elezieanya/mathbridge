
import { NextRequest, NextResponse } from "next/server";

import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type CreateCurriculumBody = {
  classLevelId?: unknown;
  subjectId?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function errorResponse(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

export async function GET(request: NextRequest) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return errorResponse("Unauthorized.", 401);
    }

    const classLevelId = request.nextUrl.searchParams
      .get("classLevelId")
      ?.trim();

    const subjectId = request.nextUrl.searchParams
      .get("subjectId")
      ?.trim();

    const [classLevels, subjects, curriculum] = await Promise.all([
      db.orm.public.ClassLevel
        .select("id", "name", "code", "sortOrder")
        .orderBy((item) => item.sortOrder.asc())
        .all(),

      db.orm.public.Subject
        .select("id", "name", "code")
        .orderBy((item) => item.name.asc())
        .all(),

      classLevelId && subjectId
        ? db.orm.public.Curriculum
            .where({ classLevelId, subjectId })
            .include("topics", (topic) =>
              topic
                .select(
                  "id",
                  "name",
                  "slug",
                  "description",
                  "sequence",
                  "isCore",
                  "curriculumId",
                )
                .orderBy([
                  (item) => item.sequence.asc(),
                  (item) => item.id.asc(),
                ]),
            )
            .first()
        : Promise.resolve(null),
    ]);

    return NextResponse.json({
      curriculum,
      filters: {
        classLevels,
        subjects,
      },
    });
  } catch (error) {
    console.error("Admin curriculum listing error:", error);

    return errorResponse("Unable to load curriculum.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return errorResponse("Unauthorized.", 401);
    }

    const origin = request.headers.get("origin");

    if (origin && origin !== new URL(request.url).origin) {
      return errorResponse("Invalid request origin.", 403);
    }

    const body: unknown = await request.json();

    if (!isRecord(body)) {
      return errorResponse("Invalid curriculum data.", 400);
    }

    const data = body as CreateCurriculumBody;

    if (
      typeof data.classLevelId !== "string" ||
      !data.classLevelId.trim()
    ) {
      return errorResponse("Select a class level.", 400);
    }

    if (
      typeof data.subjectId !== "string" ||
      !data.subjectId.trim()
    ) {
      return errorResponse("Select a subject.", 400);
    }

    const classLevelId = data.classLevelId.trim();
    const subjectId = data.subjectId.trim();

    const result = await db.transaction(async (tx) => {
      const [classLevel, subject] = await Promise.all([
        tx.orm.public.ClassLevel
          .where({ id: classLevelId })
          .select("id", "name", "code")
          .first(),

        tx.orm.public.Subject
          .where({ id: subjectId })
          .select("id", "name", "code")
          .first(),
      ]);

      if (!classLevel) {
        throw new Error("CLASS_LEVEL_NOT_FOUND");
      }

      if (!subject) {
        throw new Error("SUBJECT_NOT_FOUND");
      }

      const existingCurriculum = await tx.orm.public.Curriculum
        .where({ classLevelId, subjectId })
        .first();

      if (existingCurriculum) {
        throw new Error("CURRICULUM_ALREADY_EXISTS");
      }

      const curriculum = await tx.orm.public.Curriculum.create({
        classLevelId,
        subjectId,
      });

      return {
        curriculum,
        classLevel,
        subject,
      };
    });

    return NextResponse.json(
      {
        message: "Curriculum created successfully.",
        curriculum: {
          ...result.curriculum,
          classLevel: result.classLevel,
          subject: result.subject,
          topics: [],
        },
      },
      { status: 201 },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (message === "CLASS_LEVEL_NOT_FOUND") {
      return errorResponse("The selected class level does not exist.", 400);
    }

    if (message === "SUBJECT_NOT_FOUND") {
      return errorResponse("The selected subject does not exist.", 400);
    }

    if (message === "CURRICULUM_ALREADY_EXISTS") {
      return errorResponse(
        "A curriculum already exists for this class level and subject.",
        409,
      );
    }

    console.error("Admin curriculum creation error:", error);

    return errorResponse("Unable to create curriculum.", 500);
  }
}
