
import { NextRequest, NextResponse } from "next/server";

import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    id: string;
    topicId: string;
  }>;
};

type UpdateCurriculumTopicBody = {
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

export async function PATCH(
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

    const { id, topicId } = await params;

    if (!id.trim() || !topicId.trim()) {
      return errorResponse("Invalid curriculum topic ID.", 400);
    }

    const body: unknown = await request.json();

    if (!isRecord(body)) {
      return errorResponse("Invalid curriculum topic data.", 400);
    }

    const data = body as UpdateCurriculumTopicBody;

    if (
      data.name === undefined &&
      data.slug === undefined &&
      data.description === undefined &&
      data.sequence === undefined &&
      data.isCore === undefined
    ) {
      return errorResponse("Provide at least one field to update.", 400);
    }

    if (
      data.name !== undefined &&
      (typeof data.name !== "string" || !data.name.trim())
    ) {
      return errorResponse("Enter a valid major topic name.", 400);
    }

    if (
      data.slug !== undefined &&
      (typeof data.slug !== "string" || !data.slug.trim())
    ) {
      return errorResponse("Enter a valid topic slug.", 400);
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

    const result = await db.transaction(async (tx) => {
      const existingTopic = await tx.orm.public.CurriculumTopic
        .where({
          id: topicId,
          curriculumId: id,
        })
        .first();

      if (!existingTopic) {
        throw new Error("CURRICULUM_TOPIC_NOT_FOUND");
      }

      const name =
        typeof data.name === "string"
          ? data.name.trim()
          : existingTopic.name;

      const slug =
        typeof data.slug === "string"
          ? createSlug(data.slug)
          : typeof data.name === "string"
            ? createSlug(name)
            : existingTopic.slug;

      if (!slug) {
        throw new Error("INVALID_TOPIC_SLUG");
      }

      if (slug !== existingTopic.slug) {
        const duplicate = await tx.orm.public.CurriculumTopic
          .where({
            curriculumId: id,
            slug,
          })
          .select("id")
          .first();

        if (duplicate) {
          throw new Error("CURRICULUM_TOPIC_SLUG_EXISTS");
        }
      }

      return tx.orm.public.CurriculumTopic
        .where({
          id: topicId,
          curriculumId: id,
        })
        .update({
          name,
          slug,
          description:
            data.description === undefined
              ? existingTopic.description
              : typeof data.description === "string" &&
                  data.description.trim()
                ? data.description.trim()
                : null,
          sequence:
            typeof data.sequence === "number"
              ? data.sequence
              : existingTopic.sequence,
          isCore:
            typeof data.isCore === "boolean"
              ? data.isCore
              : existingTopic.isCore,
        });
    });

    if (!result) {
      return errorResponse("Curriculum topic not found.", 404);
    }

    return NextResponse.json({
      message: "Major topic updated successfully.",
      curriculumTopic: result,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (message === "CURRICULUM_TOPIC_NOT_FOUND") {
      return errorResponse("Curriculum topic not found.", 404);
    }

    if (message === "INVALID_TOPIC_SLUG") {
      return errorResponse(
        "The topic name must contain letters or numbers.",
        400,
      );
    }

    if (message === "CURRICULUM_TOPIC_SLUG_EXISTS") {
      return errorResponse(
        "A major topic with this slug already exists in this curriculum.",
        409,
      );
    }

    console.error("Admin curriculum topic update error:", error);

    return errorResponse("Unable to update major topic.", 500);
  }
}

export async function DELETE(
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

    const { id, topicId } = await params;

    if (!id.trim() || !topicId.trim()) {
      return errorResponse("Invalid curriculum topic ID.", 400);
    }

    const result = await db.transaction(async (tx) => {
      const topic = await tx.orm.public.CurriculumTopic
        .where({
          id: topicId,
          curriculumId: id,
        })
        .select("id", "name", "slug")
        .first();

      if (!topic) {
        throw new Error("CURRICULUM_TOPIC_NOT_FOUND");
      }

      const [curriculumQuestionLink, subtopics] = await Promise.all([
        tx.orm.public.QuestionCurriculum
          .where({ curriculumTopicId: topicId })
          .select("questionId")
          .first(),

        tx.orm.public.Topic
          .where({ curriculumTopicId: topicId })
          .include("questions", (question) =>
            question.select("id"),
          )
          .all(),
      ]);

      if (curriculumQuestionLink) {
        throw new Error("CURRICULUM_TOPIC_HAS_QUESTION_LINKS");
      }

      const hasLinkedQuestions = subtopics.some(
        (subtopic) => subtopic.questions.length > 0,
      );

      if (hasLinkedQuestions) {
        throw new Error("SUBTOPICS_HAVE_QUESTIONS");
      }

      const deleted = await tx.orm.public.CurriculumTopic
        .where({
          id: topicId,
          curriculumId: id,
        })
        .deleteAll();

      if (deleted.length === 0) {
        throw new Error("CURRICULUM_TOPIC_NOT_FOUND");
      }

      return {
        topic,
        deletedSubtopicCount: subtopics.length,
      };
    });

    return NextResponse.json({
      message: "Major topic and its individual topics deleted successfully.",
      removed: {
        ...result.topic,
        deletedSubtopicCount: result.deletedSubtopicCount,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (message === "CURRICULUM_TOPIC_NOT_FOUND") {
      return errorResponse("Curriculum topic not found.", 404);
    }

    if (message === "CURRICULUM_TOPIC_HAS_QUESTION_LINKS") {
      return errorResponse(
        "This major topic is linked to questions in the curriculum. Remove those question-to-curriculum links before deleting it.",
        409,
      );
    }

    if (message === "SUBTOPICS_HAVE_QUESTIONS") {
      return errorResponse(
        "One or more individual topics under this major topic are linked to questions. Remove or reassign those questions before deleting this major topic.",
        409,
      );
    }

    console.error("Admin curriculum topic deletion error:", error);

    return errorResponse("Unable to delete major topic.", 500);
  }
}
