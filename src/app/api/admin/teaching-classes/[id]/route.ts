
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

const allowedStatuses = ["active", "inactive", "completed", "archived"];

type RouteContext = {
  params: Promise<{ id: string }>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function GET(
  _request: NextRequest,
  { params }: RouteContext,
) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    const { id } = await params;

    const teachingClass = await db.orm.public.TeachingClass.where({
      id,
    }).first();

    if (!teachingClass) {
      return NextResponse.json(
        { message: "Teaching class not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({ teachingClass });
  } catch (error) {
    console.error("GET /api/admin/teaching-classes/[id]:", error);

    return NextResponse.json(
      { message: "Unable to retrieve teaching class." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: RouteContext,
) {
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

    const { id } = await params;

    const existing = await db.orm.public.TeachingClass.where({
      id,
    }).first();

    if (!existing) {
      return NextResponse.json(
        { message: "Teaching class not found." },
        { status: 404 },
      );
    }

    const body: unknown = await request.json();

    if (!isRecord(body)) {
      return NextResponse.json(
        { message: "Invalid request body." },
        { status: 400 },
      );
    }

    const updates: {
      name?: string;
      description?: string | null;
      programmeId?: string;
      classLevelId?: string;
      status?: string;
    } = {};

    if ("name" in body) {
      if (typeof body.name !== "string" || !body.name.trim()) {
        return NextResponse.json(
          { message: "A valid teaching class name is required." },
          { status: 400 },
        );
      }

      const name = body.name.trim();

      if (name.length > 100) {
        return NextResponse.json(
          { message: "Teaching class name cannot exceed 100 characters." },
          { status: 400 },
        );
      }

      updates.name = name;
    }

    if ("description" in body) {
      if (
        body.description !== null &&
        typeof body.description !== "string"
      ) {
        return NextResponse.json(
          { message: "Description must be text or null." },
          { status: 400 },
        );
      }

      const description =
        typeof body.description === "string"
          ? body.description.trim()
          : null;

      if (description && description.length > 1000) {
        return NextResponse.json(
          { message: "Description cannot exceed 1000 characters." },
          { status: 400 },
        );
      }

      updates.description = description || null;
    }

    if ("programmeId" in body) {
      if (
        typeof body.programmeId !== "string" ||
        !body.programmeId.trim()
      ) {
        return NextResponse.json(
          { message: "A valid programme is required." },
          { status: 400 },
        );
      }

      updates.programmeId = body.programmeId.trim();
    }

    if ("classLevelId" in body) {
      if (
        typeof body.classLevelId !== "string" ||
        !body.classLevelId.trim()
      ) {
        return NextResponse.json(
          { message: "A valid academic class level is required." },
          { status: 400 },
        );
      }

      updates.classLevelId = body.classLevelId.trim();
    }

    if ("status" in body) {
      if (
        typeof body.status !== "string" ||
        !allowedStatuses.includes(body.status.trim().toLowerCase())
      ) {
        return NextResponse.json(
          {
            message: `Status must be one of: ${allowedStatuses.join(", ")}.`,
          },
          { status: 400 },
        );
      }

      updates.status = body.status.trim().toLowerCase();
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { message: "No valid fields were provided for updating." },
        { status: 400 },
      );
    }

    const programmeId = updates.programmeId ?? existing.programmeId;
    const classLevelId = updates.classLevelId ?? existing.classLevelId;

    if (updates.programmeId || updates.classLevelId) {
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
    }

    await db.orm.public.TeachingClass.where({ id }).update(updates);

    const teachingClass = await db.orm.public.TeachingClass.where({
      id,
    }).first();

    return NextResponse.json({
      message: "Teaching class updated successfully.",
      teachingClass,
    });
  } catch (error) {
    console.error("PATCH /api/admin/teaching-classes/[id]:", error);

    return NextResponse.json(
      { message: "Unable to update teaching class." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: RouteContext,
) {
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

    const { id } = await params;

    const teachingClass = await db.orm.public.TeachingClass.where({
      id,
    }).first();

    if (!teachingClass) {
      return NextResponse.json(
        { message: "Teaching class not found." },
        { status: 404 },
      );
    }

    const memberships = await db.orm.public.ClassMembership.where({
      classId: id,
    }).all();

    if (memberships.length > 0) {
      return NextResponse.json(
        {
          message:
            "This teaching class cannot be deleted because it has learner membership records. Deactivate or archive the class instead to preserve its membership history.",
          dependencies: [
            `${memberships.length} learner membership record(s)`,
          ],
        },
        { status: 409 },
      );
    }

    await db.orm.public.TeachingClass.where({ id }).deleteAll();

    return NextResponse.json({
      message: "Teaching class deleted successfully.",
    });
  } catch (error) {
    console.error("DELETE /api/admin/teaching-classes/[id]:", error);

    return NextResponse.json(
      { message: "Unable to delete teaching class." },
      { status: 500 },
    );
  }
}
