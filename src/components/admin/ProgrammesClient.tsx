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
  ExternalLink,
  GraduationCap,
} from "lucide-react";

type Subject = {
  id: string;
  name: string;
  code: string;
};

type ClassLevel = {
  id: string;
  name: string;
  code: string;
  sortOrder: number;
};

type ExamBody = {
  id: string;
  name: string;
  code: string;
};

type Programme = {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  category: string;
  description: string | null;
  introduction: string | null;
  objectives: string[];
  learningFeatures: string[];
  assessmentFeatures: string[];
  isActive: boolean;
  checkoutUrl: string | null;
  price: number;
  subjectId: string;
  subject: Subject;
  classLevels: ClassLevel[];
  examBodies: ExamBody[];
  createdAt: string;
  updatedAt: string;
};

type ProgrammeForm = {
  name: string;
  shortName: string;
  slug: string;
  category: string;
  description: string;
  introduction: string;
  objectives: string;
  learningFeatures: string;
  assessmentFeatures: string;
  subjectId: string;
  classLevelIds: string[];
  examBodyIds: string[];
  price: string;
  checkoutUrl: string;
  isActive: boolean;
};

type ProgrammeApiResponse = {
  programmes: Programme[];
  filters: {
    subjects: Subject[];
    classLevels: ClassLevel[];
    examBodies: ExamBody[];
  };
};

const initialForm: ProgrammeForm = {
  name: "",
  shortName: "",
  slug: "",
  category: "",
  description: "",
  introduction: "",
  objectives: "",
  learningFeatures: "",
  assessmentFeatures: "",
  subjectId: "",
  classLevelIds: [],
  examBodyIds: [],
  price: "",
  checkoutUrl: "",
  isActive: true,
};

function generateSlug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function formatPrice(price: number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 2,
  }).format(price);
}

