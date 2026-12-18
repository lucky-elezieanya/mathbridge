import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, BookOpen } from "lucide-react";

import { getCurrentLearner } from "@/lib/auth";
import { db } from "@/prisma/db";
import QuizClient from "@/components/practice/QuizClient";

const SETTINGS_ID = "00000000-0000-7000-8000-000000000001";

function shuffle<T>(items: T[]): T[] {
  const shuffled = [...items];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled;
}

interface PageProps {
  params: Promise<{
    topicId: string;
  }>;
}

export default function LearnerTopicQuizPage({ params }: PageProps) {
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
  const learner = await getCurrentLearner();

  if (!learner) {
    redirect("/learner/login");
  }

  if (!learner.currentClassLevelId) {
    redirect("/learner/practice/topic");
  }

  const { topicId } = await params;

  // Verify that the selected topic belongs to the learner's curriculum.
  const curriculumTopic = await db.orm.public.CurriculumTopic
    .where({
      classLevelId: learner.currentClassLevelId,
      topicId,
    })
    .include("topic")
    .first();

  if (!curriculumTopic) {
    notFound();
  }

  const settings = await db.orm.public.PlatformSettings
    .where({ id: SETTINGS_ID })
    .select(
      "topicPracticeQuestionCount",
      "shuffleQuestions",
      "shuffleAnswerOptions",
      "allowPracticeRetakes",
      "showSolutionsAfterPractice",
    )
    .first();

  const questionCount = settings?.topicPracticeQuestionCount ?? 10;
  const shuffleQuestions = settings?.shuffleQuestions ?? true;
  const shuffleAnswerOptions = settings?.shuffleAnswerOptions ?? true;

  const learnerClass = await db.orm.public.ClassLevel
    .where({ id: learner.currentClassLevelId })
    .select("name")
    .first();

  // Select only the required published question IDs in the database.
  const questionIdsPlan = db.sql.public.Question
    .innerJoin(
      db.sql.public.QuestionCurriculum,
      (f, fns) =>
        fns.eq(
          f.Question.id,
          f.QuestionCurriculum.questionId,
        ),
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
        fns.eq(f.Question.topicId, topicId),
        fns.eq(
          f.CurriculumTopic.classLevelId,
          learner.currentClassLevelId!,
        ),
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
          {curriculumTopic.topic.name} in your class.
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

  // Fetch only the selected questions and their required relations.
  const selectedQuestions = await db.orm.public.Question
    .where((question) => question.id.in(selectedQuestionIds))
    .where({ status: "published" })
    .where((question) =>
      question.curriculumLinks.some((link) =>
        link.curriculumTopic.some({
          classLevelId: learner.currentClassLevelId!,
        }),
      ),
    )
    .include("options")
    .include("topic")
    .all();

  // Restore the selection order returned by the database.
  const questionMap = new Map(
    selectedQuestions.map((question) => [question.id, question]),
  );

  const orderedQuestions = selectedQuestionIds
    .map((id) => questionMap.get(id))
    .filter((question) => question !== undefined);

  const questions = orderedQuestions.map((question) => {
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
              {curriculumTopic.topic.name}
            </h1>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-500">
          <span>Class: {learnerClass?.name ?? "Assigned class"}</span>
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

function TopicQuizSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
      <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white" />
    </div>
  );
}