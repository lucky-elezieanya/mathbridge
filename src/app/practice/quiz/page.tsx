
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";

import { db } from "@/prisma/db";
import QuizClient from "@/components/practice/QuizClient";
import {
  buildQuizQuestions,
  getSelectedQuestionIds,
  getSelectedQuestions,
} from "@/lib/shared/helpers";

type PageProps = {
  searchParams: Promise<{
    classLevel?: string;
  }>;
};

function PracticeQuizSkeleton() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <div className="animate-pulse space-y-4">
        <div className="h-9 w-64 rounded bg-gray-200" />
        <div className="h-5 w-40 rounded bg-gray-200" />
        <div className="h-4 w-full rounded bg-gray-200" />
        <div className="mt-8 h-48 rounded-xl bg-gray-100" />
      </div>
    </main>
  );
}

export default function PracticeQuizPage({
  searchParams,
}: PageProps) {
  return (
    <Suspense fallback={<PracticeQuizSkeleton />}>
      <PracticeQuizContent searchParams={searchParams} />
    </Suspense>
  );
}

async function PracticeQuizContent({
  searchParams,
}: PageProps) {
  await connection();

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
      .select("id", "name")
      .first(),

    db.orm.public.PlatformSettings
      .select(
        "publicPracticeEnabled",
        "publicPracticeQuestionCount",
        "publicPracticeShuffleQuestions",
        "publicPracticeShuffleAnswerOptions",
        "publicPracticeAllowRetakes",
        "publicPracticeIntroMessage",
      )
      .first(),
  ]);

  if (!classLevel) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-20">
        <h1 className="text-3xl font-bold">
          Invalid class selection
        </h1>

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

  const questionCount =
    settings?.publicPracticeQuestionCount ?? 10;

  const shuffleQuestions =
    settings?.publicPracticeShuffleQuestions ?? true;

  const shuffleAnswerOptions =
    settings?.publicPracticeShuffleAnswerOptions ?? true;

  const selectedQuestionIds = await getSelectedQuestionIds({
    classLevelId,
    questionCount,
    shuffleQuestions,
  });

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

  const selectedQuestions = await getSelectedQuestions(
    selectedQuestionIds,
    classLevelId,
  );

  if (selectedQuestions.length === 0) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-20">
        <h1 className="text-3xl font-bold">Practice Quiz</h1>

        <p className="mt-4 text-gray-600">
          No eligible questions are available for this class right now.
        </p>
      </main>
    );
  }

  const quizQuestions = buildQuizQuestions(
    selectedQuestions,
    classLevelId,
    shuffleAnswerOptions,
  );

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

      <QuizClient
        questions={quizQuestions}
        classLevelId={classLevelId}
        allowRetake={
          settings?.publicPracticeAllowRetakes ?? true
        }
      />
    </main>
  );
}
