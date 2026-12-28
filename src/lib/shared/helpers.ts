
import { db } from "@/prisma/db";
import type { MediaLinkInput } from "@/lib/types/questions";

type GetSelectedQuestionIdsInput = {
  classLevelId: string;
  questionCount: number;
  shuffleQuestions: boolean;
  topicId?: string;
};

export function shuffle<T>(items: readonly T[]): T[] {
  const shuffled = [...items];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled;
}

/**
 * Selects eligible published question IDs for a class.
 *
 * When topicId is supplied, selection is restricted to that topic.
 * PostgreSQL handles duplicate removal, ordering, and limiting.
 */
export async function getSelectedQuestionIds({
  classLevelId,
  questionCount,
  shuffleQuestions,
  topicId,
}: GetSelectedQuestionIdsInput): Promise<string[]> {
  if (questionCount <= 0) {
    return [];
  }

  const questionIdsPlan = db.sql.public.Question
    .innerJoin(
      db.sql.public.Topic,
      (f, fns) =>
        fns.eq(
          f.Question.topicId,
          f.Topic.id,
        ),
    )
    .innerJoin(
      db.sql.public.CurriculumTopic,
      (f, fns) =>
        fns.eq(
          f.Topic.curriculumTopicId,
          f.CurriculumTopic.id,
        ),
    )
    .innerJoin(
      db.sql.public.Curriculum,
      (f, fns) =>
        fns.eq(
          f.CurriculumTopic.curriculumId,
          f.Curriculum.id,
        ),
    )
    .select((f) => ({
      id: f.Question.id,
    }))
    .where((f, fns) =>
      fns.and(
        fns.eq(f.Question.status, "published"),
        fns.eq(f.Curriculum.classLevelId, classLevelId),
        ...(topicId
          ? [fns.eq(f.Question.topicId, topicId)]
          : []),
      ),
    )
    .groupBy((f) => f.Question.id)
    .orderBy(
      shuffleQuestions
        ? (f, fns) =>
            fns.raw`RANDOM()`.returns("pg/float8@1")
        : (f) => f.Question.id,
      { direction: "asc" },
    )
    .limit(questionCount)
    .build();

  const rows = await db.query(questionIdsPlan);

  return rows.map((question) => question.id);
}

/**
 * Fetches selected published questions, verifies class eligibility,
 * includes question and option media, and preserves the supplied ID order.
 */
export async function getSelectedQuestions(
  selectedQuestionIds: string[],
  classLevelId: string,
) {
  if (selectedQuestionIds.length === 0) {
    return [];
  }

  const questions = await db.orm.public.Question
    .where((question) =>
      question.id.in(selectedQuestionIds),
    )
    .where({ status: "published" })
   .where((question) =>
        question.curriculumLinks.some((link) =>
          link.curriculumTopic.some((curriculumTopic) =>
            curriculumTopic.curriculum.some({ classLevelId }),
          ),
        ),
      )
    .include("topic")
    .include("media", (media) =>
      media.include("mediaAsset", (asset) =>
        asset.select(
          "id",
          "originalFileName",
          "mimeType",
          "width",
          "height",
        ),
      ),
    )
    .include("options", (option) =>
      option
        .include("media", (media) =>
          media.include("mediaAsset", (asset) =>
            asset.select(
              "id",
              "originalFileName",
              "mimeType",
              "width",
              "height",
            ),
          ),
        ),
    )
    .all();

  const questionsById = new Map(
    questions.map((question) => [
      question.id,
      question,
    ]),
  );

  return selectedQuestionIds.flatMap((id) => {
    const question = questionsById.get(id);
    return question ? [question] : [];
  });
}

/**
 * Converts database media relations into the media structure
 * consumed by QuizClient.
 */
export function getMedia(
  links: readonly MediaLinkInput[],
  questionId: string,
  classLevelId: string,
) {
  return [...links]
    .sort((a, b) => a.position - b.position)
    .flatMap((link) => {
      if (!link.mediaAsset) {
        return [];
      }

      const asset = link.mediaAsset;

      return [
        {
          id: link.id,
          url:
            `/api/questions/media/${encodeURIComponent(asset.id)}` +
            `?questionId=${encodeURIComponent(questionId)}` +
            `&classLevelId=${encodeURIComponent(classLevelId)}`,
          originalFileName: asset.originalFileName,
          mimeType: asset.mimeType,
          width: asset.width,
          height: asset.height,
          position: link.position,
          altText: link.altText,
          caption: link.caption,
        },
      ];
    });
}

/**
 * Maps database questions into the structure expected by QuizClient.
 * Includes question media and option media.
 */
export function buildQuizQuestions(
  questions: Awaited<ReturnType<typeof getSelectedQuestions>>,
  classLevelId: string,
  shuffleAnswerOptions: boolean,
) {
  return questions.map((question) => {
    const sortedOptions = [...question.options].sort(
      (a, b) => a.position - b.position,
    );

    const arrangedOptions = shuffleAnswerOptions
      ? shuffle(sortedOptions)
      : sortedOptions;

    return {
      id: question.id,
      prompt: question.prompt,
      difficulty: question.difficulty,
      marks: Number(question.marks),
      topic: {
        name: question.topic.name,
      },
      media: getMedia(
        question.media,
        question.id,
        classLevelId,
      ),
      options: arrangedOptions.map((option, index) => ({
        id: option.id,
        label: option.label,
        position: index + 1,
        media: getMedia(
          option.media,
          question.id,
          classLevelId,
        ),
      })),
    };
  });
}

export async function getAllClassLevels() {
  return db.orm.public.ClassLevel
    .include(
      "programmeLevels")
    .all();
}

export async function getAssessmentCurriculumTopics(
  classLevelId: string,
  subjectId: string,
) {
  const curriculum = await db.orm.public.Curriculum
    .where({
      classLevelId,
      subjectId,
    })
    .select("id")
    .first();

  if (!curriculum) {
    return [];
  }

  return db.orm.public.CurriculumTopic
    .where({
      curriculumId: curriculum.id,
    })
    .select(
      "id",
      "name",
      "sequence",
      "isCore",
    )
    .include("subtopics", (topics) =>
      topics.select(
        "id",
        "name",
        "description",
        "sortOrder",
        "curriculumTopicId",
      ),
    )
    .orderBy((item) => item.sequence.asc())
    .all();
}
