
"use client";
import DeleteConfirmationModal from "@/components/admin/shared/DeleteConfirmationModal";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  UserPlus,
  UsersRound,
  UserRound,
  Mail,
  CalendarDays,
  Clock3,
  CheckCircle2,
  XCircle,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  LoaderCircle,
  AlertCircle,
  RefreshCw,
  GraduationCap,
  ArrowLeft,
} from "lucide-react";

type TeachingClass = {
  id: string;
  name: string;
  description?: string | null;
  programmeId: string;
  classLevelId: string;
  status: string;
};

type Learner = {
  id: string;
  fullName: string;
  email: string;
  isActive: boolean;
  classLevel: string | null;
};

type MembershipEvent = {
  id: string;
  eventType: string;
  occurredAt: string;
};

type Member = {
  classId: string;
  userId: string;
  status: string;
  joinedAt: string;
  leftAt: string | null;
  learner: {
    id: string;
    fullName: string;
    email: string;
    isActive: boolean;
    role: string;
  } | null;
  events: MembershipEvent[];
};

type ApiError = {
  message?: string;
};

type Props = {
  classId: string;
};

function formatDate(value: string | null | undefined) {
  if (!value) return "—";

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

function getErrorMessage(
  data: ApiError | null,
  fallback: string,
) {
  return data?.message || fallback;
}

function StatusBadge({ status }: { status: string }) {
  const active = status === "active";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
        active
          ? "bg-green-50 text-green-700"
          : "bg-gray-100 text-gray-600"
      }`}
    >
      {active ? (
        <CheckCircle2 className="h-3.5 w-3.5" />
      ) : (
        <XCircle className="h-3.5 w-3.5" />
      )}
      {active ? "Active" : "Former member"}
    </span>
  );
}

function EventLabel({ eventType }: { eventType: string }) {
  const labels: Record<string, string> = {
    joined: "Joined class",
    left: "Left class",
    reactivated: "Rejoined class",
  };

  return labels[eventType] || eventType;
}

export default function TeachingClassMembersClient({
  classId,
}: Props) {
  const [teachingClass, setTeachingClass] =
    useState<TeachingClass | null>(null);

  const [members, setMembers] = useState<Member[]>([]);
  const [learners, setLearners] = useState<Learner[]>([]);
  const [memberToRemove, setMemberToRemove] = useState<Member | null>(null);

  const [loading, setLoading] = useState(true);
  const [learnersLoading, setLearnersLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"active" | "former">(
    "active",
  );

  const [expandedHistory, setExpandedHistory] = useState<string | null>(
    null,
  );

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [membersError, setMembersError] = useState("");
  const [learnersError, setLearnersError] = useState("");

  const loadMembers = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch(
      `/api/admin/teaching-classes/${classId}/members`,
      {
        cache: "no-store",
        signal,
      },
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        getErrorMessage(data, "Unable to load class members."),
      );
    }

    setMembers(data.members ?? []);
  }, [classId]);

  const loadTeachingClass = useCallback(
    async (signal?: AbortSignal) => {
      const response = await fetch(
        `/api/admin/teaching-classes/${classId}`,
        {
          cache: "no-store",
          signal,
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Unable to load teaching class."),
        );
      }

      setTeachingClass(data.teachingClass);
    },
    [classId],
  );

  const loadLearners = useCallback(
    async (query: string, signal?: AbortSignal) => {
      const params = new URLSearchParams({
        page: "1",
        pageSize: "20",
      });

      if (query.trim()) {
        params.set("search", query.trim());
      }

      const response = await fetch(
        `/api/admin/learners?${params.toString()}`,
        {
          cache: "no-store",
          signal,
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Unable to search learners."),
        );
      }

      setLearners(data.learners ?? []);
    },
    [],
  );

  useEffect(() => {
    const controller = new AbortController();

    async function initialize() {
      setLoading(true);
      setMembersError("");
      setError("");

      try {
        await Promise.all([
          loadTeachingClass(controller.signal),
          loadMembers(controller.signal),
        ]);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load teaching class.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void initialize();

    return () => controller.abort();
  }, [loadMembers, loadTeachingClass]);

  useEffect(() => {
    const controller = new AbortController();

    const timeout = setTimeout(async () => {
      setLearnersLoading(true);
      setLearnersError("");

      try {
        await loadLearners(search, controller.signal);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;

        setLearnersError(
          err instanceof Error
            ? err.message
            : "Unable to search learners.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLearnersLoading(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [search, loadLearners]);

  const activeMembers = useMemo(
    () => members.filter((member) => member.status === "active"),
    [members],
  );

  const formerMembers = useMemo(
    () => members.filter((member) => member.status !== "active"),
    [members],
  );

  const displayedMembers = useMemo(() => {
    const source =
      activeTab === "active" ? activeMembers : formerMembers;

    const query = memberSearch.trim().toLowerCase();

    if (!query) return source;

    return source.filter((member) => {
      const name = member.learner?.fullName.toLowerCase() ?? "";
      const email = member.learner?.email.toLowerCase() ?? "";

      return name.includes(query) || email.includes(query);
    });
  }, [activeTab, activeMembers, formerMembers, memberSearch]);

  const memberMap = useMemo(
    () => new Map(members.map((member) => [member.userId, member])),
    [members],
  );

  async function refreshMembers() {
    await loadMembers();
  }

  async function assignLearner(userId: string) {
    setProcessingId(userId);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `/api/admin/teaching-classes/${classId}/members`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ userId }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Unable to assign learner."),
        );
      }

      setMessage(data.message || "Learner assigned successfully.");

      await refreshMembers();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to assign learner.",
      );
    } finally {
      setProcessingId(null);
    }
  }

 async function removeLearner(userId: string) {
  setProcessingId(userId);
  setError("");
  setMessage("");

  try {
    const response = await fetch(
      `/api/admin/teaching-classes/${classId}/members/${userId}`,
      {
        method: "PATCH",
      },
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        getErrorMessage(data, "Unable to remove learner."),
      );
    }

    setMessage(data.message || "Learner removed successfully.");
    setMemberToRemove(null);

    await refreshMembers();
  } catch (err) {
    setError(
      err instanceof Error
        ? err.message
        : "Unable to remove learner.",
    );
  } finally {
    setProcessingId(null);
  }
}

  async function reactivateLearner(userId: string) {
    setProcessingId(userId);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `/api/admin/teaching-classes/${classId}/members`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ userId }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Unable to reactivate membership."),
        );
      }

      setMessage(
        data.message || "Membership reactivated successfully.",
      );

      setActiveTab("active");
      setExpandedHistory(null);

      await refreshMembers();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reactivate membership.",
      );
    } finally {
      setProcessingId(null);
    }
  }

  const currentTabMembers =
    activeTab === "active" ? activeMembers : formerMembers;

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-32 animate-pulse rounded-2xl bg-white shadow-sm" />
        <div className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-24 animate-pulse rounded-xl bg-white shadow-sm"
            />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-2xl bg-white shadow-sm" />
      </div>
    );
  }

  if (error && !teachingClass) {
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-8 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-red-500" />
        <h2 className="mt-3 text-lg font-semibold text-gray-900">
          Unable to load teaching class
        </h2>
        <p className="mt-2 text-sm text-red-600">{error}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white"
        >
          <RefreshCw className="h-4 w-4" />
          Try again
        </button>
      </div>
    );
  }

  if (!teachingClass) return null;

  return (
    <div className="space-y-7">
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-gray-900">
                {teachingClass.name}
              </h2>

              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  teachingClass.status === "active"
                    ? "bg-green-50 text-green-700"
                    : "bg-gray-100 text-gray-600"
                }`}
              >
                {teachingClass.status}
              </span>
            </div>

            {teachingClass.description && (
              <p className="mt-2 max-w-2xl text-sm text-gray-600">
                {teachingClass.description}
              </p>
            )}

            <p className="mt-3 text-xs text-gray-400">
              Teaching class ID: {teachingClass.id}
            </p>
          </div>

          <Link
            href="/admin/teaching-classes"
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
          >
            <ArrowLeft className="h-4 w-4" />
            All classes
          </Link>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {message && (
        <div className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          {message}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-500">
              Total membership records
            </p>
            <UsersRound className="h-5 w-5 text-blue-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-gray-900">
            {members.length}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-500">
              Active learners
            </p>
            <CheckCircle2 className="h-5 w-5 text-green-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-gray-900">
            {activeMembers.length}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-500">
              Former members
            </p>
            <Clock3 className="h-5 w-5 text-gray-500" />
          </div>
          <p className="mt-3 text-3xl font-bold text-gray-900">
            {formerMembers.length}
          </p>
        </div>
      </div>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Add learners
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Search registered learners to assign them to this class.
            </p>
          </div>

          <span className="inline-flex items-center gap-2 text-xs font-medium text-blue-700">
            <UserPlus className="h-4 w-4" />
            Active programme enrolment required
          </span>
        </div>

        <div className="relative mt-5">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search learners by name or email..."
            className="w-full rounded-xl border border-gray-200 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        {learnersError && (
          <p className="mt-3 text-sm text-red-600">
            {learnersError}
          </p>
        )}

        <div className="mt-4 divide-y divide-gray-100">
          {learnersLoading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-gray-500">
              <LoaderCircle className="h-4 w-4 animate-spin" />
              Searching learners...
            </div>
          ) : learners.length === 0 ? (
            <div className="py-8 text-center">
              <UserRound className="mx-auto h-8 w-8 text-gray-300" />
              <p className="mt-2 text-sm font-medium text-gray-700">
                No learners found
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Try a different name or email address.
              </p>
            </div>
          ) : (
            learners.map((learner) => {
              const membership = memberMap.get(learner.id);
              const isActiveMember =
                membership?.status === "active";
              const isProcessing = processingId === learner.id;

              return (
                <div
                  key={learner.id}
                  className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-700">
                      {learner.fullName.charAt(0).toUpperCase()}
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-gray-900">
                        {learner.fullName}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-gray-500">
                        <Mail className="h-3 w-3 shrink-0" />
                        {learner.email}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-500">
                        <GraduationCap className="h-3 w-3" />
                        {learner.classLevel || "Class level not set"}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {isActiveMember ? (
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-green-50 px-3 py-2 text-xs font-semibold text-green-700">
                        <CheckCircle2 className="h-4 w-4" />
                        Already assigned
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={
                          isProcessing ||
                          !learner.isActive ||
                          teachingClass.status !== "active"
                        }
                        onClick={() => assignLearner(learner.id)}
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isProcessing ? (
                          <LoaderCircle className="h-4 w-4 animate-spin" />
                        ) : membership ? (
                          <RotateCcw className="h-4 w-4" />
                        ) : (
                          <UserPlus className="h-4 w-4" />
                        )}
                        {membership ? "Reactivate" : "Assign"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <p className="mt-3 text-xs text-gray-400">
          Showing up to 20 learners. Search by name or email to find
          additional learners.
        </p>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Class membership
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Manage current learners and review former members.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setMembersError("");
              void refreshMembers().catch((err) => {
                setMembersError(
                  err instanceof Error
                    ? err.message
                    : "Unable to refresh members.",
                );
              });
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 transition hover:bg-gray-50"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex rounded-xl bg-gray-100 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("active")}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                activeTab === "active"
                  ? "bg-white text-gray-900 shadow-sm"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              Active ({activeMembers.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("former")}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                activeTab === "former"
                  ? "bg-white text-gray-900 shadow-sm"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              Former ({formerMembers.length})
            </button>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={memberSearch}
              onChange={(event) => setMemberSearch(event.target.value)}
              placeholder="Filter class members..."
              className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 sm:w-64"
            />
          </div>
        </div>

        {membersError && (
          <p className="mt-4 text-sm text-red-600">{membersError}</p>
        )}

        <div className="mt-4 divide-y divide-gray-100">
          {displayedMembers.length === 0 ? (
            <div className="py-12 text-center">
              <UsersRound className="mx-auto h-9 w-9 text-gray-300" />
              <p className="mt-3 text-sm font-semibold text-gray-700">
                {currentTabMembers.length === 0
                  ? activeTab === "active"
                    ? "No active learners yet"
                    : "No former members"
                  : "No matching members"}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                {activeTab === "active"
                  ? "Assigned learners will appear here."
                  : "Learners who leave this class will appear here."}
              </p>
            </div>
          ) : (
            displayedMembers.map((member) => {
              const learner = member.learner;
              const isProcessing = processingId === member.userId;
              const isExpanded =
                expandedHistory === member.userId;

              return (
                <div key={member.userId} className="py-5">
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gray-100 text-sm font-bold text-gray-600">
                        {learner?.fullName
                          ?.charAt(0)
                          .toUpperCase() || "?"}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-gray-900">
                            {learner?.fullName || "Unavailable learner"}
                          </p>
                          <StatusBadge status={member.status} />
                        </div>

                        <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-500">
                          <Mail className="h-3 w-3" />
                          {learner?.email || member.userId}
                        </p>

                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="h-3.5 w-3.5" />
                            Joined: {formatDate(member.joinedAt)}
                          </span>

                          {member.leftAt && (
                            <span className="inline-flex items-center gap-1">
                              <Clock3 className="h-3.5 w-3.5" />
                              Left: {formatDate(member.leftAt)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedHistory(
                            isExpanded ? null : member.userId,
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-600 transition hover:bg-gray-50"
                      >
                        <Clock3 className="h-4 w-4" />
                        History
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>

                      {member.status === "active" ? (
                       <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => setMemberToRemove(member)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                      >
                        {isProcessing ? (
                          <LoaderCircle className="h-4 w-4 animate-spin" />
                        ) : (
                          <XCircle className="h-4 w-4" />
                        )}
                        Remove
                      </button>
                      ) : (
                        <button
                          type="button"
                          disabled={
                            isProcessing ||
                            !learner?.isActive ||
                            teachingClass.status !== "active"
                          }
                          onClick={() =>
                            reactivateLearner(member.userId)
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                        >
                          {isProcessing ? (
                            <LoaderCircle className="h-4 w-4 animate-spin" />
                          ) : (
                            <RotateCcw className="h-4 w-4" />
                          )}
                          Reactivate
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-5 rounded-xl border border-gray-200 bg-gray-50 p-4">
                      <h3 className="text-sm font-semibold text-gray-800">
                        Membership history
                      </h3>

                      {member.events.length === 0 ? (
                        <p className="mt-3 text-xs text-gray-500">
                          No membership events recorded.
                        </p>
                      ) : (
                        <div className="mt-4 space-y-4">
                          {member.events.map((event) => (
                            <div
                              key={event.id}
                              className="flex items-start gap-3"
                            >
                              <div
                                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                                  event.eventType === "left"
                                    ? "bg-red-100 text-red-600"
                                    : "bg-green-100 text-green-700"
                                }`}
                              >
                                {event.eventType === "left" ? (
                                  <XCircle className="h-4 w-4" />
                                ) : (
                                  <CheckCircle2 className="h-4 w-4" />
                                )}
                              </div>

                              <div>
                                <p className="text-sm font-medium text-gray-800">
                                  <EventLabel
                                    eventType={event.eventType}
                                  />
                                </p>
                                <p className="mt-1 text-xs text-gray-500">
                                  {formatDate(event.occurredAt)}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {/* Delete Confirmation Modal */}
          <DeleteConfirmationModal
            isOpen={!!memberToRemove}
            title="Remove learner from class?"
            description="Are you sure you want to remove this learner from the teaching class?"
            itemName={memberToRemove?.learner?.fullName ?? "Unavailable learner"}
            itemDetails={memberToRemove?.learner?.email}
            warningMessage="This will end the learner's active membership in this teaching class. The learner will no longer appear among active class members. Their account, programme enrolment, assessment attempts, and existing membership history will remain unchanged. You can reactivate their membership later, provided they still meet the enrolment requirements."
            confirmLabel="Yes, remove learner"
            cancelLabel="Keep learner"
            isDeleting={
              !!memberToRemove &&
              processingId === memberToRemove.userId
            }
            onConfirm={() => {
              if (memberToRemove) {
                void removeLearner(memberToRemove.userId);
              }
            }}
            onClose={() => setMemberToRemove(null)}
          />
        </div>
      </section>
    </div>
  );
}
