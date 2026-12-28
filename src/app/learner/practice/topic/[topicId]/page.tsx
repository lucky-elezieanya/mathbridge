
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, BookOpen } from "lucide-react";

import { getCurrentLearner } from "@/lib/auth";
import { db } from "@/prisma/db";
import QuizClient from "@/components/practice/QuizClient";
import {
  buildQuizQuestions,
  getSelectedQuestionIds,
  getSelectedQuestions,
} from "@/lib/shared/helpers";

const SETTINGS_ID = "00000000-0000-7000-8000-000000000001";

interface PageProps {
  params: Promise<{
    topicId: string;
  }>;
}

export default function LearnerTopicQuizPage({
  params,
}: PageProps) {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <Link
          href="/learner/practice/topic"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-slate-900"
        >
          <ArrowLeft size={16} />
          Back to topics
        </Link>

        <Suspense fallback={<TopicQuizSkeleton />}>
          <TopicQuizContent params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function TopicQuizContent({ params }: PageProps) {
  await connection();

  const learner = await getCurrentLearner();

  if (!learner) {
    redirect("/learner/login");
  }

  if (!learner.currentClassLevelId) {
    redirect("/learner/practice/topic");
  }

  const classLevelId = learner.currentClassLevelId;
  const { topicId } = await params;

  const [
    topic,
    settings,
    learnerClass,
  ] = await Promise.all([
    db.orm.public.Topic
      .where({ id: topicId })
      .select(
        "id",
        "name",
        "curriculumTopicId",
      )
      .first(),

    db.orm.public.PlatformSettings
      .where({ id: SETTINGS_ID })
      .select(
        "topicPracticeQuestionCount",
        "shuffleQuestions",
        "shuffleAnswerOptions",
        "allowPracticeRetakes",
        "showSolutionsAfterPractice",
      )
      .first(),

    db.orm.public.ClassLevel
      .where({ id: classLevelId })
      .select("name")
      .first(),
  ]);

  if (!topic) {
    notFound();
  }

  // Resolve the subtopic's parent syllabus topic.
  const curriculumTopic = await db.orm.public.CurriculumTopic
    .where({ id: topic.curriculumTopicId })
    .select("id", "curriculumId")
    .first();

  if (!curriculumTopic) {
    notFound();
  }

  // Confirm that the parent curriculum belongs to the learner's class.
  const curriculum = await db.orm.public.Curriculum
    .where({
      id: curriculumTopic.curriculumId,
      classLevelId,
    })
    .select("id")
    .first();

  if (!curriculum) {
    notFound();
  }

  const questionCount =
    settings?.topicPracticeQuestionCount ?? 10;

  const shuffleQuestions =
    settings?.shuffleQuestions ?? true;

  const shuffleAnswerOptions =
    settings?.shuffleAnswerOptions ?? true;

  const selectedQuestionIds = await getSelectedQuestionIds({
    classLevelId,
    topicId: topic.id,
    questionCount,
    shuffleQuestions,
  });

  if (selectedQuestionIds.length === 0) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <BookOpen
          size={34}
          className="mx-auto text-slate-300"
        />

        <h1 className="mt-4 text-xl font-bold text-slate-900">
          No questions available
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          There are currently no published questions for{" "}
          {topic.name} in your class.
        </p>

        <Link
          href="/learner/practice/topic"
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <ArrowLeft size={16} />
          Choose another topic
        </Link>
      </div>
    );
  }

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
            <BookOpen size={22} />
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">
              Topic Practice
            </p>

            <h1 className="text-xl font-bold text-slate-900">
              {topic.name}
            </h1>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-500">
          <span>
            Class: {learnerClass?.name ?? "Assigned class"}
          </span>
          <span>{questions.length} questions</span>
        </div>
      </header>

      <QuizClient
        questions={questions}
        allowRetake={settings?.allowPracticeRetakes ?? true}
        showSolutions={settings?.showSolutionsAfterPractice ?? true}
        classLevelId={classLevelId}
      />
    </>
  );
}

function TopicQuizSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
      <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white" />
    </div>
  );
}
