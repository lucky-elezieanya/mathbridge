
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type UpdateTopicBody = {
  name?: unknown;
  description?: unknown;
  sortOrder?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function createSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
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
        { message: "Invalid topic ID." },
        { status: 400 },
      );
    }

    const body: unknown = await request.json();

    if (!isRecord(body)) {
      return NextResponse.json(
        { message: "Invalid topic data." },
        { status: 400 },
      );
    }

    const data = body as UpdateTopicBody;

    if (
      data.name === undefined &&
      data.description === undefined &&
      data.sortOrder === undefined
    ) {
      return NextResponse.json(
        { message: "Provide at least one field to update." },
        { status: 400 },
      );
    }

    if (
      data.name !== undefined &&
      (
        typeof data.name !== "string" ||
        !data.name.trim() ||
        data.name.trim().length > 150
      )
    ) {
      return NextResponse.json(
        { message: "Topic name must contain 1–150 characters." },
        { status: 400 },
      );
    }

    if (
      data.description !== undefined &&
      data.description !== null &&
      typeof data.description !== "string"
    ) {
      return NextResponse.json(
        { message: "Topic description must be text." },
        { status: 400 },
      );
    }

    if (
      data.sortOrder !== undefined &&
      (
        typeof data.sortOrder !== "number" ||
        !Number.isInteger(data.sortOrder) ||
        data.sortOrder < 0
      )
    ) {
      return NextResponse.json(
        { message: "Sort order must be a non-negative whole number." },
        { status: 400 },
      );
    }

    const existingTopic = await db.orm.public.Topic
      .where({ id })
      .first();

    if (!existingTopic) {
      return NextResponse.json(
        { message: "Topic not found." },
        { status: 404 },
      );
    }

    const name =
      typeof data.name === "string"
        ? data.name.trim()
        : existingTopic.name;

    const slug = createSlug(name);

    if (!slug) {
      return NextResponse.json(
        { message: "Topic name cannot generate a valid slug." },
        { status: 400 },
      );
    }

    if (slug !== existingTopic.slug) {
      const duplicate = await db.orm.public.Topic
        .where({
          curriculumTopicId: existingTopic.curriculumTopicId,
          slug,
        })
        .first();

      if (duplicate) {
        return NextResponse.json(
          {
            message:
              "A topic with this name already exists under this major topic.",
          },
          { status: 409 },
        );
      }
    }

    const updatedTopic = await db.orm.public.Topic
      .where({ id })
      .update({
        name,
        slug,
        description:
          data.description === undefined
            ? existingTopic.description
            : typeof data.description === "string"
              ? data.description.trim() || null
              : null,
        sortOrder:
          typeof data.sortOrder === "number"
            ? data.sortOrder
            : existingTopic.sortOrder,
      });

    if (!updatedTopic) {
      return NextResponse.json(
        { message: "Topic could not be updated." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      message: "Topic updated successfully.",
      topic: {
        id: updatedTopic.id,
        name: updatedTopic.name,
        slug: updatedTopic.slug,
        description: updatedTopic.description,
        sortOrder: updatedTopic.sortOrder,
        curriculumTopicId: updatedTopic.curriculumTopicId,
      },
    });
  } catch (error) {
    console.error("Admin topic update error:", error);

    return NextResponse.json(
      { message: "Unable to update topic." },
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
        { message: "Invalid topic ID." },
        { status: 400 },
      );
    }

    const result = await db.transaction(async (tx) => {
      const topic = await tx.orm.public.Topic
        .where({ id })
        .first();

      if (!topic) {
        return {
          status: 404,
          message: "Topic not found.",
        };
      }

      const [question, assessmentLink] = await Promise.all([
        tx.orm.public.Question
          .where({ topicId: id })
          .first(),

        tx.orm.public.AssessmentTopic
          .where({ topicId: id })
          .first(),
      ]);

      if (question) {
        return {
          status: 409,
          message:
            "This topic has questions in the question bank. Reassign or remove those questions before deleting it.",
        };
      }

      if (assessmentLink) {
        return {
          status: 409,
          message:
            "This topic is used by an assessment. Remove its assessment associations before deleting it.",
        };
      }

      await tx.orm.public.Topic
        .where({ id })
        .deleteAll();

      return {
        status: 200,
        message: "Topic deleted successfully.",
      };
    });

    return NextResponse.json(
      { message: result.message },
      { status: result.status },
    );
  } catch (error) {
    console.error("Admin topic deletion error:", error);

    return NextResponse.json(
      { message: "Unable to delete topic." },
      { status: 500 },
    );
  }
}
