
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowLeft,
  ClipboardList,
  Clock3,
  Eye,
  FileEdit,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import Pagination from "@/components/admin/shared/Pagination";
import DeleteConfirmationModal from "./shared/DeleteConfirmationModal";

type AssessmentStatus = "draft" | "published" | "archived";

type AssessmentMode =
  | "topic_practice"
  | "timed_practice"
  | "full_exam";

type Assessment = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  isPublic: boolean;
  mode: AssessmentMode;
  selectionMode: "fixed" | "random";
  status: AssessmentStatus;
  durationSeconds: number | null;
  questionCount: number | null;
  maxAttempts: number | null;
  showSolutionsAfterSubmission: boolean;
  allowRetake: boolean;
  classLevelId: string;
  classLevelName: string | null;
  subjectId: string;
  subjectName: string | null;
  examBodyId: string | null;
  examBodyName: string | null;
  configuredQuestionCount: number;
  configuredTopicCount: number;
  createdAt: string;
  updatedAt: string;
};

type AssessmentResponse = {
  stats: {
    total: number;
    draft: number;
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
  filters: {
    classLevels: {
      id: string;
      name: string;
      sortOrder: number;
    }[];
    subjects: {
      id: string;
      name: string;
    }[];
  };
  assessments: Assessment[];
  message?: string;
};

const statusStyles: Record<AssessmentStatus, string> = {
  draft: "bg-amber-100 text-amber-800",
  published: "bg-emerald-100 text-emerald-800",
  archived: "bg-slate-100 text-slate-600",
};

const statusLabels: Record<AssessmentStatus, string> = {
  draft: "Draft",
  published: "Published",
  archived: "Archived",
};

const modeLabels: Record<AssessmentMode, string> = {
  topic_practice: "Topic Practice",
  timed_practice: "Timed Practice",
  full_exam: "Full Examination",
};

function formatDuration(seconds: number | null) {
  if (!seconds || seconds <= 0) return "Not timed";

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  if (hours && minutes) return `${hours}h ${minutes}m`;
  if (hours) return `${hours}h`;

  return `${minutes}m`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function AssessmentCardSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 space-y-3">
          <div className="h-5 w-2/5 rounded bg-slate-200" />
          <div className="h-3 w-3/5 rounded bg-slate-100" />
        </div>
        <div className="h-6 w-20 rounded-full bg-slate-100" />
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-12 rounded-lg bg-slate-100" />
        ))}
      </div>
    </div>
  );
}

