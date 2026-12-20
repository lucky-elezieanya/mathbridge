
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type UpdateSubjectBody = {
  name?: unknown;
  code?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function normalizeCode(value: string) {
  return value.trim().toUpperCase().replace(/\s+/g, "-");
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

    if (!id.trim()) {
      return NextResponse.json(
        { message: "Invalid subject ID." },
        { status: 400 },
      );
    }

    const body: unknown = await request.json();

    if (!isRecord(body)) {
      return NextResponse.json(
        { message: "Invalid subject data." },
        { status: 400 },
      );
    }

    const data = body as UpdateSubjectBody;

    if (data.name === undefined && data.code === undefined) {
      return NextResponse.json(
        { message: "Provide a subject name or code to update." },
        { status: 400 },
      );
    }

    if (
      data.name !== undefined &&
      (
        typeof data.name !== "string" ||
        !data.name.trim() ||
        data.name.trim().length > 100
      )
    ) {
      return NextResponse.json(
        { message: "Subject name must contain 1–100 characters." },
        { status: 400 },
      );
    }

    if (
      data.code !== undefined &&
      (
        typeof data.code !== "string" ||
        !data.code.trim()
      )
    ) {
      return NextResponse.json(
        { message: "Subject code is required." },
        { status: 400 },
      );
    }

    const name =
      typeof data.name === "string"
        ? data.name.trim()
        : undefined;

    const code =
      typeof data.code === "string"
        ? normalizeCode(data.code)
        : undefined;

    if (
      code !== undefined &&
      (
        code.length > 30 ||
        !/^[A-Z0-9-]+$/.test(code)
      )
    ) {
      return NextResponse.json(
        {
          message:
            "Subject code must contain only letters, numbers, and hyphens, and cannot exceed 30 characters.",
        },
        { status: 400 },
      );
    }

    const existingSubject = await db.orm.public.Subject
      .where({ id })
      .first();

    if (!existingSubject) {
      return NextResponse.json(
        { message: "Subject not found." },
        { status: 404 },
      );
    }

    if (code !== undefined && code !== existingSubject.code) {
      const duplicate = await db.orm.public.Subject
        .where({ code })
        .first();

      if (duplicate) {
        return NextResponse.json(
          { message: "A subject with this code already exists." },
          { status: 409 },
        );
      }
    }

    const updatedSubject = await db.orm.public.Subject
      .where({ id })
      .update({
        ...(name !== undefined ? { name } : {}),
        ...(code !== undefined ? { code } : {}),
      });

    return NextResponse.json({
      message: "Subject updated successfully.",
      subject: {
        id: updatedSubject? updatedSubject.id: null,
        name: updatedSubject? updatedSubject.name: null,
        code: updatedSubject? updatedSubject.code: null,
      },
    });
  } catch (error) {
    console.error("Admin subject update error:", error);

    return NextResponse.json(
      { message: "Unable to update subject." },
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

    if (!id.trim()) {
      return NextResponse.json(
        { message: "Invalid subject ID." },
        { status: 400 },
      );
    }

    await db.transaction(async (tx) => {
      const subject = await tx.orm.public.Subject
        .where({ id })
        .first();

      if (!subject) {
        throw new Error("SUBJECT_NOT_FOUND");
      }

      const existingTopic = await tx.orm.public.Topic
        .where({ subjectId: id })
        .first();

      if (existingTopic) {
        throw new Error("SUBJECT_HAS_TOPICS");
      }

      const deletedSubjects = await tx.orm.public.Subject
        .where({ id })
        .deleteAll();

      if (deletedSubjects.length === 0) {
        throw new Error("SUBJECT_NOT_FOUND");
      }
    });

    return NextResponse.json({
      message: "Subject deleted successfully.",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (message === "SUBJECT_NOT_FOUND") {
      return NextResponse.json(
        { message: "Subject not found." },
        { status: 404 },
      );
    }

    if (message === "SUBJECT_HAS_TOPICS") {
      return NextResponse.json(
        {
          message:
            "This subject cannot be deleted because it has topics. Remove or reassign its topics first.",
        },
        { status: 409 },
      );
    }

    console.error("Admin subject deletion error:", error);

    return NextResponse.json(
      { message: "Unable to delete subject." },
      { status: 500 },
    );
  }
}

