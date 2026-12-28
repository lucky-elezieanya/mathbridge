
"use client";

import {
  useCallback,
  useEffect,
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
  FolderTree,
} from "lucide-react";
import Pagination from "@/components/admin/shared/Pagination";
import DeleteConfirmationModal from "./shared/DeleteConfirmationModal";

type ClassLevel = {
  id: string;
  name: string;
  code: string;
  sortOrder: number;
};

type Subject = {
  id: string;
  name: string;
  code: string;
};

type CurriculumTopic = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sequence: number;
  isCore: boolean;
  curriculumId: string;
};

type Curriculum = {
  id: string;
  classLevelId: string;
  subjectId: string;
  topics: CurriculumTopic[];
};

type Topic = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  curriculumTopicId: string;
  curriculumTopic: {
    id: string;
    name: string;
    curriculumId: string;
  };
};

type TopicPagination = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

type TopicForm = {
  name: string;
  description: string;
  sortOrder: string;
};

type CurriculumFilters = {
  classLevels: ClassLevel[];
  subjects: Subject[];
};

const EMPTY_FORM: TopicForm = {
  name: "",
  description: "",
  sortOrder: "0",
};

const EMPTY_PAGINATION: TopicPagination = {
  page: 1,
  pageSize: 20,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
};

async function readResponse(response: Response) {
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "The request could not be completed.");
  }

  return data;
}

