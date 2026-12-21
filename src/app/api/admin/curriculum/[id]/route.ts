
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type UpdateCurriculumBody = {
  sequence?: unknown;
  isCore?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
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
        { message: "Invalid curriculum entry ID." },
        { status: 400 },
      );
    }

    const body: unknown = await request.json();

    if (!isRecord(body)) {
      return NextResponse.json(
        { message: "Invalid curriculum data." },
        { status: 400 },
      );
    }

    const data = body as UpdateCurriculumBody;

    if (
      data.sequence === undefined &&
      data.isCore === undefined
    ) {
      return NextResponse.json(
        { message: "Provide a sequence or core setting to update." },
        { status: 400 },
      );
    }

    if (
      data.sequence !== undefined &&
      (
        typeof data.sequence !== "number" ||
        !Number.isInteger(data.sequence) ||
        data.sequence < 1
      )
    ) {
      return NextResponse.json(
        { message: "Sequence must be a positive whole number." },
        { status: 400 },
      );
    }

    if (
      data.isCore !== undefined &&
      typeof data.isCore !== "boolean"
    ) {
      return NextResponse.json(
        { message: "Invalid core-topic setting." },
        { status: 400 },
      );
    }

    const existingEntry = await db.orm.public.CurriculumTopic
      .where({ id })
      .first();

    if (!existingEntry) {
      return NextResponse.json(
        { message: "Curriculum entry not found." },
        { status: 404 },
      );
    }

    const updatedEntry = await db.orm.public.CurriculumTopic
      .where({ id })
      .update({
        sequence:
          typeof data.sequence === "number"
            ? data.sequence
            : existingEntry.sequence,
        isCore:
          typeof data.isCore === "boolean"
            ? data.isCore
            : existingEntry.isCore,
      });

    return NextResponse.json({
      message: "Curriculum entry updated successfully.",
      curriculumTopic: {
        id: updatedEntry?.id ?? null,
        sequence: updatedEntry?.sequence ?? null,
        isCore: updatedEntry?.isCore ?? null,
        classLevelId: updatedEntry?.classLevelId ?? null,
        examBodyId: updatedEntry?.examBodyId ?? null,
        topicId: updatedEntry?.topicId ?? null,
      },
    });
  } catch (error) {
    console.error("Admin curriculum update error:", error);

    return NextResponse.json(
      { message: "Unable to update curriculum entry." },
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
        { message: "Invalid curriculum entry ID." },
        { status: 400 },
      );
    }

    const result = await db.transaction(async (tx) => {
      const entry = await tx.orm.public.CurriculumTopic
        .where({ id })
        .first();

      if (!entry) {
        throw new Error("CURRICULUM_ENTRY_NOT_FOUND");
      }

      const linkedQuestion = await tx.orm.public.QuestionCurriculum
        .where({ curriculumTopicId: id })
        .first();

      if (linkedQuestion) {
        throw new Error("CURRICULUM_HAS_LINKED_QUESTIONS");
      }

      const deletedEntries = await tx.orm.public.CurriculumTopic
        .where({ id })
        .deleteAll();

      if (deletedEntries.length === 0) {
        throw new Error("CURRICULUM_ENTRY_NOT_FOUND");
      }

      return entry;
    });

    return NextResponse.json({
      message: "Topic removed from curriculum successfully.",
      removed: {
        id: result.id,
        topicId: result.topicId,
        classLevelId: result.classLevelId,
        examBodyId: result.examBodyId,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (message === "CURRICULUM_ENTRY_NOT_FOUND") {
      return NextResponse.json(
        { message: "Curriculum entry not found." },
        { status: 404 },
      );
    }

    if (message === "CURRICULUM_HAS_LINKED_QUESTIONS") {
      return NextResponse.json(
        {
          message:
            "This topic is linked to questions. Remove those question-to-curriculum links before removing the topic from this curriculum.",
        },
        { status: 409 },
      );
    }

    console.error("Admin curriculum deletion error:", error);

    return NextResponse.json(
      { message: "Unable to remove topic from curriculum." },
      { status: 500 },
    );
  }
}
