
import { connection, NextResponse } from "next/server";

import { getCurrentLearner } from "@/lib/auth";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type AssessmentTopicConfig = {
  topicId: string;
  questionCount: number | null;
  weightPercent: number | string | null;
};

type SelectedQuestion = {
  id: string;
  prompt: string;
  explanation: string | null;
  marks: number;
  topicId: string;
  options: {
    id: string;
    label: string;
    position: number;
    isCorrect: boolean;
  }[];
};

function shuffle<T>(items: T[]): T[] {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

function allocateQuestions(
  topics: AssessmentTopicConfig[],
  totalCount: number,
): Map<string, number> {
  const allocations = new Map<string, number>();

  let remaining = totalCount;

  for (const topic of topics) {
    const count = topic.questionCount;

    if (count !== null) {
      allocations.set(topic.topicId, count);
      remaining -= count;
    }
  }

  if (remaining < 0) {
    throw new Error(
      "Configured topic question counts exceed the assessment question count.",
    );
  }

  const unconfiguredTopics = topics.filter(
    (topic) => topic.questionCount === null,
  );

  if (remaining > 0 && unconfiguredTopics.length === 0) {
    throw new Error(
      "Configured topic question counts do not equal the assessment question count.",
    );
  }

  if (remaining > 0) {
    const weights = unconfiguredTopics.map((topic) => {
      const weight = Number(topic.weightPercent ?? 0);

      return Number.isFinite(weight) && weight > 0
        ? weight
        : 0;
    });

    const totalWeight = weights.reduce(
      (sum, weight) => sum + weight,
      0,
    );

    const effectiveWeights = weights.map((weight) =>
      totalWeight > 0 ? weight : 1,
    );

    const effectiveTotal = effectiveWeights.reduce(
      (sum, weight) => sum + weight,
      0,
    );

    const exactAllocations = effectiveWeights.map(
      (weight) => (remaining * weight) / effectiveTotal,
    );

    const baseAllocations = exactAllocations.map(Math.floor);

    let unallocated =
      remaining -
      baseAllocations.reduce((sum, count) => sum + count, 0);

    const remainders = exactAllocations
      .map((value, index) => ({
        index,
        remainder: value - baseAllocations[index],
      }))
      .sort((a, b) => b.remainder - a.remainder);

    for (const item of remainders) {
      if (unallocated <= 0) break;

      baseAllocations[item.index]++;
      unallocated--;
    }

    unconfiguredTopics.forEach((topic, index) => {
      allocations.set(topic.topicId, baseAllocations[index]);
    });
  }

  return allocations;
}

function hasValidOptions(
  question: SelectedQuestion,
): boolean {
  return (
    question.options.length === 4 &&
    question.options.filter((option) => option.isCorrect).length === 1
  );
}

export async function POST(
  _request: Request,
  { params }: RouteContext,
) {
  await connection();

  try {
    const learner = await getCurrentLearner();

    if (!learner) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    if (!learner.currentClassLevelId) {
      return NextResponse.json(
        {
          message:
            "Your account has no assigned class. Please contact the academy.",
        },
        { status: 403 },
      );
    }

    const { id: assessmentId } = await params;

    const assessment = await db.orm.public.Assessment
      .where({
        id: assessmentId,
        classLevelId: learner.currentClassLevelId,
        status: "published",
      })
      .select(
        "id",
        "classLevelId",
        "subjectId",
        "allowRetake",
        "maxAttempts",
        "selectionMode",
        "questionCount",
        "durationSeconds",
      )
      .first();

    if (!assessment) {
      return NextResponse.json(
        { message: "Assessment not found or unavailable." },
        { status: 404 },
      );
    }

    // Resume an existing active attempt instead of creating another one.
    const existingAttempt = await db.orm.public.Attempt
      .where({
        learnerId: learner.id,
        assessmentId,
        status: "in_progress",
      })
      .select("id")
      .first();

    if (existingAttempt) {
      return NextResponse.json({
        message: "You already have an active attempt.",
        attemptId: existingAttempt.id,
        resumed: true,
      });
    }

    const previousAttempts = await db.orm.public.Attempt
      .where({
        learnerId: learner.id,
        assessmentId,
      })
      .select("id", "status")
      .all();

    const countedAttempts = previousAttempts.filter(
      (attempt) => attempt.status !== "abandoned",
    );

    if (!assessment.allowRetake && countedAttempts.length > 0) {
      return NextResponse.json(
        {
          message:
            "You have already attempted this assessment. Retakes are not allowed.",
        },
        { status: 403 },
      );
    }

    if (
      assessment.maxAttempts !== null &&
      countedAttempts.length >= assessment.maxAttempts
    ) {
      return NextResponse.json(
        {
          message:
            "You have reached the maximum number of attempts for this assessment.",
        },
        { status: 403 },
      );
    }

    const configuredTopics = await db.orm.public.AssessmentTopic
      .where({ assessmentId })
      .select(
        "topicId",
        "questionCount",
        "weightPercent",
      )
      .all();

    if (configuredTopics.length === 0) {
      return NextResponse.json(
        { message: "This assessment has no configured topics." },
        { status: 400 },
      );
    }

    // Resolve the curriculum using the assessment's class level and subject.
    const curriculum = await db.orm.public.Curriculum
      .where({
        classLevelId: assessment.classLevelId,
        subjectId: assessment.subjectId,
      })
      .select("id")
      .first();

    if (!curriculum) {
      return NextResponse.json(
        {
          message:
            "No curriculum is configured for this assessment's class and subject.",
        },
        { status: 400 },
      );
    }

    // Get the major syllabus topics belonging to that curriculum.
    const curriculumTopics = await db.orm.public.CurriculumTopic
      .where({ curriculumId: curriculum.id })
      .select("id")
      .all();

    if (curriculumTopics.length === 0) {
      return NextResponse.json(
        {
          message:
            "No curriculum topics were found for this assessment.",
        },
        { status: 400 },
      );
    }

    const curriculumTopicIds = curriculumTopics.map(
      (topic) => topic.id,
    );

    // Get the actual selectable subtopics.
    const topics = await db.orm.public.Topic
      .where((topic) =>
        topic.curriculumTopicId.in(curriculumTopicIds),
      )
      .select("id", "name")
      .all();

    const topicNameMap = new Map(
      topics.map((topic) => [topic.id, topic.name]),
    );

    const eligibleTopicIds = new Set(
      topics.map((topic) => topic.id),
    );

    const invalidConfiguredTopic = configuredTopics.some(
      (topic) => !eligibleTopicIds.has(topic.topicId),
    );

    if (invalidConfiguredTopic) {
      return NextResponse.json(
        {
          message:
            "One or more configured topics do not belong to this assessment's curriculum.",
        },
        { status: 400 },
      );
    }

    const topicIds = configuredTopics.map(
      (topic) => topic.topicId,
    );

    // Questions are eligible through their assigned subtopic.
    const eligibleQuestions = await db.orm.public.Question
      .where((question) => question.topicId.in(topicIds))
      .where({ status: "published" })
      .include("options")
      .all();

    const eligibleByTopic = new Map<string, SelectedQuestion[]>();
    const questionMap = new Map<string, SelectedQuestion>();

    for (const question of eligibleQuestions) {
      const options = [...question.options]
        .sort((a, b) => a.position - b.position)
        .map((option) => ({
          id: option.id,
          label: option.label,
          position: option.position,
          isCorrect: option.isCorrect,
        }));

      const selectedQuestion: SelectedQuestion = {
        id: question.id,
        prompt: question.prompt,
        explanation: question.explanation,
        marks: Number(question.marks),
        topicId: question.topicId,
        options,
      };

      if (!hasValidOptions(selectedQuestion)) {
        continue;
      }

      questionMap.set(question.id, selectedQuestion);

      const existing = eligibleByTopic.get(question.topicId) ?? [];

      existing.push(selectedQuestion);
      eligibleByTopic.set(question.topicId, existing);
    }

    let selectedQuestions: SelectedQuestion[] = [];

    if (assessment.selectionMode === "fixed") {
      const fixedQuestions = await db.orm.public.AssessmentQuestion
        .where({ assessmentId })
        .orderBy((item) => item.position.asc())
        .select("questionId", "position")
        .all();

      if (fixedQuestions.length === 0) {
        return NextResponse.json(
          { message: "No questions have been configured." },
          { status: 400 },
        );
      }

      for (const item of fixedQuestions) {
        const question = questionMap.get(item.questionId);

        if (!question) {
          return NextResponse.json(
            {
              message:
                "One or more configured questions are no longer available or are not eligible for this assessment.",
            },
            { status: 400 },
          );
        }

        selectedQuestions.push(question);
      }
    } else {
      const totalCount = assessment.questionCount;

      if (
        totalCount === null ||
        !Number.isInteger(totalCount) ||
        totalCount < 1
      ) {
        return NextResponse.json(
          {
            message:
              "The assessment has an invalid question count.",
          },
          { status: 400 },
        );
      }

      const topicConfigs: AssessmentTopicConfig[] =
        configuredTopics.map((topic) => ({
          topicId: topic.topicId,
          questionCount: topic.questionCount,
          weightPercent:
            topic.weightPercent === null
              ? null
              : Number(topic.weightPercent),
        }));

      let allocations: Map<string, number>;

      try {
        allocations = allocateQuestions(topicConfigs, totalCount);
      } catch (error) {
        return NextResponse.json(
          {
            message:
              error instanceof Error
                ? error.message
                : "Invalid topic question allocation.",
          },
          { status: 400 },
        );
      }

      for (const topic of configuredTopics) {
        const count = allocations.get(topic.topicId) ?? 0;

        if (count === 0) continue;

        const available = shuffle(
          eligibleByTopic.get(topic.topicId) ?? [],
        );

        if (available.length < count) {
          return NextResponse.json(
            {
              message:
                `Topic "${topicNameMap.get(topic.topicId) ?? topic.topicId}" does not have enough published questions. Required: ${count}; available: ${available.length}.`,
            },
            { status: 400 },
          );
        }

        selectedQuestions.push(...available.slice(0, count));
      }

      if (selectedQuestions.length !== totalCount) {
        return NextResponse.json(
          {
            message:
              "The question allocation did not produce the required number of questions.",
          },
          { status: 400 },
        );
      }

      selectedQuestions = shuffle(selectedQuestions);
    }

    if (selectedQuestions.length === 0) {
      return NextResponse.json(
        { message: "No eligible questions were selected." },
        { status: 400 },
      );
    }

    const now = new Date();

    const expiresAt =
      assessment.durationSeconds !== null
        ? new Date(
            now.getTime() + assessment.durationSeconds * 1000,
          )
        : null;

    const attemptId = await db.transaction(async (tx) => {
      // Recheck attempts inside the transaction.
      const transactionAttempts = await tx.orm.public.Attempt
        .where({
          learnerId: learner.id,
          assessmentId,
        })
        .select("id", "status")
        .all();

      const transactionCountedAttempts = transactionAttempts.filter(
        (attempt) => attempt.status !== "abandoned",
      );

      const activeAttempt = transactionAttempts.find(
        (attempt) => attempt.status === "in_progress",
      );

      if (activeAttempt) {
        throw new Error("ACTIVE_ATTEMPT_EXISTS");
      }

      if (
        !assessment.allowRetake &&
        transactionCountedAttempts.length > 0
      ) {
        throw new Error("RETAKES_NOT_ALLOWED");
      }

      if (
        assessment.maxAttempts !== null &&
        transactionCountedAttempts.length >= assessment.maxAttempts
      ) {
        throw new Error("MAX_ATTEMPTS_REACHED");
      }

      const attempt = await tx.orm.public.Attempt.create({
        learnerId: learner.id,
        assessmentId,
        status: "in_progress",
        expiresAt,
      });

      // Create question snapshots.
      await tx.orm.public.AttemptQuestion.createAll(
        selectedQuestions.map((question, index) => ({
          attemptId: attempt.id,
          questionId: question.id,
          position: index + 1,
          promptSnapshot: question.prompt,
          explanationSnapshot: question.explanation,
          marksSnapshot: String(question.marks),
          topicIdSnapshot: question.topicId,
          topicNameSnapshot:
            topicNameMap.get(question.topicId) ?? null,
        })),
      );

      const attemptQuestions = await tx.orm.public.AttemptQuestion
        .where({ attemptId: attempt.id })
        .select("id", "questionId")
        .all();

      const attemptQuestionMap = new Map(
        attemptQuestions.map((item) => [
          item.questionId,
          item.id,
        ]),
      );

      const attemptQuestionIds = attemptQuestions.map(
        (item) => item.id,
      );

      const optionSnapshots = selectedQuestions.flatMap(
        (question) => {
          const attemptQuestionId = attemptQuestionMap.get(
            question.id,
          );

          if (!attemptQuestionId) {
            throw new Error("ATTEMPT_QUESTION_SNAPSHOT_FAILED");
          }

          return question.options.map((option, index) => ({
            attemptQuestionId,
            originalOptionId: option.id,
            labelSnapshot: option.label,
            position: index + 1,
            isCorrectSnapshot: option.isCorrect,
          }));
        },
      );

      // Create option snapshots.
      await tx.orm.public.AttemptQuestionOption.createAll(
        optionSnapshots,
      );

      // Retrieve created option snapshots so their IDs can be linked to media.
      const attemptOptions = await tx.orm.public.AttemptQuestionOption
        .where((item) =>
          item.attemptQuestionId.in(attemptQuestionIds),
        )
        .select("id", "originalOptionId")
        .all();

      const attemptOptionMap = new Map<string, string>();

      for (const option of attemptOptions) {
        if (option.originalOptionId) {
          attemptOptionMap.set(option.originalOptionId, option.id);
        }
      }

      // Fetch original question and option media in batches.
      const originalQuestionIds = selectedQuestions.map(
        (question) => question.id,
      );

      const originalOptionIds = selectedQuestions.flatMap(
        (question) => question.options.map((option) => option.id),
      );

      const [questionMedia, optionMedia] = await Promise.all([
        originalQuestionIds.length > 0
          ? tx.orm.public.QuestionMedia
              .where((item) =>
                item.questionId.in(originalQuestionIds),
              )
              .select(
                "questionId",
                "mediaAssetId",
                "position",
                "altText",
                "caption",
              )
              .all()
          : Promise.resolve([]),

        originalOptionIds.length > 0
          ? tx.orm.public.QuestionOptionMedia
              .where((item) =>
                item.questionOptionId.in(originalOptionIds),
              )
              .select(
                "questionOptionId",
                "mediaAssetId",
                "position",
                "altText",
                "caption",
              )
              .all()
          : Promise.resolve([]),
      ]);

      // Copy question media into the attempt snapshot.
      const questionMediaSnapshots = questionMedia.flatMap((item) => {
        const attemptQuestionId = attemptQuestionMap.get(
          item.questionId,
        );

        if (!attemptQuestionId) return [];

        return [{
          attemptQuestionId,
          mediaAssetId: item.mediaAssetId,
          position: item.position,
          altTextSnapshot: item.altText,
          captionSnapshot: item.caption,
        }];
      });

      if (questionMediaSnapshots.length > 0) {
        await tx.orm.public.AttemptQuestionMedia.createAll(
          questionMediaSnapshots,
        );
      }

      // Copy option media into the attempt snapshot.
      const optionMediaSnapshots = optionMedia.flatMap((item) => {
        const attemptQuestionOptionId = attemptOptionMap.get(
          item.questionOptionId,
        );

        if (!attemptQuestionOptionId) return [];

        return [{
          attemptQuestionOptionId,
          mediaAssetId: item.mediaAssetId,
          position: item.position,
          altTextSnapshot: item.altText,
          captionSnapshot: item.caption,
        }];
      });

      if (optionMediaSnapshots.length > 0) {
        await tx.orm.public.AttemptQuestionOptionMedia.createAll(
          optionMediaSnapshots,
        );
      }

      return attempt.id;
    });

    return NextResponse.json(
      {
        message: "Assessment attempt started successfully.",
        attemptId,
        expiresAt: expiresAt?.toISOString() ?? null,
        durationSeconds: assessment.durationSeconds,
        questionCount: selectedQuestions.length,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "ACTIVE_ATTEMPT_EXISTS") {
        return NextResponse.json(
          { message: "An active attempt already exists." },
          { status: 409 },
        );
      }

      if (error.message === "RETAKES_NOT_ALLOWED") {
        return NextResponse.json(
          {
            message:
              "You have already attempted this assessment. Retakes are not allowed.",
          },
          { status: 403 },
        );
      }

      if (error.message === "MAX_ATTEMPTS_REACHED") {
        return NextResponse.json(
          {
            message:
              "You have reached the maximum number of attempts.",
          },
          { status: 403 },
        );
      }
    }

    console.error("Start assessment attempt error:", error);

    return NextResponse.json(
      { message: "Unable to start the assessment." },
      { status: 500 },
    );
  }
}