export default function TopicsClient() {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [classLevels, setClassLevels] = useState<ClassLevel[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [curriculumTopics, setCurriculumTopics] = useState<
    CurriculumTopic[]
  >([]);

  const [classLevelId, setClassLevelId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [curriculumTopicId, setCurriculumTopicId] = useState("");

  const [loading, setLoading] = useState(true);
  const [filtersLoading, setFiltersLoading] = useState(true);
  const [curriculumLoading, setCurriculumLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");

  const [editingTopic, setEditingTopic] = useState<Topic | null>(null);
  const [topicToDelete, setTopicToDelete] = useState<Topic | null>(null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [pagination, setPagination] =
    useState<TopicPagination>(EMPTY_PAGINATION);

  const [form, setForm] = useState<TopicForm>(EMPTY_FORM);

  // Load the available class levels and subjects from the curriculum API.
  const loadFilters = useCallback(async () => {
    try {
      setFiltersLoading(true);
      setError("");

      const response = await fetch("/api/admin/curriculum", {
        cache: "no-store",
      });

      const data = await readResponse(response);
      const filters = data.filters as CurriculumFilters | undefined;

      setClassLevels(
        Array.isArray(filters?.classLevels) ? filters.classLevels : [],
      );
      setSubjects(
        Array.isArray(filters?.subjects) ? filters.subjects : [],
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load class levels and subjects.",
      );
    } finally {
      setFiltersLoading(false);
    }
  }, []);

  useEffect(() => {
      const fechFilters = async ()=>{
      
      await loadFilters();
    }
    fechFilters()
  }, [loadFilters]);

  // Load the curriculum belonging to the selected class level and subject.
  // Its CurriculumTopic records are the valid parent topics for individual Topics.
  const loadCurriculum = useCallback(async () => {
    if (!classLevelId || !subjectId) {
      setCurriculumTopics([]);
      setCurriculumTopicId("");
      return;
    }

    try {
      setCurriculumLoading(true);
      setError("");

      const params = new URLSearchParams({
        classLevelId,
        subjectId,
      });

      const response = await fetch(
        `/api/admin/curriculum?${params.toString()}`,
        { cache: "no-store" },
      );

      const data = await readResponse(response);
      const curriculum = data.curriculum as Curriculum | null;

      const availableTopics = Array.isArray(curriculum?.topics)
        ? curriculum.topics
        : [];

      setCurriculumTopics(availableTopics);

      setCurriculumTopicId((current) =>
        availableTopics.some((topic) => topic.id === current)
          ? current
          : "",
      );
    } catch (err) {
      setCurriculumTopics([]);
      setCurriculumTopicId("");
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load the selected curriculum.",
      );
    } finally {
      setCurriculumLoading(false);
    }
  }, [classLevelId, subjectId]);

  useEffect(() => {
      const fetchCurriculum = async ()=>{
      
      await loadCurriculum();
    }
    fetchCurriculum()
  }, [loadCurriculum]);

  // Load individual topics, optionally scoped to a curriculum topic.
  const loadTopics = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
      });

      if (curriculumTopicId) {
        params.set("curriculumTopicId", curriculumTopicId);
      }

      if (search.trim()) {
        params.set("search", search.trim());
      }

      const response = await fetch(
        `/api/admin/topics?${params.toString()}`,
        { cache: "no-store" },
      );

      const data = await readResponse(response);

      setTopics(Array.isArray(data.topics) ? data.topics : []);
      setPagination(data.pagination ?? EMPTY_PAGINATION);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load topics.",
      );
      setTopics([]);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, curriculumTopicId]);

  useEffect(() => {
      const fetchTopics = async ()=>{
        await loadTopics();
      
    }
    fetchTopics()
  }, [loadTopics]);

  useEffect(() => {
    const resetPage = async ()=>{
      setPage(1);
    }
    resetPage()
  }, [search, curriculumTopicId]);

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditingTopic(null);
    setClassLevelId("");
    setSubjectId("");
    setCurriculumTopicId("");
    setCurriculumTopics([]);
  }

  function startEditing(topic: Topic) {
    setEditingTopic(topic);

    // Keep the existing curriculum assignment. The current PATCH endpoint
    // updates topic details but does not move a Topic between curricula.
    setCurriculumTopicId(topic.curriculumTopicId);
    setCurriculumTopics((current) => {
      if (current.some((item) => item.id === topic.curriculumTopicId)) {
        return current;
      }

      return [
        ...current,
        {
          id: topic.curriculumTopic.id,
          name: topic.curriculumTopic.name,
          slug: "",
          description: null,
          sequence: 0,
          isCore: true,
          curriculumId: topic.curriculumTopic.curriculumId,
        },
      ];
    });

    setForm({
      name: topic.name,
      description: topic.description ?? "",
      sortOrder: String(topic.sortOrder),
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
    const description = form.description.trim();
    const sortOrder = Number(form.sortOrder);

    if (!name) {
      setError("Enter a topic name.");
      return;
    }

    if (name.length > 150) {
      setError("Topic name cannot exceed 150 characters.");
      return;
    }

    if (
      !editingTopic &&
      (!classLevelId || !subjectId || !curriculumTopicId)
    ) {
      setError(
        "Select a class level, subject and parent curriculum topic.",
      );
      return;
    }

    if (!editingTopic && curriculumLoading) {
      setError("Wait for the curriculum to finish loading.");
      return;
    }

    if (!editingTopic && curriculumTopics.length === 0) {
      setError(
        "No curriculum topics are available for this class level and subject. Create the curriculum and its major topics first.",
      );
      return;
    }

    if (!Number.isInteger(sortOrder) || sortOrder < 0) {
      setError("Sort order must be a non-negative whole number.");
      return;
    }

    const payload = {
      name,
      description: description || null,
      sortOrder,
      ...(!editingTopic ? { curriculumTopicId } : {}),
    };

    try {
      setSaving(true);

      const response = await fetch(
        editingTopic
          ? `/api/admin/topics/${editingTopic.id}`
          : "/api/admin/topics",
        {
          method: editingTopic ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        },
      );


      setSuccess(
        editingTopic
          ? "Topic updated successfully."
          : "Topic created successfully.",
      );

      resetForm();
      await loadTopics();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save topic.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!topicToDelete) return;

    setError("");
    setSuccess("");

    try {
      setDeleting(true);

      const response = await fetch(
        `/api/admin/topics/${topicToDelete.id}`,
        { method: "DELETE" },
      );

      await readResponse(response);

      if (editingTopic?.id === topicToDelete.id) {
        resetForm();
      }

      setSuccess(`${topicToDelete.name} was deleted successfully.`);
      setTopicToDelete(null);

      await loadTopics();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete topic.",
      );
    } finally {
      setDeleting(false);
    }
  }

  const selectedCurriculumTopic = curriculumTopics.find(
    (topic) => topic.id === curriculumTopicId,
  );

  const selectedClassLevel = classLevels.find(
    (item) => item.id === classLevelId,
  );

  const selectedSubject = subjects.find(
    (item) => item.id === subjectId,
  );

  const canCreate =
    Boolean(classLevelId) &&
    Boolean(subjectId) &&
    Boolean(curriculumTopicId) &&
    !curriculumLoading &&
    curriculumTopics.length > 0;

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
            Topics Management
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Manage individual topics within curriculum major topics.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            void loadFilters();
            void loadCurriculum();
            void loadTopics();
          }}
          disabled={loading || filtersLoading || saving || deleting}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-60"
        >
          <RefreshCw
            size={16}
            className={loading || filtersLoading ? "animate-spin" : ""}
          />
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
                <FolderTree size={20} />
              </div>

              <div>
                <h2 className="font-bold text-gray-900">Topics</h2>
                <p className="text-sm text-gray-500">
                  {pagination.total}{" "}
                  {pagination.total === 1 ? "topic" : "topics"} registered
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3 border-b border-gray-100 p-5 sm:px-6">
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search topics or descriptions..."
                className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            {selectedCurriculumTopic && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-blue-50 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-blue-600">
                    Showing topics under
                  </p>
                  <p className="truncate text-sm font-semibold text-blue-900">
                    {selectedCurriculumTopic.name}
                  </p>
                </div>

                {!editingTopic && (
                  <button
                    type="button"
                    onClick={() => setCurriculumTopicId("")}
                    className="text-xs font-semibold text-blue-700 hover:text-blue-900"
                  >
                    Clear filter
                  </button>
                )}
              </div>
            )}

            <p className="text-xs text-gray-400">
              Showing {topics.length} of {pagination.total} matching topics.
            </p>
          </div>

          {loading ? (
            <div className="space-y-4 p-6">
              {[1, 2, 3, 4, 5].map((item) => (
                <div
                  key={item}
                  className="flex animate-pulse items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="h-4 w-40 rounded bg-gray-200" />
                    <div className="h-3 w-28 rounded bg-gray-100" />
                  </div>
                  <div className="h-9 w-20 rounded bg-gray-100" />
                </div>
              ))}
            </div>
          ) : topics.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <BookOpen className="mx-auto h-9 w-9 text-gray-300" />

              <p className="mt-3 font-semibold text-gray-800">
                {search || curriculumTopicId
                  ? "No matching topics"
                  : "No topics yet"}
              </p>

              <p className="mt-1 text-sm text-gray-500">
                {search || curriculumTopicId
                  ? "Try changing your search or clearing the parent topic filter."
                  : "Create your first topic using the form."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {topics.map((topic) => (
                <div
                  key={topic.id}
                  className="flex items-start justify-between gap-3 px-5 py-4 transition hover:bg-gray-50 sm:px-6"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-gray-900">
                      {topic.name}
                    </p>

                    <p className="mt-1 text-xs text-purple-600">
                      Parent topic: {topic.curriculumTopic.name}
                    </p>

                    {topic.description && (
                      <p className="mt-2 line-clamp-2 text-xs leading-5 text-gray-500">
                        {topic.description}
                      </p>
                    )}

                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-gray-100 px-2 py-1 text-xs font-medium text-gray-600">
                        Order: {topic.sortOrder}
                      </span>

                      <span className="rounded-md bg-gray-100 px-2 py-1 text-xs font-medium text-gray-500">
                        {topic.slug}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEditing(topic)}
                      disabled={deleting || saving}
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
                        setTopicToDelete(topic);
                      }}
                      disabled={deleting || saving}
                      aria-label={`Delete ${topic.name}`}
                      title="Delete topic"
                      className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-white p-2 text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <Pagination
            page={pagination.page}
            pageSize={pagination.pageSize}
            total={pagination.total}
            totalPages={pagination.totalPages}
            hasNextPage={pagination.hasNextPage}
            hasPreviousPage={pagination.hasPreviousPage}
            loading={loading}
            itemLabel="topics"
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </section>

        <section className="h-fit rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-5 sm:px-6">
            <div className="rounded-lg bg-green-50 p-2.5 text-green-600">
              {editingTopic ? <Edit3 size={20} /> : <Plus size={20} />}
            </div>

            <div>
              <h2 className="font-bold text-gray-900">
                {editingTopic ? "Edit Topic" : "Create Topic"}
              </h2>

              <p className="text-sm text-gray-500">
                {editingTopic
                  ? "Update the individual topic details."
                  : "Add an individual topic under a curriculum major topic."}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
            {!editingTopic && (
              <>
                <label className="block">
                  <span className="text-sm font-semibold text-gray-800">
                    Class Level
                  </span>

                  <select
                    required
                    value={classLevelId}
                    disabled={filtersLoading || saving}
                    onChange={(event) => {
                      setClassLevelId(event.target.value);
                      setSubjectId("");
                      setCurriculumTopicId("");
                      setCurriculumTopics([]);
                    }}
                    className="mt-2 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
                  >
                    <option value="">Select a class level</option>
                    {classLevels.map((classLevel) => (
                      <option key={classLevel.id} value={classLevel.id}>
                        {classLevel.name} ({classLevel.code})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-sm font-semibold text-gray-800">
                    Subject
                  </span>

                  <select
                    required
                    value={subjectId}
                    disabled={!classLevelId || filtersLoading || saving}
                    onChange={(event) => {
                      setSubjectId(event.target.value);
                      setCurriculumTopicId("");
                      setCurriculumTopics([]);
                    }}
                    className="mt-2 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
                  >
                    <option value="">Select a subject</option>
                    {subjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.name} ({subject.code})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-sm font-semibold text-gray-800">
                    Parent Topic (Curriculum Topic)
                  </span>

                  <select
                    required
                    value={curriculumTopicId}
                    disabled={
                      !subjectId ||
                      curriculumLoading ||
                      curriculumTopics.length === 0 ||
                      saving
                    }
                    onChange={(event) =>
                      setCurriculumTopicId(event.target.value)
                    }
                    className="mt-2 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
                  >
                    <option value="">
                      {curriculumLoading
                        ? "Loading curriculum topics..."
                        : !classLevelId || !subjectId
                          ? "Select a class level and subject first"
                          : curriculumTopics.length === 0
                            ? "No curriculum topics available"
                            : "Select a parent topic"}
                    </option>

                    {curriculumTopics.map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.sequence}. {topic.name}
                        {topic.isCore ? " (Core)" : ""}
                      </option>
                    ))}
                  </select>

                  <span className="mt-1 block text-xs text-gray-400">
                    These options come from the selected class level&apos;s
                    curriculum for the selected subject.
                  </span>

                  {curriculumLoading && (
                    <span className="mt-2 inline-flex items-center gap-2 text-xs text-blue-600">
                      <Loader2 size={13} className="animate-spin" />
                      Loading curriculum...
                    </span>
                  )}

                  {classLevelId &&
                    subjectId &&
                    !curriculumLoading &&
                    curriculumTopics.length === 0 && (
                      <span className="mt-2 block text-xs text-amber-700">
                        No curriculum or major topics were found for this
                        class level and subject. Create the curriculum and
                        its major topics first.
                      </span>
                    )}
                </label>
              </>
            )}

            {editingTopic && (
              <div className="rounded-lg border border-purple-100 bg-purple-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-purple-700">
                  Parent Curriculum Topic
                </p>
                <p className="mt-1 font-semibold text-purple-950">
                  {editingTopic.curriculumTopic.name}
                </p>
                <p className="mt-1 text-xs text-purple-700">
                  A topic&apos;s curriculum assignment cannot be changed here.
                </p>
              </div>
            )}

            <label className="block">
              <span className="text-sm font-semibold text-gray-800">
                Topic Name
              </span>

              <input
                type="text"
                required
                maxLength={150}
                value={form.name}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                placeholder="e.g. Addition of Numbers"
                className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <span className="mt-1 block text-xs text-gray-400">
                Maximum 150 characters. A slug will be generated
                automatically.
              </span>
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-gray-800">
                Description
              </span>

              <textarea
                rows={3}
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
                placeholder="Briefly describe what this topic covers..."
                className="mt-2 w-full resize-y rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-gray-800">
                Sort Order
              </span>

              <input
                type="number"
                min="0"
                step="1"
                required
                value={form.sortOrder}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    sortOrder: event.target.value,
                  }))
                }
                className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <span className="mt-1 block text-xs text-gray-400">
                Lower numbers appear first within the parent topic.
              </span>
            </label>

            <div className="rounded-lg bg-gray-50 p-3">
              <p className="text-xs font-semibold text-gray-600">
                Selected curriculum
              </p>
              <p className="mt-1 text-sm text-gray-800">
                {editingTopic
                  ? editingTopic.curriculumTopic.name
                  : selectedCurriculumTopic?.name ||
                    "Select a class level, subject and parent topic."}
              </p>
              {!editingTopic && selectedClassLevel && selectedSubject && (
                <p className="mt-1 text-xs text-gray-500">
                  {selectedClassLevel.name} · {selectedSubject.name}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2 border-t border-gray-100 pt-5 sm:flex-row">
              <button
                type="submit"
                disabled={
                  saving ||
                  deleting ||
                  loading ||
                  filtersLoading ||
                  (!editingTopic && !canCreate)
                }
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : editingTopic ? (
                  <Save size={17} />
                ) : (
                  <Plus size={17} />
                )}

                {saving
                  ? "Saving..."
                  : editingTopic
                    ? "Save Changes"
                    : "Create Topic"}
              </button>

              {editingTopic && (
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

            {classLevels.length === 0 && !filtersLoading && (
              <p className="text-sm text-amber-700">
                Create a class level before adding curriculum topics.
              </p>
            )}

            {subjects.length === 0 && !filtersLoading && (
              <p className="text-sm text-amber-700">
                Create a subject before adding topics.
              </p>
            )}
          </form>
        </section>
      </div>

      <DeleteConfirmationModal
        isOpen={Boolean(topicToDelete)}
        onConfirm={() => void handleDelete()}
        onClose={() => {
          if (!deleting) setTopicToDelete(null);
        }}
        title="Delete topic?"
        description="This action cannot be undone."
        itemName={topicToDelete?.name}
        itemDetails={
          topicToDelete ? (
            <div className="space-y-1">
              <p>
                Parent topic: {topicToDelete.curriculumTopic.name}
              </p>
              <p>Slug: {topicToDelete.slug}</p>
            </div>
          ) : undefined
        }
        warningMessage="Topics referenced by questions or assessments cannot be deleted. Reassign or remove those references first."
        confirmLabel="Yes, delete topic"
        isDeleting={deleting}
      />
    </div>
  );
}
