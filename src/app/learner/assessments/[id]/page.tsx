
import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  FileQuestion,
  GraduationCap,
  Info,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import StartAssessmentButton from "@/components/learner/StartAssessmentButton";
import { getCurrentLearner } from "@/lib/auth";
import { db } from "@/prisma/db";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default function LearnerAssessmentDetailsPage({
  params,
}: PageProps) {
  return (
    <Suspense fallback={<AssessmentDetailsSkeleton />}>
      <AssessmentDetailsContent params={params} />
    </Suspense>
  );
}

async function AssessmentDetailsContent({ params }: PageProps) {
  const learner = await getCurrentLearner();

  if (!learner) {
    redirect("/learner/login");
  }

  if (!learner.currentClassLevelId) {
    redirect("/learner/assessments");
  }

  const { id } = await params;

  const assessment = await db.orm.public.Assessment
    .where({
      id,
      classLevelId: learner.currentClassLevelId,
      status: "published",
      isPublic: true,
    })
    .include("subject")
    .include("examBody")
    .include("classLevel")
    .include("questions")
    .include("topics")
    .first();

  if (!assessment) {
    notFound();
  }

  const configuredQuestionCount =
    assessment.selectionMode === "fixed"
      ? assessment.questions.length
      : assessment.questionCount;

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <Link
          href="/learner/assessments"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition hover:text-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to examinations
        </Link>

        <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-gradient-to-br from-indigo-700 to-blue-800 px-6 py-8 text-white sm:px-8">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15">
                <GraduationCap className="h-7 w-7" />
              </div>

              <div>
                <p className="text-sm font-medium text-indigo-100">
                  EXAMINATION DETAILS
                </p>
                <p className="mt-1 text-sm text-indigo-100">
                  {assessment.classLevel?.name ?? "Your class"}
                </p>
              </div>
            </div>

            <h1 className="mt-6 text-2xl font-bold sm:text-3xl">
              {assessment.title}
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-6 text-indigo-100">
              {assessment.description ||
                "Review the examination information and instructions carefully before starting."}
            </p>
          </div>

          <div className="p-6 sm:p-8">
            <h2 className="text-lg font-bold text-slate-900">
              Examination information
            </h2>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <InfoCard
                icon={<BookOpen className="h-5 w-5" />}
                label="Subject"
                value={assessment.subject?.name ?? "Mathematics"}
              />

              <InfoCard
                icon={<GraduationCap className="h-5 w-5" />}
                label="Examination body"
                value={assessment.examBody?.name ?? "General"}
              />

              <InfoCard
                icon={<Clock className="h-5 w-5" />}
                label="Duration"
                value={
                  assessment.durationSeconds
                    ? `${Math.ceil(assessment.durationSeconds / 60)} minutes`
                    : "No time limit"
                }
              />

              <InfoCard
                icon={<FileQuestion className="h-5 w-5" />}
                label="Number of questions"
                value={
                  configuredQuestionCount === null
                    ? "Determined at start"
                    : String(configuredQuestionCount)
                }
              />

              <InfoCard
                icon={<RefreshCw className="h-5 w-5" />}
                label="Maximum attempts"
                value={
                  assessment.maxAttempts
                    ? String(assessment.maxAttempts)
                    : "Unlimited"
                }
              />

              <InfoCard
                icon={<CheckCircle2 className="h-5 w-5" />}
                label="Assessment type"
                value={
                  assessment.mode === "topic_practice"
                    ? "Topic Practice"
                    : assessment.mode === "timed_practice"
                      ? "Timed Practice"
                      : "Full Examination"
                }
              />
            </div>

            <div className="mt-8 rounded-xl border border-blue-200 bg-blue-50 p-5">
              <div className="flex items-center gap-3">
                <Info className="h-5 w-5 text-blue-700" />
                <h2 className="font-semibold text-blue-900">
                  Before you begin
                </h2>
              </div>

              <ul className="mt-4 space-y-3 text-sm leading-6 text-blue-900">
                <Instruction>
                  Read each question carefully before selecting your answer.
                </Instruction>

                <Instruction>
                  Your answers will be submitted for marking when you finish.
                </Instruction>

                <Instruction>
                  If the examination has a time limit, submit before the timer
                  expires.
                </Instruction>

                <Instruction>
                  Avoid refreshing or closing the examination page while an
                  attempt is in progress.
                </Instruction>

                <Instruction>
                  Ensure you have a stable internet connection before starting.
                </Instruction>

                <Instruction>
                  Your examination result will depend on your submitted
                  answers and the configured marking rules.
                </Instruction>
              </ul>
            </div>

            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-5 w-5 text-emerald-700" />
                <h3 className="font-semibold text-slate-900">
                  Examination integrity
                </h3>
              </div>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                Complete this assessment independently and submit your own
                answers. Make sure you are ready before starting.
              </p>
            </div>

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
  <Link
    href="/learner/assessments"
    className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
  >
    Back
  </Link>

  <div className="w-full sm:w-auto sm:min-w-56">
    <StartAssessmentButton assessmentId={assessment.id} />
  </div>
</div>

            <p className="mt-3 text-center text-xs text-slate-400">
              The start button will become available when the examination
              attempt system is ready.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}

function InfoCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center gap-2 text-indigo-700">
        {icon}
        <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
          {label}
        </span>
      </div>

      <p className="mt-2 font-semibold text-slate-900">{value}</p>
    </div>
  );
}

function Instruction({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-blue-700" />
      <span>{children}</span>
    </li>
  );
}

function AssessmentDetailsSkeleton() {
  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-4xl animate-pulse px-4 py-8 sm:px-6 lg:px-8">
        <div className="h-5 w-44 rounded bg-slate-200" />

        <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="bg-slate-200 p-8">
            <div className="h-12 w-12 rounded-xl bg-slate-300" />
            <div className="mt-6 h-8 w-3/4 rounded bg-slate-300" />
            <div className="mt-3 h-4 w-full max-w-lg rounded bg-slate-300" />
            <div className="mt-2 h-4 w-2/3 rounded bg-slate-300" />
          </div>

          <div className="p-6 sm:p-8">
            <div className="h-6 w-52 rounded bg-slate-200" />

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {Array.from({ length: 6 }).map((_, index) => (
                <div
                  key={index}
                  className="h-20 rounded-xl bg-slate-100"
                />
              ))}
            </div>

            <div className="mt-8 h-52 rounded-xl bg-slate-100" />
            <div className="mt-6 h-28 rounded-xl bg-slate-100" />

            <div className="mt-8 flex justify-between gap-4">
              <div className="h-11 w-24 rounded-lg bg-slate-200" />
              <div className="h-11 w-48 rounded-lg bg-slate-200" />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
