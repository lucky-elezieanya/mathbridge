"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Archive,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Edit,
  Loader2,
  Plus,
  RefreshCw,
  School,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";

type ClassStatus = "active" | "inactive" | "completed" | "archived";

type ClassLevel = {
  id: string;
  name: string;
  code: string;
  sortOrder: number;
};

type ProgrammeClassLevel = {
  id: string;
  name: string;
  code?: string;
};

type Programme = {
  id: string;
  name: string;
  shortName?: string;
  isActive: boolean;
  classLevels?: ProgrammeClassLevel[];
};

type TeachingClass = {
  id: string;
  name: string;
  description: string | null;
  status: ClassStatus;
  programmeId: string;
  classLevelId: string;
  createdAt?: string;
  updatedAt?: string;
};

type ClassForm = {
  name: string;
  description: string;
  programmeId: string;
  classLevelId: string;
  status: ClassStatus;
};

const emptyForm: ClassForm = {
  name: "",
  description: "",
  programmeId: "",
  classLevelId: "",
  status: "active",
};

const statuses: { value: ClassStatus; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "completed", label: "Completed" },
  { value: "archived", label: "Archived" },
];

function getErrorMessage(data: unknown, fallback: string) {
  if (
    data &&
    typeof data === "object" &&
    "message" in data &&
    typeof data.message === "string"
  ) {
    return data.message;
  }

  return fallback;
}

function statusStyle(status: ClassStatus) {
  switch (status) {
    case "active":
      return "bg-green-50 text-green-700 ring-green-600/20";
    case "inactive":
      return "bg-amber-50 text-amber-700 ring-amber-600/20";
    case "completed":
      return "bg-blue-50 text-blue-700 ring-blue-600/20";
    case "archived":
      return "bg-slate-100 text-slate-600 ring-slate-500/20";
  }
}

