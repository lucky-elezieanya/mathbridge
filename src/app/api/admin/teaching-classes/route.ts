import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

const allowedStatuses = ["active", "inactive", "completed", "archived"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateTeachingClassData(body: Record<string, unknown>) {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const description =
    typeof body.description === "string"
      ? body.description.trim()
      : body.description === null
        ? null
        : undefined;

  const programmeId =
    typeof body.programmeId === "string" ? body.programmeId.trim() : "";

  const classLevelId =
    typeof body.classLevelId === "string" ? body.classLevelId.trim() : "";

  const status =
    typeof body.status === "string"
      ? body.status.trim().toLowerCase()
      : "active";

  if (!name) {
    return { error: "Teaching class name is required." };
  }

  if (name.length > 100) {
    return { error: "Teaching class name cannot exceed 100 characters." };
  }

  if (description !== undefined && description !== null && description.length > 1000) {
    return { error: "Description cannot exceed 1000 characters." };
  }

  if (!programmeId || !classLevelId) {
    return {
      error: "Both programme and academic class level are required.",
    };
  }

  if (!allowedStatuses.includes(status)) {
    return {
      error: `Status must be one of: ${allowedStatuses.join(", ")}.`,
    };
  }

  return {
    data: {
      name,
      description: description || null,
      programmeId,
      classLevelId,
      status,
    },
  };
}

export async function GET() {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    const teachingClasses =
      await db.orm.public.TeachingClass.orderBy((item) =>
        item.createdAt.desc(),
      ).all();

    return NextResponse.json({ teachingClasses });
  } catch (error) {
    console.error("GET /api/admin/teaching-classes:", error);

    return NextResponse.json(
      { message: "Unable to retrieve teaching classes." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    const origin = request.headers.get("origin");

    if (origin && origin !== new URL(request.url).origin) {
      return NextResponse.json(
        { message: "Invalid request origin." },
        { status: 403 },
      );
    }

    const body: unknown = await request.json();

    if (!isRecord(body)) {
      return NextResponse.json(
        { message: "Invalid request body." },
        { status: 400 },
      );
    }

    const validation = validateTeachingClassData(body);

    if ("error" in validation) {
      return NextResponse.json(
        { message: validation.error },
        { status: 400 },
      );
    }

    const { name, description, programmeId, classLevelId, status } =
      validation.data;

    const programmeClassLevel =
      await db.orm.public.ProgrammeClassLevel.where({
        programmeId,
        classLevelId,
      }).first();

    if (!programmeClassLevel) {
      return NextResponse.json(
        {
          message:
            "The selected academic class level is not assigned to the selected programme.",
        },
        { status: 400 },
      );
    }

    const teachingClass = await db.orm.public.TeachingClass.create({
      name,
      description,
      programmeId,
      classLevelId,
      status,
    });

    return NextResponse.json(
      {
        message: "Teaching class created successfully.",
        teachingClass,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST /api/admin/teaching-classes:", error);

    return NextResponse.json(
      { message: "Unable to create teaching class." },
      { status: 500 },
    );
  }
}
