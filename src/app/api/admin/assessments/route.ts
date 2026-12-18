
import { or } from "@prisma/orm-postgres/orm-client";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

const validStatuses = ["draft", "published", "archived"] as const;

const validModes = [
  "topic_practice",
  "timed_practice",
  "full_exam",
] as const;

export async function GET(request: NextRequest) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    const searchParams = request.nextUrl.searchParams;

    const statusParam = searchParams.get("status");
    const modeParam = searchParams.get("mode");
    const classLevelId =
      searchParams.get("classLevelId")?.trim() || undefined;
    const subjectId =
      searchParams.get("subjectId")?.trim() || undefined;
    const search = searchParams.get("search")?.trim() ?? "";

    const requestedPage = Number(searchParams.get("page") ?? 1);
    const requestedPageSize = Number(
      searchParams.get("pageSize") ?? 20,
    );

    const page =
      Number.isInteger(requestedPage) && requestedPage > 0
        ? requestedPage
        : 1;

    const allowedPageSizes = [10, 20, 50, 100];

    const pageSize = allowedPageSizes.includes(requestedPageSize)
      ? requestedPageSize
      : 20;

    const offset = (page - 1) * pageSize;

    const status = validStatuses.includes(
      statusParam as (typeof validStatuses)[number],
    )
      ? (statusParam as (typeof validStatuses)[number])
      : undefined;

    const mode = validModes.includes(
      modeParam as (typeof validModes)[number],
    )
      ? (modeParam as (typeof validModes)[number])
      : undefined;

    const filteredAssessments = db.orm.public.Assessment.where({
      status,
      mode,
      classLevelId,
      subjectId,
    });

    const searchFilteredAssessments = search
      ? filteredAssessments.where((assessment) =>
          or(
            assessment.title.ilike(`%${search}%`),
            assessment.slug.ilike(`%${search}%`),
            assessment.classLevel.some((classLevel) =>
              classLevel.name.ilike(`%${search}%`),
            ),
            assessment.subject.some((subject) =>
              subject.name.ilike(`%${search}%`),
            ),
          ),
        )
      : filteredAssessments;

    const assessmentsQuery = searchFilteredAssessments
      .select(
        "id",
        "title",
        "slug",
        "description",
        "isPublic",
        "mode",
        "selectionMode",
        "status",
        "durationSeconds",
        "questionCount",
        "maxAttempts",
        "showSolutionsAfterSubmission",
        "allowRetake",
        "classLevelId",
        "subjectId",
        "examBodyId",
        "createdAt",
        "updatedAt",
      )
      .include("classLevel", (classLevel) =>
        classLevel.select("name"),
      )
      .include("subject", (subject) =>
        subject.select("name"),
      )
      .include("examBody", (examBody) =>
        examBody.select("name"),
      )
      .include("questions", (questions) =>
        questions.select("questionId"),
      )
      .include("topics", (topics) =>
        topics.select("topicId"),
      )
      .orderBy([
        (assessment) => assessment.createdAt.desc(),
        (assessment) => assessment.id.desc(),
      ])
      .limit(pageSize)
      .offset(offset);

    const [
      assessments,
      total,
      statusCounts,
      classLevels,
      subjects,
      examBodies,
    ] = await Promise.all([
      assessmentsQuery.all(),

      searchFilteredAssessments.aggregate((agg) => ({
        count: agg.count(),
      })),

      db.orm.public.Assessment
        .groupBy("status")
        .aggregate((agg) => ({
          count: agg.count(),
        })),

      db.orm.public.ClassLevel
        .select("id", "name", "sortOrder")
        .orderBy((classLevel) => classLevel.sortOrder.asc())
        .all(),

      db.orm.public.Subject
        .select("id", "name")
        .orderBy((subject) => subject.name.asc())
        .all(),

      db.orm.public.ExamBody
      .select("id", "name")
      .orderBy((examBody) => examBody.name.asc())
      .all(),
    ]);

const stats: {
      total: number;
      draft: number;
      published: number;
      archived: number;
    } = {
      total: 0,
      draft: 0,
      published: 0,
      archived: 0,
    };

    for (const item of statusCounts) {
      stats[item.status] = item.count;
      stats.total += item.count;
    }

    const totalPages = Math.ceil(total.count / pageSize);

  return NextResponse.json({
  stats,

  pagination: {
    page,
    pageSize,
    total: total.count,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  },

  filters: {
    classLevels,
    subjects,
    examBodies
  },

  assessments: assessments.map((assessment) => ({
    id: assessment.id,
    title: assessment.title,
    slug: assessment.slug,
    description: assessment.description,
    isPublic: assessment.isPublic,
    mode: assessment.mode,
    selectionMode: assessment.selectionMode,
    status: assessment.status,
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
    configuredQuestionCount: assessment.questions.length,
    configuredTopicCount: assessment.topics.length,
    createdAt: assessment.createdAt,
    updatedAt: assessment.updatedAt,
  })),
});
  } catch (error) {
    console.error("Admin assessment listing error:", error);

    return NextResponse.json(
      { message: "Unable to load assessments." },
      { status: 500 },
    );
  }
}


