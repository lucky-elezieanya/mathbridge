
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Clock,
  ClipboardList,
  GraduationCap,
  RefreshCw,
} from "lucide-react";

import { getCurrentLearner } from "@/lib/auth";
import { db } from "@/prisma/db";

export default function LearnerAssessmentsPage() {
  return (
    <Suspense fallback={<LearnerAssessmentsSkeleton />}>
      <LearnerAssessmentsContent />
    </Suspense>
  );
}

async function LearnerAssessmentsContent() {
  const learner = await getCurrentLearner();

  if (!learner) {
    redirect("/learner/login");
  }

  const assessments = learner.currentClassLevelId
    ? await db.orm.public.Assessment
        .where({
          classLevelId: learner.currentClassLevelId,
          status: "published",
          isPublic: true,
        })
        .include("subject")
        .include("examBody")
        .orderBy((assessment) => assessment.createdAt.desc())
        .all()
    : [];

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-indigo-700">
              LEARNER PORTAL
            </p>

            <h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
              Examinations
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              View and attempt examinations available for your class.
            </p>
          </div>

          <Link
            href="/learner"
            className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <GraduationCap className="h-4 w-4" />
            Dashboard
          </Link>
        </div>

        {!learner.currentClassLevelId ? (
          <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-6">
            <h2 className="font-semibold text-amber-900">
              Class assignment required
            </h2>

            <p className="mt-2 text-sm leading-6 text-amber-800">
              Your class has not been assigned to your learner profile yet.
              Please contact your administrator to have your class configured
              before accessing examinations.
            </p>
          </div>
        ) : assessments.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700">
              <ClipboardList className="h-8 w-8" />
            </div>

            <h2 className="mt-5 text-lg font-bold text-slate-900">
              No examinations available yet
            </h2>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              There are currently no published examinations available for
              your class. Please check again later.
            </p>

            <Link
              href="/learner/practice"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-800"
            >
              Continue practising
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-8 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Available examinations
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  {assessments.length} published{" "}
                  {assessments.length === 1
                    ? "examination"
                    : "examinations"}
                </p>
              </div>

              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                Published
              </span>
            </div>

            <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {assessments.map((assessment) => (
                <article
                  key={assessment.id}
                  className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                      <ClipboardList className="h-6 w-6" />
                    </div>

                    <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                      Available
                    </span>
                  </div>

                  <h3 className="mt-5 text-lg font-bold text-slate-900">
                    {assessment.title}
                  </h3>

                  <p className="mt-2 text-sm text-slate-500">
                    {assessment.description ||
                      "Prepare yourself by attempting this mathematics assessment."}
                  </p>

                  <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-500">Subject</span>
                      <span className="font-medium text-slate-800">
                        {assessment.subject?.name ?? "Mathematics"}
                      </span>
                    </div>

                    {assessment.examBody && (
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-500">Exam body</span>
                        <span className="font-medium text-slate-800">
                          {assessment.examBody.name}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-500">Assessment type</span>
                      <span className="font-medium text-slate-800">
                        {assessment.mode === "topic_practice"
                          ? "Topic Practice"
                          : assessment.mode === "timed_practice"
                            ? "Timed Practice"
                            : "Full Examination"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 text-slate-500">
                        <Clock className="h-4 w-4" />
                        Duration
                      </span>
                      <span className="font-medium text-slate-800">
                        {assessment.durationSeconds
                          ? `${Math.ceil(assessment.durationSeconds / 60)} minutes`
                          : "No time limit"}
                      </span>
                    </div>

                    {assessment.questionCount !== null && (
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-500">Questions</span>
                        <span className="font-medium text-slate-800">
                          {assessment.questionCount}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 text-slate-500">
                        <RefreshCw className="h-4 w-4" />
                        Attempts
                      </span>
                      <span className="font-medium text-slate-800">
                        {assessment.maxAttempts
                          ? `Maximum ${assessment.maxAttempts}`
                          : "Unlimited"}
                      </span>
                    </div>
                  </div>

                  <Link
                    href={`/learner/assessments/${assessment.id}`}
                    className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-800"
                  >
                    View examination
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function LearnerAssessmentsSkeleton() {
  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl animate-pulse px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          <div className="w-full">
            <div className="h-4 w-32 rounded bg-slate-200" />
            <div className="mt-3 h-8 w-56 rounded bg-slate-200" />
            <div className="mt-3 h-4 w-80 max-w-full rounded bg-slate-200" />
          </div>

          <div className="h-10 w-28 rounded-lg bg-slate-200" />
        </div>

        <div className="mt-10 h-6 w-56 rounded bg-slate-200" />

        <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="rounded-2xl border border-slate-200 bg-white p-6"
            >
              <div className="h-11 w-11 rounded-xl bg-slate-200" />
              <div className="mt-5 h-6 w-3/4 rounded bg-slate-200" />
              <div className="mt-3 h-4 w-full rounded bg-slate-100" />
              <div className="mt-2 h-4 w-5/6 rounded bg-slate-100" />
              <div className="mt-6 space-y-4 border-t border-slate-100 pt-4">
                <div className="h-4 rounded bg-slate-100" />
                <div className="h-4 rounded bg-slate-100" />
                <div className="h-4 rounded bg-slate-100" />
                <div className="h-4 rounded bg-slate-100" />
              </div>
              <div className="mt-6 h-11 rounded-lg bg-slate-200" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
