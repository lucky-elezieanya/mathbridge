
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  BookOpen,
  Clock,
  GraduationCap,
  Layers,
  ClipboardCheck,
  ArrowRight,
} from "lucide-react";

import { getCurrentLearner } from "@/lib/auth";
import { db } from "@/prisma/db";

const practiceModes = [
  {
    title: "Topic Practice",
    description:
      "Practise specific mathematics topics and strengthen your understanding.",
    icon: BookOpen,
    href: "/learner/practice/topic",
    available: true,
  },
  {
    title: "Mixed Practice",
    description:
      "Answer questions drawn from different topics in your class curriculum.",
    icon: Layers,
    href: "/learner/practice/mixed",
    available: true,
  },
  {
    title: "Timed Practice",
    description:
      "Improve your speed and accuracy with timed mathematics exercises.",
    icon: Clock,
    href: "/learner/practice/timed",
    available: true,
  },
  {
    title: "Full Examination",
    description:
      "Prepare for examinations with structured examination-style practice.",
    icon: ClipboardCheck,
    href: "/learner/assessments",
    available: true,
  },
];

export default function LearnerPracticePage() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <Suspense fallback={<PracticeDashboardSkeleton />}>
          <PracticeDashboardContent />
        </Suspense>
      </div>
    </main>
  );
}

async function PracticeDashboardContent() {
  const learner = await getCurrentLearner();

  if (!learner) {
    redirect("/learner/login");
  }

  const classLevel = learner.currentClassLevelId
    ? await db.orm.public.ClassLevel
        .where({ id: learner.currentClassLevelId })
        .select("name")
        .first()
    : null;

  return (
    <>
      <header className="rounded-2xl bg-blue-700 px-6 py-8 text-white sm:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15">
            <GraduationCap size={27} />
          </div>

          <div>
            <p className="text-sm font-medium text-blue-100">
              MathBridge Academy
            </p>
            <h1 className="text-2xl font-bold sm:text-3xl">
              Welcome, {learner.fullName}
            </h1>
          </div>
        </div>

        <p className="mt-5 max-w-2xl text-sm leading-6 text-blue-100">
          Your mathematics learning space. Choose a practice mode to strengthen
          your skills and prepare for your examinations.
        </p>
      </header>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <p className="text-sm font-medium text-slate-500">
          Your learning profile
        </p>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {learner.fullName}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {learner.email}
            </p>
          </div>

          <div className="rounded-lg bg-blue-50 px-4 py-3">
            <p className="text-xs font-medium text-blue-600">
              Current class
            </p>
            <p className="mt-1 font-semibold text-blue-900">
              {classLevel?.name ?? "Not assigned"}
            </p>
          </div>
        </div>

        {!classLevel && (
          <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Your class has not been assigned. Please contact your
            administrator before starting practice.
          </p>
        )}
      </section>

      <section>
        <div className="mb-5">
          <h2 className="text-xl font-bold text-slate-900">
            Mathematics practice
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Select a practice mode to get started.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {practiceModes.map((mode) => {
            const Icon = mode.icon;

            const content = (
              <>
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                    <Icon size={22} />
                  </div>

                  {mode.available ? (
                    <span className="flex items-center gap-2 text-xs font-semibold text-blue-700">
                      Start practice
                      <ArrowRight size={15} />
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-500">
                      Coming next
                    </span>
                  )}
                </div>

                <h3 className="mt-5 font-semibold text-slate-900">
                  {mode.title}
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {mode.description}
                </p>
              </>
            );

            const cardClass = `block rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition ${
              mode.available && classLevel
                ? "hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
                : "opacity-70"
            }`;

            return mode.available && classLevel ? (
              <Link
                key={mode.title}
                href={mode.href}
                className={cardClass}
              >
                {content}
              </Link>
            ) : (
              <div
                key={mode.title}
                aria-disabled="true"
                className={cardClass}
              >
                {content}
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

function PracticeDashboardSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true">
      <div className="h-44 animate-pulse rounded-2xl bg-blue-700/20" />
      <div className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white" />
      <div className="space-y-4">
        <div className="h-6 w-48 animate-pulse rounded bg-slate-200" />
        <div className="grid gap-5 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-40 animate-pulse rounded-xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