type CreateAssessmentBody = {
  title?: unknown;
  description?: unknown;
  mode?: unknown;
  selectionMode?: unknown;
  classLevelId?: unknown;
  subjectId?: unknown;
  examBodyId?: unknown;
  isPublic?: unknown;
  durationSeconds?: unknown;
  questionCount?: unknown;
  maxAttempts?: unknown;
  showSolutionsAfterSubmission?: unknown;
  allowRetake?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function createSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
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
        { message: "Invalid assessment data." },
        { status: 400 },
      );
    }

    const data = body as CreateAssessmentBody;

    if (typeof data.title !== "string" || !data.title.trim()) {
      return NextResponse.json(
        { message: "Assessment title is required." },
        { status: 400 },
      );
    }

    if (data.title.trim().length > 180) {
      return NextResponse.json(
        { message: "Assessment title cannot exceed 180 characters." },
        { status: 400 },
      );
    }

    if (
      data.description !== undefined &&
      data.description !== null &&
      typeof data.description !== "string"
    ) {
      return NextResponse.json(
        { message: "Description must be text." },
        { status: 400 },
      );
    }

    if (
      typeof data.classLevelId !== "string" ||
      !data.classLevelId.trim()
    ) {
      return NextResponse.json(
        { message: "Select a class level." },
        { status: 400 },
      );
    }

    if (
      typeof data.subjectId !== "string" ||
      !data.subjectId.trim()
    ) {
      return NextResponse.json(
        { message: "Select a subject." },
        { status: 400 },
      );
    }

    if (
      typeof data.mode !== "string" ||
      !validModes.includes(data.mode as (typeof validModes)[number])
    ) {
      return NextResponse.json(
        { message: "Select a valid assessment type." },
        { status: 400 },
      );
    }

    if (
      data.selectionMode !== "fixed" &&
      data.selectionMode !== "random"
    ) {
      return NextResponse.json(
        { message: "Select a valid question selection mode." },
        { status: 400 },
      );
    }

    if (
      data.examBodyId !== undefined &&
      data.examBodyId !== null &&
      (
        typeof data.examBodyId !== "string" ||
        !data.examBodyId.trim()
      )
    ) {
      return NextResponse.json(
        { message: "Select a valid examination body." },
        { status: 400 },
      );
    }

    if (
      data.isPublic !== undefined &&
      typeof data.isPublic !== "boolean"
    ) {
      return NextResponse.json(
        { message: "Invalid public visibility setting." },
        { status: 400 },
      );
    }

    if (
      data.durationSeconds !== undefined &&
      data.durationSeconds !== null &&
      (
        typeof data.durationSeconds !== "number" ||
        !Number.isInteger(data.durationSeconds) ||
        data.durationSeconds <= 0
      )
    ) {
      return NextResponse.json(
        { message: "Duration must be a positive number of seconds." },
        { status: 400 },
      );
    }

    if (
      data.questionCount !== undefined &&
      data.questionCount !== null &&
      (
        typeof data.questionCount !== "number" ||
        !Number.isInteger(data.questionCount) ||
        data.questionCount <= 0
      )
    ) {
      return NextResponse.json(
        { message: "Question count must be a positive whole number." },
        { status: 400 },
      );
    }

    if (
      data.maxAttempts !== undefined &&
      data.maxAttempts !== null &&
      (
        typeof data.maxAttempts !== "number" ||
        !Number.isInteger(data.maxAttempts) ||
        data.maxAttempts <= 0
      )
    ) {
      return NextResponse.json(
        { message: "Maximum attempts must be a positive whole number." },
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

    const title = data.title.trim();
    const baseSlug = createSlug(title);

    if (!baseSlug) {
      return NextResponse.json(
        { message: "The title cannot generate a valid assessment URL." },
        { status: 400 },
      );
    }

    const result = await db.transaction(async (tx) => {
      const [classLevel, subject] = await Promise.all([
        tx.orm.public.ClassLevel
          .where({ id: data.classLevelId as string })
          .first(),

        tx.orm.public.Subject
          .where({ id: data.subjectId as string })
          .first(),
      ]);

      if (!classLevel) {
        throw new Error("The selected class level does not exist.");
      }

      if (!subject) {
        throw new Error("The selected subject does not exist.");
      }

      const examBodyId =
        typeof data.examBodyId === "string"
          ? data.examBodyId.trim()
          : null;

      if (examBodyId) {
        const examBody = await tx.orm.public.ExamBody
          .where({ id: examBodyId })
          .first();

        if (!examBody) {
          throw new Error("The selected examination body does not exist.");
        }
      }

      let slug = baseSlug;
      let suffix = 1;

      while (
        await tx.orm.public.Assessment
          .where({ slug })
          .first()
      ) {
        suffix += 1;
        slug = `${baseSlug}-${suffix}`;
      }

      const assessment = await tx.orm.public.Assessment.create({
        title,
        slug,
        description:
          typeof data.description === "string"
            ? data.description.trim() || null
            : null,
        mode: data.mode as (typeof validModes)[number],
        selectionMode: data.selectionMode as "fixed" | "random",
        status: "draft",
        isPublic: data.isPublic === true,
        durationSeconds:
          typeof data.durationSeconds === "number"
            ? data.durationSeconds
            : null,
        questionCount:
          typeof data.questionCount === "number"
            ? data.questionCount
            : null,
        maxAttempts:
          typeof data.maxAttempts === "number"
            ? data.maxAttempts
            : null,
        showSolutionsAfterSubmission:
          data.showSolutionsAfterSubmission === true,
        allowRetake: data.allowRetake === true,
        classLevelId: classLevel.id,
        subjectId: subject.id,
        examBodyId,
        createdById: admin.id,
      });

      return assessment;
    });

    return NextResponse.json(
      {
        message: "Assessment created successfully as a draft.",
        assessment: {
          id: result.id,
          title: result.title,
          slug: result.slug,
          status: result.status,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to create assessment.";

    if (
      message === "The selected class level does not exist." ||
      message === "The selected subject does not exist." ||
      message === "The selected examination body does not exist."
    ) {
      return NextResponse.json(
        { message },
        { status: 400 },
      );
    }

    console.error("Admin assessment creation error:", error);

    return NextResponse.json(
      { message: "Unable to create assessment." },
      { status: 500 },
    );
  }
}

