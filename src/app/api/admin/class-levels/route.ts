import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function validateClassLevelData(data: Record<string, unknown>) {
  const name =
    typeof data.name === "string" ? data.name.trim() : "";

  const code =
    typeof data.code === "string"
      ? data.code.trim().toUpperCase()
      : "";

  const sortOrder =
    data.sortOrder === undefined ? 0 : data.sortOrder;

  if (!name) {
    return { error: "Class level name is required." };
  }

  if (name.length > 100) {
    return {
      error: "Class level name cannot exceed 100 characters.",
    };
  }

  if (!code) {
    return { error: "Class level code is required." };
  }

  if (!/^[A-Z0-9_-]+$/.test(code)) {
    return {
      error:
        "Class level code can only contain letters, numbers, hyphens, and underscores.",
    };
  }

  if (code.length > 30) {
    return {
      error: "Class level code cannot exceed 30 characters.",
    };
  }

  if (
    typeof sortOrder !== "number" ||
    !Number.isInteger(sortOrder) ||
    sortOrder < 0
  ) {
    return {
      error: "Sort order must be a non-negative integer.",
    };
  }

  return {
    data: {
      name,
      code,
      sortOrder,
    },
  };
}

// GET: Retrieve all class levels.
export async function GET() {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    const classLevels = await db.orm.public.ClassLevel
      .select("id", "name", "code", "sortOrder", "createdAt", "updatedAt")
      .orderBy([
        (classLevel) => classLevel.sortOrder.asc(),
        (classLevel) => classLevel.name.asc(),
      ])
      .all();

    return NextResponse.json({
      classLevels,
    });
  } catch (error) {
    console.error("Admin class levels retrieval error:", error);

    return NextResponse.json(
      { message: "Unable to retrieve class levels." },
      { status: 500 },
    );
  }
}

// POST: Create a class level.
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
        { message: "Invalid class level data." },
        { status: 400 },
      );
    }

    const validation = validateClassLevelData(body);

    if (validation.error || !validation.data) {
      return NextResponse.json(
        { message: validation.error },
        { status: 400 },
      );
    }

    const existingClassLevel = await db.orm.public.ClassLevel
      .where({ code: validation.data.code })
      .first();

    if (existingClassLevel) {
      return NextResponse.json(
        {
          message:
            "A class level with this code already exists.",
        },
        { status: 409 },
      );
    }

    const classLevel = await db.orm.public.ClassLevel.create(
      validation.data,
    );

    return NextResponse.json(
      {
        message: "Class level created successfully.",
        classLevel,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Admin class level creation error:", error);

    return NextResponse.json(
      { message: "Unable to create class level." },
      { status: 500 },
    );
  }
}
