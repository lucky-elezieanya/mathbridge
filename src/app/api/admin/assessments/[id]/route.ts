
import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(
  _request: Request,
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

    const assessment = await db.orm.public.Assessment
      .where({ id })
      .include("classLevel")
      .include("subject")
      .include("examBody")
      .first();

    if (!assessment) {
      return NextResponse.json(
        { message: "Assessment not found." },
        { status: 404 },
      );
    }

    const [assessmentTopics, assessmentQuestions] = await Promise.all([
      db.orm.public.AssessmentTopic
        .where({ assessmentId: id })
        .include("topic")
        .all(),

      db.orm.public.AssessmentQuestion
        .where({ assessmentId: id })
        .orderBy((item) => item.position.asc())
        .all(),
    ]);

    const questionIds = assessmentQuestions.map(
      (item) => item.questionId,
    );

    const questions = questionIds.length
      ? await db.orm.public.Question
          .where((question) => question.id.in(questionIds))
          .include("topic")
          .all()
      : [];

    const questionMap = new Map(
      questions.map((question) => [question.id, question]),
    );

    return NextResponse.json({
      assessment: {
        id: assessment.id,
        title: assessment.title,
        slug: assessment.slug,
        description: assessment.description,
        mode: assessment.mode,
        selectionMode: assessment.selectionMode,
        status: assessment.status,
        isPublic: assessment.isPublic,
        durationSeconds: assessment.durationSeconds,
        questionCount: assessment.questionCount,
        maxAttempts: assessment.maxAttempts,
        showSolutionsAfterSubmission:
          assessment.showSolutionsAfterSubmission,
        allowRetake: assessment.allowRetake,

        classLevelId: assessment.classLevelId,
        classLevelName: assessment.classLevel?.name ?? null,

        subjectId: assessment.subjectId,
        subjectName: assessment.subject?.name ?? null,

        examBodyId: assessment.examBodyId,
        examBodyName: assessment.examBody?.name ?? null,

        topics: assessmentTopics.map((item) => ({
          topicId: item.topicId,
          topicName: item.topic?.name ?? null,
          questionCount: item.questionCount,
          weightPercent: item.weightPercent,
        })),

        questions: assessmentQuestions.flatMap((item) => {
          const question = questionMap.get(item.questionId);

          if (!question) {
            return [];
          }

          return [{
            id: question.id,
            prompt: question.prompt,
            difficulty: question.difficulty,
            status: question.status,
            marks: Number(question.marks),
            topicId: question.topicId,
            topicName: question.topic?.name ?? null,
            position: item.position,
            assessmentMarks:
              item.marks === null ? null : Number(item.marks),
          }];
        }),
      },
    });
  } catch (error) {
    console.error("GET assessment error:", error);

    return NextResponse.json(
      { message: "Unable to load assessment." },
      { status: 500 },
    );
  }
}


type UpdateAssessmentBody = {
  title?: string;
  description?: string | null;
  mode?: "topic_practice" | "timed_practice" | "full_exam";
  selectionMode?: "fixed" | "random";
  classLevelId?: string;
  subjectId?: string;
  examBodyId?: string | null;
  isPublic?: boolean;
  durationSeconds?: number | null;
  questionCount?: number | null;
  maxAttempts?: number | null;
  showSolutionsAfterSubmission?: boolean;
  allowRetake?: boolean;
};

const validModes = [
  "topic_practice",
  "timed_practice",
  "full_exam",
] as const;

