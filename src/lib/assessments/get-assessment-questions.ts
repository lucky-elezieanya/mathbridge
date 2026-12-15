
import { db } from "@/prisma/db";
import {
  selectAssessmentQuestions,
  type CandidateQuestion,
  type QuestionDifficulty,
} from "./select-questions";

interface GetAssessmentQuestionsOptions {
  difficulties?: QuestionDifficulty[];
}

export async function getAssessmentQuestions(
  slug: string,
  options: GetAssessmentQuestionsOptions = {}
) {
  const assessment = await db.orm.public.Assessment
    .where({
      slug,
      status: "published",
    })
    .first();

  if (!assessment) {
    throw new Error("Assessment not found or not published.");
  }

  // Load the administrator's topic configuration.
  const assessmentTopics = await db.orm.public.AssessmentTopic
    .where({ assessmentId: assessment.id })
    .all();

  // Load fixed question selections.
  const assessmentQuestions = await db.orm.public.AssessmentQuestion
    .where({ assessmentId: assessment.id })
    .all();

  // Restrict topics to the assessment subject.
  const subjectTopics = await db.orm.public.Topic
    .where({ subjectId: assessment.subjectId })
    .all();

  const subjectTopicIds = new Set(
    subjectTopics.map((topic) => topic.id)
  );

  // Load curriculum mappings for this class and examination body.
  let curriculumTopicIds = new Set<string>();

  if (assessment.examBodyId) {
    const curriculumTopics = await db.orm.public.CurriculumTopic
      .where({
        classLevelId: assessment.classLevelId,
        examBodyId: assessment.examBodyId,
      })
      .all();

    curriculumTopicIds = new Set(
      curriculumTopics
        .filter((item) => subjectTopicIds.has(item.topicId))
        .map((item) => item.id)
    );
  }

  // Find question IDs linked to the eligible curriculum topics.
  let curriculumQuestionIds = new Set<string>();

  if (assessment.examBodyId) {
    const questionCurriculumLinks = await db.orm.public.QuestionCurriculum
      .all();

    curriculumQuestionIds = new Set(
      questionCurriculumLinks
        .filter((link) =>
          curriculumTopicIds.has(link.curriculumTopicId)
        )
        .map((link) => link.questionId)
    );
  }

  // Load published questions with their options and topics.
  const publishedQuestions = await db.orm.public.Question
    .where({ status: "published" })
    .include("options")
    .include("topic")
    .all();

  // Keep only questions belonging to the correct subject.
  let eligibleQuestions = publishedQuestions.filter((question) =>
    subjectTopicIds.has(question.topicId)
  );

  // If an exam body is specified, require an explicit curriculum link.
  if (assessment.examBodyId) {
    eligibleQuestions = eligibleQuestions.filter((question) =>
      curriculumQuestionIds.has(question.id)
    );
  }

  // Restrict questions to topics selected by the administrator.
  const configuredTopicIds = assessmentTopics
    .map((item) => item.topicId)
    .filter((topicId) => subjectTopicIds.has(topicId));

  let eligibleTopicIds: string[];

  if (configuredTopicIds.length > 0) {
    eligibleTopicIds = configuredTopicIds;
  } else {
    eligibleTopicIds = [
      ...new Set(eligibleQuestions.map((question) => question.topicId)),
    ];
  }

  const eligibleTopicSet = new Set(eligibleTopicIds);

  eligibleQuestions = eligibleQuestions.filter((question) =>
    eligibleTopicSet.has(question.topicId)
  );

  const candidates: CandidateQuestion[] = eligibleQuestions.map(
    (question) => ({
      id: question.id,
      topicId: question.topicId,
      prompt: question.prompt,
      explanation: question.explanation,
      difficulty: question.difficulty,
      marks: Number(question.marks),
      status: question.status,
      options: question.options.map((option) => ({
        id: option.id,
        label: option.label,
        isCorrect: option.isCorrect,
        position: option.position,
      })),
    })
  );

  const result = selectAssessmentQuestions(candidates, {
    selectionMode: assessment.selectionMode,
    questionCount: assessment.questionCount,
    eligibleTopicIds,
    topicQuotas: assessmentTopics.map((item) => ({
      topicId: item.topicId,
      questionCount: item.questionCount,
    })),
    fixedQuestions: assessmentQuestions.map((item) => ({
      questionId: item.questionId,
      position: item.position,
    })),
    difficulties: options.difficulties,
  });

  return {
    assessment: {
      id: assessment.id,
      title: assessment.title,
      slug: assessment.slug,
      description: assessment.description,
      mode: assessment.mode,
      durationSeconds: assessment.durationSeconds,
      showSolutionsAfterSubmission:
        assessment.showSolutionsAfterSubmission,
      allowRetake: assessment.allowRetake,
    },
    ...result,
  };
}