// Convert newline-delimited textarea content into a clean string array.
function parseTextList(value: string): string[] {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

// Convert database string arrays into newline-delimited textarea content.
function formatTextList(value: string[] | null | undefined): string {
  return Array.isArray(value) ? value.join("\n") : "";
}

export default function ProgrammesClient() {
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classLevels, setClassLevels] = useState<ClassLevel[]>([]);
  const [examBodies, setExamBodies] = useState<ExamBody[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");

  const [editingProgramme, setEditingProgramme] =
    useState<Programme | null>(null);

  const [programmeToDelete, setProgrammeToDelete] =
    useState<Programme | null>(null);

  const [form, setForm] = useState<ProgrammeForm>(initialForm);

  const loadProgrammes = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/admin/programmes", {
        cache: "no-store",
      });

      const data: ProgrammeApiResponse & { message?: string } =
        await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load programmes.");
      }

      setProgrammes(
        Array.isArray(data.programmes) ? data.programmes : [],
      );

      setSubjects(
        Array.isArray(data.filters?.subjects) ? data.filters.subjects : [],
      );

      setClassLevels(
        Array.isArray(data.filters?.classLevels)
          ? data.filters.classLevels
          : [],
      );

      setExamBodies(
        Array.isArray(data.filters?.examBodies)
          ? data.filters.examBodies
          : [],
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load programmes.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const fetchProgrammes = async () => {
      await loadProgrammes();
    };
    fetchProgrammes();
  }, [loadProgrammes]);

  const filteredProgrammes = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return programmes;

    return programmes.filter((programme) => {
      return (
        programme.name.toLowerCase().includes(query) ||
        programme.shortName.toLowerCase().includes(query) ||
        programme.slug.toLowerCase().includes(query) ||
        programme.category.toLowerCase().includes(query) ||
        programme.subject?.name.toLowerCase().includes(query) ||
        programme.classLevels.some((level) =>
          level.name.toLowerCase().includes(query),
        ) ||
        programme.examBodies.some((body) =>
          body.name.toLowerCase().includes(query),
        )
      );
    });
  }, [programmes, search]);

  function resetForm() {
    setForm(initialForm);
    setEditingProgramme(null);
  }

  function startEditing(programme: Programme) {
    setEditingProgramme(programme);

    setForm({
      name: programme.name,
      shortName: programme.shortName,
      slug: programme.slug,
      category: programme.category,
      description: programme.description ?? "",
      introduction: programme.introduction ?? "",
      objectives: formatTextList(programme.objectives),
      learningFeatures: formatTextList(programme.learningFeatures),
      assessmentFeatures: formatTextList(programme.assessmentFeatures),
      subjectId: programme.subjectId,
      classLevelIds: programme.classLevels.map((level) => level.id),
      examBodyIds: programme.examBodies.map((body) => body.id),
      price: String(programme.price),
      checkoutUrl: programme.checkoutUrl ?? "",
      isActive: programme.isActive,
    });

    setError("");
    setSuccess("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  function updateForm<K extends keyof ProgrammeForm>(
    field: K,
    value: ProgrammeForm[K],
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function toggleSelection(
    field: "classLevelIds" | "examBodyIds",
    id: string,
  ) {
    setForm((current) => {
      const selected = current[field];

      return {
        ...current,
        [field]: selected.includes(id)
          ? selected.filter((item) => item !== id)
          : [...selected, id],
      };
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");

    const name = form.name.trim();
    const shortName = form.shortName.trim();
    const slug = generateSlug(form.slug || form.name);
    const category = form.category.trim();
    const description = form.description.trim();
    const introduction = form.introduction.trim();
    const objectives = parseTextList(form.objectives);
    const learningFeatures = parseTextList(form.learningFeatures);
    const assessmentFeatures = parseTextList(form.assessmentFeatures);
    const price = form.price.trim();
    const checkoutUrl = form.checkoutUrl.trim();

    if (!name) {
      setError("Enter a programme name.");
      return;
    }

    if (name.length > 150) {
      setError("Programme name cannot exceed 150 characters.");
      return;
    }

    if (!shortName) {
      setError("Enter a short programme name.");
      return;
    }

    if (shortName.length > 100) {
      setError("Short programme name cannot exceed 100 characters.");
      return;
    }

    if (!slug || slug.length > 120) {
      setError("Enter a valid programme URL slug.");
      return;
    }

    if (!category) {
      setError("Enter a programme category.");
      return;
    }

    if (category.length > 100) {
      setError("Programme category cannot exceed 100 characters.");
      return;
    }

    if (description.length > 2000) {
      setError("Description cannot exceed 2,000 characters.");
      return;
    }

    if (introduction.length > 5000) {
      setError("Introduction cannot exceed 5,000 characters.");
      return;
    }

    const featureLists = [
      { name: "Objectives", items: objectives },
      { name: "Learning features", items: learningFeatures },
      { name: "Assessment features", items: assessmentFeatures },
    ];

    for (const list of featureLists) {
      if (list.items.length > 30) {
        setError(`${list.name} cannot contain more than 30 items.`);
        return;
      }

      if (list.items.some((item) => item.length > 500)) {
        setError(`${list.name} items cannot exceed 500 characters.`);
        return;
      }
    }

    if (!form.subjectId) {
      setError("Select a subject for this programme.");
      return;
    }

    if (form.classLevelIds.length === 0) {
      setError("Select at least one class level.");
      return;
    }

    if (!/^\d{1,8}(\.\d{1,2})?$/.test(price) || Number(price) <= 0) {
      setError(
        "Enter a valid programme price greater than zero, with no more than two decimal places.",
      );
      return;
    }

    if (checkoutUrl) {
      try {
        const parsedUrl = new URL(checkoutUrl);

        if (parsedUrl.protocol !== "https:") {
          throw new Error("HTTPS required");
        }
      } catch {
        setError("Enter a valid HTTPS Selar checkout URL.");
        return;
      }
    }

    const payload = {
      name,
      shortName,
      slug,
      category,
      description,
      introduction,
      objectives,
      learningFeatures,
      assessmentFeatures,
      subjectId: form.subjectId,
      classLevelIds: form.classLevelIds,
      examBodyIds: form.examBodyIds,
      price,
      checkoutUrl,
      isActive: form.isActive,
    };

    try {
      setSaving(true);

      const response = await fetch(
        editingProgramme
          ? `/api/admin/programmes/${editingProgramme.id}`
          : "/api/admin/programmes",
        {
          method: editingProgramme ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save programme.");
      }

      setSuccess(
        editingProgramme
          ? "Programme updated successfully."
          : "Programme created successfully.",
      );

      resetForm();

      await loadProgrammes();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save programme.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!programmeToDelete) return;

    setError("");
    setSuccess("");

    try {
      setDeleting(true);

      const response = await fetch(
        `/api/admin/programmes/${programmeToDelete.id}`,
        {
          method: "DELETE",
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete programme.");
      }

      if (editingProgramme?.id === programmeToDelete.id) {
        resetForm();
      }

      setSuccess(
        `${programmeToDelete.name} was deleted successfully.`,
      );

      setProgrammeToDelete(null);

      await loadProgrammes();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete programme.",
      );

      setProgrammeToDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Page heading */}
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
            Programme Management
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Create and manage learning programmes, their content, pricing
            and payment checkout links.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadProgrammes()}
          disabled={loading || deleting || saving}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-60"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      {/* Feedback */}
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

      {/* Main layout */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(340px,0.9fr)]">
        {/* Programme listing */}
        <section className="min-w-0 rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-5 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-50 p-2.5 text-blue-600">
                <GraduationCap size={20} />
              </div>

              <div>
                <h2 className="font-bold text-gray-900">Programmes</h2>
                <p className="text-sm text-gray-500">
                  {programmes.length}{" "}
                  {programmes.length === 1 ? "programme" : "programmes"}{" "}
                  registered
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
                placeholder="Search programmes, subjects or classes..."
                className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          {loading ? (
            <div className="space-y-5 p-6">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="animate-pulse space-y-3 border-b border-gray-100 pb-5 last:border-0"
                >
                  <div className="h-4 w-40 rounded bg-gray-200" />
                  <div className="h-3 w-28 rounded bg-gray-100" />
                  <div className="h-3 w-full rounded bg-gray-100" />
                  <div className="h-8 w-24 rounded bg-gray-100" />
                </div>
              ))}
            </div>
          ) : filteredProgrammes.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <GraduationCap className="mx-auto h-9 w-9 text-gray-300" />

              <p className="mt-3 font-semibold text-gray-800">
                {search ? "No matching programmes" : "No programmes yet"}
              </p>

              <p className="mt-1 text-sm text-gray-500">
                {search
                  ? "Try another search term."
                  : "Create your first programme using the form."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredProgrammes.map((programme) => (
                <div
                  key={programme.id}
                  className="space-y-4 px-5 py-5 transition hover:bg-gray-50 sm:px-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-gray-900">
                        {programme.name}
                      </h3>

                      <p className="mt-1 text-xs text-gray-500">
                        {programme.shortName} · {programme.category}
                      </p>

                      <p className="mt-1 break-all text-xs text-gray-400">
                        /{programme.slug}
                      </p>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                        programme.isActive
                          ? "bg-green-50 text-green-700"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {programme.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                      Programme price
                    </p>

                    <p className="mt-1 text-lg font-bold text-gray-900">
                      {formatPrice(programme.price)}
                    </p>
                  </div>

                  <div className="space-y-2 text-sm">
                    <p className="text-gray-600">
                      <span className="font-semibold text-gray-800">
                        Subject:
                      </span>{" "}
                      {programme.subject?.name ?? "Unknown"}
                    </p>

                    <div>
                      <span className="font-semibold text-gray-800">
                        Class levels:
                      </span>

                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {programme.classLevels.map((level) => (
                          <span
                            key={level.id}
                            className="rounded-md bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700"
                          >
                            {level.name}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="font-semibold text-gray-800">
                        Exam bodies:
                      </span>

                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {programme.examBodies.length > 0 ? (
                          programme.examBodies.map((body) => (
                            <span
                              key={body.id}
                              className="rounded-md bg-purple-50 px-2 py-1 text-xs font-medium text-purple-700"
                            >
                              {body.name}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-gray-400">
                            None assigned
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {programme.description && (
                    <p className="line-clamp-2 text-sm leading-5 text-gray-500">
                      {programme.description}
                    </p>
                  )}

                  {programme.checkoutUrl && (
                    <a
                      href={programme.checkoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700"
                    >
                      View checkout page
                      <ExternalLink size={14} />
                    </a>
                  )}

                  <div className="flex items-center gap-2 border-t border-gray-100 pt-3">
                    <button
                      type="button"
                      onClick={() => startEditing(programme)}
                      disabled={deleting || saving}
                      className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
                    >
                      <Edit3 size={15} />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setSuccess("");
                        setProgrammeToDelete(programme);
                      }}
                      disabled={deleting || saving}
                      aria-label={`Delete ${programme.name}`}
                      title="Delete programme"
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

        {/* Create/Edit form */}
        <section className="h-fit min-w-0 rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-5 sm:px-6">
            <div className="rounded-lg bg-green-50 p-2.5 text-green-600">
              {editingProgramme ? <Edit3 size={20} /> : <Plus size={20} />}
            </div>

            <div>
              <h2 className="font-bold text-gray-900">
                {editingProgramme ? "Edit Programme" : "Create Programme"}
              </h2>

              <p className="text-sm text-gray-500">
                {editingProgramme
                  ? "Update the programme configuration."
                  : "Configure a new learning programme."}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
            {/* Programme name */}
            <label className="block">
              <span className="text-sm font-semibold text-gray-800">
                Programme Name
              </span>

              <input
                type="text"
                required
                maxLength={150}
                value={form.name}
                onChange={(event) => {
                  const name = event.target.value;

                  setForm((current) => ({
                    ...current,
                    name,
                    slug:
                      !editingProgramme &&
                      (!current.slug ||
                        current.slug === generateSlug(current.name))
                        ? generateSlug(name)
                        : current.slug,
                  }));
                }}
                placeholder="e.g. SS3 WAEC Mathematics"
                className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </label>

            {/* Short name */}
            <label className="block">
              <span className="text-sm font-semibold text-gray-800">
                Short Programme Name
              </span>

              <input
                type="text"
                required
                maxLength={100}
                value={form.shortName}
                onChange={(event) =>
                  updateForm("shortName", event.target.value)
                }
                placeholder="e.g. SS3 Mathematics"
                className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <span className="mt-1 block text-xs text-gray-400">
                A shorter display name for programme cards and headings.
              </span>
            </label>

            {/* Slug */}
            <label className="block">
              <span className="text-sm font-semibold text-gray-800">
                Programme Slug
              </span>

              <input
                type="text"
                required
                maxLength={120}
                value={form.slug}
                onChange={(event) =>
                  updateForm("slug", event.target.value)
                }
                placeholder="ss3-waec-mathematics"
                className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <span className="mt-1 block text-xs text-gray-400">
                Used as the programme&apos;s unique URL identifier.
              </span>
            </label>

            {/* Category */}
            <label className="block">
              <span className="text-sm font-semibold text-gray-800">
                Programme Category
              </span>

              <input
                type="text"
                required
                maxLength={100}
                value={form.category}
                onChange={(event) =>
                  updateForm("category", event.target.value)
                }
                placeholder="e.g. Senior Secondary Examination Preparation"
                className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <span className="mt-1 block text-xs text-gray-400">
                Describes the type or classification of this programme.
              </span>
            </label>

            {/* Description */}
            <label className="block">
              <span className="text-sm font-semibold text-gray-800">
                Short Description
              </span>

              <textarea
                rows={3}
                maxLength={2000}
                value={form.description}
                onChange={(event) =>
                  updateForm("description", event.target.value)
                }
                placeholder="Briefly describe this programme..."
                className="mt-2 w-full resize-y rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <span className="mt-1 block text-xs text-gray-400">
                A concise summary suitable for programme cards and previews.
              </span>
            </label>

            {/* Introduction */}
            <label className="block">
              <span className="text-sm font-semibold text-gray-800">
                Programme Introduction
              </span>

              <textarea
                rows={5}
                maxLength={5000}
                value={form.introduction}
                onChange={(event) =>
                  updateForm("introduction", event.target.value)
                }
                placeholder="Provide a detailed introduction to this programme..."
                className="mt-2 w-full resize-y rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <span className="mt-1 block text-xs text-gray-400">
                Explain what learners should expect from this programme.
              </span>
            </label>

            {/* Objectives */}
            <label className="block">
              <span className="text-sm font-semibold text-gray-800">
                Programme Objectives
              </span>

              <textarea
                rows={5}
                value={form.objectives}
                onChange={(event) =>
                  updateForm("objectives", event.target.value)
                }
                placeholder={
                  "Understand key mathematical concepts\nDevelop problem-solving skills\nImprove examination performance"
                }
                className="mt-2 w-full resize-y rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <span className="mt-1 block text-xs text-gray-400">
                Enter one objective per line. Empty lines will be ignored.
              </span>
            </label>

            {/* Learning features */}
            <label className="block">
              <span className="text-sm font-semibold text-gray-800">
                Learning Features
              </span>

              <textarea
                rows={5}
                value={form.learningFeatures}
                onChange={(event) =>
                  updateForm("learningFeatures", event.target.value)
                }
                placeholder={
                  "Live interactive lessons\nGuided worked examples\nAccess to learning materials"
                }
                className="mt-2 w-full resize-y rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <span className="mt-1 block text-xs text-gray-400">
                Enter one learning feature per line.
              </span>
            </label>

            {/* Assessment features */}
            <label className="block">
              <span className="text-sm font-semibold text-gray-800">
                Assessment Features
              </span>

              <textarea
                rows={5}
                value={form.assessmentFeatures}
                onChange={(event) =>
                  updateForm("assessmentFeatures", event.target.value)
                }
                placeholder={
                  "Weekly topic assessments\nTimed examination practice\nProgress monitoring"
                }
                className="mt-2 w-full resize-y rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <span className="mt-1 block text-xs text-gray-400">
                Enter one assessment feature per line.
              </span>
            </label>

            {/* Subject */}
            <label className="block">
              <span className="text-sm font-semibold text-gray-800">
                Subject
              </span>

              <select
                required
                value={form.subjectId}
                onChange={(event) =>
                  updateForm("subjectId", event.target.value)
                }
                className="mt-2 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                <option value="">Select a subject</option>

                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name} ({subject.code})
                  </option>
                ))}
              </select>
            </label>

            {/* Class levels */}
            <div>
              <span className="text-sm font-semibold text-gray-800">
                Class Levels
              </span>

              <p className="mt-1 text-xs text-gray-400">
                Select every class level eligible for this programme.
              </p>

              {classLevels.length === 0 ? (
                <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-700">
                  No class levels are available. Create class levels first.
                </p>
              ) : (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {classLevels.map((level) => (
                    <label
                      key={level.id}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm transition ${
                        form.classLevelIds.includes(level.id)
                          ? "border-blue-300 bg-blue-50 text-blue-800"
                          : "border-gray-200 text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={form.classLevelIds.includes(level.id)}
                        onChange={() =>
                          toggleSelection("classLevelIds", level.id)
                        }
                        className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />

                      <span className="font-medium">{level.name}</span>
                    </label>
                  ))}
                </div>
              )}

              <p className="mt-2 text-xs text-gray-400">
                {form.classLevelIds.length} class level(s) selected.
              </p>
            </div>

            {/* Exam bodies */}
            <div>
              <span className="text-sm font-semibold text-gray-800">
                Examination Bodies
              </span>

              <p className="mt-1 text-xs text-gray-400">
                Select the examination bodies associated with this programme.
                This selection is optional.
              </p>

              {examBodies.length === 0 ? (
                <p className="mt-3 rounded-lg bg-gray-50 p-3 text-sm text-gray-500">
                  No examination bodies are available.
                </p>
              ) : (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {examBodies.map((body) => (
                    <label
                      key={body.id}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm transition ${
                        form.examBodyIds.includes(body.id)
                          ? "border-purple-300 bg-purple-50 text-purple-800"
                          : "border-gray-200 text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={form.examBodyIds.includes(body.id)}
                        onChange={() =>
                          toggleSelection("examBodyIds", body.id)
                        }
                        className="h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                      />

                      <span className="font-medium">{body.name}</span>
                    </label>
                  ))}
                </div>
              )}

              <p className="mt-2 text-xs text-gray-400">
                {form.examBodyIds.length} examination body(s) selected.
              </p>
            </div>

            {/* Price */}
            <label className="block">
              <span className="text-sm font-semibold text-gray-800">
                Programme Price (NGN)
              </span>

              <div className="relative mt-2">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-gray-500">
                  ₦
                </span>

                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  value={form.price}
                  onChange={(event) =>
                    updateForm("price", event.target.value)
                  }
                  placeholder="15000"
                  className="w-full rounded-lg border border-gray-300 py-2.5 pl-8 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <span className="mt-1 block text-xs text-gray-400">
                Enter the amount learners must pay for this programme.
              </span>
            </label>

            {/* Checkout URL */}
            <label className="block">
              <span className="text-sm font-semibold text-gray-800">
                Selar Checkout URL
              </span>

              <input
                type="url"
                value={form.checkoutUrl}
                onChange={(event) =>
                  updateForm("checkoutUrl", event.target.value)
                }
                placeholder="https://selar.com/..."
                className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <span className="mt-1 block text-xs text-gray-400">
                Paste the checkout link generated for this programme in Selar.
                Leave empty if it has not been configured yet.
              </span>
            </label>

            {/* Status */}
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 p-4">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(event) =>
                  updateForm("isActive", event.target.checked)
                }
                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />

              <span>
                <span className="block text-sm font-semibold text-gray-800">
                  Programme is active
                </span>

                <span className="mt-1 block text-xs leading-5 text-gray-500">
                  Active programmes can be made available to learners.
                  Deactivate a programme to stop offering it.
                </span>
              </span>
            </label>

            {/* Actions */}
            <div className="flex flex-col gap-2 border-t border-gray-100 pt-5 sm:flex-row">
              <button
                type="submit"
                disabled={
                  saving ||
                  deleting ||
                  subjects.length === 0 ||
                  classLevels.length === 0
                }
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : editingProgramme ? (
                  <Save size={17} />
                ) : (
                  <Plus size={17} />
                )}

                {saving
                  ? "Saving..."
                  : editingProgramme
                    ? "Save Changes"
                    : "Create Programme"}
              </button>

              {editingProgramme && (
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

      {/* Delete confirmation */}
      {programmeToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/50 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget && !deleting) {
              setProgrammeToDelete(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-programme-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
              <AlertTriangle size={24} />
            </div>

            <h2
              id="delete-programme-title"
              className="mt-4 text-lg font-bold text-gray-900"
            >
              Delete programme?
            </h2>

            <p className="mt-2 text-sm leading-6 text-gray-600">
              Are you sure you want to delete this programme? This action
              cannot be undone.
            </p>

            <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50 p-4">
              <p className="font-semibold text-gray-900">
                {programmeToDelete.name}
              </p>

              <p className="mt-1 text-sm text-gray-500">
                {formatPrice(programmeToDelete.price)}
              </p>

              <p className="mt-1 break-all text-xs text-gray-400">
                /{programmeToDelete.slug}
              </p>
            </div>

            <p className="mt-3 text-xs leading-5 text-gray-500">
              Programmes with existing learner enrolments cannot be deleted.
              You can deactivate them instead.
            </p>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setProgrammeToDelete(null)}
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

                {deleting ? "Deleting..." : "Yes, delete programme"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
