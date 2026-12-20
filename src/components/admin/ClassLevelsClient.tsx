
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Save,
  RefreshCw,
  Layers,
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
} from "lucide-react";

type ClassLevel = {
  id: string;
  name: string;
  code: string;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
};

type ClassLevelForm = {
  name: string;
  code: string;
  sortOrder: string;
};

const emptyForm: ClassLevelForm = {
  name: "",
  code: "",
  sortOrder: "0",
};

export default function ClassLevelsClient() {
  const [classLevels, setClassLevels] = useState<ClassLevel[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ClassLevelForm>(emptyForm);
  const [formOpen, setFormOpen] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadClassLevels = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/class-levels", {
        method: "GET",
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load class levels.");
      }

      const records = Array.isArray(data)
        ? data
        : data.classLevels ?? data.data ?? [];

      setClassLevels(records);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "An unexpected error occurred while loading class levels.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

useEffect(() => {
  const controller = new AbortController();

  async function fetchClassLevels() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/class-levels", {
        method: "GET",
        cache: "no-store",
        signal: controller.signal,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load class levels.");
      }

      const records = Array.isArray(data)
        ? data
        : data.classLevels ?? data.data ?? [];

      setClassLevels(records);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }

      setError(
        err instanceof Error
          ? err.message
          : "An unexpected error occurred while loading class levels.",
      );
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }

  void fetchClassLevels();

  return () => controller.abort();
}, []);

  function openCreateForm() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setSuccess("");
    setFormOpen(true);
  }

  function openEditForm(classLevel: ClassLevel) {
    setEditingId(classLevel.id);
    setForm({
      name: classLevel.name,
      code: classLevel.code,
      sortOrder: String(classLevel.sortOrder),
    });
    setError("");
    setSuccess("");
    setFormOpen(true);
  }

  function closeForm() {
    if (saving) return;

    setFormOpen(false);
    setEditingId(null);
    setForm(emptyForm);
  }

  function updateForm(field: keyof ClassLevelForm, value: string) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const name = form.name.trim();
    const code = form.code.trim().toUpperCase();
    const sortOrder = Number(form.sortOrder);

    if (!name || !code) {
      setError("Please provide both a class level name and code.");
      return;
    }

    if (!Number.isInteger(sortOrder) || sortOrder < 0) {
      setError("Sort order must be a non-negative whole number.");
      return;
    }

    setSaving(true);

    try {
      const isEditing = Boolean(editingId);

      const response = await fetch(
        isEditing
          ? `/api/admin/class-levels/${editingId}`
          : "/api/admin/class-levels",
        {
          method: isEditing ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name,
            code,
            sortOrder,
          }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save class level.");
      }

      setSuccess(
        isEditing
          ? "Class level updated successfully."
          : "Class level created successfully.",
      );

      setFormOpen(false);
      setEditingId(null);
      setForm(emptyForm);

      await loadClassLevels();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "An unexpected error occurred while saving.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(classLevel: ClassLevel) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${classLevel.name}"?\n\nThis action cannot be undone. Class levels currently in use cannot be deleted.`,
    );

    if (!confirmed) return;

    setDeletingId(classLevel.id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/admin/class-levels/${classLevel.id}`,
        {
          method: "DELETE",
        },
      );

      const data = await response.json();

      if (!response.ok) {
        const dependencyMessage =
          Array.isArray(data.dependencies) && data.dependencies.length > 0
            ? ` This class level is still connected to: ${data.dependencies.join(", ")}.`
            : "";

        throw new Error(
          `${data.message || "Unable to delete class level."}${dependencyMessage}`,
        );
      }

      setSuccess(`"${classLevel.name}" was deleted successfully.`);
      await loadClassLevels();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "An unexpected error occurred while deleting.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Total class levels
            </p>
            <Layers size={20} className="text-blue-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : classLevels.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Academic levels configured
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-500">
            Management
          </p>
          <p className="mt-3 text-lg font-semibold text-slate-900">
            Full CRUD access
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Create, view, edit and delete
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-500">
            Deletion protection
          </p>
          <p className="mt-3 text-lg font-semibold text-slate-900">
            Relationship-aware
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Levels in use cannot be deleted
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle size={19} className="mt-0.5 shrink-0" />
          <p className="whitespace-pre-line">{error}</p>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700"
        >
          <CheckCircle2 size={19} className="shrink-0" />
          {success}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Academic Class Levels
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            These levels can be assigned to programmes and curricula.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadClassLevels()}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>

          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            <Plus size={17} />
            Add Class Level
          </button>
        </div>
      </div>

      {formOpen && (
        <div className="rounded-xl border border-blue-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                {editingId ? "Edit Class Level" : "Create Class Level"}
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Enter the academic level details below.
              </p>
            </div>

            <button
              type="button"
              onClick={closeForm}
              disabled={saving}
              aria-label="Close form"
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
            >
              <X size={19} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="class-level-name"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Class Level Name
                </label>
                <input
                  id="class-level-name"
                  type="text"
                  value={form.name}
                  onChange={(event) => updateForm("name", event.target.value)}
                  placeholder="e.g. JSS 3"
                  maxLength={100}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="class-level-code"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Unique Code
                </label>
                <input
                  id="class-level-code"
                  type="text"
                  value={form.code}
                  onChange={(event) => updateForm("code", event.target.value)}
                  placeholder="e.g. JSS3"
                  maxLength={30}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm uppercase text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
                <p className="mt-1 text-xs text-slate-400">
                  Letters, numbers, hyphens and underscores.
                </p>
              </div>

              <div>
                <label
                  htmlFor="class-level-sort"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Sort Order
                </label>
                <input
                  id="class-level-sort"
                  type="number"
                  min="0"
                  step="1"
                  value={form.sortOrder}
                  onChange={(event) =>
                    updateForm("sortOrder", event.target.value)
                  }
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
                <p className="mt-1 text-xs text-slate-400">
                  Controls display order.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? (
                  <LoaderCircle size={17} className="animate-spin" />
                ) : (
                  <Save size={17} />
                )}
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Save Changes"
                    : "Create Class Level"}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="font-semibold text-slate-900">
              Class Level Records
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Academic levels currently registered in the system.
            </p>
          </div>

          {!loading && (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              {classLevels.length} records
            </span>
          )}
        </div>

        {loading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-16 animate-pulse rounded-lg bg-slate-100"
              />
            ))}
          </div>
        ) : classLevels.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-blue-600">
              <Layers size={25} />
            </div>
            <h3 className="mt-4 font-semibold text-slate-900">
              No class levels found
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              Create your first academic class level to get started.
            </p>
            <button
              type="button"
              onClick={openCreateForm}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              <Plus size={17} />
              Add Class Level
            </button>
          </div>
        ) : (
          <>
            <div className="hidden grid-cols-[1fr_140px_100px_130px] gap-4 bg-slate-50 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 sm:grid">
              <span>Class Level</span>
              <span>Code</span>
              <span>Sort Order</span>
              <span className="text-right">Actions</span>
            </div>

            <div className="divide-y divide-slate-100">
              {classLevels.map((classLevel) => (
                <div
                  key={classLevel.id}
                  className="grid gap-3 px-5 py-4 transition hover:bg-slate-50 sm:grid-cols-[1fr_140px_100px_130px] sm:items-center sm:gap-4"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">
                      {classLevel.name}
                    </p>
                    <p className="mt-1 text-xs text-slate-400 sm:hidden">
                      Code: {classLevel.code} · Sort order:{" "}
                      {classLevel.sortOrder}
                    </p>
                  </div>

                  <div className="hidden sm:block">
                    <span className="inline-flex rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                      {classLevel.code}
                    </span>
                  </div>

                  <p className="hidden text-sm text-slate-600 sm:block">
                    {classLevel.sortOrder}
                  </p>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => openEditForm(classLevel)}
                      disabled={Boolean(deletingId)}
                      title="Edit class level"
                      aria-label={`Edit ${classLevel.name}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
                    >
                      <Pencil size={14} />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDelete(classLevel)}
                      disabled={Boolean(deletingId)}
                      title="Delete class level"
                      aria-label={`Delete ${classLevel.name}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                    >
                      {deletingId === classLevel.id ? (
                        <LoaderCircle size={14} className="animate-spin" />
                      ) : (
                        <Trash2 size={14} />
                      )}
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        <AlertCircle size={18} className="mt-0.5 shrink-0" />
        <p className="leading-6">
          <strong>Important:</strong> Class levels may be referenced by
          programmes, curricula, assessments, learners and teaching classes.
          The system protects these relationships by preventing deletion
          while a class level is still in use.
        </p>
      </div>
    </div>
  );
}
