
import { or } from "@prisma/orm-postgres/orm-client";
import {
  connection,
  NextRequest,
  NextResponse,
} from "next/server";

import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type QuestionDifficulty = "beginner" | "intermediate" | "advanced";

type CreateQuestionBody = {
  prompt?: unknown;
  explanation?: unknown;
  topicId?: unknown;
  difficulty?: unknown;
  marks?: unknown;
  sourceLabel?: unknown;
  sourceYear?: unknown;
  sourceReference?: unknown;
  options?: unknown;
  curriculumTopicIds?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

export async function POST(request: NextRequest) {
  await connection();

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
        { message: "Invalid question data." },
        { status: 400 },
      );
    }

    const data = body as CreateQuestionBody;

    if (
      typeof data.prompt !== "string" ||
      !data.prompt.trim()
    ) {
      return NextResponse.json(
        { message: "Question prompt is required." },
        { status: 400 },
      );
    }

    if (
      typeof data.topicId !== "string" ||
      !data.topicId.trim()
    ) {
      return NextResponse.json(
        { message: "Select a question topic." },
        { status: 400 },
      );
    }

    const difficulties: QuestionDifficulty[] = [
      "beginner",
      "intermediate",
      "advanced",
    ];

    if (
      typeof data.difficulty !== "string" ||
      !difficulties.includes(
        data.difficulty as QuestionDifficulty,
      )
    ) {
      return NextResponse.json(
        { message: "Select a valid difficulty." },
        { status: 400 },
      );
    }

    if (
      typeof data.marks !== "number" ||
      !Number.isFinite(data.marks) ||
      data.marks <= 0 ||
      data.marks > 999999.99
    ) {
      return NextResponse.json(
        { message: "Marks must be a positive number." },
        { status: 400 },
      );
    }

    if (
      data.explanation !== undefined &&
      data.explanation !== null &&
      typeof data.explanation !== "string"
    ) {
      return NextResponse.json(
        { message: "Explanation must be text." },
        { status: 400 },
      );
    }

    if (
      data.sourceLabel !== undefined &&
      data.sourceLabel !== null &&
      typeof data.sourceLabel !== "string"
    ) {
      return NextResponse.json(
        { message: "Source label must be text." },
        { status: 400 },
      );
    }

    if (
      data.sourceReference !== undefined &&
      data.sourceReference !== null &&
      typeof data.sourceReference !== "string"
    ) {
      return NextResponse.json(
        { message: "Source reference must be text." },
        { status: 400 },
      );
    }

    if (
      data.sourceYear !== undefined &&
      data.sourceYear !== null &&
      (
        typeof data.sourceYear !== "number" ||
        !Number.isInteger(data.sourceYear) ||
        data.sourceYear < 1900 ||
        data.sourceYear > 2100
      )
    ) {
      return NextResponse.json(
        { message: "Enter a valid source year." },
        { status: 400 },
      );
    }

    if (
      !Array.isArray(data.options) ||
      data.options.length !== 4
    ) {
      return NextResponse.json(
        { message: "Exactly four answer options are required." },
        { status: 400 },
      );
    }

    const options: {
      label: string;
      position: number;
      isCorrect: boolean;
    }[] = [];

    for (const [index, option] of data.options.entries()) {
      if (!isRecord(option)) {
        return NextResponse.json(
          { message: `Option ${index + 1} is invalid.` },
          { status: 400 },
        );
      }

      if (
        typeof option.label !== "string" ||
        !option.label.trim()
      ) {
        return NextResponse.json(
          { message: `Option ${index + 1} cannot be empty.` },
          { status: 400 },
        );
      }

      if (typeof option.isCorrect !== "boolean") {
        return NextResponse.json(
          {
            message: `Option ${index + 1} must specify whether it is correct.`,
          },
          { status: 400 },
        );
      }

      options.push({
        label: option.label.trim(),
        position: index + 1,
        isCorrect: option.isCorrect,
      });
    }

    if (
      options.filter((option) => option.isCorrect).length !== 1
    ) {
      return NextResponse.json(
        { message: "Exactly one answer must be marked correct." },
        { status: 400 },
      );
    }

    if (
      !Array.isArray(data.curriculumTopicIds) ||
      data.curriculumTopicIds.length === 0 ||
      !data.curriculumTopicIds.every(
        (id) =>
          typeof id === "string" &&
          id.trim().length > 0,
      )
    ) {
      return NextResponse.json(
        { message: "Select at least one curriculum topic." },
        { status: 400 },
      );
    }

    const curriculumTopicIds = [
      ...new Set(data.curriculumTopicIds as string[]),
    ];

    const result = await db.transaction(async (tx) => {
      const topic = await tx.orm.public.Topic
        .where({ id: data.topicId as string })
        .select("id", "curriculumTopicId")
        .first();

      if (!topic) {
        throw new Error("INVALID_TOPIC");
      }

      const parentCurriculumTopic =
        await tx.orm.public.CurriculumTopic
          .where({ id: topic.curriculumTopicId })
          .select("id", "curriculumId")
          .first();

      if (!parentCurriculumTopic) {
        throw new Error("INVALID_TOPIC_CURRICULUM");
      }

      // Every curriculum mapping must belong to the
      // selected Topic's parent Curriculum.
      const curriculumTopics =
        await tx.orm.public.CurriculumTopic
          .where({
            curriculumId: parentCurriculumTopic.curriculumId,
          })
          .select("id")
          .all();

      const validMappingIds = new Set(
        curriculumTopics.map((item) => item.id),
      );

      if (
        curriculumTopicIds.some(
          (id) => !validMappingIds.has(id),
        )
      ) {
        throw new Error("INVALID_CURRICULUM_MAPPING");
      }

      const question = await tx.orm.public.Question.create({
        prompt: (data.prompt as string).trim(),
        explanation:
          typeof data.explanation === "string"
            ? data.explanation.trim() || null
            : null,
        difficulty: data.difficulty as QuestionDifficulty,
        marks: String(data.marks),
        sourceLabel:
          typeof data.sourceLabel === "string"
            ? data.sourceLabel.trim() || null
            : null,
        sourceYear:
          typeof data.sourceYear === "number"
            ? data.sourceYear
            : null,
        sourceReference:
          typeof data.sourceReference === "string"
            ? data.sourceReference.trim() || null
            : null,
        topicId: topic.id,
        createdById: admin.id,
        status: "draft",
      });

      await tx.orm.public.QuestionOption.createAll(
        options.map((option) => ({
          questionId: question.id,
          ...option,
        })),
      );

      const createdOptions =
        await tx.orm.public.QuestionOption
          .where({ questionId: question.id })
          .select("id", "position")
          .orderBy((option) => option.position.asc())
          .all();

      await tx.orm.public.QuestionCurriculum.createAll(
        curriculumTopicIds.map((curriculumTopicId) => ({
          questionId: question.id,
          curriculumTopicId,
        })),
      );

      return {
        id: question.id,
        prompt: question.prompt,
        status: question.status,
        options: createdOptions,
      };
    });

    return NextResponse.json(
      {
        message: "Question created successfully as a draft.",
        question: result,
      },
      { status: 201 },
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to create question.";

    if (
      message === "INVALID_TOPIC" ||
      message === "INVALID_TOPIC_CURRICULUM" ||
      message === "INVALID_CURRICULUM_MAPPING"
    ) {
      const messages: Record<string, string> = {
        INVALID_TOPIC: "The selected topic does not exist.",
        INVALID_TOPIC_CURRICULUM:
          "The selected topic is not associated with a valid curriculum.",
        INVALID_CURRICULUM_MAPPING:
          "One or more curriculum selections do not belong to the selected topic's curriculum.",
      };

      return NextResponse.json(
        { message: messages[message] },
        { status: 400 },
      );
    }

    console.error("Admin question creation error:", error);

    return NextResponse.json(
      { message: "Unable to create question." },
      { status: 500 },
    );
  }
}

