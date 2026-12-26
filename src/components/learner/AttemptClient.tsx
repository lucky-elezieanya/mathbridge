"use client";

import RichContent from "@/components/shared/RichContent";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type AttemptMedia = {
  id: string;
  url: string;
  originalFileName: string | null;
  mimeType: string;
  width: number | null;
  height: number | null;
  position: number;
  altText: string | null;
  caption: string | null;
};

type AttemptOption = {
  id: string;
  label: string;
  position: number;
  media: AttemptMedia[];
};

type AttemptQuestion = {
  id: string;
  position: number;
  prompt: string;
  marks: number;
  media: AttemptMedia[];
  options: AttemptOption[];
  selectedOptionId: string | null;
};

type AttemptData = {
  id: string;
  assessmentId: string;
  status: string;
  expiresAt: string | null;
  remainingSeconds: number | null;
  questions: AttemptQuestion[];
};

type ResultData = {
  attemptId: string;
  assessmentId: string;
  assessmentTitle: string;
  status: string;
  totalMarks: number;
  score: number;
  percentage: number;
  timeSpentSeconds: number | null;
  showSolutions: boolean;
};


function QuestionMedia({
  media,
  content,
}: {
  media: AttemptMedia[];
  content?: string;
}) {
  if (!media.length) return null;

  // Extract media asset IDs already displayed by RichContent.
  const inlineMediaIds = new Set(
    Array.from(
      content?.matchAll(
        /data-media-asset-id=["']([^"']+)["']/g,
      ) ?? [],
    ).map((match) => match[1]),
  );

  // Avoid displaying an attachment again if it is already inline.
  const uniqueMedia = media.filter(
    (item) => !inlineMediaIds.has(item.id),
  );

  if (!uniqueMedia.length) return null;

  return (
    <div className="mt-5 space-y-4">
      {uniqueMedia.map((item) => (
        <figure
          key={item.id}
          className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
        >
          <div className="flex justify-center p-3 sm:p-4">
            <img
              src={item.url}
              alt={
                item.altText ||
                item.originalFileName ||
                "Question illustration"
              }
              loading="lazy"
              className="h-auto max-h-[520px] max-w-full rounded-lg object-contain"
            />
          </div>

          {item.caption && (
            <figcaption className="border-t border-slate-200 px-4 py-2 text-center text-sm text-slate-500">
              {item.caption}
            </figcaption>
          )}
        </figure>
      ))}
    </div>
  );
}


