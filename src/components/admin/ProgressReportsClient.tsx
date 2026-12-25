
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  Loader2,
  RefreshCw,
  Send,
  Users,
} from "lucide-react";

type PeriodType = "weekly" | "monthly";

type BatchStatus = "generated" | "partially_sent" | "sent";

type TeachingClass = {
  id: string;
  name: string;
  status: string;
};

type ReportBatch = {
  id: string;
  teachingClass: {
    id: string;
    name: string;
  };
  periodType: PeriodType;
  periodStart: string;
  periodEnd: string;
  version: number;
  status: BatchStatus;
  learnerCount: number;
  generatedReportCount: number;
  noActivityCount: number;
  generatedAt: string;
  createdAt: string;
};

type Pagination = {
  page: number;
  pageSize: number;
  hasMore: boolean;
  nextPage: number | null;
};

type ApiError = {
  message?: string;
};

const PAGE_SIZE = 20;

function getLagosDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatDateTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatPeriod(batch: ReportBatch) {
  const start = formatDate(batch.periodStart);

  // The reporting period's end is exclusive. Subtract one
  // millisecond to display the final included calendar date.
  const endDate = new Date(batch.periodEnd);
  endDate.setMilliseconds(endDate.getMilliseconds() - 1);

  const end = formatDate(endDate.toISOString());

  return `${start} – ${end}`;
}

function getStatusLabel(status: BatchStatus) {
  switch (status) {
    case "sent":
      return "All sent";
    case "partially_sent":
      return "Partially sent";
    default:
      return "Generated";
  }
}

function getStatusClasses(status: BatchStatus) {
  switch (status) {
    case "sent":
      return "bg-emerald-50 text-emerald-700 ring-emerald-600/20";
    case "partially_sent":
      return "bg-amber-50 text-amber-700 ring-amber-600/20";
    default:
      return "bg-slate-100 text-slate-700 ring-slate-500/20";
  }
}

function getErrorMessage(
  data: unknown,
  fallback: string,
): string {
  if (
    typeof data === "object" &&
    data !== null &&
    "message" in data &&
    typeof (data as ApiError).message === "string"
  ) {
    return (data as ApiError).message!;
  }

  return fallback;
}

