
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type TargetStatus =
  | "draft"
  | "review"
  | "published"
  | "archived";

type StatusRequestBody = {
  questionIds?: unknown;
  status?: unknown;
  allEligible?: unknown;
};

type ValidationResult = {
  valid: boolean;
  errors: string[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateQuestion(question: {
  prompt: string;
  marks: unknown;
  options: Array<{ label: string; isCorrect: boolean }>;
  curriculumLinks: Array<{ curriculumTopicId: string }>;
  topic: { id: string } | null;
}): ValidationResult {
  const errors: string[] = [];

  if (!question.prompt.trim()) {
    errors.push("Question prompt is missing.");
  }

  if (question.options.length !== 4) {
    errors.push("Question must have exactly four options.");
  }

  if (question.options.some((option) => !option.label.trim())) {
    errors.push("One or more answer options are empty.");
  }

  if (question.options.filter((option) => option.isCorrect).length !== 1) {
    errors.push("Question must have exactly one correct answer.");
  }

  if (question.curriculumLinks.length === 0) {
    errors.push("Question must have at least one curriculum mapping.");
  }

  if (!question.topic) {
    errors.push("Question must have a valid topic.");
  }

  const marks = Number(question.marks);

  if (!Number.isFinite(marks) || marks <= 0) {
    errors.push("Question must have positive marks.");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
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
        { message: "Invalid request data." },
        { status: 400 },
      );
    }

    const data = body as StatusRequestBody;

    const allowedStatuses: TargetStatus[] = [
      "draft",
      "review",
      "published",
      "archived",
    ];

    if (
      typeof data.status !== "string" ||
      !allowedStatuses.includes(data.status as TargetStatus)
    ) {
      return NextResponse.json(
        { message: "Select a valid question status." },
        { status: 400 },
      );
    }

    const targetStatus = data.status as TargetStatus;
    const isPublishAll = data.allEligible === true;

    if (isPublishAll && targetStatus !== "published") {
      return NextResponse.json(
        {
          message: "Publish-all is only available for the published status.",
        },
        { status: 400 },
      );
    }

    let questionIds: string[] = [];

    if (!isPublishAll) {
      if (
        !Array.isArray(data.questionIds) ||
        data.questionIds.length === 0 ||
        !data.questionIds.every(
          (id) => typeof id === "string" && id.trim().length > 0,
        )
      ) {
        return NextResponse.json(
          { message: "Select at least one question." },
          { status: 400 },
        );
      }

      questionIds = [
        ...new Set(
          (data.questionIds as string[]).map((id) => id.trim()),
        ),
      ];

      if (questionIds.length > 500) {
        return NextResponse.json(
          {
            message: "You can update a maximum of 500 questions at once.",
          },
          { status: 400 },
        );
      }
    }

    const outcome = await db.transaction(async (tx) => {
      const baseQuery = tx.orm.public.Question
        .select("id", "prompt", "marks", "status")
        .include("options", (options) =>
          options.select("label", "isCorrect"),
        )
        .include("curriculumLinks", (links) =>
          links.select("curriculumTopicId"),
        )
        .include("topic", (topic) =>
          topic.select("id"),
        );

      // Prisma 8 field comparison methods.
      const questions = isPublishAll
        ? await Promise.all([
            baseQuery
              .where((question) => question.status.eq("draft"))
              .all(),

            baseQuery
              .where((question) => question.status.eq("review"))
              .all(),
          ]).then(([drafts, reviews]) => [...drafts, ...reviews])
        : await baseQuery
            .where((question) => question.id.in(questionIds))
            .all();

      const foundIds = new Set(
        questions.map((question) => question.id),
      );

      const missingIds = isPublishAll
        ? []
        : questionIds.filter((id) => !foundIds.has(id));

      if (missingIds.length > 0) {
        return {
          missingIds,
          results: [] as Array<{
            id: string;
            status: "updated" | "failed";
            errors?: string[];
          }>,
          updatedCount: 0,
          failedCount: 0,
        };
      }

      const results: Array<{
        id: string;
        status: "updated" | "failed";
        errors?: string[];
      }> = [];

      const validByOriginalStatus = new Map<
        TargetStatus,
        string[]
      >();

      for (const question of questions) {
        if (targetStatus === "published") {
          const validation = validateQuestion(question);

          if (!validation.valid) {
            results.push({
              id: question.id,
              status: "failed",
              errors: validation.errors,
            });

            continue;
          }
        }

        const ids =
          validByOriginalStatus.get(question.status) ?? [];

        ids.push(question.id);

        validByOriginalStatus.set(question.status, ids);
      }

      let updatedCount = 0;

      // One bulk update per original status.
      for (const [originalStatus, ids] of validByOriginalStatus) {
        const count = await tx.orm.public.Question
          .where((question) => question.id.in(ids))
          .where((question) =>
            question.status.eq(originalStatus),
          )
          .updateAndCount({
            status: targetStatus,
          });

        updatedCount += count;

        for (const id of ids) {
          results.push({
            id,
            status: "updated",
          });
        }
      }

      return {
        missingIds: [],
        results,
        updatedCount,
        failedCount: results.filter(
          (result) => result.status === "failed",
        ).length,
      };
    });

    if (outcome.missingIds.length > 0) {
      return NextResponse.json(
        {
          message: "Some selected questions were not found.",
          missingIds: outcome.missingIds,
        },
        { status: 404 },
      );
    }

    return NextResponse.json({
      message:
        outcome.failedCount > 0
          ? "Eligible questions updated. Some questions need attention."
          : outcome.updatedCount > 0
            ? "Question status updated successfully."
            : "No eligible questions were found.",
      updatedCount: outcome.updatedCount,
      failedCount: outcome.failedCount,
      results: outcome.results,
    });
  } catch (error) {
    console.error("Admin question status update error:", error);

    return NextResponse.json(
      { message: "Unable to update question status." },
      { status: 500 },
    );
  }
}
