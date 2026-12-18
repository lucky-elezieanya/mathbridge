
import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type TopicConfigurationInput = {
  topicId: string;
  questionCount: number | null;
  weightPercent: number | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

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
      .first();

    if (!assessment) {
      return NextResponse.json(
        { message: "Assessment not found." },
        { status: 404 },
      );
    }

    const curriculumTopics = await db.orm.public.CurriculumTopic
      .where({
        classLevelId: assessment.classLevelId,
        ...(assessment.examBodyId
          ? { examBodyId: assessment.examBodyId }
          : {}),
      })
      .include("topic")
      .orderBy((item) => item.sequence.asc())
      .all();

    const availableTopics = curriculumTopics
      .filter(
        (item) =>
          item.topic &&
          item.topic.subjectId === assessment.subjectId,
      )
      .map((item) => ({
        curriculumTopicId: item.id,
        topicId: item.topicId,
        name: item.topic?.name ?? "Untitled topic",
        description: item.topic?.description ?? null,
        sequence: item.sequence,
        isCore: item.isCore,
      }));

    const configuredTopics = await db.orm.public.AssessmentTopic
      .where({ assessmentId: id })
      .all();

    const configuredTopicIds = new Set(
      configuredTopics.map((item) => item.topicId),
    );

    return NextResponse.json({
      topics: availableTopics.map((topic) => ({
        ...topic,
        selected: configuredTopicIds.has(topic.topicId),
        configuration:
          configuredTopics.find(
            (item) => item.topicId === topic.topicId,
          ) ?? null,
      })),
      total: availableTopics.length,
      selectedCount: configuredTopicIds.size,
    });
  } catch (error) {
    console.error("GET assessment topics error:", error);

    return NextResponse.json(
      { message: "Unable to load assessment topics." },
      { status: 500 },
    );
  }
}

export async function PUT(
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

    const assessment = await db.orm.public.Assessment
      .where({ id })
      .first();

    if (!assessment) {
      return NextResponse.json(
        { message: "Assessment not found." },
        { status: 404 },
      );
    }

    const body: unknown = await request.json();

    if (!isRecord(body) || !Array.isArray(body.topics)) {
      return NextResponse.json(
        { message: "Invalid topic configuration." },
        { status: 400 },
      );
    }

    if (body.topics.length > 100) {
      return NextResponse.json(
        { message: "You cannot configure more than 100 topics." },
        { status: 400 },
      );
    }

    const configurations: TopicConfigurationInput[] = [];

    for (const item of body.topics) {
      if (!isRecord(item)) {
        return NextResponse.json(
          { message: "Invalid topic entry." },
          { status: 400 },
        );
      }

      const topicId = item.topicId;
      const questionCount = item.questionCount;
      const weightPercent = item.weightPercent;

      if (typeof topicId !== "string" || !topicId.trim()) {
        return NextResponse.json(
          { message: "Every topic must have a valid ID." },
          { status: 400 },
        );
      }

      if (
        questionCount !== null &&
        questionCount !== undefined &&
        (typeof questionCount !== "number" ||
          !Number.isInteger(questionCount) ||
          questionCount < 1 ||
          questionCount > 100)
      ) {
        return NextResponse.json(
          { message: "Topic question counts must be between 1 and 100." },
          { status: 400 },
        );
      }

      if (
        weightPercent !== null &&
        weightPercent !== undefined &&
        (typeof weightPercent !== "number" ||
          !Number.isFinite(weightPercent) ||
          weightPercent < 0 ||
          weightPercent > 100)
      ) {
        return NextResponse.json(
          { message: "Topic weights must be between 0 and 100." },
          { status: 400 },
        );
      }

      configurations.push({
        topicId,
        questionCount: questionCount ?? null,
        weightPercent: weightPercent ?? null,
      });
    }

    const topicIds = configurations.map((item) => item.topicId);

    if (new Set(topicIds).size !== topicIds.length) {
      return NextResponse.json(
        { message: "Duplicate topics are not allowed." },
        { status: 400 },
      );
    }

    if (configurations.length === 0) {
      await db.transaction(async (tx) => {
        await tx.orm.public.AssessmentTopic
          .where({ assessmentId: id })
          .deleteAll();
      });

      return NextResponse.json({
        message: "Topic configuration cleared successfully.",
        topics: [],
      });
    }

    const curriculumTopics = await db.orm.public.CurriculumTopic
      .where({
        classLevelId: assessment.classLevelId,
        ...(assessment.examBodyId
          ? { examBodyId: assessment.examBodyId }
          : {}),
      })
      .include("topic")
      .all();

    const eligibleTopicIds = new Set(
      curriculumTopics
        .filter(
          (item) =>
            item.topic &&
            item.topic.subjectId === assessment.subjectId,
        )
        .map((item) => item.topicId),
    );

    const invalidTopic = topicIds.find(
      (topicId) => !eligibleTopicIds.has(topicId),
    );

    if (invalidTopic) {
      return NextResponse.json(
        {
          message:
            "One or more selected topics do not belong to this assessment's curriculum.",
        },
        { status: 400 },
      );
    }

    await db.transaction(async (tx) => {
      await tx.orm.public.AssessmentTopic
        .where({ assessmentId: id })
        .deleteAll();

      await tx.orm.public.AssessmentTopic.createAll(
        configurations.map((item) => ({
          assessmentId: id,
          topicId: item.topicId,
          questionCount: item.questionCount,
          weightPercent:
            item.weightPercent === null
              ? null
              : String(item.weightPercent),
        })),
      );
    });

    return NextResponse.json({
      message: "Topic configuration saved successfully.",
      topics: configurations,
    });
  } catch (error) {
    console.error("PUT assessment topics error:", error);

    return NextResponse.json(
      { message: "Unable to save topic configuration." },
      { status: 500 },
    );
  }
}
