
import { connection, NextResponse } from "next/server";

import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";
import { getAssessmentCurriculumTopics } from "@/lib/shared/helpers";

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
  await connection();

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
      .select("id", "classLevelId", "subjectId")
      .first();

    if (!assessment) {
      return NextResponse.json(
        { message: "Assessment not found." },
        { status: 404 },
      );
    }

    const [curriculumTopics, configuredTopics] = await Promise.all([
      getAssessmentCurriculumTopics(
        assessment.classLevelId,
        assessment.subjectId,
      ),

      db.orm.public.AssessmentTopic
        .where({ assessmentId: id })
        .all(),
    ]);

    const availableTopics = curriculumTopics.flatMap((curriculumTopic) =>
      curriculumTopic.subtopics
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((topic) => ({
          curriculumTopicId: curriculumTopic.id,
          topicId: topic.id,
          name: topic.name,
          description: topic.description,
          sequence: curriculumTopic.sequence,
          isCore: curriculumTopic.isCore,
          sortOrder: topic.sortOrder,
        })),
    );

    const configuredByTopicId = new Map(
      configuredTopics.map((item) => [item.topicId, item]),
    );

    return NextResponse.json({
      topics: availableTopics.map((topic) => {
        const configuration = configuredByTopicId.get(topic.topicId);

        return {
          ...topic,
          selected: Boolean(configuration),
          configuration: configuration ?? null,
        };
      }),
      total: availableTopics.length,
      selectedCount: configuredTopics.length,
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
  await connection();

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
      .select("id", "classLevelId", "subjectId")
      .first();

    if (!assessment) {
      return NextResponse.json(
        { message: "Assessment not found." },
        { status: 404 },
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid topic configuration." },
        { status: 400 },
      );
    }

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
        (
          typeof questionCount !== "number" ||
          !Number.isInteger(questionCount) ||
          questionCount < 1 ||
          questionCount > 100
        )
      ) {
        return NextResponse.json(
          { message: "Topic question counts must be between 1 and 100." },
          { status: 400 },
        );
      }

      if (
        weightPercent !== null &&
        weightPercent !== undefined &&
        (
          typeof weightPercent !== "number" ||
          !Number.isFinite(weightPercent) ||
          weightPercent < 0 ||
          weightPercent > 100
        )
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

    const curriculumTopics = await getAssessmentCurriculumTopics(
      assessment.classLevelId,
      assessment.subjectId,
    );

    const eligibleTopicIds = new Set(
      curriculumTopics.flatMap((curriculumTopic) =>
        curriculumTopic.subtopics.map((topic) => topic.id),
      ),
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

      if (configurations.length > 0) {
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
      }
    });

    return NextResponse.json({
      message:
        configurations.length > 0
          ? "Topic configuration saved successfully."
          : "Topic configuration cleared successfully.",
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
