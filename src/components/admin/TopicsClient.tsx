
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
  FolderTree,
} from "lucide-react";
import Pagination from "@/components/admin/shared/Pagination";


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
  parentTopic: {
    id: string;
    name: string;
  } | null;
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
  subjectId: string;
  description: string;
  parentTopicId: string;
  sortOrder: string;
};

const EMPTY_FORM: TopicForm = {
  name: "",
  subjectId: "",
  description: "",
  parentTopicId: "",
  sortOrder: "0",
};

export default function TopicsClient() {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("all");

  const [editingTopic, setEditingTopic] = useState<Topic | null>(null);
  const [topicToDelete, setTopicToDelete] = useState<Topic | null>(null);

  const [allTopics, setAllTopics] = useState<Topic[]>([]);

const [page, setPage] = useState(1);
const [pageSize, setPageSize] = useState(20);

const [pagination, setPagination] = useState<TopicPagination>({
  page: 1,
  pageSize: 20,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
});

  const [form, setForm] = useState<TopicForm>(EMPTY_FORM);


const loadData = useCallback(async () => {
  try {
    setLoading(true);
    setError("");

    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
    });

    if (subjectFilter !== "all") {
      params.set("subjectId", subjectFilter);
    }

    if (search.trim()) {
      params.set("search", search.trim());
    }

    const [
      subjectsResponse,
      topicsResponse,
      allTopicsResponse,
    ] = await Promise.all([
      fetch("/api/admin/subjects", { cache: "no-store" }),

      fetch(`/api/admin/topics?${params.toString()}`, {
        cache: "no-store",
      }),

      fetch("/api/admin/topics?all=true", {
        cache: "no-store",
      }),
    ]);

    const [
      subjectsData,
      topicsData,
      allTopicsData,
    ] = await Promise.all([
      subjectsResponse.json(),
      topicsResponse.json(),
      allTopicsResponse.json(),
    ]);

    if (!subjectsResponse.ok) {
      throw new Error(
        subjectsData.message || "Unable to load subjects.",
      );
    }

    if (!topicsResponse.ok) {
      throw new Error(
        topicsData.message || "Unable to load topics.",
      );
    }

    if (!allTopicsResponse.ok) {
      throw new Error(
        allTopicsData.message || "Unable to load parent topics.",
      );
    }

    setSubjects(
      Array.isArray(subjectsData.subjects)
        ? subjectsData.subjects
        : [],
    );

    setTopics(
      Array.isArray(topicsData.topics)
        ? topicsData.topics
        : [],
    );

    setAllTopics(
      Array.isArray(allTopicsData.topics)
        ? allTopicsData.topics
        : [],
    );

    if (topicsData.pagination) {
      setPagination(topicsData.pagination);
    }
  } catch (err) {
    setError(
      err instanceof Error ? err.message : "Unable to load topics.",
    );
  } finally {
    setLoading(false);
  }
}, [page, pageSize, search, subjectFilter]);


  useEffect(() => {
    const fetchData = async () => {
      await loadData();
    };

    void fetchData();
  }, [loadData]);

