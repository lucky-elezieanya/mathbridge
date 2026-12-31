
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import DeleteConfirmationModal from "@/components/admin/shared/DeleteConfirmationModal";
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
  Send,
  X,
  Trash2,
  CheckCircle2,
} from "lucide-react";
import RichContent from "../shared/RichContent";

type QuestionStatus = "draft" | "review" | "published" | "archived";
type Difficulty = "beginner" | "intermediate" | "advanced";
interface ClassLevel {
  id: string;
  name: string;
}

interface QuestionOption {
  id: string;
  label: string;
  position: number;
  isCorrect: boolean;
}

interface Question {
  id: string;
  prompt: string;
  explanation: string | null;
  difficulty: Difficulty;
  status: QuestionStatus;
  marks: number;
  topicId: string;
  topicName: string | null;
  optionCount: number;
  correctOptionCount: number;
  options: QuestionOption[];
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
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
  topics: Topic[];
  questions: Question[];
  message?: string;
  classLevels: ClassLevel[];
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

function getQuestionPreview(value: string, maxLength = 320): string {
  const plainText = value
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6])>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;|&#xA0;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCharCode(Number(code)),
    )
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) =>
      String.fromCharCode(parseInt(code, 16)),
    )
    .replace(/\s+/g, " ")
    .trim();

  if (plainText.length <= maxLength) return plainText;

  return `${plainText.slice(0, maxLength).trimEnd()}…`;
}

type DeleteTarget =
  | { kind: "single"; question: Question }
  | { kind: "selected"; questionIds: string[] }
  | { kind: "all" };