export default function TeachingClassesClient() {
  const [teachingClasses, setTeachingClasses] = useState<TeachingClass[]>([]);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [classLevels, setClassLevels] = useState<ClassLevel[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ClassForm>(emptyForm);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [classesResponse, programmesResponse, levelsResponse] =
        await Promise.all([
          fetch("/api/admin/teaching-classes", { cache: "no-store" }),
          fetch("/api/admin/programmes", { cache: "no-store" }),
          fetch("/api/admin/class-levels", { cache: "no-store" }),
        ]);

      const [classesData, programmesData, levelsData] = await Promise.all([
        classesResponse.json(),
        programmesResponse.json(),
        levelsResponse.json(),
      ]);

      if (!classesResponse.ok) {
        throw new Error(
          getErrorMessage(classesData, "Unable to load teaching classes."),
        );
      }

      if (!programmesResponse.ok) {
        throw new Error(
          getErrorMessage(programmesData, "Unable to load programmes."),
        );
      }

      if (!levelsResponse.ok) {
        throw new Error(
          getErrorMessage(levelsData, "Unable to load class levels."),
        );
      }

      setTeachingClasses(
        Array.isArray(classesData)
          ? classesData
          : classesData.teachingClasses ?? [],
      );

      setProgrammes(
        Array.isArray(programmesData)
          ? programmesData
          : programmesData.programmes ?? [],
      );

      setClassLevels(
        Array.isArray(levelsData)
          ? levelsData
          : levelsData.classLevels ?? [],
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load management data.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function initialise() {
      setLoading(true);
      setError("");

      try {
        const [classesResponse, programmesResponse, levelsResponse] =
          await Promise.all([
            fetch("/api/admin/teaching-classes", {
              cache: "no-store",
              signal: controller.signal,
            }),
            fetch("/api/admin/programmes", {
              cache: "no-store",
              signal: controller.signal,
            }),
            fetch("/api/admin/class-levels", {
              cache: "no-store",
              signal: controller.signal,
            }),
          ]);

        const [classesData, programmesData, levelsData] = await Promise.all([
          classesResponse.json(),
          programmesResponse.json(),
          levelsResponse.json(),
        ]);

        if (!classesResponse.ok) {
          throw new Error(
            getErrorMessage(classesData, "Unable to load teaching classes."),
          );
        }

        if (!programmesResponse.ok) {
          throw new Error(
            getErrorMessage(programmesData, "Unable to load programmes."),
          );
        }

        if (!levelsResponse.ok) {
          throw new Error(
            getErrorMessage(levelsData, "Unable to load class levels."),
          );
        }

        if (controller.signal.aborted) return;

        setTeachingClasses(
          Array.isArray(classesData)
            ? classesData
            : classesData.teachingClasses ?? [],
        );

        setProgrammes(
          Array.isArray(programmesData)
            ? programmesData
            : programmesData.programmes ?? [],
        );

        setClassLevels(
          Array.isArray(levelsData)
            ? levelsData
            : levelsData.classLevels ?? [],
        );
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load management data.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void initialise();

    return () => controller.abort();
  }, []);

  const availableLevels = useMemo(() => {
    const selectedProgramme = programmes.find(
      (programme) => programme.id === form.programmeId,
    );

    if (!selectedProgramme) return [];

    // Restrict the choices to academic levels assigned to this programme.
    const assignedLevelIds = new Set(
      (selectedProgramme.classLevels ?? []).map((level) => level.id),
    );

    return classLevels.filter((level) => assignedLevelIds.has(level.id));
  }, [programmes, classLevels, form.programmeId]);

  const programmeMap = useMemo(
    () => new Map(programmes.map((programme) => [programme.id, programme])),
    [programmes],
  );

  const levelMap = useMemo(
    () => new Map(classLevels.map((level) => [level.id, level])),
    [classLevels],
  );

  const filteredClasses = useMemo(() => {
    const query = search.trim().toLowerCase();

    return teachingClasses.filter((item) => {
      const programmeName =
        programmeMap.get(item.programmeId)?.name ?? "";
      const levelName = levelMap.get(item.classLevelId)?.name ?? "";

      const matchesSearch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        programmeName.toLowerCase().includes(query) ||
        levelName.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "all" || item.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [teachingClasses, programmeMap, levelMap, search, statusFilter]);

  const activeCount = teachingClasses.filter(
    (item) => item.status === "active",
  ).length;

  const completedCount = teachingClasses.filter(
    (item) => item.status === "completed",
  ).length;

  function updateForm<K extends keyof ClassForm>(
    field: K,
    value: ClassForm[K],
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
      ...(field === "programmeId" ? { classLevelId: "" } : {}),
    }));
  }

  function openCreateForm() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function openEditForm(item: TeachingClass) {
    setEditingId(item.id);
    setForm({
      name: item.name,
      description: item.description ?? "",
      programmeId: item.programmeId,
      classLevelId: item.classLevelId,
      status: item.status,
    });
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function closeForm() {
    if (saving) return;

    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!form.name.trim()) {
      setError("Enter a name for this teaching class.");
      return;
    }

    if (!form.programmeId || !form.classLevelId) {
      setError("Select both a programme and an academic class level.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(
        editingId
          ? `/api/admin/teaching-classes/${editingId}`
          : "/api/admin/teaching-classes",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: form.name.trim(),
            description: form.description.trim() || null,
            programmeId: form.programmeId,
            classLevelId: form.classLevelId,
            status: form.status,
          }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Unable to save the teaching class."),
        );
      }

      setSuccess(
        editingId
          ? "Teaching class updated successfully."
          : "Teaching class created successfully.",
      );

      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save the teaching class.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: TeachingClass) {
    const confirmed = window.confirm(
      `Delete "${item.name}"?\n\nA teaching class with membership history cannot be deleted. You can archive it instead.`,
    );

    if (!confirmed) return;

    setDeletingId(item.id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/admin/teaching-classes/${item.id}`,
        { method: "DELETE" },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Unable to delete the teaching class."),
        );
      }

      setSuccess("Teaching class deleted successfully.");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete the teaching class.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function handleStatusChange(
    item: TeachingClass,
    status: ClassStatus,
  ) {
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/admin/teaching-classes/${item.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Unable to update the class status."),
        );
      }

      setSuccess(`${item.name} status updated.`);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update class status.",
      );
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-blue-700">
            <School className="h-4 w-4" />
            Academic Operations
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Teaching Class Management
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Create and manage teaching groups, batches, and their academic
            programme assignments.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Create Teaching Class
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

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Total Classes</p>
            <BookOpen className="h-5 w-5 text-blue-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : teachingClasses.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">All teaching batches</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Active Classes</p>
            <Users className="h-5 w-5 text-green-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : activeCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Currently running</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Completed</p>
            <CheckCircle2 className="h-5 w-5 text-blue-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : completedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Finished teaching batches</p>
        </div>
      </div>

      {showForm && (
        <section className="rounded-xl border border-blue-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {editingId ? "Edit Teaching Class" : "Create Teaching Class"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Assign this batch to a programme and one of its academic levels.
              </p>
            </div>

            <button
              type="button"
              onClick={closeForm}
              disabled={saving}
              aria-label="Close form"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="class-name"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Teaching Class Name
                </label>
                <input
                  id="class-name"
                  value={form.name}
                  onChange={(event) => updateForm("name", event.target.value)}
                  placeholder="e.g. JSS3 January Batch"
                  maxLength={100}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="class-status"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Status
                </label>
                <div className="relative">
                  <select
                    id="class-status"
                    value={form.status}
                    onChange={(event) =>
                      updateForm("status", event.target.value as ClassStatus)
                    }
                    className="w-full appearance-none rounded-lg border border-slate-300 bg-white px-3 py-2.5 pr-9 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  >
                    {statuses.map((status) => (
                      <option key={status.value} value={status.value}>
                        {status.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-slate-400" />
                </div>
              </div>

              <div>
                <label
                  htmlFor="class-programme"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Programme
                </label>
                <div className="relative">
                  <select
                    id="class-programme"
                    value={form.programmeId}
                    onChange={(event) =>
                      updateForm("programmeId", event.target.value)
                    }
                    required
                    className="w-full appearance-none rounded-lg border border-slate-300 bg-white px-3 py-2.5 pr-9 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="">Select a programme</option>
                    {programmes.map((programme) => (
                      <option key={programme.id} value={programme.id}>
                        {programme.name}
                        {!programme.isActive ? " (Inactive)" : ""}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-slate-400" />
                </div>
              </div>

              <div>
                <label
                  htmlFor="class-level"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Academic Class Level
                </label>
                <div className="relative">
                  <select
                    id="class-level"
                    value={form.classLevelId}
                    onChange={(event) =>
                      updateForm("classLevelId", event.target.value)
                    }
                    required
                    disabled={!form.programmeId}
                    className="w-full appearance-none rounded-lg border border-slate-300 bg-white px-3 py-2.5 pr-9 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100"
                  >
                    <option value="">
                      {form.programmeId
                        ? "Select an academic level"
                        : "Select a programme first"}
                    </option>
                    {availableLevels.map((level) => (
                      <option key={level.id} value={level.id}>
                        {level.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-slate-400" />
                </div>
                {form.programmeId && availableLevels.length === 0 && (
                  <p className="mt-2 text-xs text-amber-700">
                    No academic levels are assigned to this programme yet.
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="class-description"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Description <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <textarea
                id="class-description"
                value={form.description}
                onChange={(event) =>
                  updateForm("description", event.target.value)
                }
                placeholder="Briefly describe this teaching batch..."
                rows={3}
                maxLength={1000}
                className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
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
                disabled={saving || availableLevels.length === 0}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingId ? "Save Changes" : "Create Teaching Class"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">Teaching Classes</h2>
            <p className="mt-1 text-sm text-slate-500">
              Manage your teaching groups and batches.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        <div className="grid gap-3 border-b border-slate-100 p-5 sm:grid-cols-[1fr_190px]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by class, programme, or level..."
              className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            <option value="all">All statuses</option>
            {statuses.map((status) => (
              <option key={status.value} value={status.value}>
                {status.label}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="space-y-4 p-5">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-20 animate-pulse rounded-lg bg-slate-100"
              />
            ))}
          </div>
        ) : filteredClasses.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
              <BookOpen className="h-6 w-6 text-slate-400" />
            </div>
            <h3 className="mt-4 font-semibold text-slate-900">
              {teachingClasses.length === 0
                ? "No teaching classes yet"
                : "No matching teaching classes"}
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
              {teachingClasses.length === 0
                ? "Create your first teaching batch to start organising learners into groups."
                : "Try changing your search term or status filter."}
            </p>
            {teachingClasses.length === 0 && (
              <button
                type="button"
                onClick={openCreateForm}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                Create Teaching Class
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredClasses.map((item) => {
              const programme = programmeMap.get(item.programmeId);
              const level = levelMap.get(item.classLevelId);

              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-4 p-5 transition hover:bg-slate-50/70 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-slate-900">
                        {item.name}
                      </h3>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium capitalize ring-1 ring-inset ${statusStyle(item.status)}`}
                      >
                        {item.status}
                      </span>
                    </div>

                    {item.description && (
                      <p className="mt-1 max-w-2xl text-sm text-slate-500">
                        {item.description}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <BookOpen className="h-3.5 w-3.5" />
                        {programme?.name ?? "Programme unavailable"}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <School className="h-3.5 w-3.5" />
                        {level?.name ?? "Class level unavailable"}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <select
                        aria-label={`Change status for ${item.name}`}
                        value={item.status}
                        onChange={(event) =>
                          void handleStatusChange(
                            item,
                            event.target.value as ClassStatus,
                          )
                        }
                        className="appearance-none rounded-lg border border-slate-200 bg-white py-2 pl-3 pr-8 text-xs font-medium text-slate-700 outline-none focus:border-blue-500"
                      >
                        {statuses.map((status) => (
                          <option key={status.value} value={status.value}>
                            {status.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    </div>

                    <Link
                href={`/admin/teaching-classes/${item.id}/members`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-700 transition hover:bg-blue-100"
              >
                <Users className="h-3.5 w-3.5" />
                Manage Members
              </Link>

                    <button
                      type="button"
                      onClick={() => openEditForm(item)}
                      title="Edit teaching class"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                    >
                      <Edit className="h-3.5 w-3.5" />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDelete(item)}
                      disabled={deletingId === item.id}
                      title="Delete teaching class"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-red-600 transition hover:border-red-200 hover:bg-red-50 disabled:opacity-50"
                    >
                      {deletingId === item.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex flex-col gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>
            Showing {filteredClasses.length} of {teachingClasses.length} classes
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Archive className="h-3.5 w-3.5" />
            Classes with membership history cannot be deleted.
          </span>
        </div>
      </section>
    </div>
  );
}
