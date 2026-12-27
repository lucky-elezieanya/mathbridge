
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Shuffle } from "lucide-react";

import { getCurrentLearner } from "@/lib/auth";
import { db } from "@/prisma/db";
import QuizClient from "@/components/practice/QuizClient";
import {
  buildQuizQuestions,
  getSelectedQuestionIds,
  getSelectedQuestions,
} from "@/lib/shared/helpers";

const SETTINGS_ID = "00000000-0000-7000-8000-000000000001";

export default function LearnerMixedPracticePage() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <Link
          href="/learner/practice"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-slate-900"
        >
          <ArrowLeft size={16} />
          Back to practice
        </Link>

        <Suspense fallback={<MixedPracticeSkeleton />}>
          <MixedPracticeContent />
        </Suspense>
      </div>
    </main>
  );
}

async function MixedPracticeContent() {
  await connection();

  const learner = await getCurrentLearner();

  if (!learner) {
    redirect("/learner/login");
  }

  if (!learner.currentClassLevelId) {
    redirect("/learner/practice");
  }

  const classLevelId = learner.currentClassLevelId;

  const [learnerClass, settings] = await Promise.all([
    db.orm.public.ClassLevel
      .where({ id: classLevelId })
      .select("name")
      .first(),

    db.orm.public.PlatformSettings
      .where({ id: SETTINGS_ID })
      .select(
        "mixedPracticeQuestionCount",
        "shuffleQuestions",
        "shuffleAnswerOptions",
        "allowPracticeRetakes",
        "showSolutionsAfterPractice",
      )
      .first(),
  ]);

  if (!learnerClass) {
    redirect("/learner/practice");
  }

  const questionCount =
    settings?.mixedPracticeQuestionCount ?? 20;

  const shuffleQuestions =
    settings?.shuffleQuestions ?? true;

  const shuffleAnswerOptions =
    settings?.shuffleAnswerOptions ?? true;

  // Select and order eligible question IDs in PostgreSQL.
const selectedQuestionIds = await getSelectedQuestionIds({
  classLevelId,
  questionCount,
  shuffleQuestions,
});

  if (selectedQuestionIds.length === 0) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <Shuffle
          size={34}
          className="mx-auto text-slate-300"
        />

        <h1 className="mt-4 text-xl font-bold text-slate-900">
          No questions available
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          There are currently no published questions for{" "}
          {learnerClass.name}.
        </p>

        <Link
          href="/learner/practice"
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <ArrowLeft size={16} />
          Back to practice
        </Link>
      </div>
    );
  }

  // Fetch selected questions with media and preserve their
  // original PostgreSQL selection order.
  const selectedQuestions = await getSelectedQuestions(
    selectedQuestionIds,
    classLevelId,
  );

  if (selectedQuestions.length === 0) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900">
          No eligible questions
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Please check back later.
        </p>
      </div>
    );
  }

  // Build QuizClient questions, including question and
  // answer-option media, with optional answer shuffling.
  const questions = buildQuizQuestions(
    selectedQuestions,
    classLevelId,
    shuffleAnswerOptions,
  );

  return (
    <>
      <header className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <Shuffle size={22} />
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">
              Learner Practice
            </p>

            <h1 className="text-xl font-bold text-slate-900">
              Mixed Practice
            </h1>
          </div>
        </div>

        <p className="mt-3 text-sm leading-6 text-slate-600">
          Test your understanding across different mathematics
          topics in your class.
        </p>

        <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-500">
          <span>Class: {learnerClass.name}</span>
          <span>{questions.length} questions</span>
        </div>
      </header>

      <QuizClient
        questions={questions}
        allowRetake={settings?.allowPracticeRetakes ?? true}
        showSolutions={settings?.showSolutionsAfterPractice ?? true}
      />
    </>
  );
}

function MixedPracticeSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white" />
      <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white" />
    </div>
  );
}