export default function QuestionsClient() {
  const [data, setData] = useState<QuestionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [topicId, setTopicId] = useState("");
  const [classLevelId, setClassLevelId] = useState("");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [selectedStatuses, setSelectedStatuses] = useState<
  Record<string, QuestionStatus>
>({});

const loadQuestions = useCallback(async () => {
  setLoading(true);
  setError("");

  try {
    const params = new URLSearchParams();

    if (search.trim()) params.set("search", search.trim());
    if (status) params.set("status", status);
    if (difficulty) params.set("difficulty", difficulty);
    if (topicId) params.set("topicId", topicId);
    if (classLevelId) params.set("classLevelId", classLevelId);

    params.set("page", String(page));
    params.set("pageSize", String(pageSize));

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
}, [search, status, difficulty, classLevelId, topicId, page, pageSize]);


const toggleQuestion = (id: string) => {
  const question = data?.questions.find((item) => item.id === id);

  setSelectedIds((current) =>
    current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id],
  );

  if (question) {
    setSelectedStatuses((current) => ({
      ...current,
      [id]: question.status,
    }));
  }
};

  const toggleAllVisible = () => {
    const visibleIds = data?.questions.map((question) => question.id) ?? [];

    setSelectedIds((current) =>
      visibleIds.length > 0 &&
      visibleIds.every((id) => current.includes(id))
        ? current.filter((id) => !visibleIds.includes(id))
        : [...new Set([...current, ...visibleIds])],
    );
  };

  const changePageSize = (value: number) => {
  setPageSize(value);
  setPage(1);
};

  const closeDeleteModal = () => {
    if (!isDeleting) setDeleteTarget(null);
  };

const deleteQuestionOrBank = async () => {
  if (!deleteTarget || isDeleting || loading || updatingStatus) return;

  const target = deleteTarget;

  setIsDeleting(true);
  setError("");
  setActionMessage("");

  try {
    const isSingle = target.kind === "single";

    const response = await fetch(
      isSingle
        ? `/api/admin/questions/${target.question.id}`
        : "/api/admin/questions",
      {
        method: "DELETE",
        ...(!isSingle
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(
                target.kind === "all"
                  ? { all: true }
                  : { questionIds: target.questionIds },
              ),
            }
          : {}),
      },
    );

    const result: {
      message?: string;
      deletedCount?: number;
      protectedCount?: number;
      deleted?: boolean;
    } = await response.json();

    if (!response.ok) {
      throw new Error(result.message ?? "Unable to delete question(s).");
    }

    setDeleteTarget(null);
    setSelectedIds([]);
    setSelectedStatuses({});

    const deletedCount =
      result.deletedCount ??
      (result.deleted
        ? 1
        : target.kind === "single"
          ? 1
          : 0);

    const protectedCount = result.protectedCount ?? 0;

    if (target.kind === "single") {
      setActionMessage(result.message ?? "Question deleted successfully.");
    } else {
      const actionLabel =
        target.kind === "selected" ? "selected question(s)" : "question(s)";

      setActionMessage(
        `${deletedCount.toLocaleString()} ${actionLabel} deleted successfully.${
          protectedCount > 0
            ? ` ${protectedCount.toLocaleString()} question(s) were preserved because they are linked to assessments or learner attempts.`
            : ""
        }`,
      );
    }

    if (
      target.kind === "single" &&
      data?.questions.length === 1 &&
      page > 1
    ) {
      setPage((current) => Math.max(1, current - 1));
    } else {
      await loadQuestions();
    }
  } catch (err) {
    setError(
      err instanceof Error ? err.message : "Unable to delete question(s).",
    );
  } finally {
    setIsDeleting(false);
  }
};

  const updateQuestionStatus = async (
    targetStatus: QuestionStatus,
    ids: string[],
    allEligible = false,
  ) => {
    if (updatingStatus || loading) return;

    const actionLabel =
      targetStatus === "published"
        ? "publish"
        : targetStatus === "archived"
          ? "archive"
          : targetStatus === "review"
            ? "send to review"
            : "move to draft";

const confirmation = allEligible
  ? "Publish all eligible draft and review questions? Invalid questions will be skipped."
  : targetStatus === "draft"
    ? `Unpublish ${ids.length} published question(s) and move them back to draft?`
    : `Are you sure you want to ${actionLabel} ${ids.length} question(s)?`;

    if (!window.confirm(confirmation)) return;

    setUpdatingStatus(true);
    setActionMessage("");
    setError("");

    try {
      const response = await fetch("/api/admin/questions/status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          allEligible
            ? { status: targetStatus, allEligible: true }
            : { status: targetStatus, questionIds: ids },
        ),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message ?? "Unable to update question status.",
        );
      }

      setSelectedIds([]);
      setSelectedStatuses({});

      const failedCount = result.failedCount ?? 0;
      const updatedCount = result.updatedCount ?? 0;

      setActionMessage(
        `${updatedCount} question(s) updated successfully.${
          failedCount > 0
            ? ` ${failedCount} question(s) failed validation.`
            : ""
        }`,
      );

      await loadQuestions();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update question status.",
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  useEffect(() => {
    const timeout = setTimeout(() => {
      void loadQuestions();
    }, search ? 350 : 0);

    return () => clearTimeout(timeout);
  }, [loadQuestions, search]);

useEffect(() => {
  const updateSelectedStatuses = async () => {

  if (!data) return;

  setSelectedStatuses((current) => ({
    ...current,
    ...Object.fromEntries(
      data.questions.map((question) => [
        question.id,
        question.status,
      ]),
    ),
  }));
}
updateSelectedStatuses()
}, [data]);

useEffect(() => {
  const updateSelectedIds = async () => {
  setSelectedIds([]); 
  setActionMessage(""); 
  setSelectedStatuses({});
  }
  updateSelectedIds()
}, [search, status, difficulty, topicId, classLevelId]);

  const allVisibleSelected =
    (data?.questions.length ?? 0) > 0 &&
    (data?.questions.every((question) =>
      selectedIds.includes(question.id),
    ) ?? false);


