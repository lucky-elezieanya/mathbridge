
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  Clock3,
  RefreshCw,
} from "lucide-react";

type AttemptHistoryItem = {
  id: string;
  assessmentId: string;
  assessmentTitle: string;
  assessmentMode: string | null;
  status: "in_progress" | "submitted" | "expired" | "abandoned";
  startedAt: string;
  submittedAt: string | null;
  totalMarks: number | null;
  score: number | null;
  percentage: number | null;
  timeSpentSeconds: number | null;
  resultUrl: string;
};

type HistoryResponse = {
  history: AttemptHistoryItem[];
  pagination: {
    page: number;
    pageSize: number;
    hasMore: boolean;
  };
};

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatDuration(seconds: number | null) {
  if (seconds === null) return "—";

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  if (minutes === 0) return `${remainingSeconds}s`;

  return remainingSeconds > 0
    ? `${minutes}m ${remainingSeconds}s`
    : `${minutes}m`;
}

function statusLabel(status: AttemptHistoryItem["status"]) {
  const labels = {
    in_progress: "In progress",
    submitted: "Submitted",
    expired: "Expired",
    abandoned: "Abandoned",
  };

  return labels[status];
}

function statusClasses(status: AttemptHistoryItem["status"]) {
  const classes = {
    in_progress: "bg-blue-50 text-blue-700",
    submitted: "bg-emerald-50 text-emerald-700",
    expired: "bg-amber-50 text-amber-700",
    abandoned: "bg-gray-100 text-gray-600",
  };

  return classes[status];
}

export default function AttemptHistoryClient() {
  const [history, setHistory] = useState<AttemptHistoryItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadHistory = useCallback(async (pageNumber: number) => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/learner/attempts?page=${pageNumber}&pageSize=10`,
        { cache: "no-store" },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ?? "Unable to load assessment history.",
        );
      }

      const result = data as HistoryResponse;

      setHistory(result.history);
      setHasMore(result.pagination.hasMore);
      setPage(result.pagination.page);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load assessment history.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const fetchHistory = async () => {
      await loadHistory(1);
    };

    fetchHistory();
  }, [loadHistory]);

  const completedCount = history.filter(
    (attempt) =>
      attempt.status === "submitted" ||
      attempt.status === "expired",
  ).length;

  const inProgressCount = history.filter(
    (attempt) => attempt.status === "in_progress",
  ).length;

  const averageScore = (() => {
    const scoredAttempts = history.filter(
      (attempt) =>
        attempt.percentage !== null &&
        (attempt.status === "submitted" ||
          attempt.status === "expired"),
    );

    if (scoredAttempts.length === 0) return null;

    return (
      scoredAttempts.reduce(
        (total, attempt) => total + (attempt.percentage ?? 0),
        0,
      ) / scoredAttempts.length
    );
  })();

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/learner"
            className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-gray-500 transition hover:text-blue-700"
          >
            <ArrowLeft size={16} />
            Back to dashboard
          </Link>

          <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
            Assessment History
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Review your previous assessments, scores, and progress.
          </p>
        </div>

        <Link
          href="/learner/assessments"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-800"
        >
          <BookOpen size={17} />
          Browse assessments
        </Link>
      </div>

      {error && (
        <div className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-red-700">{error}</p>

          <button
            type="button"
            onClick={() => void loadHistory(page)}
            className="inline-flex items-center gap-2 text-sm font-semibold text-red-700 hover:text-red-900"
          >
            <RefreshCw size={15} />
            Retry
          </button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-500">
              Completed on this page
            </p>
            <Award className="text-emerald-600" size={20} />
          </div>
          <p className="mt-3 text-3xl font-bold text-gray-900">
            {completedCount}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-500">
              In progress
            </p>
            <Clock3 className="text-blue-600" size={20} />
          </div>
          <p className="mt-3 text-3xl font-bold text-gray-900">
            {inProgressCount}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-500">
              Average score
            </p>
            <Award className="text-amber-600" size={20} />
          </div>
          <p className="mt-3 text-3xl font-bold text-gray-900">
            {averageScore === null
              ? "—"
              : `${averageScore.toFixed(1)}%`}
          </p>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <div>
            <h2 className="font-semibold text-gray-900">
              Your attempts
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Latest attempts appear first.
            </p>
          </div>

          <CalendarDays className="text-gray-400" size={20} />
        </div>

        {loading ? (
          <div className="space-y-5 p-6">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="animate-pulse space-y-3"
              >
                <div className="h-5 w-48 rounded bg-gray-200" />
                <div className="h-4 w-32 rounded bg-gray-100" />
              </div>
            ))}
          </div>
        ) : history.length === 0 && !error ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
              <BookOpen size={25} />
            </div>

            <h3 className="mt-5 text-lg font-semibold text-gray-900">
              No assessment attempts yet
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
              Once you start an assessment, your attempts and results
              will appear here.
            </p>

            <Link
              href="/learner/assessments"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Explore assessments
              <ArrowRight size={16} />
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {history.map((attempt) => (
              <div
                key={attempt.id}
                className="flex flex-col gap-4 p-5 transition hover:bg-gray-50 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-semibold text-gray-900">
                    {attempt.assessmentTitle}
                  </h3>

                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray-500">
                    <span>
                      {formatDate(attempt.startedAt)}
                    </span>

                    {attempt.assessmentMode && (
                      <span className="capitalize">
                        {attempt.assessmentMode.replaceAll("_", " ")}
                      </span>
                    )}

                    {attempt.timeSpentSeconds !== null && (
                      <span>
                        {formatDuration(attempt.timeSpentSeconds)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusClasses(attempt.status)}`}
                  >
                    {statusLabel(attempt.status)}
                  </span>

                  {attempt.percentage !== null ? (
                    <span className="min-w-16 text-right text-sm font-bold text-gray-900">
                      {attempt.percentage.toFixed(1)}%
                    </span>
                  ) : (
                    <span className="min-w-16 text-right text-sm text-gray-400">
                      —
                    </span>
                  )}

                  {attempt.status === "in_progress" ? (
                    <Link
                      href={`/learner/attempts/${attempt.id}`}
                      className="inline-flex items-center gap-2 rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-50"
                    >
                      Continue
                      <ArrowRight size={14} />
                    </Link>
                  ) : attempt.status === "submitted" ||
                    attempt.status === "expired" ? (
                    <Link
                      href={attempt.resultUrl}
                      className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-100"
                    >
                      View result
                      <ArrowRight size={14} />
                    </Link>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && history.length > 0 && (
          <div className="flex items-center justify-between border-t border-gray-100 px-5 py-4">
            <p className="text-xs text-gray-500">
              Page {page}
            </p>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => void loadHistory(page - 1)}
                className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowLeft size={14} />
                Previous
              </button>

              <button
                type="button"
                disabled={!hasMore || loading}
                onClick={() => void loadHistory(page + 1)}
                className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
