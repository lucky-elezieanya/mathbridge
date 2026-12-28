
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Check,
  GraduationCap,
  Layers3,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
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

type OptionsResponse = {
  filters: {
    classLevels: ClassLevel[];
    subjects: Subject[];
  };
};

const inputClass =
  "w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60";

const initialTopicForm = {
  name: "",
  description: "",
  sequence: "1",
  isCore: true,
};

export default function CurriculumClient() {
  const [classLevels, setClassLevels] = useState<ClassLevel[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);

  const [classLevelId, setClassLevelId] = useState("");
  const [subjectId, setSubjectId] = useState("");

  const [curriculum, setCurriculum] = useState<Curriculum | null>(null);

  const [loadingOptions, setLoadingOptions] = useState(true);
  const [loadingCurriculum, setLoadingCurriculum] = useState(false);
  const [creatingCurriculum, setCreatingCurriculum] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [showTopicForm, setShowTopicForm] = useState(false);
  const [editingTopic, setEditingTopic] =
    useState<CurriculumTopic | null>(null);
  const [topicForm, setTopicForm] = useState(initialTopicForm);

  const [deletingTopic, setDeletingTopic] =
    useState<CurriculumTopic | null>(null);

  const loadOptions = useCallback(async () => {
    setLoadingOptions(true);
    setError("");

    try {
      const response = await fetch("/api/admin/curriculum", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load curriculum options.");
      }

      const filters = (data as OptionsResponse).filters;

      setClassLevels(filters.classLevels);
      setSubjects(filters.subjects);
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

  const loadCurriculum = useCallback(async () => {
    if (!classLevelId || !subjectId) {
      setCurriculum(null);
      return;
    }

    setLoadingCurriculum(true);
    setError("");

    try {
      const params = new URLSearchParams({
        classLevelId,
        subjectId,
      });

      const response = await fetch(
        `/api/admin/curriculum?${params.toString()}`,
        { cache: "no-store" },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load curriculum.");
      }

      setCurriculum(data.curriculum ?? null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load curriculum.",
      );
      setCurriculum(null);
    } finally {
      setLoadingCurriculum(false);
    }
  }, [classLevelId, subjectId]);

  useEffect(() => {
    const fetchOptions = async ()=>{
      await loadOptions();

    }
    fetchOptions()
  }, [loadOptions]);

  useEffect(() => {
     const fetchCurriculum = async ()=>{
      await loadCurriculum();
    }
    fetchCurriculum()
  }, [loadCurriculum]);

  useEffect(() => {
    const resetPage = async ()=>{
      setPage(1);
    }
    resetPage()
  }, [search, classLevelId, subjectId]);

  const selectedClass = classLevels.find(
    (item) => item.id === classLevelId,
  );

  const selectedSubject = subjects.find(
    (item) => item.id === subjectId,
  );

  const filteredTopics = useMemo(() => {
    const query = search.trim().toLowerCase();
    const topics = curriculum?.topics ?? [];

    if (!query) return topics;

    return topics.filter((topic) =>
      [
        topic.name,
        topic.slug,
        topic.description ?? "",
      ].some((value) => value.toLowerCase().includes(query)),
    );
  }, [curriculum, search]);

  const totalPages = Math.ceil(filteredTopics.length / pageSize);

  const paginatedTopics = useMemo(() => {
    const startIndex = (page - 1) * pageSize;

    return filteredTopics.slice(startIndex, startIndex + pageSize);
  }, [filteredTopics, page, pageSize]);

  function clearMessages() {
    setError("");
    setSuccess("");
  }

  function resetTopicForm() {
    setTopicForm(initialTopicForm);
    setEditingTopic(null);
    setShowTopicForm(false);
  }

  async function handleCreateCurriculum() {
    if (!classLevelId || !subjectId) {
      setError("Select a class level and subject.");
      return;
    }

    setCreatingCurriculum(true);
    clearMessages();

    try {
      const response = await fetch("/api/admin/curriculum", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          classLevelId,
          subjectId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to create curriculum.");
      }

      setCurriculum(data.curriculum);
      setSuccess(data.message || "Curriculum created successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create curriculum.",
      );
    } finally {
      setCreatingCurriculum(false);
    }
  }

  function startAddingTopic() {
    setEditingTopic(null);
    setTopicForm({
      ...initialTopicForm,
      sequence: String((curriculum?.topics.length ?? 0) + 1),
    });
    setShowTopicForm(true);
    clearMessages();
  }

  function startEditingTopic(topic: CurriculumTopic) {
    setEditingTopic(topic);
    setTopicForm({
      name: topic.name,
      description: topic.description ?? "",
      sequence: String(topic.sequence),
      isCore: topic.isCore,
    });
    setShowTopicForm(true);
    clearMessages();
  }

  async function handleSaveTopic(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!curriculum) return;

    const name = topicForm.name.trim();
    const description = topicForm.description.trim();
    const sequence = Number(topicForm.sequence);

    if (!name) {
      setError("Enter a major topic name.");
      return;
    }

    if (!Number.isInteger(sequence) || sequence < 1) {
      setError("Sequence must be a positive whole number.");
      return;
    }

    setSaving(true);
    clearMessages();

    try {
      const isEditing = Boolean(editingTopic);

      const url = isEditing
        ? `/api/admin/curriculum/${curriculum.id}/topics/${editingTopic!.id}`
        : `/api/admin/curriculum/${curriculum.id}/topics`;

      const response = await fetch(url, {
        method: isEditing ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          description: description || null,
          sequence,
          isCore: topicForm.isCore,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save major topic.");
      }

      setSuccess(data.message || "Major topic saved successfully.");
      resetTopicForm();
      await loadCurriculum();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save major topic.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTopic() {
    if (!curriculum || !deletingTopic) return;

    setDeleting(true);
    clearMessages();

    try {
      const response = await fetch(
        `/api/admin/curriculum/${curriculum.id}/topics/${deletingTopic.id}`,
        { method: "DELETE" },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete major topic.");
      }

      setSuccess(data.message || "Major topic deleted successfully.");
      setDeletingTopic(null);

      if (editingTopic?.id === deletingTopic.id) {
        resetTopicForm();
      }

      await loadCurriculum();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete major topic.",
      );
    } finally {
      setDeleting(false);
    }
  }

  async function handleRefresh() {
    clearMessages();
    await Promise.all([loadOptions(), loadCurriculum()]);
  }

  if (loadingOptions) {
    return (
      <main className="min-h-screen bg-gray-50 px-5 py-10">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="h-8 w-72 animate-pulse rounded-lg bg-gray-200" />
          <div className="h-4 w-96 max-w-full animate-pulse rounded bg-gray-200" />
          <div className="grid gap-5 rounded-2xl border border-gray-200 bg-white p-6 sm:grid-cols-2">
            {Array.from({ length: 2 }).map((_, index) => (
              <div
                key={index}
                className="h-12 animate-pulse rounded-lg bg-gray-100"
              />
            ))}
          </div>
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
              Organise major topics for each class level and subject.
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

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Class level
              </label>

              <select
                value={classLevelId}
                onChange={(event) => {
                  setClassLevelId(event.target.value);
                  setCurriculum(null);
                  resetTopicForm();
                  clearMessages();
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
                Subject
              </label>

              <select
                value={subjectId}
                onChange={(event) => {
                  setSubjectId(event.target.value);
                  setCurriculum(null);
                  resetTopicForm();
                  clearMessages();
                }}
                className={inputClass}
              >
                <option value="">Select subject</option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name} ({subject.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedClass && selectedSubject && (
            <div className="mt-5 flex flex-wrap items-center gap-2 rounded-xl bg-blue-50 px-4 py-3 text-sm text-blue-800">
              <BookOpen size={17} />
              <span className="font-semibold">
                {selectedClass.name} — {selectedSubject.name}
              </span>
              {curriculum && (
                <span className="text-blue-600">
                  {curriculum.topics.length} major topic
                  {curriculum.topics.length === 1 ? "" : "s"}
                </span>
              )}
            </div>
          )}
        </section>

        {!classLevelId || !subjectId ? (
          <section className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-16 text-center">
            <GraduationCap
              size={34}
              className="mx-auto mb-4 text-gray-400"
            />
            <h2 className="font-semibold text-gray-900">
              Select a curriculum
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">
              Choose a class level and subject to view or create its curriculum.
            </p>
          </section>
        ) : loadingCurriculum ? (
          <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-6">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-16 animate-pulse rounded-xl bg-gray-100"
              />
            ))}
          </section>
        ) : !curriculum ? (
          <section className="rounded-2xl border border-gray-200 bg-white px-6 py-14 text-center shadow-sm">
            <BookOpen
              size={34}
              className="mx-auto mb-4 text-gray-400"
            />
            <h2 className="font-semibold text-gray-900">
              Curriculum not created
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">
              There is no curriculum for {selectedClass?.name} —{" "}
              {selectedSubject?.name} yet. Create one to start adding major topics.
            </p>

            <button
              type="button"
              onClick={handleCreateCurriculum}
              disabled={creatingCurriculum}
              className={`${primaryButton} mt-6`}
            >
              {creatingCurriculum ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <Plus size={17} />
              )}
              Create curriculum
            </button>
          </section>
        ) : (
          <>
            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">
                    Major curriculum topics
                  </h2>
                  <p className="mt-1 text-sm text-gray-500">
                    Add and organise the main sections of this syllabus.
                    Individual topics are managed separately in Topics Management.
                  </p>
                </div>

                {!showTopicForm && (
                  <button
                    type="button"
                    onClick={startAddingTopic}
                    className={primaryButton}
                  >
                    <Plus size={17} />
                    Add major topic
                  </button>
                )}
              </div>

              {showTopicForm && (
                <form
                  onSubmit={handleSaveTopic}
                  className="mb-6 space-y-5 rounded-xl border border-blue-100 bg-blue-50/50 p-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-semibold text-gray-900">
                      {editingTopic ? "Edit major topic" : "New major topic"}
                    </h3>

                    <button
                      type="button"
                      onClick={resetTopicForm}
                      disabled={saving}
                      className="rounded-lg p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
                      aria-label="Close topic form"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="mb-2 block text-sm font-medium text-gray-700">
                        Major topic name
                      </label>
                      <input
                        type="text"
                        value={topicForm.name}
                        onChange={(event) =>
                          setTopicForm((current) => ({
                            ...current,
                            name: event.target.value,
                          }))
                        }
                        placeholder="e.g. Number and Numeration"
                        maxLength={150}
                        className={inputClass}
                        required
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-gray-700">
                        Description
                      </label>
                      <textarea
                        value={topicForm.description}
                        onChange={(event) =>
                          setTopicForm((current) => ({
                            ...current,
                            description: event.target.value,
                          }))
                        }
                        placeholder="Brief description (optional)"
                        rows={3}
                        className={inputClass}
                      />
                    </div>

                    <div className="space-y-4">
                      <div>
                        <label className="mb-2 block text-sm font-medium text-gray-700">
                          Sequence
                        </label>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={topicForm.sequence}
                          onChange={(event) =>
                            setTopicForm((current) => ({
                              ...current,
                              sequence: event.target.value,
                            }))
                          }
                          className={inputClass}
                          required
                        />
                      </div>

                      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-700">
                        <input
                          type="checkbox"
                          checked={topicForm.isCore}
                          onChange={(event) =>
                            setTopicForm((current) => ({
                              ...current,
                              isCore: event.target.checked,
                            }))
                          }
                          className="h-4 w-4 rounded accent-blue-600"
                        />
                        Core topic
                      </label>
                    </div>
                  </div>

                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={resetTopicForm}
                      disabled={saving}
                      className={secondaryButton}
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      disabled={saving || !topicForm.name.trim()}
                      className={primaryButton}
                    >
                      {saving ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <Check size={16} />
                      )}
                      {editingTopic ? "Save changes" : "Add major topic"}
                    </button>
                  </div>
                </form>
              )}

              <div className="relative mb-5 w-full sm:max-w-xs">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search major topics..."
                  className={`${inputClass} pl-10`}
                />
              </div>

              {filteredTopics.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-200 px-6 py-14 text-center">
                  <Layers3
                    size={30}
                    className="mx-auto mb-3 text-gray-400"
                  />
                  <h3 className="font-semibold text-gray-900">
                    {search ? "No matching topics" : "No major topics yet"}
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">
                    {search
                      ? "Try another search term."
                      : "Add the major sections of this curriculum to get started."}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-100">
                  {paginatedTopics.map((topic) => (
                    <div
                      key={topic.id}
                      className="flex flex-col justify-between gap-4 p-5 transition hover:bg-gray-50/70 sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 items-start gap-4">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-blue-700">
                          {topic.sequence}
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold text-gray-900">
                              {topic.name}
                            </h3>

                            {topic.isCore && (
                              <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-700">
                                Core
                              </span>
                            )}
                          </div>

                          <p className="mt-1 text-xs text-gray-500">
                            {topic.slug}
                          </p>

                          {topic.description && (
                            <p className="mt-2 max-w-2xl text-sm text-gray-500">
                              {topic.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEditingTopic(topic)}
                          className={secondaryButton}
                          title="Edit major topic"
                        >
                          <Pencil size={15} />
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setDeletingTopic(topic);
                            clearMessages();
                          }}
                          className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                          title="Delete major topic"
                        >
                          <Trash2 size={15} />
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 text-xs text-gray-500">
                Showing {paginatedTopics.length} of {filteredTopics.length}{" "}
                major topics.
              </div>

              <Pagination
                page={page}
                pageSize={pageSize}
                total={filteredTopics.length}
                totalPages={totalPages}
                hasNextPage={page < totalPages}
                hasPreviousPage={page > 1}
                loading={loadingCurriculum}
                itemLabel="major topics"
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                }}
              />
            </section>
          </>
        )}
      </div>

      <DeleteConfirmationModal
        isOpen={Boolean(deletingTopic)}
        title="Delete major topic?"
        description="This action permanently deletes the major topic and its individual topics."
        itemName={deletingTopic?.name}
        warningMessage="Individual topics under this major topic will also be deleted. Deletion will be blocked if any of those topics or this major topic are still linked to questions."
        confirmLabel="Delete major topic"
        onConfirm={handleDeleteTopic}
        onClose={() => {
          if (!deleting) setDeletingTopic(null);
        }}
        isDeleting={deleting}
      />
    </main>
  );
}
