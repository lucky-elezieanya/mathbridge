
"use client";

import { useState } from "react";

type QuizOption = {
  id: string;
  label: string;
  position: number;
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
}: {
  questions: QuizQuestion[];
  allowRetake?: boolean;
  showSolutions?: boolean;
  classLevelId?: string;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<SubmissionResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit() {
    if (submitting || result) return;

    if (Object.keys(answers).length === 0) {
      setError("Please select at least one answer.");
      return;
    }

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

      setResult(data as SubmissionResult);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-10 space-y-8">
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
              {question.prompt}
            </h2>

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
                    <button
                      key={option.id}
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

                      {option.label}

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

                <p className="mt-2 text-sm text-gray-700">
                  Correct answer:{" "}
                  {questionResult.correctOptionLabel}
                </p>

                {questionResult.explanation && (
                  <p className="mt-3 text-sm leading-6 text-gray-600">
                    <strong>Explanation:</strong>{" "}
                    {questionResult.explanation}
                  </p>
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
          onClick={handleSubmit}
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
