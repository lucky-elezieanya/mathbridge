
"use client";
import Pagination from "@/components/admin/shared/Pagination";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  RefreshCw,
  Plus,
  Pencil,
  Trash2,
  X,
  Check,
  Loader2,
  Search,
  GraduationCap,
  Layers3,
  AlertCircle,
} from "lucide-react";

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

type Subject = {
  id: string;
  name: string;
  code: string;
};

type Topic = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  subjectId: string;
  parentTopicId: string | null;
  subject: {
    name: string;
    code: string;
  };
  parentTopic?: {
    id: string;
    name: string;
  } | null;
};

type CurriculumEntry = {
  id: string;
  sequence: number;
  isCore: boolean;
  classLevelId: string;
  examBodyId: string;
  topicId: string;
  topic: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    sortOrder: number;
    subjectId: string;
  };
};

type FiltersResponse = {
  filters: {
    classLevels: ClassLevel[];
    examBodies: ExamBody[];
    subjects: Subject[];
  };
};

type CurriculumGroup = {
  key: string;
  parent: Topic | null;
  entries: CurriculumEntry[];
  hasChildren: boolean;
};

const inputClass =
  "w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60";

export default function CurriculumClient() {
  const [classLevels, setClassLevels] = useState<ClassLevel[]>([]);
  const [examBodies, setExamBodies] = useState<ExamBody[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [curriculum, setCurriculum] = useState<CurriculumEntry[]>([]);

  const [classLevelId, setClassLevelId] = useState("");
  const [examBodyId, setExamBodyId] = useState("");
  const [filterSubjectId, setFilterSubjectId] = useState("");

  const [formSubjectId, setFormSubjectId] = useState("");
  const [formTopicId, setFormTopicId] = useState("");
  const [formSequence, setFormSequence] = useState("1");
  const [formIsCore, setFormIsCore] = useState(false);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [loadingOptions, setLoadingOptions] = useState(true);
  const [loadingCurriculum, setLoadingCurriculum] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  
  const [showCreateParentModal, setShowCreateParentModal] =
  useState(false);
const [parentTopicName, setParentTopicName] = useState("");
const [parentTopicDescription, setParentTopicDescription] =
  useState("");
const [creatingParent, setCreatingParent] = useState(false);

  const [editingEntry, setEditingEntry] =
    useState<CurriculumEntry | null>(null);
  const [editSequence, setEditSequence] = useState("");
  const [editIsCore, setEditIsCore] = useState(false);

  const [deletingEntry, setDeletingEntry] =
    useState<CurriculumEntry | null>(null);

  const loadOptions = useCallback(async () => {
    setLoadingOptions(true);
    setError("");

    try {
      const [curriculumResponse, topicsResponse] = await Promise.all([
        fetch("/api/admin/curriculum", { cache: "no-store" }),
        fetch("/api/admin/topics", { cache: "no-store" }),
      ]);

      const curriculumData = await curriculumResponse.json();
      const topicsData = await topicsResponse.json();

      if (!curriculumResponse.ok) {
        throw new Error(
          curriculumData.message || "Unable to load curriculum options.",
        );
      }

      if (!topicsResponse.ok) {
        throw new Error(
          topicsData.message || "Unable to load available topics.",
        );
      }

      const filters = (
        curriculumData as FiltersResponse
      ).filters;

      setClassLevels(filters.classLevels);
      setExamBodies(filters.examBodies);
      setSubjects(filters.subjects);
      setTopics(topicsData.topics || []);

      if (filters.subjects.length > 0) {
        setFormSubjectId((current) =>
          current || filters.subjects[0].id,
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load curriculum options.",
      );
    } finally {
      setLoadingOptions(false);
    }
  }, []);

  useEffect(() => {
    const fetchOptions = async () => {
      await loadOptions();
    };
    fetchOptions();
  }, [loadOptions]);

  const loadCurriculum = useCallback(async () => {
    if (!classLevelId || !examBodyId) {
      setCurriculum([]);
      return;
    }

    setLoadingCurriculum(true);
    setError("");

    try {
      const params = new URLSearchParams({
        classLevelId,
        examBodyId,
      });

      if (filterSubjectId) {
        params.set("subjectId", filterSubjectId);
      }

      const response = await fetch(
        `/api/admin/curriculum?${params.toString()}`,
        { cache: "no-store" },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load curriculum.");
      }

      setCurriculum(data.curriculum || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load curriculum.",
      );
    } finally {
      setLoadingCurriculum(false);
    }
  }, [classLevelId, examBodyId, filterSubjectId]);

  useEffect(() => {
    const fetchCurriculum = async () => {
      await loadCurriculum();
    };

    fetchCurriculum();
  }, [loadCurriculum]);

  useEffect(() => {
    const updatePage = async() => {
      setPage(1);
    }
    updatePage()
}, [search, classLevelId, examBodyId, filterSubjectId]);

  const availableTopics = useMemo(() => {
    const assignedIds = new Set(
      curriculum.map((entry) => entry.topicId),
    );

    return topics.filter(
      (topic) =>
        topic.subjectId === formSubjectId &&
        !assignedIds.has(topic.id),
    );
  }, [topics, formSubjectId, curriculum]);

  const filteredCurriculum = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return curriculum;
    }

    return curriculum.filter((entry) => {
      return (
        entry.topic.name.toLowerCase().includes(query) ||
        entry.topic.slug.toLowerCase().includes(query) ||
        entry.topic.description?.toLowerCase().includes(query)
      );
    });
  }, [curriculum, search]);

  // Group assigned topics using the parent-child relationships
  // returned by the Topics Management API.
  const hierarchicalGroups = useMemo(() => {
    const topicById = new Map(
      topics.map((topic) => [topic.id, topic]),
    );

    const groups = new Map<
      string,
      {
        parent: Topic | null;
        entries: CurriculumEntry[];
      }
    >();

    for (const entry of filteredCurriculum) {
      const topic = topicById.get(entry.topicId);

      if (!topic) {
        const key = `standalone-${entry.id}`;

        groups.set(key, {
          parent: null,
          entries: [entry],
        });

        continue;
      }

      const parentId = topic.parentTopicId || topic.id;
      const parent = topicById.get(parentId) || null;

      if (!groups.has(parentId)) {
        groups.set(parentId, {
          parent,
          entries: [],
        });
      }

      groups.get(parentId)!.entries.push(entry);
    }

    const result: CurriculumGroup[] = Array.from(
      groups.entries(),
    ).map(([key, group]) => {
      const hasChildren = group.entries.some((entry) => {
        const topic = topicById.get(entry.topicId);

        return (
          !!topic?.parentTopicId &&
          topic.parentTopicId === group.parent?.id
        );
      });

      const sortedEntries = [...group.entries].sort((a, b) => {
        if (a.topicId === group.parent?.id) return -1;
        if (b.topicId === group.parent?.id) return 1;

        return a.sequence - b.sequence;
      });

      return {
        key,
        parent: group.parent,
        entries: sortedEntries,
        hasChildren,
      };
    });

    return result.sort((a, b) => {
      const aSequence = Math.min(
        ...a.entries.map((entry) => entry.sequence),
      );

      const bSequence = Math.min(
        ...b.entries.map((entry) => entry.sequence),
      );

      return aSequence - bSequence;
    });
  }, [filteredCurriculum, topics]);

  const totalPages = Math.ceil(
  hierarchicalGroups.length / pageSize,
);

