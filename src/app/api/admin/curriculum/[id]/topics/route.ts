
import { NextRequest, NextResponse } from "next/server";

import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type CreateCurriculumTopicBody = {
  name?: unknown;
  slug?: unknown;
  description?: unknown;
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

function errorResponse(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

function createSlug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function POST(
  request: NextRequest,
  { params }: RouteContext,
) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return errorResponse("Unauthorized.", 401);
    }

    const origin = request.headers.get("origin");

    if (origin && origin !== new URL(request.url).origin) {
      return errorResponse("Invalid request origin.", 403);
    }

    const { id } = await params;

    if (!id.trim()) {
      return errorResponse("Invalid curriculum ID.", 400);
    }

    const body: unknown = await request.json();

    if (!isRecord(body)) {
      return errorResponse("Invalid curriculum topic data.", 400);
    }

    const data = body as CreateCurriculumTopicBody;

    if (
      typeof data.name !== "string" ||
      !data.name.trim()
    ) {
      return errorResponse("Enter a major topic name.", 400);
    }

    if (
      data.slug !== undefined &&
      typeof data.slug !== "string"
    ) {
      return errorResponse("Invalid topic slug.", 400);
    }

    if (
      data.description !== undefined &&
      data.description !== null &&
      typeof data.description !== "string"
    ) {
      return errorResponse("Invalid topic description.", 400);
    }

    if (
      data.sequence !== undefined &&
      (
        typeof data.sequence !== "number" ||
        !Number.isInteger(data.sequence) ||
        data.sequence < 1
      )
    ) {
      return errorResponse(
        "Sequence must be a positive whole number.",
        400,
      );
    }

    if (
      data.isCore !== undefined &&
      typeof data.isCore !== "boolean"
    ) {
      return errorResponse("Invalid core-topic setting.", 400);
    }

    const name = data.name.trim();
    const slug = createSlug(
      typeof data.slug === "string" && data.slug.trim()
        ? data.slug
        : name,
    );

    if (!slug) {
      return errorResponse(
        "The topic name must contain letters or numbers.",
        400,
      );
    }

    const result = await db.transaction(async (tx) => {
      const curriculum = await tx.orm.public.Curriculum
        .where({ id })
        .select("id")
        .first();

      if (!curriculum) {
        throw new Error("CURRICULUM_NOT_FOUND");
      }

      const existingTopic = await tx.orm.public.CurriculumTopic
        .where({
          curriculumId: id,
          slug,
        })
        .select("id")
        .first();

      if (existingTopic) {
        throw new Error("CURRICULUM_TOPIC_ALREADY_EXISTS");
      }

      const lastTopic = await tx.orm.public.CurriculumTopic
        .where({ curriculumId: id })
        .select("sequence")
        .orderBy((topic) => topic.sequence.desc())
        .first();

      const sequence =
        typeof data.sequence === "number"
          ? data.sequence
          : (lastTopic?.sequence ?? 0) + 1;

      return tx.orm.public.CurriculumTopic.create({
        name,
        slug,
        description:
          typeof data.description === "string" &&
          data.description.trim()
            ? data.description.trim()
            : null,
        sequence,
        isCore:
        typeof data.isCore === "boolean"
          ? data.isCore
          : true,
        curriculumId: id,
      });
    });

    return NextResponse.json(
      {
        message: "Major topic added successfully.",
        curriculumTopic: result,
      },
      { status: 201 },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (message === "CURRICULUM_NOT_FOUND") {
      return errorResponse("Curriculum not found.", 404);
    }

    if (message === "CURRICULUM_TOPIC_ALREADY_EXISTS") {
      return errorResponse(
        "A major topic with this slug already exists in this curriculum.",
        409,
      );
    }

    console.error("Admin curriculum topic creation error:", error);

    return errorResponse("Unable to add major topic.", 500);
  }
}
