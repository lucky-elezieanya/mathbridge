
import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";

import { db } from "@/prisma/db";
import QuizClient from "@/components/practice/QuizClient";

function shuffle<T>(items: T[]): T[] {
  const shuffled = [...items];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled;
}

type PageProps = {
  searchParams: Promise<{
    classLevel?: string;
  }>;
};

export default async function PracticeQuizPage({
  searchParams,
}: PageProps) {
  await io();

  const { classLevel: classLevelId } = await searchParams;

  if (!classLevelId) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-20">
        <h1 className="text-3xl font-bold">Practice Quiz</h1>
        <p className="mt-4 text-gray-600">
          Please select your class before starting the quiz.
        </p>
        <Link
          href="/practice"
          className="mt-6 inline-block rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
        >
          Select your class
        </Link>
      </main>
    );
  }

  const [classLevel, settings] = await Promise.all([
    db.orm.public.ClassLevel
      .where({ id: classLevelId })
      .first(),

    db.orm.public.PlatformSettings.first(),
  ]);

  if (!classLevel) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-20">
        <h1 className="text-3xl font-bold">Invalid class selection</h1>
        <p className="mt-4 text-gray-600">
          The selected class could not be found. Please select your class again.
        </p>
        <Link
          href="/practice"
          className="mt-6 inline-block text-blue-600 hover:underline"
        >
          Back to practice
        </Link>
      </main>
    );
  }

  if (settings?.publicPracticeEnabled === false) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-20">
        <h1 className="text-3xl font-bold">Practice Quiz</h1>
        <p className="mt-4 text-gray-600">
          Public practice is currently unavailable. Please check back later.
        </p>
      </main>
    );
  }

  const questionCount = settings?.publicPracticeQuestionCount ?? 10;
  const shuffleQuestions =
    settings?.publicPracticeShuffleQuestions ?? true;
  const shuffleAnswerOptions =
    settings?.publicPracticeShuffleAnswerOptions ?? true;

  // Select only eligible question IDs in PostgreSQL.
  // GROUP BY prevents duplicate questions when a question has
  // multiple curriculum mappings for the selected class.
  const questionIdsPlan = db.sql.public.Question
    .innerJoin(
      db.sql.public.QuestionCurriculum,
      (f, fns) =>
        fns.eq(f.Question.id, f.QuestionCurriculum.questionId),
    )
    .innerJoin(
      db.sql.public.CurriculumTopic,
      (f, fns) =>
        fns.eq(
          f.QuestionCurriculum.curriculumTopicId,
          f.CurriculumTopic.id,
        ),
    )
    .select((f) => ({
      id: f.Question.id,
    }))
    .where((f, fns) =>
      fns.and(
        fns.eq(f.Question.status, "published"),
        fns.eq(f.CurriculumTopic.classLevelId, classLevelId),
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

  const selectedQuestionRows = await db.query(questionIdsPlan);
  const selectedQuestionIds = selectedQuestionRows.map(
    (question) => question.id,
  );

  if (selectedQuestionIds.length === 0) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-20">
        <h1 className="text-3xl font-bold">Practice Quiz</h1>
        <p className="mt-4 text-gray-600">
          No published questions are currently available for{" "}
          {classLevel.name}. Please check back soon.
        </p>
        <Link
          href="/practice"
          className="mt-6 inline-block text-blue-600 hover:underline"
        >
          Choose another class
        </Link>
      </main>
    );
  }

  // Retrieve only the selected questions, with a second class-level
  // eligibility check. Never load the entire published question bank.
  const questions = await db.orm.public.Question
    .where((question) =>
      question.id.in(selectedQuestionIds),
    )
    .where({ status: "published" })
    .where((question) =>
      question.curriculumLinks.some((link) =>
        link.curriculumTopic.some({
          classLevelId,
        }),
      ),
    )
    .include("options")
    .include("topic")
    .all();

  // Restore the order selected by PostgreSQL.
  const questionsById = new Map(
    questions.map((question) => [question.id, question]),
  );

  const orderedQuestions = selectedQuestionIds
    .map((id) => questionsById.get(id))
    .filter((question) => question !== undefined);

  if (orderedQuestions.length === 0) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-20">
        <h1 className="text-3xl font-bold">Practice Quiz</h1>
        <p className="mt-4 text-gray-600">
          No eligible questions are available for this class right now.
        </p>
      </main>
    );
  }

  const quizQuestions = orderedQuestions.map((question) => {
    const options = shuffleAnswerOptions
      ? shuffle(question.options)
      : [...question.options].sort(
          (a, b) => a.position - b.position,
        );

    return {
      id: question.id,
      prompt: question.prompt,
      difficulty: question.difficulty,
      marks: Number(question.marks),
      topic: {
        name: question.topic.name,
      },
      options: options.map((option, index) => ({
        id: option.id,
        label: option.label,
        position: index + 1,
      })),
    };
  });

  const introMessage =
    settings?.publicPracticeIntroMessage ??
    "Test your mathematics skills with a free practice quiz.";

  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-3xl font-bold">Practice Quiz</h1>

      <p className="mt-2 text-gray-600">
        {classLevel.name}
      </p>

      <p className="mt-2 text-gray-600">
        {introMessage}
      </p>

      <p className="mt-4 text-sm text-gray-500">
        {quizQuestions.length} questions
      </p>

      <Suspense
        fallback={
          <p className="mt-4 mx-auto text-gray-600">
            Loading quiz...
          </p>
        }
      >
     <QuizClient
      questions={quizQuestions}
      classLevelId={classLevelId}
      allowRetake={settings?.publicPracticeAllowRetakes ?? true}
    />
      </Suspense>
    </main>
  );
}