export default function AssessmentsClient() {
  const [data, setData] = useState<AssessmentResponse | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [mode, setMode] = useState("");
  const [classLevelId, setClassLevelId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [assessmentToDelete, setAssessmentToDelete] =
  useState<Assessment | null>(null);

const [deletingAssessmentId, setDeletingAssessmentId] =
  useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAssessments = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
    });

      if (search.trim()) params.set("search", search.trim());
      if (status) params.set("status", status);
      if (mode) params.set("mode", mode);
      if (classLevelId) params.set("classLevelId", classLevelId);
      if (subjectId) params.set("subjectId", subjectId);

      const response = await fetch(
        `/api/admin/assessments?${params.toString()}`,
        { cache: "no-store" },
      );

      const result = (await response.json()) as AssessmentResponse;

      if (!response.ok) {
        throw new Error(result.message || "Unable to load assessments.");
      }

      setData(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading assessments.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, status, mode, classLevelId, subjectId]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      void loadAssessments();
    }, search ? 350 : 0);

    return () => clearTimeout(timeout);
  }, [loadAssessments, search]);

  const handleDeleteAssessment = async () => {
  if (!assessmentToDelete || deletingAssessmentId) return;

  const assessment = assessmentToDelete;

  setDeletingAssessmentId(assessment.id);
  setError("");

  try {
    const response = await fetch(
      `/api/admin/assessments/${assessment.id}`,
      {
        method: "DELETE",
      },
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.message || "Unable to delete assessment.",
      );
    }

    setAssessmentToDelete(null);

    // Move back one page if the deleted assessment was
    // the only item on the current page.
    if (data?.assessments.length === 1 && page > 1) {
      setPage((previous) => previous - 1);
    } else {
      await loadAssessments();
    }
  } catch (err) {
    setAssessmentToDelete(null);

    setError(
      err instanceof Error
        ? err.message
        : "Unable to delete assessment.",
    );
  } finally {
    setDeletingAssessmentId(null);
  }
};

  const resetFilters = () => {
    setSearch("");
    setStatus("");
    setMode("");
    setClassLevelId("");
    setSubjectId("");
    setPage(1);
  };

  const hasFilters =
    Boolean(search || status || mode || classLevelId || subjectId);

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <Link
          href="/admin"
          className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-slate-900"
        >
          <ArrowLeft size={16} />
          Admin dashboard
        </Link>

        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-indigo-600">
              <ClipboardList size={17} />
              Assessment management
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Assessments
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-500">
              Create, configure and manage practice assessments and full examinations.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void loadAssessments()}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>

            <Link
              href="/admin/assessments/new"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              <Plus size={17} />
              Create assessment
            </Link>
          </div>
        </div>

        <section className="mb-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            {
              label: "Total assessments",
              value: data?.stats.total ?? 0,
              icon: ClipboardList,
              color: "text-indigo-600 bg-indigo-50",
            },
            {
              label: "Published",
              value: data?.stats.published ?? 0,
              icon: Eye,
              color: "text-emerald-600 bg-emerald-50",
            },
            {
              label: "Drafts",
              value: data?.stats.draft ?? 0,
              icon: FileEdit,
              color: "text-amber-600 bg-amber-50",
            },
            {
              label: "Archived",
              value: data?.stats.archived ?? 0,
              icon: Archive,
              color: "text-slate-600 bg-slate-100",
            },
          ].map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.label}
                className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-medium text-slate-500 sm:text-sm">
                    {stat.label}
                  </p>
                  <span className={`rounded-lg p-2 ${stat.color}`}>
                    <Icon size={17} />
                  </span>
                </div>
                <p className="mt-3 text-2xl font-bold text-slate-900">
                  {data?.stats[stat.label === "Total assessments"
                    ? "total"
                    : stat.label.toLowerCase() as "draft" | "published" | "archived"] ?? 0}
                </p>
              </div>
            );
          })}
        </section>

        <section className="mb-6 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="mb-4">
            <h2 className="font-semibold text-slate-900">
              Find assessments
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Search and narrow the list using the available filters.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search title or slug..."
                className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="">All statuses</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>

            <select
              value={mode}
              onChange={(event) => {
                setMode(event.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="">All assessment types</option>
              <option value="topic_practice">Topic practice</option>
              <option value="timed_practice">Timed practice</option>
              <option value="full_exam">Full examination</option>
            </select>

            <select
              value={classLevelId}
              onChange={(event) => {
                setClassLevelId(event.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="">All class levels</option>
              {data?.filters.classLevels.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>

            <select
              value={subjectId}
              onChange={(event) => {
                setSubjectId(event.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-indigo-500 sm:col-span-2 lg:col-span-1"
            >
              <option value="">All subjects</option>
              {data?.filters.subjects.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-3 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
            >
              Clear all filters
            </button>
          )}
        </section>

        <section>
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-900">
                Assessment library
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {data
                  ? `${data.pagination.total} assessment${data.pagination.total === 1 ? "" : "s"} found`
                  : "Loading assessment records"}
              </p>
            </div>
          </div>

          {error && (
            <div className="mb-4 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-red-700">{error}</p>
              <button
                type="button"
                onClick={() => void loadAssessments()}
                className="text-sm font-semibold text-red-700 hover:text-red-900"
              >
                Try again
              </button>
            </div>
          )}

          {loading && !data ? (
            <div className="space-y-3" aria-busy="true">
              {Array.from({ length: 4 }).map((_, index) => (
                <AssessmentCardSkeleton key={index} />
              ))}
            </div>
          ) : data && data.assessments.length > 0 ? (
            <div className="space-y-3">
              {data.assessments.map((assessment) => (
                <article
                  key={assessment.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-indigo-200 sm:p-5"
                >
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                    <div className="min-w-0 flex-1">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[assessment.status]}`}
                        >
                          {statusLabels[assessment.status]}
                        </span>

                        <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
                          {modeLabels[assessment.mode]}
                        </span>

                        {assessment.isPublic && (
                          <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-700">
                            Public
                          </span>
                        )}
                      </div>

                      <h3 className="break-words text-base font-bold text-slate-900 sm:text-lg">
                        {assessment.title}
                      </h3>

                      {assessment.description && (
                        <p className="mt-1 line-clamp-2 text-sm text-slate-500">
                          {assessment.description}
                        </p>
                      )}

                      <p className="mt-2 text-xs text-slate-500">
                        {assessment.classLevelName ?? "No class"}{" "}
                        <span className="mx-1">·</span>
                        {assessment.subjectName ?? "No subject"}
                        {assessment.examBodyName && (
                          <>
                            <span className="mx-1">·</span>
                            {assessment.examBodyName}
                          </>
                        )}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Link
                        href={`/admin/assessments/${assessment.id}/edit`}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        <FileEdit size={15} />
                        Manage
                      </Link>

                      <button
                        type="button"
                        onClick={() => setAssessmentToDelete(assessment)}
                        className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                      >
                        <Trash2 size={15} />
                        Delete
                      </button>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
                    <div>
                      <p className="text-xs text-slate-400">Questions</p>
                      <p className="mt-1 text-sm font-semibold text-slate-800">
                        {assessment.configuredQuestionCount}
                        {assessment.questionCount
                          ? ` / ${assessment.questionCount}`
                          : ""}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-400">Topics</p>
                      <p className="mt-1 text-sm font-semibold text-slate-800">
                        {assessment.configuredTopicCount}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-400">Duration</p>
                      <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                        <Clock3 size={14} className="text-slate-400" />
                        {formatDuration(assessment.durationSeconds)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-400">Created</p>
                      <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                        <Users size={14} className="text-slate-400" />
                        {formatDate(assessment.createdAt)}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : !loading && !error ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                <ClipboardList size={23} />
              </span>
              <h3 className="mt-4 font-semibold text-slate-900">
                No assessments found
              </h3>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
                {hasFilters
                  ? "Try changing your search or filters to find an assessment."
                  : "You haven't created any assessments yet. Create your first assessment to get started."}
              </p>
              {hasFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 text-sm font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  Clear filters
                </button>
              ) : (
                <Link
                  href="/admin/assessments/new"
                  className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  <Plus size={16} />
                  Create assessment
                </Link>
              )}
            </div>
          ) : null}

        {data && (
          <Pagination
            page={data.pagination.page}
            pageSize={data.pagination.pageSize}
            total={data.pagination.total}
            totalPages={data.pagination.totalPages}
            hasNextPage={data.pagination.hasNextPage}
            hasPreviousPage={data.pagination.hasPreviousPage}
            loading={loading}
            itemLabel="assessments"
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        )}
        </section>
      </div>
      <DeleteConfirmationModal
        isOpen={assessmentToDelete !== null}
        title="Delete assessment?"
        description="Are you sure you want to permanently delete this assessment? Its configuration and question/topic associations will be removed."
        itemName={assessmentToDelete?.title}
        itemDetails={
          assessmentToDelete
            ? `${assessmentToDelete.classLevelName ?? "No class"} · ${assessmentToDelete.subjectName ?? "No subject"}`
            : undefined
        }
        warningMessage="Learner attempts and results are protected. Assessments that learners have already attempted cannot be deleted; archive them instead."
        confirmLabel="Delete assessment"
        isDeleting={deletingAssessmentId !== null}
        onConfirm={() => void handleDeleteAssessment()}
        onClose={() => {
          if (!deletingAssessmentId) {
            setAssessmentToDelete(null);
          }
        }}
      />
    </main>
  );
}
