
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  GraduationCap,
  History,
  UserRound,
} from "lucide-react";
import { redirect } from "next/navigation";

import { getCurrentLearner } from "@/lib/auth";
import { db } from "@/prisma/db";

export default function LearnerDashboardPage() {
  return (
    <Suspense fallback={<LearnerDashboardSkeleton />}>
      <LearnerDashboardContent />
    </Suspense>
  );
}

async function LearnerDashboardContent() {
  const learner = await getCurrentLearner();

  if (!learner) {
    redirect("/learner/login");
  }

  const classLevel = learner.currentClassLevelId
    ? await db.orm.public.ClassLevel
        .where({ id: learner.currentClassLevelId })
        .first()
    : null;

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-blue-700 to-indigo-800 p-6 text-white shadow-lg sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-blue-100">
                LEARNER DASHBOARD
              </p>

              <h1 className="mt-3 text-2xl font-bold sm:text-3xl">
                Welcome back, {learner.fullName}!
              </h1>

              <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100 sm:text-base">
                Your learning journey continues here. Practise mathematics,
                prepare for examinations, and keep improving your skills.
              </p>
            </div>

            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/15">
              <GraduationCap className="h-9 w-9" />
            </div>
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <UserRound className="h-6 w-6" />
            </div>

            <div>
              <h2 className="font-semibold text-slate-900">
                Your Profile
              </h2>
              <p className="text-sm text-slate-500">
                Your learner information
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Full name
              </p>
              <p className="mt-1 font-medium text-slate-900">
                {learner.fullName}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Email address
              </p>
              <p className="mt-1 break-all font-medium text-slate-900">
                {learner.email}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Current class
              </p>
              <p className="mt-1 font-medium text-slate-900">
                {classLevel?.name ?? "Not assigned"}
              </p>
            </div>
          </div>

          {!learner.currentClassLevelId && (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              Your class has not been assigned yet. Please contact your
              administrator so your learning activities can be configured
              correctly.
            </div>
          )}
        </section>

        <section className="mt-10">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Your Learning Activities
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Choose an activity to continue learning.
            </p>
          </div>

          <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            <Link
              href="/learner/practice"
              className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-blue-300 hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <BookOpen className="h-6 w-6" />
                </div>

                <ArrowRight className="h-5 w-5 text-slate-400 transition group-hover:translate-x-1 group-hover:text-blue-700" />
              </div>

              <h3 className="mt-5 text-lg font-bold text-slate-900">
                Mathematics Practice
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Practise individual topics, combine different topics, or
                challenge yourself with timed mathematics questions.
              </p>

              <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-blue-700">
                Explore practice
                <ArrowRight className="h-4 w-4" />
              </span>
            </Link>

            <Link
              href="/learner/assessments"
              className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-indigo-300 hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                  <ClipboardList className="h-6 w-6" />
                </div>

                <ArrowRight className="h-5 w-5 text-slate-400 transition group-hover:translate-x-1 group-hover:text-indigo-700" />
              </div>

              <h3 className="mt-5 text-lg font-bold text-slate-900">
                Examinations
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Access available examinations, attempt assessments, and
                evaluate your mathematics performance.
              </p>

              <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-indigo-700">
                View examinations
                <ArrowRight className="h-4 w-4" />
              </span>
            </Link>

            <Link
              href="/learner/attempts/history"
              className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-emerald-300 hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <History className="h-6 w-6" />
                </div>

                <ArrowRight className="h-5 w-5 text-slate-400 transition group-hover:translate-x-1 group-hover:text-emerald-700" />
              </div>

              <h3 className="mt-5 text-lg font-bold text-slate-900">
                Assessment History
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Review previous attempts, check your scores, and monitor
                your examination performance.
              </p>

              <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700">
                View history
                <ArrowRight className="h-4 w-4" />
              </span>
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}

function LearnerDashboardSkeleton() {
  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl animate-pulse px-4 py-8 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-slate-200 p-8">
          <div className="h-4 w-36 rounded bg-slate-300" />
          <div className="mt-4 h-8 w-64 max-w-full rounded bg-slate-300" />
          <div className="mt-3 h-4 w-full max-w-lg rounded bg-slate-300" />
          <div className="mt-2 h-4 w-3/4 max-w-md rounded bg-slate-300" />
        </div>

        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="h-6 w-40 rounded bg-slate-200" />

          <div className="mt-7 grid gap-6 sm:grid-cols-2">
            <div className="h-12 rounded bg-slate-100" />
            <div className="h-12 rounded bg-slate-100" />
            <div className="h-12 rounded bg-slate-100" />
          </div>
        </div>

        <div className="mt-10 h-7 w-56 rounded bg-slate-200" />

        <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-56 rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      </div>
    </main>
  );
}
