
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  GraduationCap,
} from "lucide-react";

import { getCurrentLearner } from "@/lib/auth";
import { db } from "@/prisma/db";

export default function LearnerTopicPracticePage() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-8">
        <header>
          <Link
            href="/learner/practice"
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-slate-900"
          >
            <ArrowLeft size={16} />
            Back to practice
          </Link>

          <div className="mt-6 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
              <BookOpen size={25} />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Topic Practice
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Choose a topic to practise.
              </p>
            </div>
          </div>
        </header>

        <Suspense fallback={<TopicPracticeSkeleton />}>
          <TopicPracticeContent />
        </Suspense>
      </div>
    </main>
  );
}


async function TopicPracticeContent() {
  await connection();

  const learner = await getCurrentLearner();

  if (!learner) {
    redirect("/learner/login");
  }

  if (!learner.currentClassLevelId) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6">
        <h2 className="font-semibold text-amber-900">
          Class not assigned
        </h2>
        <p className="mt-2 text-sm text-amber-800">
          Please contact your administrator to assign your current class
          before starting topic practice.
        </p>
        <Link
          href="/learner/practice"
          className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-amber-900 hover:underline"
        >
          <ArrowLeft size={16} />
          Back to practice
        </Link>
      </div>
    );
  }

  const classLevel = await db.orm.public.ClassLevel
    .where({ id: learner.currentClassLevelId })
    .select("id", "name")
    .first();

  if (!classLevel) {
    redirect("/learner/practice");
  }

  const curricula = await db.orm.public.Curriculum
    .where({ classLevelId: classLevel.id })
    .select("id")
    .all();

  const curriculumIds = curricula.map((item) => item.id);

  const curriculumTopics =
    curriculumIds.length > 0
      ? await db.orm.public.CurriculumTopic
          .where((item) => item.curriculumId.in(curriculumIds))
          .select("id", "name", "sequence")
          .orderBy((item) => item.sequence.asc())
          .all()
      : [];

  const curriculumTopicIds = curriculumTopics.map(
    (item) => item.id
  );

  const subtopics =
    curriculumTopicIds.length > 0
      ? await db.orm.public.Topic
          .where((item) =>
            item.curriculumTopicId.in(curriculumTopicIds)
          )
          .select(
            "id",
            "name",
            "description",
            "sortOrder",
            "curriculumTopicId"
          )
          .orderBy((item) => item.sortOrder.asc())
          .all()
      : [];

  // Preserve major-topic sequence and subtopic ordering.
  const subtopicsByCurriculumTopic = new Map<
    string,
    typeof subtopics
  >();

  for (const subtopic of subtopics) {
    const existing =
      subtopicsByCurriculumTopic.get(subtopic.curriculumTopicId) ?? [];

    existing.push(subtopic);
    subtopicsByCurriculumTopic.set(
      subtopic.curriculumTopicId,
      existing
    );
  }

  const topics = curriculumTopics.flatMap(
    (curriculumTopic) =>
      subtopicsByCurriculumTopic.get(curriculumTopic.id) ?? []
  );

  return (
    <>
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-3">
          <GraduationCap size={21} className="text-blue-700" />
          <div>
            <p className="text-xs font-medium text-slate-500">
              Your assigned class
            </p>
            <p className="font-semibold text-slate-900">
              {classLevel.name}
            </p>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-5">
          <h2 className="text-lg font-bold text-slate-900">
            Available topics
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Topics are based on the curricula assigned to your class.
          </p>
        </div>

        {topics.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
            <BookOpen size={32} className="mx-auto text-slate-300" />
            <h3 className="mt-4 font-semibold text-slate-900">
              No topics available
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              There are currently no subtopics assigned to your class
              curricula. Please contact your administrator.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {topics.map((topic, index) => (
              <Link
                key={topic.id}
                href={`/learner/practice/topic/${topic.id}`}
                className="group flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                  <BookOpen size={21} />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-400">
                    Topic {index + 1}
                  </p>
                  <h3 className="mt-1 font-semibold text-slate-900">
                    {topic.name}
                  </h3>
                  {topic.description && (
                    <p className="mt-1 line-clamp-2 text-sm text-slate-500">
                      {topic.description}
                    </p>
                  )}
                </div>

                <ChevronRight
                  size={20}
                  className="shrink-0 text-slate-400 transition group-hover:translate-x-1 group-hover:text-blue-600"
                />
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function TopicPracticeSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true">
      <div className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white" />
      <div className="space-y-4">
        <div className="h-6 w-44 animate-pulse rounded bg-slate-200" />
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
