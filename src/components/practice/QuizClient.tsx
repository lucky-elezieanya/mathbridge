
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import RichContent from "../shared/RichContent";
import { QuestionMedia as QuestionMediaDisplay } from "../QuestionMedia";

type QuizMedia = {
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

type QuizOption = {
  id: string;
  label: string;
  position: number;
  media: QuizMedia[];
};

type QuizQuestion = {
  id: string;
  prompt: string;
  difficulty: string;
  marks: number;
  topic: {
    name: string;
  };
  options: QuizOption[];
  media: QuizMedia[];
};
type QuizResult = {
  questionId: string;
  prompt: string;
  topic: string;
  marks: number;
  explanation: string | null;
  selectedOptionId: string | null;
  correctOptionId: string | null;
  correctOptionLabel: string | null;
  isCorrect: boolean;
};

type SubmissionResult = {
  score: number;
  totalMarks: number;
  percentage: number;
  totalQuestions: number;
  correctAnswers: number;
  results: QuizResult[];
};

export default function QuizClient({
  questions,
  allowRetake = true,
  showSolutions = true,
  classLevelId,
  durationSeconds,
}: {
  questions: QuizQuestion[];
  allowRetake?: boolean;
  showSolutions?: boolean;
  classLevelId?: string;
  durationSeconds?: number;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<SubmissionResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [remainingSeconds, setRemainingSeconds] = useState(
    durationSeconds ?? 0
  );

  const submittingRef = useRef(false);
  const resultRef = useRef(false);

  const handleSubmit = useCallback(async (automatic = false) => {
    if (submittingRef.current || resultRef.current) return;

    if (!automatic && Object.keys(answers).length === 0) {
      setError("Please select at least one answer.");
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setError("");

    try {
      const response = await fetch("/api/practice/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          questionIds: questions.map((question) => question.id),
          answers,
          classLevelId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to submit quiz.");
      }

      resultRef.current = true;
      setResult(data as SubmissionResult);
    } catch (err) {
      submittingRef.current = false;
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }, [answers, classLevelId, questions]);

  useEffect(() => {
    if (durationSeconds === undefined || result) return;

    const submitAttempt = async () => {
        if (remainingSeconds <= 0) {
          await handleSubmit(true);
          return;
        }
        }
        submitAttempt();
    const timer = window.setTimeout(() => {
      setRemainingSeconds((previous) => Math.max(0, previous - 1));
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [durationSeconds, remainingSeconds, result, handleSubmit]);

  const formattedTime = `${Math.floor(remainingSeconds / 60)
    .toString()
    .padStart(2, "0")}:${(remainingSeconds % 60)
    .toString()
    .padStart(2, "0")}`;

  return (
    <div className="mt-10 space-y-8">
      {durationSeconds !== undefined && !result && (
        <section className="sticky top-3 z-20 rounded-xl border border-blue-200 bg-white p-4 shadow-md">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-gray-600">
                TIME REMAINING
              </p>
              <p
                className={`mt-1 text-2xl font-bold tabular-nums ${
                  remainingSeconds <= 60
                    ? "text-red-600"
                    : "text-blue-700"
                }`}
              >
                {formattedTime}
              </p>
            </div>

            <p className="text-sm text-gray-500">
              {Object.keys(answers).length} of {questions.length} answered
            </p>
          </div>

          <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100">
            <div
              className={`h-full rounded-full transition-all ${
                remainingSeconds <= 60 ? "bg-red-500" : "bg-blue-600"
              }`}
              style={{
                width: `${Math.min(
                  100,
                  (remainingSeconds / durationSeconds) * 100
                )}%`,
              }}
            />
          </div>
        </section>
      )}

      {result && (
        <section className="rounded-2xl border border-blue-200 bg-blue-50 p-6">
          <p className="text-sm font-semibold text-blue-700">
            QUIZ RESULTS
          </p>

          <h2 className="mt-2 text-3xl font-bold text-gray-900">
            {result.score} / {result.totalMarks}
          </h2>

          <p className="mt-1 text-gray-700">
            {result.percentage}% · {result.correctAnswers} of{" "}
            {result.totalQuestions} correct
          </p>
        </section>
      )}

      {questions.map((question, index) => {
        const questionResult = result?.results.find(
          (item) => item.questionId === question.id
        );

        return (
          <section
            key={question.id}
            className="rounded-2xl border border-gray-200 p-6"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-blue-700">
                Question {index + 1}
              </span>

              <span className="text-sm text-gray-500">
                {question.topic.name} · {question.difficulty} ·{" "}
                {question.marks} mark(s)
              </span>
            </div>

            <h2 className="text-lg font-semibold text-gray-900">
             <RichContent
                content={question.prompt}
                className="text-lg font-semibold text-gray-900"
              />
            </h2>
            <QuestionMediaDisplay
              media={question.media ?? []}
              content={question.prompt}
            />

           <div className="mt-5 space-y-3">
  {[...question.options]
    .sort((a, b) => a.position - b.position)
    .map((option) => {
      const selected = answers[question.id] === option.id;
      const correct =
        questionResult?.correctOptionId === option.id;

      let optionStyle =
        "border-gray-200 hover:border-blue-400";

      if (selected && !result) {
        optionStyle = "border-blue-600 bg-blue-50";
      }

      if (result && correct && showSolutions) {
        optionStyle = "border-green-600 bg-green-50";
      } else if (result && selected && !correct) {
        optionStyle = "border-red-500 bg-red-50";
      }

      return (
        <div
          key={option.id}
          className="space-y-2"
        >
          <button
            type="button"
            disabled={!!result || submitting}
            onClick={() =>
              setAnswers((previous) => ({
                ...previous,
                [question.id]: option.id,
              }))
            }
            className={`flex w-full items-center rounded-xl border p-4 text-left transition ${optionStyle} disabled:cursor-default`}
          >
            <span className="mr-3 font-semibold">
              {String.fromCharCode(64 + option.position)}.
            </span>

            <span className="min-w-0 flex-1">
              <RichContent content={option.label} />
            </span>

            {result && correct && showSolutions && (
              <span className="ml-auto text-sm font-semibold text-green-700">
                Correct
              </span>
            )}

            {result && selected && !correct && (
              <span className="ml-auto text-sm font-semibold text-red-600">
                Your answer
              </span>
            )}
          </button>

          {option.media?.length > 0 && (
            <div className="pl-8">
              <QuestionMediaDisplay
                media={option.media}
                content={option.label}
              />
            </div>
          )}
        </div>
      );
    })}
</div>

            {questionResult && showSolutions && (
              <div className="mt-5 rounded-xl bg-gray-50 p-4">
                <p
                  className={`font-semibold ${
                    questionResult.isCorrect
                      ? "text-green-700"
                      : "text-red-600"
                  }`}
                >
                  {questionResult.isCorrect
                    ? "Correct answer!"
                    : "Incorrect answer"}
                </p>

                    <div className="mt-2 text-sm text-gray-700">
                    <strong>Correct answer:</strong>{" "}
                    {questionResult.correctOptionLabel && (
                      <RichContent
                        content={questionResult.correctOptionLabel}
                        className="mt-1"
                      />
                    )}
                  </div>

              {questionResult.explanation && (
  <div className="mt-3 text-sm leading-6 text-gray-600">
    <strong>Explanation:</strong>
    <RichContent
      content={questionResult.explanation}
      className="mt-1"
    />
  </div>
)}
              </div>
            )}
          </section>
        );
      })}

      {error && (
        <p className="text-sm font-medium text-red-600">{error}</p>
      )}

      {!result && (
        <button
          type="button"
          onClick={() => void handleSubmit()}
          disabled={submitting}
          className="w-full rounded-xl bg-blue-700 px-6 py-4 font-semibold text-white transition hover:bg-blue-800 disabled:opacity-60"
        >
          {submitting ? "Marking your answers..." : "Submit Quiz"}
        </button>
      )}

      {result && allowRetake && (
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="w-full rounded-xl border border-gray-300 px-6 py-4 font-semibold text-gray-700 transition hover:bg-gray-50"
        >
          Try Again
        </button>
      )}
    </div>
  );
}