export default function AttemptClient({
  attemptId,
}: {
  attemptId: string;
}) {
  const router = useRouter();

  const [attempt, setAttempt] = useState<AttemptData | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ResultData | null>(null);

  const submittingRef = useRef(false);

  const loadResult = useCallback(async () => {
    const response = await fetch(
      `/api/learner/attempts/${attemptId}/result`,
      { cache: "no-store" },
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to load results.");
    }

    setResult(data.result);
  }, [attemptId]);

  const submitAttempt = useCallback(async () => {
    if (submittingRef.current) return;

    submittingRef.current = true;
    setSubmitting(true);
    setError("");

    try {
      const response = await fetch(
        `/api/learner/attempts/${attemptId}/submit`,
        { method: "POST" },
      );

      const data = await response.json();

      if (!response.ok && response.status !== 409) {
        throw new Error(data.message || "Unable to submit assessment.");
      }

      await loadResult();
    } catch (err) {
      submittingRef.current = false;
      setSubmitting(false);

      setError(
        err instanceof Error
          ? err.message
          : "Submission failed. Please try again.",
      );
    }
  }, [attemptId, loadResult]);

  useEffect(() => {
    let cancelled = false;

    async function loadAttempt() {
      try {
        const response = await fetch(
          `/api/learner/attempts/${attemptId}`,
          { cache: "no-store" },
        );

        const data = await response.json();

        if (!response.ok) {
          if (response.status === 410) {
            await loadResult();
            return;
          }

          throw new Error(data.message || "Unable to load assessment.");
        }

        if (cancelled) return;

        setAttempt(data.attempt);
        setRemainingSeconds(data.attempt.remainingSeconds);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load assessment.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadAttempt();

    return () => {
      cancelled = true;
    };
  }, [attemptId, loadResult]);

  const noTime = remainingSeconds === null;

  useEffect(() => {
    if (remainingSeconds === null || result || submitting) return;

    const timer = window.setInterval(() => {
      setRemainingSeconds((previous) => {
        if (previous === null || previous <= 0) return 0;
        return previous - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [noTime, result, submitting, remainingSeconds]);

  useEffect(() => {
    const automaticSubmit = async () => {
      if (remainingSeconds === 0 && !result && !loading) {
        await submitAttempt();
      }
    };

    void automaticSubmit();
  }, [remainingSeconds, result, loading, submitAttempt]);

  async function saveAnswer(
    question: AttemptQuestion,
    optionId: string | null,
  ) {
    if (saving || submitting || !attempt) return;

    const previousOptionId = question.selectedOptionId;

    setAttempt((previous) => {
      if (!previous) return previous;

      return {
        ...previous,
        questions: previous.questions.map((item) =>
          item.id === question.id
            ? { ...item, selectedOptionId: optionId }
            : item,
        ),
      };
    });

    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `/api/learner/attempts/${attemptId}/answer`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            attemptQuestionId: question.id,
            selectedOptionId: optionId,
          }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save answer.");
      }
    } catch (err) {
      setAttempt((previous) => {
        if (!previous) return previous;

        return {
          ...previous,
          questions: previous.questions.map((item) =>
            item.id === question.id
              ? { ...item, selectedOptionId: previousOptionId }
              : item,
          ),
        };
      });

      setError(
        err instanceof Error
          ? err.message
          : "Unable to save answer.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit() {
    const unanswered =
      attempt?.questions.filter(
        (question) => !question.selectedOptionId,
      ).length ?? 0;

    const message =
      unanswered > 0
        ? `You have ${unanswered} unanswered question(s). Submit anyway?`
        : "Are you sure you want to submit this assessment?";

    if (!window.confirm(message)) return;

    await submitAttempt();
  }

  function formatTime(seconds: number | null) {
    if (seconds === null) return "No time limit";

    const minutes = Math.floor(seconds / 60);
    const remaining = seconds % 60;

    return `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 p-5">
        <div className="mx-auto max-w-5xl animate-pulse space-y-6">
          <div className="h-16 rounded-2xl bg-white" />

          <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
            <div className="h-96 rounded-2xl bg-white" />
            <div className="h-72 rounded-2xl bg-white" />
          </div>
        </div>
      </main>
    );
  }

  if (result) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-12">
        <div className="mx-auto max-w-2xl rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-3xl text-emerald-700">
            ✓
          </div>

          <h1 className="text-2xl font-bold text-slate-900">
            Assessment completed
          </h1>

          <p className="mt-2 text-slate-500">
            {result.assessmentTitle}
          </p>

          <div className="mt-8 grid grid-cols-2 gap-4">
            <div className="rounded-2xl bg-slate-50 p-5">
              <p className="text-sm text-slate-500">Your score</p>

              <p className="mt-2 text-3xl font-bold text-slate-900">
                {result.score}
              </p>

              <p className="text-sm text-slate-500">
                out of {result.totalMarks}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 p-5">
              <p className="text-sm text-slate-500">Percentage</p>

              <p className="mt-2 text-3xl font-bold text-blue-700">
                {result.percentage}%
              </p>
            </div>
          </div>

          <p className="mt-6 text-sm text-slate-500">
            Status:{" "}
            {result.status === "expired" ? "Time expired" : "Submitted"}
          </p>

          {result.showSolutions && (
            <p className="mt-2 text-sm text-emerald-700">
              Solutions and correct answers are available in your results.
            </p>
          )}

          <button
            onClick={() =>
              router.push(`/learner/attempts/${attemptId}/result`)
            }
            className="mt-8 w-full rounded-xl bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800"
          >
            View detailed results
          </button>

          <button
            onClick={() => router.push("/learner/assessments")}
            className="mt-3 w-full rounded-xl border border-slate-200 px-6 py-3 font-semibold text-slate-700 hover:bg-slate-50"
          >
            Back to assessments
          </button>
        </div>
      </main>
    );
  }

  if (!attempt || attempt.questions.length === 0) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-16">
        <div className="mx-auto max-w-xl rounded-2xl bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">
            Assessment unavailable
          </h1>

          <p className="mt-3 text-slate-600">
            {error || "No assessment questions are available."}
          </p>

          <button
            onClick={() => router.push("/learner/assessments")}
            className="mt-6 rounded-xl bg-blue-700 px-5 py-3 text-white"
          >
            Back to assessments
          </button>
        </div>
      </main>
    );
  }

  const currentQuestion = attempt.questions[currentIndex];

  const answeredCount = attempt.questions.filter(
    (question) => question.selectedOptionId !== null,
  ).length;

  const progress =
    (answeredCount / attempt.questions.length) * 100;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <p className="text-sm font-medium text-blue-700">
              MathBridge Academy
            </p>

            <h1 className="mt-1 text-xl font-bold text-slate-900">
              Assessment in progress
            </h1>
          </div>

          <div
            className={`rounded-xl px-5 py-3 text-center ${
              remainingSeconds !== null && remainingSeconds <= 60
                ? "bg-red-50 text-red-700"
                : "bg-blue-50 text-blue-800"
            }`}
          >
            <p className="text-xs font-semibold uppercase tracking-wide">
              Time remaining
            </p>

            <p className="mt-1 text-2xl font-bold tabular-nums">
              {formatTime(remainingSeconds)}
            </p>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-semibold text-slate-500">
                Question {currentIndex + 1} of {attempt.questions.length}
              </span>

              <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-medium text-slate-600">
                {currentQuestion.marks} marks
              </span>
            </div>

            <div className="mt-5 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-blue-700 transition-all"
                style={{
                  width: `${
                    ((currentIndex + 1) / attempt.questions.length) * 100
                  }%`,
                }}
              />
            </div>

            <div className="mt-8">
              <div className="text-lg font-semibold leading-8 text-slate-900 sm:text-xl">
                <RichContent
                  content={currentQuestion.prompt}
                  className="text-lg font-semibold leading-8 text-slate-900 sm:text-xl"
                />
              </div>

             <QuestionMedia
              media={currentQuestion.media ?? []}
              content={currentQuestion.prompt}
            />
                {/* question otions */}
              <div className="mt-7 space-y-3">
                {currentQuestion.options.map((option, index) => {
                  const selected =
                    currentQuestion.selectedOptionId === option.id;

                  return (
                    <button
                      key={option.id}
                      disabled={saving || submitting}
                      onClick={() =>
                        void saveAnswer(currentQuestion, option.id)
                      }
                      className={`flex w-full items-start gap-4 rounded-xl border p-4 text-left transition ${
                        selected
                          ? "border-blue-700 bg-blue-50 ring-1 ring-blue-700"
                          : "border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50"
                      } disabled:cursor-not-allowed disabled:opacity-70`}
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                          selected
                            ? "bg-blue-700 text-white"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {String.fromCharCode(65 + index)}
                      </span>

                      <span className="min-w-0 flex-1 pt-1 text-sm leading-6 text-slate-800">
                        <RichContent content={option.label} />

                        <QuestionMedia
                        media={option.media ?? []}
                        content={option.label}
                      />
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 min-h-6 text-sm">
                {saving && (
                  <span className="text-blue-700">
                    Saving your answer...
                  </span>
                )}

                {error && (
                  <span className="text-red-600">{error}</span>
                )}
              </div>
            </div>

            <div className="mt-8 flex flex-wrap justify-between gap-3 border-t border-slate-100 pt-6">
              <button
                disabled={currentIndex === 0 || saving || submitting}
                onClick={() =>
                  setCurrentIndex((index) => index - 1)
                }
                className="rounded-xl border border-slate-200 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Previous
              </button>

              {currentIndex < attempt.questions.length - 1 ? (
                <button
                  disabled={saving || submitting}
                  onClick={() =>
                    setCurrentIndex((index) => index + 1)
                  }
                  className="rounded-xl bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  Next question
                </button>
              ) : (
                <button
                  disabled={saving || submitting}
                  onClick={() => void handleSubmit()}
                  className="rounded-xl bg-emerald-700 px-6 py-3 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  {submitting ? "Submitting..." : "Submit assessment"}
                </button>
              )}
            </div>
          </section>

          <aside className="space-y-5">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="font-bold text-slate-900">
                Question overview
              </h2>

              <div className="mt-4 flex justify-between text-sm">
                <span className="text-slate-500">Answered</span>

                <span className="font-semibold text-emerald-700">
                  {answeredCount}/{attempt.questions.length}
                </span>
              </div>

              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-emerald-600"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <div className="mt-5 grid grid-cols-5 gap-2">
                {attempt.questions.map((question, index) => {
                  const answered =
                    question.selectedOptionId !== null;

                  const current = index === currentIndex;

                  return (
                    <button
                      key={question.id}
                      disabled={saving || submitting}
                      onClick={() => setCurrentIndex(index)}
                      className={`flex h-10 items-center justify-center rounded-lg text-sm font-semibold ${
                        current
                          ? "bg-blue-700 text-white ring-2 ring-blue-200"
                          : answered
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-600"
                      }`}
                      aria-label={`Go to question ${index + 1}`}
                    >
                      {index + 1}
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 space-y-2 text-xs text-slate-500">
                <p>● Blue: Current question</p>
                <p>● Green: Answered</p>
                <p>● Grey: Unanswered</p>
              </div>
            </section>

            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <h3 className="font-bold text-amber-900">
                Important instructions
              </h3>

              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-amber-900">
                <li>Your answers are saved as you select them.</li>
                <li>You may navigate between questions.</li>
                <li>Unanswered questions receive no marks.</li>
                <li>
                  Your assessment submits automatically when time expires.
                </li>
              </ul>
            </section>

            <button
              disabled={saving || submitting}
              onClick={() => void handleSubmit()}
              className="w-full rounded-xl bg-emerald-700 px-5 py-4 font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {submitting ? "Submitting..." : "Finish and submit"}
            </button>
          </aside>
        </div>
      </div>
    </main>
  );
}