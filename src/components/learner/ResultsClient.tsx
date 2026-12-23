
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  BookOpen,
  CheckCircle2,
  FileQuestion,
  XCircle,
} from "lucide-react";
import RichContent from "@/components/shared/RichContent";

type ResultOption = {
  id: string;
  label: string;
  position: number;
  isCorrect: boolean;
};

type ResultQuestion = {
  id: string;
  position: number;
  prompt: string;
  explanation: string | null;
  marks: number;
  selectedOptionId: string | null;
  isCorrect: boolean | null;
  awardedMarks: number;
  options: ResultOption[];
};

type AttemptResult = {
  attemptId: string;
  assessmentId: string;
  assessmentTitle: string;
  status: string;
  startedAt: string;
  submittedAt: string | null;
  totalMarks: number;
  score: number;
  percentage: number;
  timeSpentSeconds: number | null;
  showSolutions: boolean;
  questions: ResultQuestion[];
};

function formatDuration(seconds: number | null) {
  if (seconds === null) return "Not available";

  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;

  if (minutes === 0) return `${remaining} seconds`;

  return `${minutes} min ${remaining} sec`;
}

export default function ResultsClient({
  attemptId,
}: {
  attemptId: string;
}) {
  const router = useRouter();

  const [result, setResult] = useState<AttemptResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadResults = useCallback(async (signal?: AbortSignal) => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `/api/learner/attempts/${attemptId}/result`,
        {
          cache: "no-store",
          signal,
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to retrieve your results.",
        );
      }

      setResult(data.result);
    } catch (err) {
      if (signal?.aborted) return;

      setError(
        err instanceof Error
          ? err.message
          : "Unable to retrieve your results.",
      );
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [attemptId]);

  useEffect(() => {
    const controller = new AbortController();

    const fetchResults = async () => {
      await loadResults(controller.signal);
    };

    void fetchResults();

    return () => controller.abort();
  }, [loadResults]);

  if (loading) {
    return (
      <div className="mt-6 animate-pulse space-y-6">
        <div className="h-64 rounded-2xl bg-white" />
        <div className="h-80 rounded-2xl bg-white" />
      </div>
    );
  }

  if (error || !result) {
    return (
      <div className="mt-6 rounded-2xl border border-red-200 bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900">
          Results unavailable
        </h1>

        <p className="mt-3 text-sm text-red-600">
          {error || "We could not retrieve your results."}
        </p>

        <button
          onClick={() => router.push("/learner/assessments")}
          className="mt-6 rounded-xl bg-indigo-700 px-5 py-3 font-semibold text-white hover:bg-indigo-800"
        >
          Back to examinations
        </button>
      </div>
    );
  }

  const correctCount = result.questions.filter(
    (question) => question.isCorrect === true,
  ).length;

  const incorrectCount = result.questions.filter(
    (question) => question.isCorrect === false,
  ).length;

  const unansweredCount = result.questions.filter(
    (question) => question.selectedOptionId === null,
  ).length;

  const passed = result.percentage >= 50;

  return (
    <div className="mt-6 space-y-6">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-gradient-to-br from-indigo-700 to-blue-800 px-6 py-8 text-white sm:px-8">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15">
            <Award className="h-8 w-8" />
          </div>

          <p className="mt-5 text-sm font-medium text-indigo-100">
            ASSESSMENT RESULTS
          </p>

          <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
            {result.assessmentTitle}
          </h1>

          <p className="mt-3 text-sm text-indigo-100">
            {result.status === "expired"
              ? "Your assessment time expired."
              : "You have successfully submitted your assessment."}
          </p>
        </div>

        <div className="p-6 sm:p-8">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-indigo-50 p-5">
              <p className="text-sm font-medium text-indigo-700">
                Your score
              </p>

              <p className="mt-2 text-3xl font-bold text-indigo-950">
                {result.score}
                <span className="text-lg font-medium text-indigo-500">
                  {" "}/ {result.totalMarks}
                </span>
              </p>
            </div>

            <div className="rounded-xl bg-emerald-50 p-5">
              <p className="text-sm font-medium text-emerald-700">
                Percentage
              </p>

              <p className="mt-2 text-3xl font-bold text-emerald-800">
                {result.percentage.toFixed(2)}%
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 p-5">
              <p className="text-sm font-medium text-slate-600">
                Time spent
              </p>

              <p className="mt-2 text-xl font-bold text-slate-900">
                {formatDuration(result.timeSpentSeconds)}
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-slate-200 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-slate-900">
                  Overall performance
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  {passed
                    ? "Good work. Keep building on your progress."
                    : "Keep practising. Every attempt is an opportunity to improve."}
                </p>
              </div>

              <span
                className={`rounded-full px-4 py-2 text-sm font-bold ${
                  passed
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {passed ? "50% or above" : "Below 50%"}
              </span>
            </div>

            <div className="mt-5 h-3 overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full ${
                  passed ? "bg-emerald-600" : "bg-amber-500"
                }`}
                style={{
                  width: `${Math.min(100, Math.max(0, result.percentage))}%`,
                }}
              />
            </div>
          </div>

          {result.showSolutions && (
            <div className="mt-6 grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-emerald-50 p-4 text-center">
                <CheckCircle2 className="mx-auto h-5 w-5 text-emerald-700" />
                <p className="mt-2 text-2xl font-bold text-emerald-800">
                  {correctCount}
                </p>
                <p className="text-xs text-emerald-700">Correct</p>
              </div>

              <div className="rounded-xl bg-red-50 p-4 text-center">
                <XCircle className="mx-auto h-5 w-5 text-red-700" />
                <p className="mt-2 text-2xl font-bold text-red-800">
                  {incorrectCount}
                </p>
                <p className="text-xs text-red-700">Incorrect</p>
              </div>

              <div className="rounded-xl bg-slate-100 p-4 text-center">
                <FileQuestion className="mx-auto h-5 w-5 text-slate-600" />
                <p className="mt-2 text-2xl font-bold text-slate-800">
                  {unansweredCount}
                </p>
                <p className="text-xs text-slate-600">Unanswered</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {result.showSolutions && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-3">
            <BookOpenIcon />
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Question review
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Review your answers and learn from your mistakes.
              </p>
            </div>
          </div>

          <div className="mt-7 space-y-6">
            {result.questions.map((question) => (
              <article
                key={question.id}
                className="rounded-xl border border-slate-200 p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-semibold text-slate-900">
                    Question {question.position}
                  </p>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      question.isCorrect
                        ? "bg-emerald-100 text-emerald-800"
                        : question.selectedOptionId
                          ? "bg-red-100 text-red-800"
                          : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {question.isCorrect
                      ? "Correct"
                      : question.selectedOptionId
                        ? "Incorrect"
                        : "Unanswered"}
                  </span>
                </div>

                <RichContent
                  content={question.prompt}
                  className="mt-4 text-sm leading-7 text-slate-800"
                />

                <div className="mt-5 space-y-3">
                  {question.options.map((option, index) => {
                    const selected =
                      question.selectedOptionId === option.id;

                    return (
                      <div
                        key={option.id}
                        className={`flex items-start gap-3 rounded-lg border p-3 text-sm ${
                          option.isCorrect
                            ? "border-emerald-300 bg-emerald-50"
                            : selected
                              ? "border-red-300 bg-red-50"
                              : "border-slate-200 bg-white"
                        }`}
                      >
                        <span className="font-bold text-slate-500">
                          {String.fromCharCode(65 + index)}.
                        </span>

                        <div className="min-w-0 flex-1 text-slate-800">
                          <RichContent content={option.label} />
                        </div>

                        {option.isCorrect && (
                          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
                        )}

                        {selected && !option.isCorrect && (
                          <XCircle className="h-5 w-5 shrink-0 text-red-700" />
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 flex flex-wrap justify-between gap-2 text-sm">
                  <span className="text-slate-500">
                    Marks awarded:{" "}
                    <strong className="text-slate-900">
                      {question.awardedMarks} / {question.marks}
                    </strong>
                  </span>

                  <span className="font-medium text-slate-600">
                    {question.selectedOptionId
                      ? "Answer submitted"
                      : "No answer submitted"}
                  </span>
                </div>

                {question.explanation && (
                  <div className="mt-5 rounded-lg border border-blue-200 bg-blue-50 p-4">
                    <p className="text-sm font-bold text-blue-900">
                      Explanation
                    </p>

                    <RichContent
                      content={question.explanation}
                      className="mt-2 text-sm leading-6 text-blue-900"
                    />
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {!result.showSolutions && (
        <section className="rounded-2xl border border-blue-200 bg-blue-50 p-6">
          <h2 className="font-bold text-blue-900">
            Question review unavailable
          </h2>

          <p className="mt-2 text-sm leading-6 text-blue-800">
            Detailed answers and explanations are not available for this
            assessment. Your overall score has been recorded.
          </p>
        </section>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
        <button
          onClick={() => router.push("/learner")}
          className="rounded-xl border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-700 hover:bg-slate-50"
        >
          Learner dashboard
        </button>

        <button
          onClick={() => router.push("/learner/assessments")}
          className="rounded-xl bg-indigo-700 px-6 py-3 font-semibold text-white hover:bg-indigo-800"
        >
          Back to examinations
        </button>
      </div>
    </div>
  );
}

function BookOpenIcon() {
  return <BookOpen className="h-6 w-6 text-indigo-700" />;
}
