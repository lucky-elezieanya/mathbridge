
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Users,
  UserPlus,
  Trash2,
  X,
} from "lucide-react";
import DeleteConfirmationModal from "./shared/DeleteConfirmationModal";

interface Learner {
  id: string;
  fullName: string;
  email: string;
  isActive: boolean;
  classLevel: string | null;
}

interface ClassLevel {
  id: string;
  name: string;
  sortOrder: number;
}

interface LearnersResponse {
  learners: Learner[];
  classLevels: ClassLevel[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

interface ApiError {
  message?: string;
}

export default function LearnersClient() {
  const [learners, setLearners] = useState<Learner[]>([]);
  const [classLevels, setClassLevels] = useState<ClassLevel[]>([]);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
const [confirmPassword, setConfirmPassword] = useState("");
const [showPassword, setShowPassword] = useState(false);
const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [classLevelId, setClassLevelId] = useState("");
  const [learnerToDelete, setLearnerToDelete] =
  useState<Learner | null>(null);

const [deletingLearnerId, setDeletingLearnerId] =
  useState<string | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadLearners = useCallback(
    async (targetPage = page, targetSearch = search) => {
      setLoading(true);
      setError("");

      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          pageSize: String(pageSize),
        });

        if (targetSearch.trim()) {
          params.set("search", targetSearch.trim());
        }

        const response = await fetch(
          `/api/admin/learners?${params.toString()}`,
          { cache: "no-store" },
        );

        const data = (await response.json()) as
          | LearnersResponse
          | ApiError;

        if (!response.ok) {
          throw new Error(
            (data as ApiError).message ?? "Unable to load learners.",
          );
        }

        const result = data as LearnersResponse;

        setLearners(result.learners);
        setClassLevels(result.classLevels);
        setTotal(result.pagination.total);
        setTotalPages(result.pagination.totalPages);

      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load learners.",
        );
      } finally {
        setLoading(false);
      }
    },
    [page, pageSize, search],
  );

  useEffect(() => {
    const timeout = setTimeout(() => {
      void loadLearners();
    }, search ? 300 : 0);

    return () => clearTimeout(timeout);
  }, [loadLearners, search]);

  const handleCreateLearner = async (
    event: React.SubmitEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (password !== confirmPassword) {
  setError("Passwords do not match.");
  return;
}

    setCreating(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/admin/learners", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullName,
          email,
          password,
          classLevelId,
        }),
      });

      const data = (await response.json()) as
        | { message?: string; learner?: Learner }
        | ApiError;

      if (!response.ok) {
        throw new Error(
          (data as ApiError).message ?? "Unable to create learner account.",
        );
      }

      setSuccess(
        (data as { message?: string }).message ??
          "Learner account created successfully.",
      );

      setFullName("");
      setEmail("");
      setPassword("");
      setClassLevelId("");
      setConfirmPassword("");
      setShowPassword(false);
      setShowConfirmPassword(false);
      setShowForm(false);
      setSearch("");
      setPage(1);

      await loadLearners(1, "");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create learner account.",
      );
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteLearner = async () => {
  if (!learnerToDelete || deletingLearnerId) return;

  const learner = learnerToDelete;

  setDeletingLearnerId(learner.id);
  setError("");
  setSuccess("");

  try {
    const response = await fetch(
      `/api/admin/learners/${learner.id}`,
      {
        method: "DELETE",
      },
    );

    const data = (await response.json()) as ApiError & {
      storageCleanupPending?: number;
    };

    if (!response.ok) {
      throw new Error(
        data.message ?? "Unable to delete learner.",
      );
    }

    setLearnerToDelete(null);

    setSuccess(
      data.message ?? "Learner deleted successfully.",
    );

    // If this was the only learner on the current page,
    // move back one page when possible.
    if (learners.length === 1 && page > 1) {
      setPage((current) => current - 1);
    } else {
      await loadLearners();
    }
  } catch (err) {
    setError(
      err instanceof Error
        ? err.message
        : "Unable to delete learner.",
    );
  } finally {
    setDeletingLearnerId(null);
  }
};

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1);
    setSuccess("");
  };

  const handlePageSizeChange = (
    event: React.ChangeEvent<HTMLSelectElement>,
  ) => {
    setPageSize(Number(event.target.value));
    setPage(1);
  };

  const startItem = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, total);

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-8">

        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Link
              href="/admin"
              className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-slate-900"
            >
              <ArrowLeft size={16} />
              Back to dashboard
            </Link>

            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                <Users size={24} />
              </div>

              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  Learners
                </h1>
                <p className="text-sm text-slate-500">
                  Create and manage learner accounts.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void loadLearners()}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>

            <button
              type="button"
              onClick={() => {
                setShowForm((current) => !current);
                setError("");
                setSuccess("");
              }}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              {showForm ? <X size={17} /> : <Plus size={17} />}
              {showForm ? "Close form" : "Add learner"}
            </button>
          </div>
        </div>

        {/* Feedback */}
        {error && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <span>{error}</span>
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
          <div
            role="status"
            className="flex items-start justify-between gap-3 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
          >
            <span>{success}</span>
            <button
              type="button"
              onClick={() => setSuccess("")}
              aria-label="Dismiss success message"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* Create learner form */}
        {showForm && (
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                  <UserPlus size={20} />
                </div>

                <div>
                  <h2 className="font-semibold text-slate-900">
                    Create learner account
                  </h2>
                  <p className="text-sm text-slate-500">
                    Provide the learner&apos;s account details.
                  </p>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleCreateLearner}
              className="space-y-5 p-5 sm:p-6"
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="learner-name"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Full name
                  </label>

                  <input
                    id="learner-name"
                    type="text"
                    required
                    maxLength={150}
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    placeholder="Enter learner's full name"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="learner-email"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Email address
                  </label>

                  <input
                    id="learner-email"
                    type="email"
                    required
                    maxLength={254}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="learner@example.com"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="learner-password"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Temporary password
                  </label>

                  <div className="relative">
                    <input
                      id="learner-password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={8}
                      maxLength={72}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="At least 8 characters"
                      autoComplete="new-password"
                      className="w-full rounded-lg border border-slate-300 py-2.5 pl-3 pr-11 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword((current) => !current)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>

                  <p className="mt-1.5 text-xs text-slate-500">
                    Use at least 8 characters. Share this password securely with the learner.
                  </p>
                </div>
                <div>
  <label
    htmlFor="learner-confirm-password"
    className="mb-1.5 block text-sm font-medium text-slate-700"
  >
    Confirm password
  </label>

  <div className="relative">
    <input
      id="learner-confirm-password"
      type={showConfirmPassword ? "text" : "password"}
      required
      minLength={8}
      maxLength={72}
      value={confirmPassword}
      onChange={(event) => setConfirmPassword(event.target.value)}
      placeholder="Enter the password again"
      autoComplete="new-password"
      className="w-full rounded-lg border border-slate-300 py-2.5 pl-3 pr-11 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
    />

    <button
      type="button"
      onClick={() =>
        setShowConfirmPassword((current) => !current)
      }
      aria-label={
        showConfirmPassword ? "Hide confirm password" : "Show confirm password"
      }
      className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
    >
      {showConfirmPassword ? (
        <EyeOff size={18} />
      ) : (
        <Eye size={18} />
      )}
    </button>
  </div>

  {confirmPassword && (
    <p
      className={`mt-1.5 text-xs ${
        password === confirmPassword
          ? "text-emerald-600"
          : "text-red-600"
      }`}
    >
      {password === confirmPassword
        ? "Passwords match."
        : "Passwords do not match."}
    </p>
  )}
</div>

                <div>
                  <label
                    htmlFor="learner-class"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Current class
                  </label>

                  <select
                    id="learner-class"
                    required
                    value={classLevelId}
                    onChange={(event) => setClassLevelId(event.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="">Select class level</option>

                    {classLevels.map((level) => (
                      <option key={level.id} value={level.id}>
                        {level.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {classLevels.length === 0 && !loading && (
                <p className="text-sm text-amber-700">
                  No class levels are available. Add class levels before creating learner accounts.
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  disabled={creating}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                disabled={
                  creating ||
                  classLevels.length === 0 ||
                  !fullName.trim() ||
                  !email.trim() ||
                  !password ||
                  !confirmPassword ||
                  password !== confirmPassword ||
                  !classLevelId
                }
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {creating ? (
                    <>
                      <Loader2 size={17} className="animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Plus size={17} />
                      Create account
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Learner list */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <h2 className="font-semibold text-slate-900">
                All learners
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {total} {total === 1 ? "learner" : "learners"} registered
              </p>
            </div>

            <div className="relative w-full sm:max-w-sm">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="search"
                value={search}
                onChange={(event) => handleSearch(event.target.value)}
                placeholder="Search name or email..."
                className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-4 font-semibold">Learner</th>
                  <th className="px-6 py-4 font-semibold">Class</th>
                  <th className="px-6 py-4 font-semibold">Status</th>
                  <th className="px-6 py-4 text-right font-semibold">
                  Actions
                </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={3} className="px-6 py-16 text-center">
                      <div className="flex flex-col items-center gap-3 text-slate-500">
                        <Loader2
                          size={24}
                          className="animate-spin text-blue-600"
                        />
                        <span>Loading learners...</span>
                      </div>
                    </td>
                  </tr>
                ) : learners.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-6 py-16 text-center">
                      <div className="flex flex-col items-center gap-2 text-slate-500">
                        <Users size={30} className="text-slate-300" />
                        <p className="font-medium text-slate-700">
                          {search
                            ? "No matching learners found."
                            : "No learners yet."}
                        </p>
                        <p className="text-xs">
                          {search
                            ? "Try a different name or email."
                            : "Create your first learner account to get started."}
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  learners.map((learner) => (
                    <tr
                      key={learner.id}
                      className="transition hover:bg-slate-50"
                    >
                      <td className="px-6 py-4">
                        <p className="font-medium text-slate-900">
                          {learner.fullName}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {learner.email}
                        </p>
                      </td>

                      <td className="px-6 py-4 text-slate-600">
                        {learner.classLevel ?? "Not assigned"}
                      </td>

                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${
                            learner.isActive
                              ? "bg-green-50 text-green-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {learner.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setSuccess("");
                        setLearnerToDelete(learner);
                      }}
                      disabled={deletingLearnerId === learner.id}
                      aria-label={`Delete ${learner.fullName}`}
                      title="Delete learner"
                      className="inline-flex items-center justify-center rounded-lg border border-red-200 p-2 text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {deletingLearnerId === learner.id ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <Trash2 size={16} />
                      )}
                    </button>
                  </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-col gap-4 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
              <span>
                Showing {startItem}–{endItem} of {total}
              </span>

              <span className="text-slate-300">|</span>

              <label htmlFor="page-size">Rows:</label>

              <select
                id="page-size"
                value={pageSize}
                onChange={handlePageSizeChange}
                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-slate-700 outline-none focus:border-blue-500"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((current) => current - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft size={16} />
                Previous
              </button>

              <span className="px-2 text-sm text-slate-600">
                {page} / {Math.max(1, totalPages)}
              </span>

              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((current) => current + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </section>
      </div>
        <DeleteConfirmationModal
                isOpen={learnerToDelete !== null}
                title="Delete learner permanently?"
                description="You are about to permanently delete this learner account and its associated academic records."
                itemName={learnerToDelete?.fullName}
                itemDetails={
                  learnerToDelete ? (
                    <div className="space-y-1 text-sm">
                      <p>
                        <span className="font-medium">Email:</span>{" "}
                        {learnerToDelete.email}
                      </p>
                      <p>
                        <span className="font-medium">Class:</span>{" "}
                        {learnerToDelete.classLevel ?? "Not assigned"}
                      </p>
                    </div>
                  ) : null
                }
                warningMessage="This permanently removes the learner's enrolments, class membership history, assessment attempts and results, generated progress reports, and report delivery history. This action cannot be undone."
                confirmLabel="Delete learner permanently"
                isDeleting={deletingLearnerId !== null}
                onConfirm={handleDeleteLearner}
                onClose={() => {
                  if (!deletingLearnerId) {
                    setLearnerToDelete(null);
                  }
                }}
              />
    </main>
  );
}
