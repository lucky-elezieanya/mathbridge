
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  X,
  AlertCircle,
  Save,
  Trash2,
  AlertTriangle,
} from "lucide-react";

type Subject = {
  id: string;
  name: string;
  code: string;
};

type SubjectForm = {
  name: string;
  code: string;
};

export default function SubjectsClient() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [subjectToDelete, setSubjectToDelete] = useState<Subject | null>(null);

  const [form, setForm] = useState<SubjectForm>({
    name: "",
    code: "",
  });

  const loadSubjects = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/admin/subjects", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load subjects.");
      }

      setSubjects(Array.isArray(data.subjects) ? data.subjects : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load subjects.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSubjects();
  }, [loadSubjects]);

  const filteredSubjects = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return subjects;

    return subjects.filter(
      (subject) =>
        subject.name.toLowerCase().includes(query) ||
        subject.code.toLowerCase().includes(query),
    );
  }, [subjects, search]);

  function resetForm() {
    setForm({ name: "", code: "" });
    setEditingSubject(null);
  }

  function startEditing(subject: Subject) {
    setEditingSubject(subject);
    setForm({
      name: subject.name,
      code: subject.code,
    });
    setError("");
    setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const name = form.name.trim();
    const code = form.code.trim();

    if (!name || !code) {
      setError("Enter both a subject name and subject code.");
      return;
    }

    if (name.length > 100) {
      setError("Subject name cannot exceed 100 characters.");
      return;
    }

    if (code.length > 30 || !/^[a-zA-Z0-9\s-]+$/.test(code)) {
      setError("Subject code must contain only letters, numbers, and hyphens.");
      return;
    }

    try {
      setSaving(true);

      const response = await fetch(
        editingSubject
          ? `/api/admin/subjects/${editingSubject.id}`
          : "/api/admin/subjects",
        {
          method: editingSubject ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ name, code }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save subject.");
      }

      setSuccess(
        editingSubject
          ? "Subject updated successfully."
          : "Subject created successfully.",
      );

      resetForm();
      await loadSubjects();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save subject.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!subjectToDelete) return;

    setError("");
    setSuccess("");

    try {
      setDeleting(true);

      const response = await fetch(
        `/api/admin/subjects/${subjectToDelete.id}`,
        {
          method: "DELETE",
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete subject.");
      }

      if (editingSubject?.id === subjectToDelete.id) {
        resetForm();
      }

      setSubjectToDelete(null);
      setSuccess(
        `${subjectToDelete.name} was deleted successfully.`,
      );

      await loadSubjects();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete subject.",
      );
      setSubjectToDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/admin"
            className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-gray-500 transition hover:text-blue-600"
          >
            <ArrowLeft size={16} />
            Back to dashboard
          </Link>

          <h1 className="text-2xl font-bold text-gray-900">
            Subject Management
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Create and maintain the subjects available across MathBridge Academy.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadSubjects()}
          disabled={loading || deleting || saving}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-60"
        >
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{success}</p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.85fr)]">
        <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-5 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-50 p-2.5 text-blue-600">
                <BookOpen size={20} />
              </div>
              <div>
                <h2 className="font-bold text-gray-900">Subjects</h2>
                <p className="text-sm text-gray-500">
                  {subjects.length} {subjects.length === 1 ? "subject" : "subjects"} registered
                </p>
              </div>
            </div>
          </div>

          <div className="border-b border-gray-100 p-5 sm:px-6">
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by subject name or code..."
                className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          {loading ? (
            <div className="space-y-4 p-6">
              {[1, 2, 3, 4].map((item) => (
                <div
                  key={item}
                  className="flex animate-pulse items-center justify-between"
                >
                  <div className="space-y-2">
                    <div className="h-4 w-36 rounded bg-gray-200" />
                    <div className="h-3 w-20 rounded bg-gray-100" />
                  </div>
                  <div className="h-9 w-20 rounded bg-gray-100" />
                </div>
              ))}
            </div>
          ) : filteredSubjects.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <BookOpen className="mx-auto h-9 w-9 text-gray-300" />
              <p className="mt-3 font-semibold text-gray-800">
                {search ? "No matching subjects" : "No subjects yet"}
              </p>
              <p className="mt-1 text-sm text-gray-500">
                {search
                  ? "Try another search term."
                  : "Create your first subject using the form."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredSubjects.map((subject) => (
                <div
                  key={subject.id}
                  className="flex items-center justify-between gap-3 px-5 py-4 transition hover:bg-gray-50 sm:px-6"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-gray-900">
                      {subject.name}
                    </p>
                    <span className="mt-1 inline-flex rounded-md bg-gray-100 px-2 py-1 text-xs font-semibold tracking-wide text-gray-600">
                      {subject.code}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEditing(subject)}
                      disabled={deleting}
                      className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
                    >
                      <Edit3 size={15} />
                      <span className="hidden sm:inline">Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setSuccess("");
                        setSubjectToDelete(subject);
                      }}
                      disabled={deleting || saving}
                      aria-label={`Delete ${subject.name}`}
                      title="Delete subject"
                      className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-white p-2 text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="h-fit rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-5 sm:px-6">
            <div className="rounded-lg bg-green-50 p-2.5 text-green-600">
              {editingSubject ? <Edit3 size={20} /> : <Plus size={20} />}
            </div>
            <div>
              <h2 className="font-bold text-gray-900">
                {editingSubject ? "Edit Subject" : "Create Subject"}
              </h2>
              <p className="text-sm text-gray-500">
                {editingSubject
                  ? "Update the subject details."
                  : "Add a new academic subject."}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
            <label className="block">
              <span className="text-sm font-semibold text-gray-800">
                Subject Name
              </span>
              <input
                type="text"
                required
                maxLength={100}
                value={form.name}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                placeholder="e.g. Mathematics"
                className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
              <span className="mt-1 block text-xs text-gray-400">
                Maximum 100 characters.
              </span>
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-gray-800">
                Subject Code
              </span>
              <input
                type="text"
                required
                maxLength={30}
                value={form.code}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    code: event.target.value.toUpperCase(),
                  }))
                }
                placeholder="e.g. MATHEMATICS"
                className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm uppercase outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
              <span className="mt-1 block text-xs text-gray-400">
                Letters, numbers and hyphens only. Spaces are converted to hyphens.
              </span>
            </label>

            <div className="flex flex-col gap-2 border-t border-gray-100 pt-5 sm:flex-row">
              <button
                type="submit"
                disabled={saving || deleting}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : editingSubject ? (
                  <Save size={17} />
                ) : (
                  <Plus size={17} />
                )}
                {saving
                  ? "Saving..."
                  : editingSubject
                    ? "Save Changes"
                    : "Create Subject"}
              </button>

              {editingSubject && (
                <button
                  type="button"
                  onClick={resetForm}
                  disabled={saving || deleting}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-60"
                >
                  <X size={16} />
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>
      </div>

      {subjectToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/50 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget && !deleting) {
              setSubjectToDelete(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-subject-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
              <AlertTriangle size={24} />
            </div>

            <h2
              id="delete-subject-title"
              className="mt-4 text-lg font-bold text-gray-900"
            >
              Delete subject?
            </h2>

            <p className="mt-2 text-sm leading-6 text-gray-600">
              Are you sure you want to delete this subject? This action cannot
              be undone.
            </p>

            <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50 p-4">
              <p className="font-semibold text-gray-900">
                {subjectToDelete.name}
              </p>
              <span className="mt-1 inline-flex rounded-md bg-gray-200 px-2 py-1 text-xs font-semibold tracking-wide text-gray-700">
                {subjectToDelete.code}
              </span>
            </div>

            <p className="mt-3 text-xs leading-5 text-gray-500">
              Subjects with existing topics cannot be deleted. Remove or
              reassign those topics first.
            </p>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setSubjectToDelete(null)}
                disabled={deleting}
                className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-60"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => void handleDelete()}
                disabled={deleting}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deleting ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Trash2 size={16} />
                )}
                {deleting ? "Deleting..." : "Yes, delete subject"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