export async function GET(request: NextRequest) {
  await connection();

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
    const difficultyParam = searchParams.get("difficulty");

    const classLevelId =
      searchParams.get("classLevelId")?.trim() || undefined;

    const topicId =
      searchParams.get("topicId")?.trim() || undefined;

    const search = searchParams.get("search")?.trim() ?? "";

    const requestedPage = Number(
      searchParams.get("page") ?? 1,
    );

    const requestedPageSize = Number(
      searchParams.get("pageSize") ?? 20,
    );

    const page =
      Number.isInteger(requestedPage) && requestedPage > 0
        ? requestedPage
        : 1;

    const allowedPageSizes = [10, 20, 50, 100];

    const pageSize = allowedPageSizes.includes(
      requestedPageSize,
    )
      ? requestedPageSize
      : 20;

    const offset = (page - 1) * pageSize;

    const validStatuses = [
      "draft",
      "review",
      "published",
      "archived",
    ] as const;

    const validDifficulties = [
      "beginner",
      "intermediate",
      "advanced",
    ] as const;

    const status = validStatuses.includes(
      statusParam as (typeof validStatuses)[number],
    )
      ? (statusParam as (typeof validStatuses)[number])
      : undefined;

    const difficulty = validDifficulties.includes(
      difficultyParam as (typeof validDifficulties)[number],
    )
      ? (difficultyParam as (typeof validDifficulties)[number])
      : undefined;

    const filteredQuestions = db.orm.public.Question.where({
      status,
      difficulty,
      topicId,
    });

    // Resolve the topics available to the selected class level
    // using the actual foreign-key fields.
    let topics;

    if (classLevelId) {
      const curricula = await db.orm.public.Curriculum
        .where({ classLevelId })
        .select("id")
        .all();

      const curriculumIds = curricula.map(
        (curriculum) => curriculum.id,
      );

      const curriculumTopics = curriculumIds.length
        ? await db.orm.public.CurriculumTopic
            .where((curriculumTopic) =>
              curriculumTopic.curriculumId.in(curriculumIds),
            )
            .select("id")
            .all()
        : [];

      const curriculumTopicIds = curriculumTopics.map(
        (curriculumTopic) => curriculumTopic.id,
      );

      topics = curriculumTopicIds.length
        ? await db.orm.public.Topic
            .where((topic) =>
              topic.curriculumTopicId.in(curriculumTopicIds),
            )
            .select("id", "name", "sortOrder")
            .orderBy((topic) => topic.sortOrder.asc())
            .all()
        : [];
    } else {
      topics = await db.orm.public.Topic
        .select("id", "name", "sortOrder")
        .orderBy((topic) => topic.sortOrder.asc())
        .all();
    }

    const topicIds = topics.map((topic) => topic.id);

    const classFilteredQuestions = classLevelId
      ? filteredQuestions.where((question) =>
          question.topicId.in(topicIds),
        )
      : filteredQuestions;

    // Search both question prompts and topic names.
    let matchingTopicIds: string[] = [];

    if (search) {
      let matchingTopicsQuery = db.orm.public.Topic.where(
        (topic) => topic.name.ilike(`%${search}%`),
      );

      if (classLevelId) {
        matchingTopicsQuery = matchingTopicsQuery.where(
          (topic) => topic.id.in(topicIds),
        );
      }

      const matchingTopics = await matchingTopicsQuery
        .select("id")
        .all();

      matchingTopicIds = matchingTopics.map(
        (topic) => topic.id,
      );
    }

    const searchFilteredQuestions = search
      ? classFilteredQuestions.where((question) =>
          or(
            question.prompt.ilike(`%${search}%`),
            question.topicId.in(matchingTopicIds),
          ),
        )
      : classFilteredQuestions;

   const questionsQuery = searchFilteredQuestions
  .select(
    "id",
    "prompt",
    "explanation",
    "difficulty",
    "status",
    "marks",
    "topicId",
    "createdAt",
  )
  .include("options", (options) =>
    options
      .select("id", "label", "position", "isCorrect")
      .orderBy((option) => option.position.asc()),
  )
  .include("topic", (topic) =>
    topic.select("name"),
  )
  .orderBy([
    (question) => question.createdAt.desc(),
    (question) => question.id.desc(),
  ])
  .limit(pageSize)
  .offset(offset);

const [
  questions,
  total,
  statusCounts,
  classLevels,
] = await Promise.all([
  questionsQuery.all(),

  searchFilteredQuestions.aggregate((agg) => ({
    count: agg.count(),
  })),

  db.orm.public.Question
    .groupBy("status")
    .aggregate((agg) => ({
      count: agg.count(),
    })),

  db.orm.public.ClassLevel
    .select("id", "name", "sortOrder")
    .orderBy((classLevel) => classLevel.sortOrder.asc())
    .all(),
]);

const stats = {
  total: 0,
  draft: 0,
  review: 0,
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
  classLevels,
  topics,
  questions: questions.map((question) => {
    const options = question.options.map((option) => ({
      id: option.id,
      label: option.label,
      position: option.position,
      isCorrect: option.isCorrect,
    }));

    return {
      id: question.id,
      prompt: question.prompt,
      explanation: question.explanation,
      difficulty: question.difficulty,
      status: question.status,
      marks: Number(question.marks),
      topicId: question.topicId,
      topicName: question.topic?.name ?? null,
      optionCount: options.length,
      correctOptionCount: options.filter(
        (option) => option.isCorrect,
      ).length,
      createdAt: question.createdAt,
      options,
    };
  }),
});
  } catch (error) {
    console.error("Admin question listing error:", error);

    return NextResponse.json(
      { message: "Unable to load questions." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  await connection();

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

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid deletion request." },
        { status: 400 },
      );
    }

    if (!isRecord(body)) {
      return NextResponse.json(
        { message: "Invalid deletion request." },
        { status: 400 },
      );
    }

    const deleteAll = body.all === true;

    let requestedIds: string[] = [];

    if (deleteAll) {
      if (body.questionIds !== undefined) {
        return NextResponse.json(
          { message: "Invalid deletion request." },
          { status: 400 },
        );
      }
    } else {
      if (
        !Array.isArray(body.questionIds) ||
        body.questionIds.length === 0 ||
        !body.questionIds.every(
          (id): id is string =>
            typeof id === "string" && id.trim().length > 0,
        )
      ) {
        return NextResponse.json(
          { message: "Select at least one valid question to delete." },
          { status: 400 },
        );
      }

      requestedIds = [...new Set(
        body.questionIds.map((id) => id.trim()),
      )];
    }

    const result = await db.transaction(async (tx) => {
      // For delete-all, deliberately inspect the entire question bank.
      // For delete-selected, inspect only the submitted question IDs.
      const questions = deleteAll
        ? await tx.orm.public.Question
            .select("id")
            .include("assessmentLinks")
            .include("attemptQuestions")
            .all()
        : await tx.orm.public.Question
            .where((question) => question.id.in(requestedIds))
            .select("id")
            .include("assessmentLinks")
            .include("attemptQuestions")
            .all();

      const eligibleIds: string[] = [];
      let protectedCount = 0;

      for (const question of questions) {
        const isProtected =
          question.assessmentLinks.length > 0 ||
          question.attemptQuestions.length > 0;

        if (isProtected) {
          protectedCount++;
        } else {
          eligibleIds.push(question.id);
        }
      }

      if (eligibleIds.length > 0) {
        await tx.orm.public.Question
          .where((question) => question.id.in(eligibleIds))
          .deleteAll();
      }

      return {
        deletedCount: eligibleIds.length,
        protectedCount,
        notFoundCount: deleteAll
          ? 0
          : requestedIds.length - questions.length,
      };
    });

    const actionLabel = deleteAll
      ? "Eligible questions"
      : "Selected questions";

    return NextResponse.json({
      message:
        result.deletedCount > 0
          ? `${actionLabel} deleted successfully.`
          : deleteAll
            ? "No eligible questions were found to delete."
            : "No eligible selected questions were found to delete.",
      deletedCount: result.deletedCount,
      protectedCount: result.protectedCount,
      notFoundCount: result.notFoundCount,
    });
  } catch (error) {
    console.error("Admin bulk question deletion error:", error);

    return NextResponse.json(
      { message: "Unable to delete questions." },
      { status: 500 },
    );
  }
}