export default function ProgressReportsClient() {
  const [teachingClasses, setTeachingClasses] = useState<
    TeachingClass[]
  >([]);

  const [classesLoading, setClassesLoading] = useState(true);
  const [classesError, setClassesError] = useState("");

  const [selectedClassId, setSelectedClassId] = useState("");
  const [periodType, setPeriodType] = useState<PeriodType>("weekly");
  const [reportDate, setReportDate] = useState(getLagosDate);

  const [generating, setGenerating] = useState(false);
  const [generationError, setGenerationError] = useState("");
  const [generationSuccess, setGenerationSuccess] = useState("");

  const [batches, setBatches] = useState<ReportBatch[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    pageSize: PAGE_SIZE,
    hasMore: false,
    nextPage: null,
  });

  const [batchClassFilter, setBatchClassFilter] = useState("");
  const [batchPeriodFilter, setBatchPeriodFilter] = useState("");
  const [batchStatusFilter, setBatchStatusFilter] = useState("");

  const [batchesLoading, setBatchesLoading] = useState(true);
  const [batchesError, setBatchesError] = useState("");

  // Load the teaching classes available for report generation
  // and for the batch-history class filter.
  const loadTeachingClasses = useCallback(
    async (signal?: AbortSignal) => {
      try {
        setClassesLoading(true);
        setClassesError("");

        const response = await fetch(
          "/api/admin/teaching-classes",
          {
            cache: "no-store",
            signal,
          },
        );

        const data: unknown = await response.json();

        if (!response.ok) {
          throw new Error(
            getErrorMessage(
              data,
              "Unable to retrieve teaching classes.",
            ),
          );
        }

        if (
          typeof data !== "object" ||
          data === null ||
          !("teachingClasses" in data) ||
          !Array.isArray(data.teachingClasses)
        ) {
          throw new Error(
            "The teaching classes response is invalid.",
          );
        }

        const loadedClasses = data.teachingClasses.filter(
          (item): item is TeachingClass =>
            typeof item === "object" &&
            item !== null &&
            "id" in item &&
            typeof item.id === "string" &&
            "name" in item &&
            typeof item.name === "string",
        );

        setTeachingClasses(loadedClasses);

        if (loadedClasses.length > 0) {
          setSelectedClassId((current) => {
            if (
              current &&
              loadedClasses.some((item) => item.id === current)
            ) {
              return current;
            }

            return loadedClasses[0].id;
          });
        } else {
          setSelectedClassId("");
        }
      } catch (error) {
        if (signal?.aborted) {
          return;
        }

        setClassesError(
          error instanceof Error
            ? error.message
            : "Unable to retrieve teaching classes.",
        );
      } finally {
        if (!signal?.aborted) {
          setClassesLoading(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    const controller = new AbortController();

    const fetchTeachingClasses = async () => {
      await loadTeachingClasses(controller.signal);
    };

    void fetchTeachingClasses();

    return () => controller.abort();
  }, [loadTeachingClasses]);

  // Load report batches using the active filters and pagination.
  const loadBatches = useCallback(
    async (signal?: AbortSignal) => {
      try {
        setBatchesLoading(true);
        setBatchesError("");

        const params = new URLSearchParams({
          page: String(pagination.page),
          pageSize: String(PAGE_SIZE),
        });

        if (batchClassFilter) {
          params.set("teachingClassId", batchClassFilter);
        }

        if (batchPeriodFilter) {
          params.set("periodType", batchPeriodFilter);
        }

        if (batchStatusFilter) {
          params.set("status", batchStatusFilter);
        }

        const response = await fetch(
          `/api/admin/progress-reports?${params.toString()}`,
          {
            cache: "no-store",
            signal,
          },
        );

        const data: unknown = await response.json();

        if (!response.ok) {
          throw new Error(
            getErrorMessage(
              data,
              "Unable to retrieve report batches.",
            ),
          );
        }

        if (
          typeof data !== "object" ||
          data === null ||
          !("batches" in data) ||
          !Array.isArray(data.batches) ||
          !("pagination" in data) ||
          typeof data.pagination !== "object" ||
          data.pagination === null
        ) {
          throw new Error(
            "The report batches response is invalid.",
          );
        }

        const responsePagination = data.pagination as Pagination;

        setBatches(data.batches as ReportBatch[]);
        setPagination((current) => ({
          ...current,
          ...responsePagination,
        }));
      } catch (error) {
        if (signal?.aborted) {
          return;
        }

        setBatchesError(
          error instanceof Error
            ? error.message
            : "Unable to retrieve report batches.",
        );
      } finally {
        if (!signal?.aborted) {
          setBatchesLoading(false);
        }
      }
    },
    [
      pagination.page,
      batchClassFilter,
      batchPeriodFilter,
      batchStatusFilter
    ],
  );

  useEffect(() => {
    const controller = new AbortController();

    const fetchBatches = async () => {
      await loadBatches(controller.signal);
    };

    void fetchBatches();

    return () => controller.abort();
  }, [loadBatches]);

  const handleRefresh = useCallback(async () => {
  await Promise.all([
    loadTeachingClasses(),
    loadBatches(),
  ]);
}, [loadTeachingClasses, loadBatches]);

  async function handleGenerateReports(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setGenerationError("");
    setGenerationSuccess("");

    if (!selectedClassId) {
      setGenerationError("Please select a teaching class.");
      return;
    }

    if (!reportDate) {
      setGenerationError("Please select a reporting date.");
      return;
    }

    setGenerating(true);

    try {
      const response = await fetch(
        "/api/admin/progress-reports/generate",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            teachingClassId: selectedClassId,
            periodType,
            date: reportDate,
          }),
        },
      );

      const data: unknown = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            "Unable to generate progress reports.",
          ),
        );
      }

      const result =
        typeof data === "object" &&
        data !== null &&
        "batch" in data &&
        typeof data.batch === "object" &&
        data.batch !== null
          ? (data.batch as {
              version?: number;
              learnerCount?: number;
              generatedReportCount?: number;
              noActivityCount?: number;
            })
          : null;

      setGenerationSuccess(
        `Reports generated successfully. ${
          result?.generatedReportCount ?? 0
        } reports created for ${
          result?.learnerCount ?? 0
        } learners, including ${
          result?.noActivityCount ?? 0
        } with no activity.`,
      );

      // Return to the first page so the newly generated batch
      // is visible at the top of the history.
      setPagination((current) => ({
        ...current,
        page: 1,
      }));

    } catch (error) {
      setGenerationError(
        error instanceof Error
          ? error.message
          : "Unable to generate progress reports.",
      );
    } finally {
      setGenerating(false);
    }
  }

  function changePage(nextPage: number) {
    setPagination((current) => ({
      ...current,
      page: nextPage,
    }));
  }

  function resetBatchFilters() {
    setBatchClassFilter("");
    setBatchPeriodFilter("");
    setBatchStatusFilter("");

    setPagination((current) => ({
      ...current,
      page: 1,
    }));
  }

  const hasBatchFilters =
    Boolean(batchClassFilter) ||
    Boolean(batchPeriodFilter) ||
    Boolean(batchStatusFilter);

  return (
    <div className="space-y-8">
      {/* Page heading */}
      <div>
        <Link
          href="/admin"
          className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-blue-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to dashboard
        </Link>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">
              Academic Operations
            </p>

            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Progress Reports
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              Generate learner performance reports, review PDF
              documents, and manage email delivery to learners.
            </p>
          </div>

          <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={batchesLoading || classesLoading}
          className="inline-flex items-center justify-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw
            className={`h-4 w-4 ${
              batchesLoading || classesLoading ? "animate-spin" : ""
            }`}
          />
          Refresh
        </button>
        </div>
      </div>

      {/* Generate reports */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-50 p-2.5 text-blue-700">
              <FileText className="h-5 w-5" />
            </div>

            <div>
              <h2 className="font-semibold text-slate-900">
                Generate Progress Reports
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Select a teaching class and reporting period.
              </p>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleGenerateReports}
          className="space-y-5 p-5 sm:p-6"
        >
          {classesError && (
            <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <p>{classesError}</p>
            </div>
          )}

          <div className="grid gap-5 md:grid-cols-3">
            <div>
              <label
                htmlFor="report-class"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Teaching class
              </label>

              <div className="relative">
                <select
                  id="report-class"
                  value={selectedClassId}
                  onChange={(event) =>
                    setSelectedClassId(event.target.value)
                  }
                  disabled={
                    classesLoading || teachingClasses.length === 0
                  }
                  className="w-full appearance-none rounded-lg border border-slate-300 bg-white px-3 py-3 pr-10 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-50"
                  required
                >
                  {classesLoading ? (
                    <option value="">Loading classes...</option>
                  ) : teachingClasses.length === 0 ? (
                    <option value="">No teaching classes found</option>
                  ) : (
                    teachingClasses.map((teachingClass) => (
                      <option
                        key={teachingClass.id}
                        value={teachingClass.id}
                      >
                        {teachingClass.name}
                      </option>
                    ))
                  )}
                </select>

                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </div>
            </div>

            <div>
              <label
                htmlFor="report-period"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Reporting period
              </label>

              <div className="relative">
                <select
                  id="report-period"
                  value={periodType}
                  onChange={(event) =>
                    setPeriodType(event.target.value as PeriodType)
                  }
                  className="w-full appearance-none rounded-lg border border-slate-300 bg-white px-3 py-3 pr-10 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>

                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </div>
            </div>

            <div>
              <label
                htmlFor="report-date"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Reporting date
              </label>

              <div className="relative">
                <input
                  id="report-date"
                  type="date"
                  value={reportDate}
                  onChange={(event) =>
                    setReportDate(event.target.value)
                  }
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-600 sm:flex-row sm:items-center">
            <CalendarDays className="h-5 w-5 shrink-0 text-slate-500" />

            <p>
              {periodType === "weekly"
                ? "The selected date determines the Monday–Sunday reporting week."
                : "The selected date determines the calendar month for reporting."}
              {" "}All reporting periods use the Africa/Lagos timezone.
            </p>
          </div>

          {generationError && (
            <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <p>{generationError}</p>
            </div>
          )}

          {generationSuccess && (
            <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <p>{generationSuccess}</p>
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-5 text-slate-500">
              A new batch version will be created. Existing reports
              remain unchanged.
            </p>

            <button
              type="submit"
              disabled={
                generating ||
                classesLoading ||
                teachingClasses.length === 0 ||
                !selectedClassId ||
                !reportDate
              }
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating reports...
                </>
              ) : (
                <>
                  <FileText className="h-4 w-4" />
                  Generate Reports
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Batch history */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-5 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-slate-900">
                Report Batch History
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Review generated reports and manage their delivery.
              </p>
            </div>

            <span className="inline-flex items-center gap-2 self-start rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">
              <Clock className="h-3.5 w-3.5" />
              Latest batches first
            </span>
          </div>
        </div>

        {/* Filters */}
        <div className="grid gap-4 border-b border-slate-200 bg-slate-50/70 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="filter-class"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              Teaching class
            </label>

            <select
              id="filter-class"
              value={batchClassFilter}
              onChange={(event) => {
                setBatchClassFilter(event.target.value);
                setPagination((current) => ({
                  ...current,
                  page: 1,
                }));
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">All classes</option>
              {teachingClasses.map((teachingClass) => (
                <option
                  key={teachingClass.id}
                  value={teachingClass.id}
                >
                  {teachingClass.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-period"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              Reporting period
            </label>

            <select
              id="filter-period"
              value={batchPeriodFilter}
              onChange={(event) => {
                setBatchPeriodFilter(event.target.value);
                setPagination((current) => ({
                  ...current,
                  page: 1,
                }));
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">All periods</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-status"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              Batch status
            </label>

            <select
              id="filter-status"
              value={batchStatusFilter}
              onChange={(event) => {
                setBatchStatusFilter(event.target.value);
                setPagination((current) => ({
                  ...current,
                  page: 1,
                }));
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">All statuses</option>
              <option value="generated">Generated</option>
              <option value="partially_sent">Partially sent</option>
              <option value="sent">All sent</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={resetBatchFilters}
              disabled={!hasBatchFilters}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Clear filters
            </button>
          </div>
        </div>

        {/* Batch list */}
        <div className="p-5 sm:p-6">
          {batchesError && (
            <div className="mb-5 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <p>{batchesError}</p>
            </div>
          )}

          {batchesLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="animate-pulse rounded-lg border border-slate-200 p-5"
                >
                  <div className="h-5 w-48 rounded bg-slate-200" />
                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <div className="h-4 rounded bg-slate-100" />
                    <div className="h-4 rounded bg-slate-100" />
                    <div className="h-4 rounded bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : batches.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 px-5 py-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                <FileText className="h-6 w-6" />
              </div>

              <h3 className="mt-4 font-semibold text-slate-900">
                No report batches found
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                {hasBatchFilters
                  ? "No batches match the selected filters. Try changing or clearing your filters."
                  : "Generate your first progress report batch using the form above."}
              </p>

              {hasBatchFilters && (
                <button
                  type="button"
                  onClick={resetBatchFilters}
                  className="mt-4 text-sm font-semibold text-blue-700 hover:text-blue-800"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {batches.map((batch) => (
                <article
                  key={batch.id}
                  className="rounded-xl border border-slate-200 p-4 transition hover:border-slate-300 sm:p-5"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-slate-900">
                          {batch.teachingClass?.name ?? "Unknown class"}
                        </h3>

                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${getStatusClasses(batch.status)}`}
                        >
                          {getStatusLabel(batch.status)}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
                        <span className="capitalize">
                          {batch.periodType} report
                        </span>

                        <span className="text-slate-300">•</span>

                        <span>{formatPeriod(batch)}</span>

                        <span className="text-slate-300">•</span>

                        <span>Version {batch.version}</span>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                        <div className="rounded-lg bg-slate-50 p-3">
                          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                            <Users className="h-3.5 w-3.5" />
                            Learners
                          </div>
                          <p className="mt-1 text-lg font-bold tabular-nums text-slate-900">
                            {batch.learnerCount}
                          </p>
                        </div>

                        <div className="rounded-lg bg-slate-50 p-3">
                          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                            <FileText className="h-3.5 w-3.5" />
                            Reports
                          </div>
                          <p className="mt-1 text-lg font-bold tabular-nums text-slate-900">
                            {batch.generatedReportCount}
                          </p>
                        </div>

                        <div className="col-span-2 rounded-lg bg-slate-50 p-3 sm:col-span-1">
                          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                            <Clock className="h-3.5 w-3.5" />
                            No activity
                          </div>
                          <p className="mt-1 text-lg font-bold tabular-nums text-slate-900">
                            {batch.noActivityCount}
                          </p>
                        </div>
                      </div>

                      <p className="mt-3 text-xs text-slate-400">
                        Generated {formatDateTime(batch.generatedAt)}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center lg:pt-1">
                      <Link
                        href={`/admin/progress-reports/${batch.id}`}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 sm:w-auto"
                      >
                        Review Batch
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Pagination */}
          {!batchesLoading && batches.length > 0 && (
            <div className="mt-6 flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-slate-500">
                Page{" "}
                <span className="font-semibold text-slate-700">
                  {pagination.page}
                </span>
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    changePage(Math.max(1, pagination.page - 1))
                  }
                  disabled={pagination.page <= 1}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Previous
                </button>

                <button
                  type="button"
                  onClick={() =>
                    changePage(
                      pagination.nextPage ?? pagination.page + 1,
                    )
                  }
                  disabled={!pagination.hasMore}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Workflow reminder */}
      <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/70 p-4">
        <Send className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
        <div>
          <p className="text-sm font-semibold text-blue-900">
            Report delivery is admin-controlled
          </p>
          <p className="mt-1 text-sm leading-6 text-blue-800">
            Generating reports does not send emails automatically.
            Review the generated PDFs and learner details in a batch
            before explicitly initiating email delivery.
          </p>
        </div>
      </div>
    </div>
  );
}
