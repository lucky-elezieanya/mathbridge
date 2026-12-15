"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Search,
  RefreshCw,
  BookOpen,
  FileEdit,
  Eye,
  Archive,
  Plus,
  Loader2,
  ArrowLeft,
} from "lucide-react";

type QuestionStatus = "draft" | "review" | "published" | "archived";
type Difficulty = "beginner" | "intermediate" | "advanced";

interface Question {
  id: string;
  prompt: string;
  explanation: string | null;
  difficulty: Difficulty;
  status: QuestionStatus;
  marks: number;
  topicId: string;
  topicName: string;
  optionCount: number;
  correctOptionCount: number;
  createdAt: string;
}

interface Topic {
  id: string;
  name: string;
  sortOrder: number;
}

interface QuestionResponse {
  stats: {
    total: number;
    draft: number;
    review: number;
    published: number;
    archived: number;
  };
  topics: Topic[];
  questions: Question[];
  message?: string;
}

const statusStyles: Record<QuestionStatus, string> = {
  draft: "bg-slate-100 text-slate-700",
  review: "bg-amber-100 text-amber-800",
  published: "bg-emerald-100 text-emerald-800",
  archived: "bg-red-100 text-red-700",
};

const difficultyStyles: Record<Difficulty, string> = {
  beginner: "bg-green-50 text-green-700",
  intermediate: "bg-blue-50 text-blue-700",
  advanced: "bg-purple-50 text-purple-700",
};

export default function QuestionsClient() {
  const [data, setData] = useState<QuestionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [topicId, setTopicId] = useState("");

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (search.trim()) params.set("search", search.trim());
      if (status) params.set("status", status);
      if (difficulty) params.set("difficulty", difficulty);
      if (topicId) params.set("topicId", topicId);

      const response = await fetch(
        `/api/admin/questions?${params.toString()}`,
        { cache: "no-store" },
      );

      const result: QuestionResponse = await response.json();

      if (!response.ok) {
        throw new Error(result.message ?? "Unable to load questions.");
      }

      setData(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong.",
      );
    } finally {
      setLoading(false);
    }
  }, [search, status, difficulty, topicId]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      void loadQuestions();
    }, search ? 350 : 0);

    return () => clearTimeout(timeout);
  }, [loadQuestions, search]);

  const statCards = [
    {
      label: "Total questions",
      value: data?.stats.total ?? 0,
      icon: BookOpen,
      color: "text-blue-600 bg-blue-50",
    },
    {
      label: "Draft",
      value: data?.stats.draft ?? 0,
      icon: FileEdit,
      color: "text-slate-600 bg-slate-100",
    },
    {
      label: "Under review",
      value: data?.stats.review ?? 0,
      icon: Eye,
      color: "text-amber-600 bg-amber-50",
    },
    {
      label: "Published",
      value: data?.stats.published ?? 0,
      icon: BookOpen,
      color: "text-emerald-600 bg-emerald-50",
    },
    {
      label: "Archived",
      value: data?.stats.archived ?? 0,
      icon: Archive,
      color: "text-red-600 bg-red-50",
    },
  ];

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5">
          <div>
            <Link
              href="/admin"
              className="mb-3 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
            >
              <ArrowLeft size={16} />
              Admin dashboard
            </Link>

            <h1 className="text-2xl font-bold text-slate-900">
              Question Bank
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Manage, review and publish your mathematics questions.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadQuestions()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-8">
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {statCards.map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.label}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">{stat.label}</p>
                  <div className={`rounded-lg p-2 ${stat.color}`}>
                    <Icon size={18} />
                  </div>
                </div>

                <p className="mt-3 text-3xl font-bold text-slate-900">
                  {stat.value.toLocaleString()}
                </p>
              </div>
            );
          })}
        </div>

        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="font-semibold text-slate-900">
                  All questions
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Search and filter your question bank.
                </p>
              </div>

             <Link
              href="/admin/questions/new"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              <Plus size={17} />
              Add question
            </Link>
            </div>

            <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <div className="relative">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search questions or topics..."
                  className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
              >
                <option value="">All statuses</option>
                <option value="draft">Draft</option>
                <option value="review">Under review</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>

              <select
                value={difficulty}
                onChange={(event) => setDifficulty(event.target.value)}
                className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
              >
                <option value="">All difficulties</option>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>

              <select
                value={topicId}
                onChange={(event) => setTopicId(event.target.value)}
                className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
              >
                <option value="">All topics</option>

                {data?.topics.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-5">
            {error && (
              <div
                role="alert"
                className="mb-5 rounded-lg bg-red-50 p-4 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            {loading && !data ? (
              <div className="flex items-center justify-center gap-3 py-16 text-slate-500">
                <Loader2 size={22} className="animate-spin" />
                Loading question bank...
              </div>
            ) : !loading && data?.questions.length === 0 ? (
              <div className="py-16 text-center">
                <BookOpen
                  size={35}
                  className="mx-auto mb-3 text-slate-300"
                />
                <h3 className="font-semibold text-slate-800">
                  No questions found
                </h3>
                <p className="mt-2 text-sm text-slate-500">
                  Try changing your search or filters.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {data?.questions.map((question) => (
                  <article
                    key={question.id}
                    className="rounded-xl border border-slate-200 p-4 transition hover:border-blue-200"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="mb-3 flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                            {question.topicName}
                          </span>

                          <span
                            className={`rounded-md px-2.5 py-1 text-xs font-medium ${difficultyStyles[question.difficulty]}`}
                          >
                            {question.difficulty}
                          </span>

                          <span
                            className={`rounded-md px-2.5 py-1 text-xs font-medium ${statusStyles[question.status]}`}
                          >
                            {question.status}
                          </span>
                        </div>

                        <p className="line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-slate-800">
                          {question.prompt}
                        </p>

                        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
                          <span>{question.marks} mark(s)</span>
                          <span>{question.optionCount} options</span>
                          <span>
                            {question.correctOptionCount} correct answer(s)
                          </span>
                          <span>
                            {new Date(question.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0">
                        <span className="text-xs text-slate-400">
                          ID: {question.id.slice(0, 8)}
                        </span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {loading && data && (
              <p className="mt-4 text-center text-xs text-slate-400">
                Updating questions...
              </p>
            )}

            {data && (
              <p className="mt-5 border-t border-slate-100 pt-4 text-sm text-slate-500">
                Showing {data.questions.length} question(s)
              </p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
