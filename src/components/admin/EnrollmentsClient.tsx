
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  RefreshCw,
  Users,
  BookOpen,
  CheckCircle2,
  Clock3,
  X,
  Eye,
  UserPlus,
  CreditCard,
  ShieldCheck,
  AlertCircle,
  Ban,
  PauseCircle,
  PlayCircle,
  Check,
  Loader2,
  History,
  Filter,
} from "lucide-react";
import PaginationControl from "@/components/admin/shared/Pagination";

interface Programme {
  id: string;
  name: string;
  shortName: string | null;
  category: string | null;
}

interface Learner {
  id: string;
  fullName: string;
  email: string;
  isActive: boolean;
  classLevel: string | null;
}

interface Enrollment {
  id: string;
  userId: string;
  programmeId: string;
  status: string;
  source: string;
  enrolledAt: string;
  completedAt: string | null;
  paymentAmount: string | number | null;
  paymentCurrency: string | null;
  createdAt: string;
  learner: {
    id: string;
    fullName: string;
    email: string;
    isActive: boolean;
  } | null;
  programme: {
    id: string;
    name: string;
    shortName: string | null;
    slug: string;
  } | null;
}

interface EnrollmentEvent {
  id: string;
  eventType: string;
  source: string;
  occurredAt: string;
  actorUserId: string | null;
  notes: string | null;
  actor: {
    id: string;
    fullName: string;
    email: string;
  } | null;
}

interface EnrollmentDetails extends Enrollment {
  enrolledById: string | null;
  paymentProvider: string | null;
  paymentReference: string | null;
  notes: string | null;
  learner: {
    id: string;
    fullName: string;
    email: string;
    isActive: boolean;
  } | null;
  programme: {
    id: string;
    name: string;
    shortName: string | null;
    slug: string;
    price: unknown;
  } | null;
  events: EnrollmentEvent[];
}

interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

interface EnrollmentsClientProps {
  programmes: Programme[];
}

const statusStyles: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  suspended: "bg-amber-50 text-amber-700 ring-amber-600/20",
  completed: "bg-blue-50 text-blue-700 ring-blue-600/20",
  cancelled: "bg-rose-50 text-rose-700 ring-rose-600/20",
};

const statusLabels: Record<string, string> = {
  active: "Active",
  suspended: "Suspended",
  completed: "Completed",
  cancelled: "Cancelled",
};

const eventLabels: Record<string, string> = {
  created: "Enrollment created",
  reactivated: "Enrollment reactivated",
  suspended: "Enrollment suspended",
  unsuspended: "Enrollment restored",
  completed: "Enrollment completed",
  cancelled: "Enrollment cancelled",
};

