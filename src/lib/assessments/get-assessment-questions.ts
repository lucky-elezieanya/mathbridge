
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
    .select(
      "id",
      "title",
      "slug",
      "description",
      "mode",
      "classLevelId",
      "subjectId",
      "durationSeconds",
      "showSolutionsAfterSubmission",
      "allowRetake",
      "selectionMode",
      "questionCount"
    )
    .first();

  if (!assessment) {
    throw new Error("Assessment not found or not published.");
  }

  const curriculum = await db.orm.public.Curriculum
    .where({
      classLevelId: assessment.classLevelId,
      subjectId: assessment.subjectId,
    })
    .select("id")
    .first();

  if (!curriculum) {
    throw new Error("No curriculum is assigned to this assessment.");
  }

  const [
    assessmentTopics,
    assessmentQuestions,
    curriculumTopics,
  ] = await Promise.all([
    db.orm.public.AssessmentTopic
      .where({ assessmentId: assessment.id })
      .select("topicId", "questionCount")
      .all(),

    db.orm.public.AssessmentQuestion
      .where({ assessmentId: assessment.id })
      .select("questionId", "position")
      .all(),

    db.orm.public.CurriculumTopic
      .where({ curriculumId: curriculum.id })
      .select("id")
      .all(),
  ]);

  const curriculumTopicIds = curriculumTopics.map(
    (item) => item.id
  );

  const curriculumSubtopics =
    curriculumTopicIds.length > 0
      ? await db.orm.public.Topic
          .where((topic) =>
            topic.curriculumTopicId.in(curriculumTopicIds)
          )
          .select("id")
          .all()
      : [];

  const curriculumSubtopicIds = new Set(
    curriculumSubtopics.map((topic) => topic.id)
  );

  // Restrict configured topics to subtopics belonging to this
  // assessment's class-level and subject curriculum.
  const configuredTopicIds = [
    ...new Set(
      assessmentTopics
        .map((item) => item.topicId)
        .filter((topicId) => curriculumSubtopicIds.has(topicId))
    ),
  ];

  const eligibleTopicIds =
    assessmentTopics.length > 0
      ? configuredTopicIds
      : [...curriculumSubtopicIds];

  const publishedQuestions =
    eligibleTopicIds.length > 0
      ? await db.orm.public.Question
          .where((question) =>
            question.topicId.in(eligibleTopicIds)
          )
          .where({ status: "published" })
          .include("options")
          .all()
      : [];

  const candidates: CandidateQuestion[] = publishedQuestions.map(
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
    topicQuotas: assessmentTopics
      .filter((item) => curriculumSubtopicIds.has(item.topicId))
      .map((item) => ({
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
