
import { connection, NextRequest, NextResponse } from "next/server";

import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function hasInvalidOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");

  return Boolean(
    origin && origin !== new URL(request.url).origin,
  );
}

// GET: Retrieve one class level.
export async function GET(
  _request: NextRequest,
  context: RouteContext,
) {
  await connection();

  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    const { id } = await context.params;

    const classLevel = await db.orm.public.ClassLevel
      .where({ id })
      .select("id", "name", "code", "sortOrder")
      .first();

    if (!classLevel) {
      return NextResponse.json(
        { message: "Class level not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({ classLevel });
  } catch (error) {
    console.error("Admin class level retrieval error:", error);

    return NextResponse.json(
      { message: "Unable to retrieve class level." },
      { status: 500 },
    );
  }
}

// PATCH: Update a class level.
export async function PATCH(
  request: NextRequest,
  context: RouteContext,
) {
  await connection();

  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    if (hasInvalidOrigin(request)) {
      return NextResponse.json(
        { message: "Invalid request origin." },
        { status: 403 },
      );
    }

    const { id } = await context.params;

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid class level data." },
        { status: 400 },
      );
    }

    if (!isRecord(body)) {
      return NextResponse.json(
        { message: "Invalid class level data." },
        { status: 400 },
      );
    }

    const existingClassLevel = await db.orm.public.ClassLevel
      .where({ id })
      .select("id")
      .first();

    if (!existingClassLevel) {
      return NextResponse.json(
        { message: "Class level not found." },
        { status: 404 },
      );
    }

    const updates: {
      name?: string;
      code?: string;
      sortOrder?: number;
    } = {};

    if (Object.prototype.hasOwnProperty.call(body, "name")) {
      if (
        typeof body.name !== "string" ||
        !body.name.trim() ||
        body.name.trim().length > 100
      ) {
        return NextResponse.json(
          {
            message:
              "Class level name must be between 1 and 100 characters.",
          },
          { status: 400 },
        );
      }

      updates.name = body.name.trim();
    }

    if (Object.prototype.hasOwnProperty.call(body, "code")) {
      if (typeof body.code !== "string") {
        return NextResponse.json(
          { message: "Invalid class level code." },
          { status: 400 },
        );
      }

      const code = body.code.trim().toUpperCase();

      if (
        !code ||
        code.length > 30 ||
        !/^[A-Z0-9_-]+$/.test(code)
      ) {
        return NextResponse.json(
          {
            message:
              "Class level code must contain only letters, numbers, hyphens, or underscores and cannot exceed 30 characters.",
          },
          { status: 400 },
        );
      }

      const duplicate = await db.orm.public.ClassLevel
        .where({ code })
        .select("id")
        .first();

      if (duplicate && duplicate.id !== id) {
        return NextResponse.json(
          {
            message:
              "A class level with this code already exists.",
          },
          { status: 409 },
        );
      }

      updates.code = code;
    }

    if (Object.prototype.hasOwnProperty.call(body, "sortOrder")) {
      if (
        typeof body.sortOrder !== "number" ||
        !Number.isInteger(body.sortOrder) ||
        body.sortOrder < 0
      ) {
        return NextResponse.json(
          {
            message:
              "Sort order must be a non-negative integer.",
          },
          { status: 400 },
        );
      }

      updates.sortOrder = body.sortOrder;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { message: "No valid fields provided for update." },
        { status: 400 },
      );
    }

    await db.orm.public.ClassLevel
      .where({ id })
      .update(updates);

    const updatedClassLevel = await db.orm.public.ClassLevel
      .where({ id })
      .select("id", "name", "code", "sortOrder")
      .first();

    return NextResponse.json({
      message: "Class level updated successfully.",
      classLevel: updatedClassLevel,
    });
  } catch (error) {
    console.error("Admin class level update error:", error);

    return NextResponse.json(
      { message: "Unable to update class level." },
      { status: 500 },
    );
  }
}

// DELETE: Delete a class level if it is not being used.
export async function DELETE(
  request: NextRequest,
  context: RouteContext,
) {
  await connection();

  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    if (hasInvalidOrigin(request)) {
      return NextResponse.json(
        { message: "Invalid request origin." },
        { status: 403 },
      );
    }

    const { id } = await context.params;

    const classLevel = await db.orm.public.ClassLevel
      .where({ id })
      .select("id")
      .first();

    if (!classLevel) {
      return NextResponse.json(
        { message: "Class level not found." },
        { status: 404 },
      );
    }

    const [
      programmeLinks,
      curricula,
      assessments,
      learnerProfiles,
      teachingClasses,
    ] = await Promise.all([
      db.orm.public.ProgrammeClassLevel
        .where({ classLevelId: id })
        .select("programmeId")
        .all(),

      db.orm.public.Curriculum
        .where({ classLevelId: id })
        .select("id")
        .all(),

      db.orm.public.Assessment
        .where({ classLevelId: id })
        .select("id")
        .all(),

      db.orm.public.LearnerProfile
        .where({ currentClassLevelId: id })
        .select("id")
        .all(),

      db.orm.public.TeachingClass
        .where({ classLevelId: id })
        .select("id")
        .all(),
    ]);

    const dependencies = [
      {
        name: "programme",
        count: programmeLinks.length,
      },
      {
        name: "curriculum",
        count: curricula.length,
      },
      {
        name: "assessment",
        count: assessments.length,
      },
      {
        name: "learner profile",
        count: learnerProfiles.length,
      },
      {
        name: "teaching class",
        count: teachingClasses.length,
      },
    ].filter((item) => item.count > 0);

    if (dependencies.length > 0) {
      return NextResponse.json(
        {
          message:
            "This class level cannot be deleted because it is currently being used.",
          dependencies,
        },
        { status: 409 },
      );
    }

    await db.orm.public.ClassLevel
      .where({ id })
      .deleteAll();

    return NextResponse.json({
      message: "Class level deleted successfully.",
    });
  } catch (error) {
    console.error("Admin class level deletion error:", error);

    return NextResponse.json(
      { message: "Unable to delete class level." },
      { status: 500 },
    );
  }
}