const paginatedGroups = useMemo(() => {
  const startIndex = (page - 1) * pageSize;

  return hierarchicalGroups.slice(
    startIndex,
    startIndex + pageSize,
  );
}, [hierarchicalGroups, page, pageSize]);

  const selectedClass = classLevels.find(
    (item) => item.id === classLevelId,
  );

  const selectedExam = examBodies.find(
    (item) => item.id === examBodyId,
  );

  async function handleAddTopic(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!classLevelId || !examBodyId) {
      setError("Select a class level and examination body first.");
      return;
    }

    if (!formSubjectId || !formTopicId) {
      setError("Select a subject and topic.");
      return;
    }

    const sequence = Number(formSequence);

    if (!Number.isInteger(sequence) || sequence < 1) {
      setError("Sequence must be a positive whole number.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/admin/curriculum", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          classLevelId,
          examBodyId,
          subjectId: formSubjectId,
          topicId: formTopicId,
          sequence,
          isCore: formIsCore,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to add topic.");
      }

      setSuccess(data.message || "Topic added successfully.");
      setFormTopicId("");
      setFormIsCore(false);
      setFormSequence(String(curriculum.length + 2));

      await loadCurriculum();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to add topic.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateParentTopic(
  event: React.FormEvent<HTMLFormElement>,
) {
  event.preventDefault();
  setError("");
  setSuccess("");

  const name = parentTopicName.trim();

  if (!formSubjectId) {
    setError("Select a subject before creating a parent topic.");
    return;
  }

  if (!name) {
    setError("Parent topic name is required.");
    return;
  }

  if (name.length > 150) {
    setError("Parent topic name cannot exceed 150 characters.");
    return;
  }

  setCreatingParent(true);

  try {
    const response = await fetch("/api/admin/topics", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name,
        subjectId: formSubjectId,
        description: parentTopicDescription.trim() || null,
        parentTopicId: null,
        sortOrder: 0,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Unable to create parent topic.",
      );
    }

    const topicsResponse = await fetch("/api/admin/topics", {
      cache: "no-store",
    });

    const topicsData = await topicsResponse.json();

    if (!topicsResponse.ok) {
      throw new Error(
        "Parent topic was created, but the topic list could not refresh. Please use Refresh.",
      );
    }

    setTopics(topicsData.topics || []);
    setParentTopicName("");
    setParentTopicDescription("");
    setShowCreateParentModal(false);

    setSuccess(
      data.message || "Parent topic created successfully.",
    );
  } catch (err) {
    setError(
      err instanceof Error
        ? err.message
        : "Unable to create parent topic.",
    );
  } finally {
    setCreatingParent(false);
  }
}

  function startEditing(entry: CurriculumEntry) {
    setEditingEntry(entry);
    setEditSequence(String(entry.sequence));
    setEditIsCore(entry.isCore);
    setError("");
    setSuccess("");
  }

  function cancelEditing() {
    setEditingEntry(null);
    setEditSequence("");
    setEditIsCore(false);
  }

  async function handleUpdateEntry() {
    if (!editingEntry) return;

    const sequence = Number(editSequence);

    if (!Number.isInteger(sequence) || sequence < 1) {
      setError("Sequence must be a positive whole number.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/admin/curriculum/${editingEntry.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            sequence,
            isCore: editIsCore,
          }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update curriculum.");
      }

      setSuccess(data.message || "Curriculum entry updated.");
      cancelEditing();
      await loadCurriculum();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update curriculum.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteEntry() {
    if (!deletingEntry) return;

    setDeleting(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/admin/curriculum/${deletingEntry.id}`,
        { method: "DELETE" },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to remove curriculum entry.",
        );
      }

      setSuccess(
        data.message || "Topic removed from curriculum successfully.",
      );

      if (editingEntry?.id === deletingEntry.id) {
        cancelEditing();
      }

      setDeletingEntry(null);
      await loadCurriculum();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to remove curriculum entry.",
      );
    } finally {
      setDeleting(false);
    }
  }

  async function handleRefresh() {
    setError("");
    setSuccess("");
    await Promise.all([loadOptions(), loadCurriculum()]);
  }

  function renderCurriculumEntry(
    entry: CurriculumEntry,
    isSubtopic: boolean,
  ) {
    return (
      <div
        key={entry.id}
        className={`p-5 transition hover:bg-gray-50/70 sm:px-6 ${
          isSubtopic
            ? "border-l-4 border-blue-100 pl-8 sm:pl-10"
            : ""
        }`}
      >
        {editingEntry?.id === entry.id ? (
          <div className="space-y-4">
            <div>
              <p className="font-semibold text-gray-900">
                {entry.topic.name}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                {entry.topic.slug}
              </p>
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="w-full sm:max-w-40">
                <label className="mb-2 block text-xs font-medium text-gray-600">
                  Sequence
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={editSequence}
                  onChange={(event) =>
                    setEditSequence(event.target.value)
                  }
                  className={inputClass}
                />
              </div>

              <label className="flex min-h-12 items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={editIsCore}
                  onChange={(event) =>
                    setEditIsCore(event.target.checked)
                  }
                  className="h-4 w-4 rounded accent-blue-600"
                />
                Core topic
              </label>

              <div className="flex gap-2 sm:ml-auto">
                <button
                  type="button"
                  onClick={handleUpdateEntry}
                  disabled={saving}
                  className={primaryButton}
                >
                  {saving ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Check size={16} />
                  )}
                  Save
                </button>

                <button
                  type="button"
                  onClick={cancelEditing}
                  disabled={saving}
                  className={secondaryButton}
                >
                  <X size={16} />
                  Cancel
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-blue-700">
                {entry.sequence}
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-gray-900">
                    {entry.topic.name}
                  </h3>

                  {entry.isCore && (
                    <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-700">
                      Core
                    </span>
                  )}
                </div>

                <p className="mt-1 text-xs text-gray-500">
                  {entry.topic.slug}
                </p>

                {entry.topic.description && (
                  <p className="mt-2 max-w-2xl text-sm text-gray-500">
                    {entry.topic.description}
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => startEditing(entry)}
                className={secondaryButton}
                title="Edit curriculum entry"
              >
                <Pencil size={15} />
                Edit
              </button>

              <button
                type="button"
                onClick={() => setDeletingEntry(entry)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                title="Remove from curriculum"
              >
                <Trash2 size={15} />
                Remove
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (loadingOptions) {
    return (
      <main className="min-h-screen bg-gray-50 px-5 py-10">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="h-8 w-72 animate-pulse rounded-lg bg-gray-200" />
          <div className="h-4 w-96 max-w-full animate-pulse rounded bg-gray-200" />
          <div className="grid gap-5 rounded-2xl border border-gray-200 bg-white p-6 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="h-12 animate-pulse rounded-lg bg-gray-100"
              />
            ))}
          </div>
          <div className="h-72 animate-pulse rounded-2xl border border-gray-200 bg-white" />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 px-5 py-10">
      <div className="mx-auto max-w-7xl space-y-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-3">
              <div className="rounded-xl bg-blue-100 p-2.5 text-blue-700">
                <GraduationCap size={23} />
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
                Curriculum Management
              </h1>
            </div>
            <p className="text-sm text-gray-500">
              Organise topics for each class level and examination body.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={loadingCurriculum || loadingOptions}
            className={secondaryButton}
          >
            <RefreshCw
              size={16}
              className={
                loadingCurriculum || loadingOptions
                  ? "animate-spin"
                  : ""
              }
            />
            Refresh
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {success && (
          <div className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            <Check size={18} className="mt-0.5 shrink-0" />
            <p>{success}</p>
          </div>
        )}

        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center gap-2">
            <Layers3 size={19} className="text-blue-600" />
            <h2 className="font-semibold text-gray-900">
              Curriculum selection
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Class level
              </label>
              <select
                value={classLevelId}
                onChange={(event) => {
                  setClassLevelId(event.target.value);
                  setSuccess("");
                  cancelEditing();
                }}
                className={inputClass}
              >
                <option value="">Select class level</option>
                {classLevels.map((level) => (
                  <option key={level.id} value={level.id}>
                    {level.name} ({level.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Examination body
              </label>
              <select
                value={examBodyId}
                onChange={(event) => {
                  setExamBodyId(event.target.value);
                  setSuccess("");
                  cancelEditing();
                }}
                className={inputClass}
              >
                <option value="">Select examination body</option>
                {examBodies.map((exam) => (
                  <option key={exam.id} value={exam.id}>
                    {exam.name} ({exam.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Filter by subject
              </label>
              <select
                value={filterSubjectId}
                onChange={(event) => {
                  setFilterSubjectId(event.target.value);
                  cancelEditing();
                }}
                className={inputClass}
              >
                <option value="">All subjects</option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedClass && selectedExam && (
            <div className="mt-5 flex flex-wrap items-center gap-2 rounded-xl bg-blue-50 px-4 py-3 text-sm text-blue-800">
              <BookOpen size={17} />
              <span className="font-semibold">
                {selectedClass.name} — {selectedExam.name}
              </span>
              <span className="text-blue-600">
                {curriculum.length} topic
                {curriculum.length === 1 ? "" : "s"} displayed
              </span>
            </div>
          )}
        </section>

        {classLevelId && examBodyId ? (
          <>
            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
  <div>
    <h2 className="text-lg font-semibold text-gray-900">
      Add topic to curriculum
    </h2>
    <p className="mt-1 text-sm text-gray-500">
      Select an existing topic and assign it to the selected
      curriculum.
    </p>
  </div>

  <button
    type="button"
    onClick={() => {
      setError("");
      setSuccess("");
      setShowCreateParentModal(true);
    }}
    disabled={!formSubjectId || creatingParent}
    className={secondaryButton}
  >
    <Plus size={16} />
    Create Parent Topic
  </button>
</div>
              <form onSubmit={handleAddTopic} className="space-y-5">
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                      Subject
                    </label>
                    <select
                      value={formSubjectId}
                      onChange={(event) => {
                        setFormSubjectId(event.target.value);
                        setFormTopicId("");
                      }}
                      className={inputClass}
                      required
                    >
                      <option value="">Select subject</option>
                      {subjects.map((subject) => (
                        <option key={subject.id} value={subject.id}>
                          {subject.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                      Topic
                    </label>
                    <select
                      value={formTopicId}
                      onChange={(event) =>
                        setFormTopicId(event.target.value)
                      }
                      className={inputClass}
                      required
                      disabled={!formSubjectId}
                    >
                      <option value="">Select topic</option>
                      {availableTopics.map((topic) => (
                        <option key={topic.id} value={topic.id}>
                          {topic.name}
                        </option>
                      ))}
                    </select>

                    {formSubjectId && availableTopics.length === 0 && (
                      <p className="mt-1.5 text-xs text-gray-500">
                        No unassigned topics available for this subject.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                      Sequence number
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={formSequence}
                      onChange={(event) =>
                        setFormSequence(event.target.value)
                      }
                      className={inputClass}
                      required
                    />
                  </div>

                  <div className="flex items-end">
                    <label className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl border border-gray-200 px-4 py-3 text-sm text-gray-700">
                      <input
                        type="checkbox"
                        checked={formIsCore}
                        onChange={(event) =>
                          setFormIsCore(event.target.checked)
                        }
                        className="h-4 w-4 rounded border-gray-300 accent-blue-600"
                      />
                      Mark as core topic
                    </label>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving || !formTopicId}
                    className={primaryButton}
                  >
                    {saving ? (
                      <Loader2 size={17} className="animate-spin" />
                    ) : (
                      <Plus size={17} />
                    )}
                    Add to curriculum
                  </button>
                </div>
              </form>
            </section>

            <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
              <div className="flex flex-col justify-between gap-4 border-b border-gray-100 p-5 sm:flex-row sm:items-center sm:p-6">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">
                    Curriculum topics
                  </h2>
                  <p className="mt-1 text-sm text-gray-500">
                    Parent topics and their assigned subtopics are grouped
                    together. Manage sequence and core-topic settings
                    individually.
                  </p>
                </div>

                <div className="relative w-full sm:max-w-xs">
                  <Search
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search curriculum..."
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </div>

              {loadingCurriculum ? (
                <div className="space-y-3 p-6">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <div
                      key={index}
                      className="h-16 animate-pulse rounded-xl bg-gray-100"
                    />
                  ))}
                </div>
              ) : filteredCurriculum.length === 0 ? (
                <div className="px-6 py-16 text-center">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gray-100 text-gray-400">
                    <BookOpen size={26} />
                  </div>
                  <h3 className="font-semibold text-gray-900">
                    {search
                      ? "No matching topics"
                      : "No curriculum topics yet"}
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">
                    {search
                      ? "Try another search term."
                      : "Add existing topics to this class and examination curriculum using the form above."}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {paginatedGroups.map((group) => (
                    <div key={group.key}>
                      {group.hasChildren && (
                        <div className="flex items-center gap-2 bg-slate-50 px-5 py-3 sm:px-6">
                          <Layers3
                            size={16}
                            className="text-blue-600"
                          />
                          <span className="text-sm font-semibold text-gray-800">
                            {group.parent?.name || "Parent topic"}
                          </span>
                          <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
                            Parent topic
                          </span>
                        </div>
                      )}

                      {group.entries.map((entry) => {
                        const topic = topics.find(
                          (item) => item.id === entry.topicId,
                        );

                        const isSubtopic =
                          !!topic?.parentTopicId &&
                          topic.parentTopicId === group.parent?.id;

                        return renderCurriculumEntry(
                          entry,
                          isSubtopic,
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}

             <div className="border-t border-gray-100 bg-gray-50 px-5 py-3 text-xs text-gray-500 sm:px-6">
  Showing {paginatedGroups.length} of{" "}
  {hierarchicalGroups.length} topic groups (
  {filteredCurriculum.length} assigned topics).
</div>

<Pagination
  page={page}
  pageSize={pageSize}
  total={hierarchicalGroups.length}
  totalPages={totalPages}
  hasNextPage={page < totalPages}
  hasPreviousPage={page > 1}
  loading={loadingCurriculum}
  itemLabel="topic groups"
  onPageChange={setPage}
  onPageSizeChange={(size) => {
    setPageSize(size);
    setPage(1);
  }}
/>
            </section>
          </>
        ) : (
          <section className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-16 text-center">
            <GraduationCap
              size={34}
              className="mx-auto mb-4 text-gray-400"
            />
            <h2 className="font-semibold text-gray-900">
              Select a curriculum
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">
              Choose a class level and examination body above to view and
              manage its curriculum.
            </p>
          </section>
        )}
      </div>

{showCreateParentModal && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
    <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
      <div className="mb-5 flex items-start justify-between">
        <div>
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Layers3 size={21} />
          </div>

          <h3 className="text-lg font-bold text-gray-900">
            Create Parent Topic
          </h3>

          <p className="mt-1 text-sm text-gray-500">
            Create a top-level topic under{" "}
            <span className="font-semibold text-gray-700">
              {subjects.find(
                (subject) => subject.id === formSubjectId,
              )?.name || "the selected subject"}
            </span>
            .
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateParentModal(false)}
          disabled={creatingParent}
          className="rounded-lg p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
          aria-label="Close modal"
        >
          <X size={19} />
        </button>
      </div>

      <form
        onSubmit={handleCreateParentTopic}
        className="space-y-5"
      >
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">
            Parent topic name
          </label>

          <input
            type="text"
            value={parentTopicName}
            onChange={(event) =>
              setParentTopicName(event.target.value)
            }
            placeholder="e.g. Number and Numeration"
            maxLength={150}
            className={inputClass}
            required
            autoFocus
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">
            Description (optional)
          </label>

          <textarea
            value={parentTopicDescription}
            onChange={(event) =>
              setParentTopicDescription(event.target.value)
            }
            placeholder="Briefly describe this parent topic..."
            rows={3}
            className={inputClass}
          />
        </div>

        <div className="rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-800">
          This creates a top-level topic. You can add subtopics
          under it later through Topics Management. The parent
          topic will also become available in the curriculum
          topic selector.
        </div>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setShowCreateParentModal(false)}
            disabled={creatingParent}
            className={secondaryButton}
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={
              creatingParent ||
              !parentTopicName.trim() ||
              !formSubjectId
            }
            className={primaryButton}
          >
            {creatingParent ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Plus size={16} />
            )}
            Create Parent Topic
          </button>
        </div>
      </form>
    </div>
  </div>
)}

      {deletingEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <Trash2 size={22} />
            </div>

            <h3 className="text-lg font-bold text-gray-900">
              Remove curriculum topic?
            </h3>

            <p className="mt-2 text-sm leading-6 text-gray-600">
              Are you sure you want to remove{" "}
              <span className="font-semibold text-gray-900">
                {deletingEntry.topic.name}
              </span>{" "}
              from this curriculum?
            </p>

            <p className="mt-3 rounded-lg bg-blue-50 p-3 text-xs leading-5 text-blue-800">
              This only removes the curriculum assignment. The original
              topic and its subtopics will not be deleted. If questions
              are linked to this curriculum entry, the system will prevent
              removal until those links are addressed.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeletingEntry(null)}
                disabled={deleting}
                className={secondaryButton}
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleDeleteEntry}
                disabled={deleting}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deleting ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Trash2 size={16} />
                )}
                Remove topic
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