const selectedPublishedIds = selectedIds.filter(
  (id) => selectedStatuses[id] === "published",
);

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
            disabled={loading || updatingStatus}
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
              {/* Statistics */}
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
                {/* Search and filters */}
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

                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/admin/questions/import"
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-100"
                  >
                    <FileEdit size={17} />
                    Import JSON
                  </Link>

                  <Link
                    href="/admin/questions/new"
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                  >
                    <Plus size={17} />
                    Add question
                  </Link>
                </div>
                </div>
                  {/* filter grid */}
                <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
                  <div className="relative">
                    <Search
                      size={18}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />

                    <input
                      type="search"
                      value={search}
                      onChange={(event) => {
                        setSearch(event.target.value);
                        setPage(1);
                      }}
                      placeholder="Search questions or topics..."
                      className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500"
                    />
                  </div>

                  <select
                    value={status}
                    onChange={(event) => {
                      setStatus(event.target.value);
                      setPage(1);
                    }}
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
                    onChange={(event) => {
                      setDifficulty(event.target.value);
                      setPage(1);
                    }}
                    className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                  >
                    <option value="">All difficulties</option>
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>

                  <select
                    value={classLevelId}
                    onChange={(event) => {
                      setClassLevelId(event.target.value);
                      setTopicId("");
                      setPage(1);
                    }}
                    className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                  >
                    <option value="">All class levels</option>

                    {data?.classLevels.map((classLevel) => (
                      <option key={classLevel.id} value={classLevel.id}>
                        {classLevel.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={topicId}
                    onChange={(event) => {
                      setTopicId(event.target.value);
                      setPage(1);
                    }}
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

                {/* Sticky bulk-action toolbar */}
                {data && (
                  <div className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-5 py-4 shadow-md backdrop-blur-md">
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            Question management
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {selectedIds.length.toLocaleString()} question(s)
                            selected
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={toggleAllVisible}
                            disabled={
                              loading ||
                              updatingStatus ||
                              data.questions.length === 0
                            }
                            className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 disabled:opacity-40"
                          >
                            {allVisibleSelected
                              ? "Deselect visible"
                              : "Select visible"}
                          </button>

                          {selectedIds.length > 0 && (
                            <button
                              type="button"
                            onClick={() => {
                                setSelectedIds([]);
                                setSelectedStatuses({});
                              }}
                              disabled={updatingStatus}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                            >
                              <X size={14} />
                              Clear selection
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={
                            selectedIds.length === 0 || updatingStatus || loading
                          }
                          onClick={() =>
                            void updateQuestionStatus("review", selectedIds)
                          }
                          className="rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs font-semibold text-amber-700 transition hover:bg-amber-50 disabled:opacity-40"
                        >
                          Send to review
                        </button>

                        <button
                          type="button"
                          disabled={
                            selectedIds.length === 0 || updatingStatus || loading
                          }
                          onClick={() =>
                            void updateQuestionStatus("published", selectedIds)
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-40"
                        >
                          <Send size={14} />
                          Publish selected ({selectedIds.length})
                        </button>
                        <button
                            type="button"
                            disabled={
                              selectedPublishedIds.length === 0 ||
                              updatingStatus ||
                              loading
                            }
                            onClick={() =>
                              void updateQuestionStatus(
                                "draft",
                                selectedPublishedIds,
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-xs font-semibold text-orange-700 transition hover:bg-orange-100 disabled:opacity-40"
                          >
                            <Eye size={14} />
                            Unpublish selected
                            {selectedPublishedIds.length > 0 && (
                              <span>
                                ({selectedPublishedIds.length})
                              </span>
                            )}
                          </button>

                        <button
                          type="button"
                          disabled={
                            selectedIds.length === 0 || updatingStatus || loading
                          }
                          onClick={() =>
                            void updateQuestionStatus("archived", selectedIds)
                          }
                          className="rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-40"
                        >
                          Archive selected
                        </button>

                        <button
                          type="button"
                          disabled={updatingStatus || isDeleting || loading || !data.stats.total}
                          onClick={() => setDeleteTarget({ kind: "all" })}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Trash2 size={14} />
                          Delete all questions
                        </button>
                        <button
  type="button"
  disabled={
    selectedIds.length === 0 ||
    updatingStatus ||
    isDeleting ||
    loading
  }
  onClick={() =>
    setDeleteTarget({
      kind: "selected",
      questionIds: [...selectedIds],
    })
  }
  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
>
  <Trash2 size={14} />
  Delete selected ({selectedIds.length})
</button>

                        <button
                          type="button"
                          disabled={updatingStatus || loading}
                          onClick={() =>
                            void updateQuestionStatus("published", [], true)
                          }
                          className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-40"
                        >
                          Publish all eligible
                        </button>
                      </div>
                    </div>

                    {updatingStatus && (
                      <p className="mt-3 flex items-center gap-2 text-xs text-blue-600">
                        <Loader2 size={14} className="animate-spin" />
                        Updating question statuses. Please wait...
                      </p>
                    )}

                    {actionMessage && (
                      <div
                        role="status"
                        className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700"
                      >
                        {actionMessage}
                      </div>
                    )}
                  </div>
                )}

                {/* Question list */}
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
                            <div className="flex min-w-0 flex-1 items-start gap-3">
                              <input
                                type="checkbox"
                                checked={selectedIds.includes(question.id)}
                                onChange={() => toggleQuestion(question.id)}
                                disabled={updatingStatus || loading}
                                aria-label={`Select question ${question.id}`}
                                className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:cursor-not-allowed"
                              />

                              <div className="min-w-0 flex-1">
                                <div className="mb-3 flex flex-wrap items-center gap-2">
                                  <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                                    {question.topicName ?? "Unassigned topic"}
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

                               <RichContent content={question.prompt} />

{/* Answer options */}
<div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
  {question.options
    .slice()
    .sort((a, b) => a.position - b.position)
    .map((option) => (
      <div
        key={option.id}
        className={`flex min-w-0 items-start gap-3 rounded-lg border p-3 ${
          option.isCorrect
            ? "border-emerald-300 bg-emerald-50"
            : "border-slate-200 bg-slate-50"
        }`}
      >
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
            option.isCorrect
              ? "bg-emerald-600 text-white"
              : "border border-slate-300 bg-white text-slate-600"
          }`}
        >
          {String.fromCharCode(64 + option.position)}
        </span>

        <div className="min-w-0 flex-1 pt-0.5">
          <RichContent content={option.label} />

          {option.isCorrect && (
            <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 size={14} />
              Correct answer
            </span>
          )}
        </div>
      </div>
    ))}
</div>

                                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
                                  <span>{question.marks} mark(s)</span>
                                  <span>{question.optionCount} options</span>
                                  <span>
                                    {question.correctOptionCount} correct answer(s)
                                  </span>
                                  <span>
                                    {new Date(
                                      question.createdAt,
                                    ).toLocaleDateString()}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex w-36 shrink-0 flex-col items-start gap-3 sm:items-end">
                              <span className="text-xs text-slate-400">
                                ID: {question.id.slice(0, 8)}
                              </span>

                              <Link
                                href={`/admin/questions/${question.id}/edit`}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 px-3 py-1.5 text-xs font-medium text-blue-700 transition hover:bg-blue-50"
                              >
                                <FileEdit className="h-3.5 w-3.5" />
                                Edit question
                              </Link>

                              {question.status !== "published" &&
                                question.status !== "archived" && (
                                  <button
                                    type="button"
                                    disabled={updatingStatus || loading}
                                    onClick={() =>
                                      void updateQuestionStatus("published", [
                                        question.id,
                                      ])
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-700 disabled:opacity-50"
                                  >
                                    <Send size={14} />
                                    Publish
                                  </button>
                                )}

                              {question.status === "archived" && (
                                <button
                                  type="button"
                                  disabled={updatingStatus || loading}
                                  onClick={() =>
                                    void updateQuestionStatus("draft", [
                                      question.id,
                                    ])
                                  }
                                  className="rounded-lg border border-blue-200 px-3 py-1.5 text-xs font-medium text-blue-700 transition hover:bg-blue-50 disabled:opacity-50"
                                >
                                  Restore to draft
                                </button>
                              )}

                              {question.status !== "archived" && (
                                <button
                                  type="button"
                                  disabled={updatingStatus || isDeleting || loading}
                                  onClick={() =>
                                    void updateQuestionStatus("archived", [
                                      question.id,
                                    ])
                                  }
                                  className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                                >
                                  Archive
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={updatingStatus || isDeleting || loading}
                                onClick={() =>
                                  setDeleteTarget({ kind: "single", question })
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <Trash2 size={14} />
                                Delete
                              </button>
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
                      <div className="mt-6 flex flex-col gap-4 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="text-sm text-slate-600">
                          Showing{" "}
                          <span className="font-semibold text-slate-900">
                            {data.pagination.total === 0
                              ? 0
                              : (page - 1) * pageSize + 1}
                          </span>
                          {"–"}
                          <span className="font-semibold text-slate-900">
                            {Math.min(page * pageSize, data.pagination.total)}
                          </span>
                          {" of "}
                          <span className="font-semibold text-slate-900">
                            {data.pagination.total.toLocaleString()}
                          </span>
                          {" matching questions"}
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <div className="flex items-center gap-2">
                            <label
                              htmlFor="question-page-size"
                              className="text-xs font-medium text-slate-500"
                            >
                              Per page
                            </label>

                            <select
                              id="question-page-size"
                              value={pageSize}
                              onChange={(event) =>
                                changePageSize(Number(event.target.value))
                              }
                              disabled={loading || updatingStatus}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm outline-none focus:border-blue-500 disabled:opacity-50"
                            >
                              {[10, 20, 50, 100].map((size) => (
                                <option key={size} value={size}>
                                  {size}
                                </option>
                              ))}
                    </select>
                  </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={
                  loading ||
                  updatingStatus ||
                  !data.pagination.hasPreviousPage
                }
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>

              <span className="min-w-24 text-center text-sm font-medium text-slate-700">
                Page {data.pagination.page} of{" "}
                {Math.max(1, data.pagination.totalPages)}
              </span>

              <button
                type="button"
                onClick={() => setPage((current) => current + 1)}
                disabled={
                  loading ||
                  updatingStatus ||
                  !data.pagination.hasNextPage
                }
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
                  )}
                </div>
                </section>
            </div>

     <DeleteConfirmationModal
  isOpen={deleteTarget !== null}
  title={
    deleteTarget?.kind === "all"
      ? "Delete all eligible questions?"
      : deleteTarget?.kind === "selected"
        ? "Delete selected questions?"
        : "Delete this question?"
  }
  description={
    deleteTarget?.kind === "all"
      ? "This permanently deletes every eligible question in the question bank. This action is not limited by the current search, filters, or page."
      : deleteTarget?.kind === "selected"
        ? "This permanently deletes only the questions you selected. Questions not selected will remain in the question bank."
        : "This permanently deletes the selected question and its answer options and curriculum links."
  }
  itemName={
    deleteTarget?.kind === "single"
      ? getQuestionPreview(deleteTarget.question.prompt, 180)
      : deleteTarget?.kind === "selected"
        ? `${deleteTarget.questionIds.length.toLocaleString()} selected question(s)`
        : deleteTarget?.kind === "all"
          ? `${data?.stats.total.toLocaleString() ?? "All"} questions in the question bank`
          : undefined
  }
  itemDetails={
    deleteTarget?.kind === "single"
      ? `${deleteTarget.question.topicName} · ${deleteTarget.question.status} · ${deleteTarget.question.id}`
      : deleteTarget?.kind === "selected"
        ? "Only the selected question IDs will be submitted for deletion."
        : deleteTarget?.kind === "all"
          ? "Questions with assessment or learner-attempt history will be preserved."
          : undefined
  }
  warningMessage={
    deleteTarget?.kind === "all"
      ? "This action cannot be undone. Questions referenced by assessments or learner attempts will be skipped to protect assessment records and historical results. Media files still referenced elsewhere will be preserved."
      : deleteTarget?.kind === "selected"
        ? "This action cannot be undone. Selected questions referenced by assessments or learner attempts will be skipped. Unselected questions will not be affected."
        : "Questions already used in an assessment or learner attempt cannot be deleted. Media files referenced by other questions or historical attempts will be preserved."
  }
  confirmLabel={
    deleteTarget?.kind === "all"
      ? "Delete all eligible"
      : deleteTarget?.kind === "selected"
        ? "Delete selected"
        : "Delete question"
  }
  isDeleting={isDeleting}
  onConfirm={() => void deleteQuestionOrBank()}
  onClose={closeDeleteModal}
/>

    </main>
  );
}
