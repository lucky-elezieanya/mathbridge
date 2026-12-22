import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { getCurrentLearner } from "@/lib/auth";
import { db } from "@/prisma/db";
import ResultsClient from "@/components/learner/ResultsClient";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default function AttemptResultsPage({
  params,
}: PageProps) {
  return (
    <Suspense fallback={<ResultsPageSkeleton />}>
      <AttemptResultsContent params={params} />
    </Suspense>
  );
}

function isAttemptExpired(
  status: string,
  expiresAt: Date | string | null,
  nowMs: number,
): boolean {
  if (status === "expired") return true;
  if (status !== "in_progress" || expiresAt === null) return false;
  return new Date(expiresAt).getTime() <= nowMs;
}

async function getCurrentTimestampMs(): Promise<number> {
  return Date.now();
}

async function AttemptResultsContent({
  params,
}: PageProps) {
  const learner = await getCurrentLearner();

  if (!learner) {
    redirect("/learner/login");
  }

  const { id } = await params;

  const attempt = await db.orm.public.Attempt
    .where({
      id,
      learnerId: learner.id,
    })
    .first();

  if (!attempt) {
    notFound();
  }

  const assessment = await db.orm.public.Assessment
    .where({ id: attempt.assessmentId })
    .first();

  if (!assessment) {
    notFound();
  }

  const nowMs = await getCurrentTimestampMs();
  const isExpired = isAttemptExpired(
    attempt.status,
    attempt.expiresAt,
    nowMs,
  );

  if (attempt.status === "in_progress" && !isExpired) {
    redirect(`/learner/attempts/${attempt.id}`);
  }

  if (
    attempt.status !== "submitted" &&
    attempt.status !== "expired" &&
    !isExpired
  ) {
    redirect("/learner/assessments");
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/learner/assessments"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to examinations
        </Link>

        <ResultsClient attemptId={attempt.id} />
      </div>
    </main>
  );
}

function ResultsPageSkeleton() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-5xl animate-pulse space-y-6">
        <div className="h-5 w-48 rounded bg-slate-200" />

        <div className="rounded-2xl bg-white p-8">
          <div className="h-8 w-64 rounded bg-slate-200" />
          <div className="mt-4 h-4 w-80 rounded bg-slate-200" />

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="h-28 rounded-xl bg-slate-100" />
            <div className="h-28 rounded-xl bg-slate-100" />
            <div className="h-28 rounded-xl bg-slate-100" />
          </div>
        </div>

        <div className="rounded-2xl bg-white p-8">
          <div className="h-6 w-48 rounded bg-slate-200" />
          <div className="mt-6 space-y-5">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="h-36 rounded-xl bg-slate-100"
              />
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}