useEffect(() => {
  const updatePage = async () => {
    setPage(1);
  };

  updatePage();
}, [search, subjectFilter]);

  const parentTopicOptions = useMemo(() => {
    if (!form.subjectId) return [];

    return allTopics
      .filter(
        (topic) =>
          topic.subjectId === form.subjectId &&
          topic.id !== editingTopic?.id,
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [allTopics, form.subjectId, editingTopic]);

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditingTopic(null);
  }

  function startEditing(topic: Topic) {
    setEditingTopic(topic);

    setForm({
      name: topic.name,
      subjectId: topic.subjectId,
      description: topic.description ?? "",
      parentTopicId: topic.parentTopicId ?? "",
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

    if (!name || !form.subjectId) {
      setError("Enter a topic name and select a subject.");
      return;
    }

    if (name.length > 150) {
      setError("Topic name cannot exceed 150 characters.");
      return;
    }

    if (
      !Number.isInteger(sortOrder) ||
      sortOrder < 0
    ) {
      setError("Sort order must be a non-negative whole number.");
      return;
    }

    if (
      form.parentTopicId &&
      form.parentTopicId === editingTopic?.id
    ) {
      setError("A topic cannot be its own parent.");
      return;
    }

    const payload = {
      name,
      description: description || null,
      sortOrder,
      ...(editingTopic
        ? {
            parentTopicId: form.parentTopicId || null,
          }
        : {
            subjectId: form.subjectId,
            parentTopicId: form.parentTopicId || null,
          }),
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

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save topic.");
      }

      setSuccess(
        editingTopic
          ? "Topic updated successfully."
          : "Topic created successfully.",
      );

      resetForm();
      await loadData();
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
        {
          method: "DELETE",
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete topic.");
      }

      if (editingTopic?.id === topicToDelete.id) {
        resetForm();
      }

      setSuccess(`${topicToDelete.name} was deleted successfully.`);
      setTopicToDelete(null);

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete topic.",
      );
      setTopicToDelete(null);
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
            Topics Management
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Create, organize and maintain subject topics and subtopics.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading || saving || deleting}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-60"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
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
                placeholder="Search topics, subjects or descriptions..."
                className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <select
              value={subjectFilter}
              onChange={(event) => setSubjectFilter(event.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="all">All subjects</option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name} ({subject.code})
                </option>
              ))}
            </select>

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
                {search || subjectFilter !== "all"
                  ? "No matching topics"
                  : "No topics yet"}
              </p>

              <p className="mt-1 text-sm text-gray-500">
                {search || subjectFilter !== "all"
                  ? "Try changing your search or subject filter."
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
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-gray-900">
                        {topic.name}
                      </p>

                      {topic.parentTopic && (
                        <span className="inline-flex items-center rounded-md bg-purple-50 px-2 py-1 text-xs font-semibold text-purple-700">
                          Subtopic
                        </span>
                      )}
                    </div>

                    <p className="mt-1 text-xs text-gray-500">
                      {topic.subject.name} ({topic.subject.code})
                    </p>

                    {topic.parentTopic && (
                      <p className="mt-1 text-xs text-purple-600">
                        Parent: {topic.parentTopic.name}
                      </p>
                    )}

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
                  ? "Update the topic details and hierarchy."
                  : "Add a new topic to a subject."}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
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
                placeholder="e.g. Number Bases"
                className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <span className="mt-1 block text-xs text-gray-400">
                Maximum 150 characters. A slug will be generated automatically.
              </span>
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-gray-800">
                Subject
              </span>

              <select
                required
                value={form.subjectId}
                disabled={Boolean(editingTopic)}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    subjectId: event.target.value,
                    parentTopicId: "",
                  }))
                }
                className="mt-2 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100 disabled:text-gray-500"
              >
                <option value="">Select a subject</option>

                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name} ({subject.code})
                  </option>
                ))}
              </select>

              {editingTopic && (
                <span className="mt-1 block text-xs text-gray-400">
                  The subject cannot be changed after topic creation.
                </span>
              )}
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-gray-800">
                Parent Topic
              </span>

              <select
                value={form.parentTopicId}
                disabled={!form.subjectId}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    parentTopicId: event.target.value,
                  }))
                }
                className="mt-2 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
              >
                <option value="">None — Main Topic</option>

                {parentTopicOptions.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.name}
                  </option>
                ))}
              </select>

              <span className="mt-1 block text-xs text-gray-400">
                Select an existing topic to create a subtopic.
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
                Lower numbers appear first.
              </span>
            </label>

            <div className="flex flex-col gap-2 border-t border-gray-100 pt-5 sm:flex-row">
              <button
                type="submit"
                disabled={saving || deleting || loading || subjects.length === 0}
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

            {subjects.length === 0 && !loading && (
              <p className="text-sm text-amber-700">
                Create a subject before adding topics.
              </p>
            )}
          </form>
        </section>
      </div>

      {topicToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/50 p-4"
          onClick={(event) => {
            if (
              event.target === event.currentTarget &&
              !deleting
            ) {
              setTopicToDelete(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-topic-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
              <AlertTriangle size={24} />
            </div>

            <h2
              id="delete-topic-title"
              className="mt-4 text-lg font-bold text-gray-900"
            >
              Delete topic?
            </h2>

            <p className="mt-2 text-sm leading-6 text-gray-600">
              Are you sure you want to delete this topic? This action cannot
              be undone.
            </p>

            <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50 p-4">
              <p className="font-semibold text-gray-900">
                {topicToDelete.name}
              </p>

              <p className="mt-1 text-xs text-gray-500">
                {topicToDelete.subject.name} ({topicToDelete.subject.code})
              </p>

              <span className="mt-2 inline-flex rounded-md bg-gray-200 px-2 py-1 text-xs font-semibold text-gray-700">
                {topicToDelete.slug}
              </span>
            </div>

            <p className="mt-3 text-xs leading-5 text-gray-500">
              Topics with curriculum assignments, questions, assessment
              associations or subtopics cannot be deleted. Their existing
              academic records must be reassigned or removed first.
            </p>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setTopicToDelete(null)}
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

                {deleting ? "Deleting..." : "Yes, delete topic"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