function formatDate(value: string | null | undefined) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatDateTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
        statusStyles[status] ?? "bg-slate-100 text-slate-600 ring-slate-500/20"
      }`}
    >
      {statusLabels[status] ?? status}
    </span>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string;
  value: number;
  icon: typeof Users;
  color: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`rounded-xl p-2.5 ${color}`}>
          <Icon size={19} />
        </span>
      </div>
      <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
        {value.toLocaleString("en-NG")}
      </p>
    </div>
  );
}

export default function EnrollmentsClient({
  programmes,
}: EnrollmentsClientProps) {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);

  const [learners, setLearners] = useState<Learner[]>([]);
  const [learnerPagination, setLearnerPagination] =
    useState<Pagination | null>(null);
  const [learnerPage, setLearnerPage] = useState(1);
  const [learnerPageSize, setLearnerPageSize] = useState(10);
  const [learnerLoading, setLearnerLoading] = useState(false);
  const [learnerSearch, setLearnerSearch] = useState("");
  const [selectedLearnerId, setSelectedLearnerId] = useState("");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [source, setSource] = useState("");
  const [programmeId, setProgrammeId] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showEnrollmentForm, setShowEnrollmentForm] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  const [selectedEnrollment, setSelectedEnrollment] =
    useState<EnrollmentDetails | null>(null);

  const [detailLoading, setDetailLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [enrollmentNotes, setEnrollmentNotes] = useState("");
  const [actionNotes, setActionNotes] = useState("");

  const loadEnrollments = useCallback(
    async (signal?: AbortSignal, showRefresh = false) => {
      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      try {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: String(pageSize),
        });

        if (search.trim()) params.set("search", search.trim());
        if (status) params.set("status", status);
        if (source) params.set("source", source);
        if (programmeId) params.set("programmeId", programmeId);

        const response = await fetch(
          `/api/admin/enrollments?${params.toString()}`,
          {
            method: "GET",
            cache: "no-store",
            signal,
          },
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load enrollments.");
        }

        setEnrollments(data.enrollments ?? []);
        setPagination(data.pagination ?? null);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load enrollments.",
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [page, pageSize, search, status, source, programmeId],
  );

  useEffect(() => {
    const controller = new AbortController();

    const timer = window.setTimeout(() => {
      void loadEnrollments(controller.signal);
    }, search ? 350 : 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadEnrollments, search]);

  useEffect(() => {
    if (!showEnrollmentForm) return;

    const controller = new AbortController();

    async function loadLearners() {
      setLearnerLoading(true);

      try {
        const params = new URLSearchParams({
          page: String(learnerPage),
          pageSize: String(learnerPageSize),
        });

        if (learnerSearch.trim()) {
          params.set("search", learnerSearch.trim());
        }

        const response = await fetch(
          `/api/admin/learners?${params.toString()}`,
          {
            cache: "no-store",
            signal: controller.signal,
          },
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load learners.");
        }

        setLearners(
          (data.learners ?? []).filter(
            (learner: Learner) => learner.isActive,
          ),
        );
        setLearnerPagination(data.pagination ?? null);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load learners.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLearnerLoading(false);
        }
      }
    }

    const timer = window.setTimeout(() => {
      void loadLearners();
    }, learnerSearch ? 300 : 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    showEnrollmentForm,
    learnerSearch,
    learnerPage,
    learnerPageSize,
  ]);

  const activeCount = useMemo(
    () => enrollments.filter((item) => item.status === "active").length,
    [enrollments],
  );

  const suspendedCount = useMemo(
    () => enrollments.filter((item) => item.status === "suspended").length,
    [enrollments],
  );

  const completedCount = useMemo(
    () => enrollments.filter((item) => item.status === "completed").length,
    [enrollments],
  );

  const resetFilters = () => {
    setSearch("");
    setStatus("");
    setSource("");
    setProgrammeId("");
    setPage(1);
  };

  const handleManualEnrollment = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (!selectedLearnerId || !programmeIdForForm) {
      setError("Select a learner and programme.");
      return;
    }

    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/admin/enrollments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: selectedLearnerId,
          programmeId: programmeIdForForm,
          notes: enrollmentNotes.trim() || undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to enroll learner.");
      }

      setSuccess(data.message || "Learner enrolled successfully.");
      setShowEnrollmentForm(false);
      setSelectedLearnerId("");
      setLearnerSearch("");
      setProgrammeIdForForm("");
      setEnrollmentNotes("");
      setPage(1);

      await loadEnrollments(undefined, true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to enroll learner.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const [programmeIdForForm, setProgrammeIdForForm] = useState("");

  const openDetails = async (enrollmentId: string) => {
    setShowDetails(true);
    setDetailLoading(true);
    setSelectedEnrollment(null);
    setActionNotes("");
    setError("");

    try {
      const response = await fetch(
        `/api/admin/enrollments/${enrollmentId}`,
        { cache: "no-store" },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load enrollment details.");
      }

      setSelectedEnrollment(data.enrollment);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load enrollment details.",
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const updateStatus = async (
    nextStatus: "active" | "suspended" | "completed" | "cancelled",
  ) => {
    if (!selectedEnrollment) return;

    const confirmationMessages: Record<string, string> = {
      suspended: "Suspend this learner's enrollment?",
      completed: "Mark this enrollment as completed?",
      cancelled: "Cancel this enrollment?",
      active: "Restore or reactivate this enrollment?",
    };

    if (!window.confirm(confirmationMessages[nextStatus])) return;

    setActionLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/admin/enrollments/${selectedEnrollment.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status: nextStatus,
            notes: actionNotes.trim() || undefined,
          }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update enrollment.");
      }

      setSuccess(data.message || "Enrollment updated successfully.");
      setActionNotes("");

      await openDetails(selectedEnrollment.id);
      await loadEnrollments(undefined, true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update enrollment.",
      );
    } finally {
      setActionLoading(false);
    }
  };

  const closeDetails = () => {
    setShowDetails(false);
    setSelectedEnrollment(null);
    setActionNotes("");
  };

  const hasFilters = Boolean(search || status || source || programmeId);

  return (
    <div className="mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600">
            Academic administration
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Enrollment Management
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-500">
            Manage learner registrations, programme access, and enrollment
            history.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadEnrollments(undefined, true)}
            disabled={refreshing}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              size={16}
              className={refreshing ? "animate-spin" : ""}
            />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => {
              setError("");
              setSuccess("");
              setSelectedLearnerId("");
              setLearnerSearch("");
              setLearnerPage(1);
              setLearnerPageSize(10);
              setProgrammeIdForForm("");
              setEnrollmentNotes("");
              setShowEnrollmentForm(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <Plus size={17} />
            Enroll learner
          </button>
        </div>
      </div>
      {/* Error message display */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p className="flex-1">{error}</p>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <p className="flex-1">{success}</p>
          <button
            type="button"
            onClick={() => setSuccess("")}
            aria-label="Dismiss success message"
          >
            <X size={17} />
          </button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total enrollments"
          value={pagination?.total ?? 0}
          icon={Users}
          color="bg-indigo-50 text-indigo-600"
        />
        <StatCard
          label="Active on this page"
          value={activeCount}
          icon={CheckCircle2}
          color="bg-emerald-50 text-emerald-600"
        />
        <StatCard
          label="Suspended on this page"
          value={suspendedCount}
          icon={PauseCircle}
          color="bg-amber-50 text-amber-600"
        />
        <StatCard
          label="Completed on this page"
          value={completedCount}
          icon={ShieldCheck}
          color="bg-blue-50 text-blue-600"
        />
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Enrollments
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Search and manage learner programme registrations.
              </p>
            </div>

            <div className="relative w-full lg:max-w-sm">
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
                placeholder="Search learner or programme..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Filter
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <select
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
                className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-indigo-400"
              >
                <option value="">All statuses</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            <select
              value={source}
              onChange={(event) => {
                setSource(event.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-indigo-400"
            >
              <option value="">All enrollment sources</option>
              <option value="manual">Manual</option>
              <option value="payment">Payment</option>
            </select>

            <select
              value={programmeId}
              onChange={(event) => {
                setProgrammeId(event.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-indigo-400"
            >
              <option value="">All programmes</option>
              {programmes.map((programme) => (
                <option key={programme.id} value={programme.id}>
                  {programme.shortName || programme.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasFilters}
              className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Clear filters
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-212.5 text-left">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-4">Learner</th>
                <th className="px-5 py-4">Programme</th>
                <th className="px-5 py-4">Enrolled</th>
                <th className="px-5 py-4">Source</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4 text-right">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                Array.from({ length: 6 }).map((_, index) => (
                  <tr key={index}>
                    <td colSpan={6} className="px-5 py-4">
                      <div className="flex animate-pulse items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-slate-100" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3 w-36 rounded bg-slate-100" />
                          <div className="h-3 w-48 rounded bg-slate-100" />
                        </div>
                      </div>
                    </td>
                  </tr>
                ))
              ) : enrollments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                      <BookOpen size={25} />
                    </div>
                    <h3 className="mt-4 font-semibold text-slate-900">
                      No enrollments found
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      {hasFilters
                        ? "Try changing your search or filters."
                        : "Enroll a learner to get started."}
                    </p>
                    {hasFilters && (
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="mt-4 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
                      >
                        Clear filters
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                enrollments.map((enrollment) => (
                  <tr
                    key={enrollment.id}
                    className="transition hover:bg-slate-50/70"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-sm font-bold text-indigo-700">
                          {enrollment.learner?.fullName
                            ?.charAt(0)
                            .toUpperCase() ?? "?"}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {enrollment.learner?.fullName ?? "Unknown learner"}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {enrollment.learner?.email ?? "—"}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <p className="text-sm font-medium text-slate-800">
                        {enrollment.programme?.shortName ||
                          enrollment.programme?.name ||
                          "Unknown programme"}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-600">
                      {formatDate(enrollment.enrolledAt)}
                    </td>

                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium capitalize text-slate-600">
                        {enrollment.source === "payment" ? (
                          <CreditCard size={14} />
                        ) : (
                          <UserPlus size={14} />
                        )}
                        {enrollment.source}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge status={enrollment.status} />
                    </td>

                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => void openDetails(enrollment.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                      >
                        <Eye size={14} />
                        Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {pagination && (
          <PaginationControl
            page={pagination.page}
            pageSize={pagination.pageSize}
            total={pagination.total}
            totalPages={pagination.totalPages}
            hasNextPage={pagination.hasNextPage}
            hasPreviousPage={pagination.hasPreviousPage}
            loading={loading}
            itemLabel="enrollments"
            onPageChange={setPage}
            onPageSizeChange={(nextPageSize) => {
              setPageSize(nextPageSize);
              setPage(1);
            }}
          />
        )}
      </section>

      {/* Manual enrollment modal */}
      {showEnrollmentForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="my-auto w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Enroll a learner
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Assign a learner to an active programme.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEnrollmentForm(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close enrollment form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleManualEnrollment} className="space-y-5 p-6">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Search learner
                </label>
                <div className="relative">
                  <Search
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="search"
                    value={learnerSearch}
                    onChange={(event) => {
                      setLearnerSearch(event.target.value);
                      setLearnerPage(1);
                      setSelectedLearnerId("");
                    }}
                    placeholder="Learner name or email..."
                    className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <div className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-slate-200">
                  {learnerLoading ? (
                    <div className="space-y-3 p-4">
                      {[1, 2, 3].map((item) => (
                        <div key={item} className="animate-pulse space-y-2">
                          <div className="h-3 w-2/3 rounded bg-slate-100" />
                          <div className="h-3 w-1/2 rounded bg-slate-100" />
                        </div>
                      ))}
                    </div>
                  ) : learners.length === 0 ? (
                    <p className="p-4 text-sm text-slate-500">
                      No active learners found on this page.
                    </p>
                  ) : (
                    learners.map((learner) => (
                      <button
                        key={learner.id}
                        type="button"
                        onClick={() => {
                          setSelectedLearnerId(learner.id);
                          setLearnerSearch(learner.fullName);
                        }}
                        className={`flex w-full items-center justify-between border-b border-slate-100 px-4 py-3 text-left last:border-0 hover:bg-indigo-50 ${
                          selectedLearnerId === learner.id
                            ? "bg-indigo-50"
                            : ""
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-slate-800">
                            {learner.fullName}
                          </span>
                          <span className="block truncate text-xs text-slate-500">
                            {learner.email}
                            {learner.classLevel
                              ? ` · ${learner.classLevel}`
                              : ""}
                          </span>
                        </span>
                        {selectedLearnerId === learner.id && (
                          <Check size={17} className="shrink-0 text-indigo-600" />
                        )}
                      </button>
                    ))
                  )}
                </div>

                {learnerPagination && (
                  <div className="mt-2 overflow-hidden rounded-xl border border-slate-100">
                    <PaginationControl
                      page={learnerPagination.page}
                      pageSize={learnerPagination.pageSize}
                      total={learnerPagination.total}
                      totalPages={learnerPagination.totalPages}
                      hasNextPage={learnerPagination.hasNextPage}
                      hasPreviousPage={learnerPagination.hasPreviousPage}
                      loading={learnerLoading}
                      itemLabel="learners"
                      onPageChange={setLearnerPage}
                      onPageSizeChange={(nextPageSize) => {
                        setLearnerPageSize(nextPageSize);
                        setLearnerPage(1);
                      }}
                    />
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="enrollment-programme"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Programme
                </label>
                <select
                  id="enrollment-programme"
                  value={programmeIdForForm}
                  onChange={(event) =>
                    setProgrammeIdForForm(event.target.value)
                  }
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                >
                  <option value="">Select programme</option>
                  {programmes.map((programme) => (
                    <option key={programme.id} value={programme.id}>
                      {programme.name}
                    </option>
                  ))}
                </select>

                {programmes.length === 0 && (
                  <p className="mt-2 text-xs text-amber-600">
                    No active programmes are currently available.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="enrollment-notes"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Notes <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <textarea
                  id="enrollment-notes"
                  value={enrollmentNotes}
                  onChange={(event) => setEnrollmentNotes(event.target.value)}
                  rows={3}
                  maxLength={2000}
                  placeholder="Add any relevant enrollment information..."
                  className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setShowEnrollmentForm(false)}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    submitting ||
                    !selectedLearnerId ||
                    !programmeIdForForm
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={17} className="animate-spin" />
                      Enrolling...
                    </>
                  ) : (
                    <>
                      <UserPlus size={17} />
                      Confirm enrollment
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Enrollment details drawer */}
      {showDetails && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-2xl flex-col overflow-hidden bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5 sm:px-7">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  Enrollment record
                </p>
                <h2 className="mt-1 text-lg font-bold text-slate-900">
                  Enrollment details
                </h2>
              </div>
              <button
                type="button"
                onClick={closeDetails}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close enrollment details"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-7">
              {detailLoading ? (
                <div className="space-y-5">
                  {[1, 2, 3, 4].map((item) => (
                    <div
                      key={item}
                      className="animate-pulse rounded-xl bg-slate-100 p-6"
                    >
                      <div className="h-4 w-32 rounded bg-slate-200" />
                      <div className="mt-3 h-5 w-48 rounded bg-slate-200" />
                    </div>
                  ))}
                </div>
              ) : selectedEnrollment ? (
                <div className="space-y-7">
                  <section className="rounded-2xl border border-slate-200 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-lg font-bold text-indigo-700">
                          {selectedEnrollment.learner?.fullName
                            ?.charAt(0)
                            .toUpperCase() ?? "?"}
                        </div>
                        <div>
                          <h3 className="font-bold text-slate-900">
                            {selectedEnrollment.learner?.fullName ??
                              "Unknown learner"}
                          </h3>
                          <p className="text-sm text-slate-500">
                            {selectedEnrollment.learner?.email ?? "—"}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={selectedEnrollment.status} />
                    </div>

                    <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
                      <div>
                        <p className="text-xs text-slate-500">Programme</p>
                        <p className="mt-1 text-sm font-semibold text-slate-800">
                          {selectedEnrollment.programme?.name ?? "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Enrollment date</p>
                        <p className="mt-1 text-sm font-semibold text-slate-800">
                          {formatDate(selectedEnrollment.enrolledAt)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Source</p>
                        <p className="mt-1 text-sm font-semibold capitalize text-slate-800">
                          {selectedEnrollment.source}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Completed date</p>
                        <p className="mt-1 text-sm font-semibold text-slate-800">
                          {formatDate(selectedEnrollment.completedAt)}
                        </p>
                      </div>
                    </div>
                  </section>

                  {selectedEnrollment.source === "payment" && (
                    <section className="rounded-2xl border border-slate-200 p-5">
                      <div className="flex items-center gap-2">
                        <CreditCard size={17} className="text-indigo-600" />
                        <h3 className="font-bold text-slate-900">
                          Payment information
                        </h3>
                      </div>
                      <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        <div>
                          <p className="text-xs text-slate-500">Provider</p>
                          <p className="mt-1 text-sm font-medium text-slate-800">
                            {selectedEnrollment.paymentProvider ?? "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-500">Reference</p>
                          <p className="mt-1 break-all text-sm font-medium text-slate-800">
                            {selectedEnrollment.paymentReference ?? "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-500">Amount</p>
                          <p className="mt-1 text-sm font-medium text-slate-800">
                            {selectedEnrollment.paymentAmount ?? "—"}{" "}
                            {selectedEnrollment.paymentCurrency ?? ""}
                          </p>
                        </div>
                      </div>
                    </section>
                  )}

                  {selectedEnrollment.notes && (
                    <section className="rounded-2xl border border-slate-200 p-5">
                      <h3 className="font-bold text-slate-900">Enrollment notes</h3>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                        {selectedEnrollment.notes}
                      </p>
                    </section>
                  )}

                  <section className="rounded-2xl border border-slate-200 p-5">
                    <div className="flex items-center gap-2">
                      <History size={17} className="text-indigo-600" />
                      <h3 className="font-bold text-slate-900">
                        Enrollment history
                      </h3>
                    </div>

                    {selectedEnrollment.events.length === 0 ? (
                      <p className="mt-4 text-sm text-slate-500">
                        No event history available.
                      </p>
                    ) : (
                      <div className="mt-5 space-y-5">
                        {selectedEnrollment.events.map((event, index) => (
                          <div key={event.id} className="relative flex gap-3">
                            <div className="flex flex-col items-center">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                                <Clock3 size={15} />
                              </span>
                              {index !== selectedEnrollment.events.length - 1 && (
                                <span className="mt-1 h-full w-px bg-slate-200" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1 pb-3">
                              <p className="text-sm font-semibold text-slate-800">
                                {eventLabels[event.eventType] ?? event.eventType}
                              </p>
                              <p className="mt-1 text-xs text-slate-500">
                                {formatDateTime(event.occurredAt)}
                              </p>
                              <p className="mt-1 text-xs text-slate-500">
                                {event.actor?.fullName ?? "System"} ·{" "}
                                <span className="capitalize">{event.source}</span>
                              </p>
                              {event.notes && (
                                <p className="mt-2 rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-600">
                                  {event.notes}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {selectedEnrollment.status !== "completed" && (
                    <section className="rounded-2xl border border-slate-200 p-5">
                      <h3 className="font-bold text-slate-900">
                        Manage enrollment
                      </h3>
                      <p className="mt-1 text-sm text-slate-500">
                        Status changes are recorded in the enrollment history.
                      </p>

                      <div className="mt-4">
                        <label
                          htmlFor="status-notes"
                          className="mb-2 block text-xs font-semibold text-slate-600"
                        >
                          Action notes (optional)
                        </label>
                        <textarea
                          id="status-notes"
                          value={actionNotes}
                          onChange={(event) =>
                            setActionNotes(event.target.value)
                          }
                          maxLength={2000}
                          rows={2}
                          placeholder="Reason for this status change..."
                          className="w-full resize-none rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-400"
                        />
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        {selectedEnrollment.status === "active" && (
                          <>
                            <button
                              type="button"
                              disabled={actionLoading}
                              onClick={() => void updateStatus("suspended")}
                              className="inline-flex items-center gap-2 rounded-lg border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-50 disabled:opacity-50"
                            >
                              <PauseCircle size={15} />
                              Suspend
                            </button>
                            <button
                              type="button"
                              disabled={actionLoading}
                              onClick={() => void updateStatus("completed")}
                              className="inline-flex items-center gap-2 rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                            >
                              <CheckCircle2 size={15} />
                              Complete
                            </button>
                          </>
                        )}

                        {selectedEnrollment.status === "suspended" && (
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => void updateStatus("active")}
                            className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                          >
                            <PlayCircle size={15} />
                            Restore access
                          </button>
                        )}

                        {selectedEnrollment.status === "cancelled" && (
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => void updateStatus("active")}
                            className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                          >
                            <PlayCircle size={15} />
                            Reactivate enrollment
                          </button>
                        )}

                        {(selectedEnrollment.status === "active" ||
                          selectedEnrollment.status === "suspended") && (
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => void updateStatus("cancelled")}
                            className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                          >
                            <Ban size={15} />
                            Cancel enrollment
                          </button>
                        )}

                        {actionLoading && (
                          <span className="inline-flex items-center gap-2 text-xs text-slate-500">
                            <Loader2 size={15} className="animate-spin" />
                            Updating...
                          </span>
                        )}
                      </div>
                    </section>
                  )}
                </div>
              ) : (
                <div className="py-16 text-center">
                  <AlertCircle
                    size={30}
                    className="mx-auto text-slate-300"
                  />
                  <p className="mt-3 text-sm text-slate-500">
                    Unable to display enrollment details.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