const validSelectionModes = ["fixed", "random"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOptionalPositiveInteger(
  value: unknown,
): value is number | null {
  return (
    value === null ||
    (typeof value === "number" &&
      Number.isInteger(value) &&
      value > 0)
  );
}

export async function PATCH(
  request: Request,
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

    const existingAssessment = await db.orm.public.Assessment
      .where({ id })
      .first();

    if (!existingAssessment) {
      return NextResponse.json(
        { message: "Assessment not found." },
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

    const data = body as UpdateAssessmentBody;

    if (
      data.title !== undefined &&
      (typeof data.title !== "string" ||
        data.title.trim().length < 3 ||
        data.title.trim().length > 200)
    ) {
      return NextResponse.json(
        { message: "Title must be between 3 and 200 characters." },
        { status: 400 },
      );
    }

    if (
      data.description !== undefined &&
      data.description !== null &&
      typeof data.description !== "string"
    ) {
      return NextResponse.json(
        { message: "Invalid description." },
        { status: 400 },
      );
    }

    if (
      data.mode !== undefined &&
      !validModes.includes(data.mode)
    ) {
      return NextResponse.json(
        { message: "Invalid assessment mode." },
        { status: 400 },
      );
    }

    if (
      data.selectionMode !== undefined &&
      !validSelectionModes.includes(data.selectionMode)
    ) {
      return NextResponse.json(
        { message: "Invalid selection mode." },
        { status: 400 },
      );
    }

    if (
      data.classLevelId !== undefined &&
      (typeof data.classLevelId !== "string" ||
        !data.classLevelId.trim())
    ) {
      return NextResponse.json(
        { message: "Invalid class level." },
        { status: 400 },
      );
    }

    if (
      data.subjectId !== undefined &&
      (typeof data.subjectId !== "string" ||
        !data.subjectId.trim())
    ) {
      return NextResponse.json(
        { message: "Invalid subject." },
        { status: 400 },
      );
    }

    if (
      data.examBodyId !== undefined &&
      data.examBodyId !== null &&
      typeof data.examBodyId !== "string"
    ) {
      return NextResponse.json(
        { message: "Invalid examination body." },
        { status: 400 },
      );
    }

    if (
      data.isPublic !== undefined &&
      typeof data.isPublic !== "boolean"
    ) {
      return NextResponse.json(
        { message: "Invalid public access setting." },
        { status: 400 },
      );
    }

    if (
      data.durationSeconds !== undefined &&
      !isOptionalPositiveInteger(data.durationSeconds)
    ) {
      return NextResponse.json(
        { message: "Duration must be a positive integer or null." },
        { status: 400 },
      );
    }

    if (
      data.questionCount !== undefined &&
      !isOptionalPositiveInteger(data.questionCount)
    ) {
      return NextResponse.json(
        { message: "Question count must be a positive integer or null." },
        { status: 400 },
      );
    }

    if (
      data.maxAttempts !== undefined &&
      !isOptionalPositiveInteger(data.maxAttempts)
    ) {
      return NextResponse.json(
        { message: "Maximum attempts must be a positive integer or null." },
        { status: 400 },
      );
    }

    if (
      data.showSolutionsAfterSubmission !== undefined &&
      typeof data.showSolutionsAfterSubmission !== "boolean"
    ) {
      return NextResponse.json(
        { message: "Invalid solution visibility setting." },
        { status: 400 },
      );
    }

    if (
      data.allowRetake !== undefined &&
      typeof data.allowRetake !== "boolean"
    ) {
      return NextResponse.json(
        { message: "Invalid retake setting." },
        { status: 400 },
      );
    }

    const classLevelId =
      data.classLevelId ?? existingAssessment.classLevelId;

    const subjectId =
      data.subjectId ?? existingAssessment.subjectId;

    const examBodyId =
      data.examBodyId !== undefined
        ? data.examBodyId
        : existingAssessment.examBodyId;

    const [classLevel, subject, examBody] = await Promise.all([
      db.orm.public.ClassLevel
        .where({ id: classLevelId })
        .first(),

      db.orm.public.Subject
        .where({ id: subjectId })
        .first(),

      examBodyId
        ? db.orm.public.ExamBody.where({ id: examBodyId }).first()
        : Promise.resolve(null),
    ]);

    if (!classLevel) {
      return NextResponse.json(
        { message: "Selected class level was not found." },
        { status: 400 },
      );
    }

    if (!subject) {
      return NextResponse.json(
        { message: "Selected subject was not found." },
        { status: 400 },
      );
    }

    if (examBodyId && !examBody) {
      return NextResponse.json(
        { message: "Selected examination body was not found." },
        { status: 400 },
      );
    }

    await db.orm.public.Assessment
      .where({ id })
      .update({
        ...(data.title !== undefined && {
          title: data.title.trim(),
        }),
        ...(data.description !== undefined && {
          description: data.description?.trim() || null,
        }),
        ...(data.mode !== undefined && {
          mode: data.mode,
        }),
        ...(data.selectionMode !== undefined && {
          selectionMode: data.selectionMode,
        }),
        classLevelId,
        subjectId,
        examBodyId,
        ...(data.isPublic !== undefined && {
          isPublic: data.isPublic,
        }),
        ...(data.durationSeconds !== undefined && {
          durationSeconds: data.durationSeconds,
        }),
        ...(data.questionCount !== undefined && {
          questionCount: data.questionCount,
        }),
        ...(data.maxAttempts !== undefined && {
          maxAttempts: data.maxAttempts,
        }),
        ...(data.showSolutionsAfterSubmission !== undefined && {
          showSolutionsAfterSubmission:
            data.showSolutionsAfterSubmission,
        }),
        ...(data.allowRetake !== undefined && {
          allowRetake: data.allowRetake,
        }),
      });

    return NextResponse.json({
      message: "Assessment updated successfully.",
      assessment: {
        id,
        title: data.title?.trim() ?? existingAssessment.title,
        slug: existingAssessment.slug,
      },
    });
  } catch (error) {
    console.error("PATCH assessment error:", error);

    return NextResponse.json(
      { message: "Unable to update assessment." },
      { status: 500 },
    );
  }
}


export async function DELETE(
  request: Request,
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

    if (!id || id.length > 100) {
      return NextResponse.json(
        { message: "Invalid assessment ID." },
        { status: 400 },
      );
    }

    const outcome = await db.transaction(async (tx) => {
      const assessment = await tx.orm.public.Assessment
        .where({ id })
        .select("id", "title")
        .first();

      if (!assessment) {
        return { status: "not_found" as const };
      }

      // Preserve all learner attempt history and results.
      const existingAttempt = await tx.orm.public.Attempt
        .where({ assessmentId: id })
        .select("id")
        .first();

      if (existingAttempt) {
        return {
          status: "has_attempts" as const,
          title: assessment.title,
        };
      }

      await tx.orm.public.Assessment
        .where({ id })
        .delete();

      return {
        status: "deleted" as const,
        title: assessment.title,
      };
    });

    if (outcome.status === "not_found") {
      return NextResponse.json(
        { message: "Assessment not found." },
        { status: 404 },
      );
    }

    if (outcome.status === "has_attempts") {
      return NextResponse.json(
        {
          message:
            "This assessment cannot be deleted because learners have already attempted it. Archive it instead to preserve learner records.",
        },
        { status: 409 },
      );
    }

    return NextResponse.json({
      message: "Assessment deleted successfully.",
      assessment: {
        id,
        title: outcome.title,
      },
    });
  } catch (error) {
    console.error("DELETE assessment error:", error);

    return NextResponse.json(
      {
        message:
          "Unable to delete assessment. It may have related records that prevent deletion.",
      },
      { status: 500 },
    );
  }
}
