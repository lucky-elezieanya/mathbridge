
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Loader2,
  Save,
} from "lucide-react";
import AssessmentTopicsClient from "@/components/admin/AssessmentTopicsClient";
import AssessmentQuestionsClient from "@/components/admin/AssessmentQuestionsClient";
import AssessmentSettingsClient from "@/components/admin/AssessmentSettingsClient";
import AssessmentPublishingClient from "@/components/admin/AssessmentPublishingClient";

type AssessmentMode =
  | "topic_practice"
  | "timed_practice"
  | "full_exam";

type EditorTab =
  | "Details"
  | "Topics"
  | "Questions"
  | "Settings"
  | "Publishing";

type SelectionMode = "fixed" | "random";
type AssessmentStatus = "draft" | "published" | "archived";

type Assessment = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  mode: AssessmentMode;
  selectionMode: SelectionMode;
  status: AssessmentStatus;
  isPublic: boolean;
  durationSeconds: number | null;
  questionCount: number | null;
  maxAttempts: number | null;
  showSolutionsAfterSubmission: boolean;
  allowRetake: boolean;
  classLevelId: string;
  classLevelName: string | null;
  subjectId: string;
  subjectName: string | null;
  examBodyId: string | null;
  examBodyName: string | null;
  topics: {
    topicId: string;
    topicName: string | null;
    questionCount: number | null;
    weightPercent: number | null;
  }[];
  questions: {
    id: string;
    prompt: string;
    difficulty: string;
    status: string;
    marks: number;
    topicId: string;
    topicName: string | null;
    position: number;
    assessmentMarks: number | null;
  }[];
};

type FilterResponse = {
  filters: {
    classLevels: { id: string; name: string }[];
    subjects: { id: string; name: string }[];
    examBodies: { id: string; name: string }[];
  };
};

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-gray-700 dark:bg-gray-950 dark:text-white dark:focus:border-blue-400 dark:focus:ring-blue-950";

const labelClass =
  "mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300";

export default function AssessmentEditorClient() {
  const params = useParams<{ id: string }>();
  const assessmentId = params.id;

  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [filters, setFilters] = useState<FilterResponse["filters"] | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");



const [activeTab, setActiveTab] = useState<EditorTab>("Details");

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [assessmentResponse, filtersResponse] = await Promise.all([
        fetch(`/api/admin/assessments/${assessmentId}`),
        fetch("/api/admin/assessments?page=1&pageSize=1"),
      ]);

      const assessmentData = await assessmentResponse.json();
      const filterData = await filtersResponse.json();

      if (!assessmentResponse.ok) {
        throw new Error(
          assessmentData.message ?? "Unable to load assessment.",
        );
      }

      if (!filtersResponse.ok) {
        throw new Error(
          filterData.message ?? "Unable to load configuration options.",
        );
      }

      setAssessment(assessmentData.assessment as Assessment);
      setFilters((filterData as FilterResponse).filters);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load assessment.",
      );
    } finally {
      setLoading(false);
    }
  }, [assessmentId]);

  useEffect(() => {
    const fetchData = async () => {
      await loadData();
    };

    void fetchData();
  }, [loadData]);

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!assessment) return;

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const response = await fetch(`/api/admin/assessments/${assessmentId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: assessment.title,
          description: assessment.description,
          mode: assessment.mode,
          selectionMode: assessment.selectionMode,
          classLevelId: assessment.classLevelId,
          subjectId: assessment.subjectId,
          examBodyId: assessment.examBodyId,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message ?? "Unable to save assessment.");
      }

      setSuccess("Assessment details saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save assessment.",
      );
    } finally {
      setSaving(false);
    }
  }

  function updateField<K extends keyof Assessment>(
    field: K,
    value: Assessment[K],
  ) {
    setAssessment((current) =>
      current ? { ...current, [field]: value } : current,
    );
  }

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-64 rounded bg-gray-200 dark:bg-gray-700" />
        <div className="h-12 rounded-xl bg-gray-100 dark:bg-gray-800" />
        <div className="h-80 rounded-xl bg-gray-100 dark:bg-gray-800" />
      </div>
    );
  }

  if (error && !assessment) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 dark:border-red-900 dark:bg-red-950/30">
        <p className="font-medium text-red-700 dark:text-red-400">{error}</p>
        <button
          type="button"
          onClick={() => void loadData()}
          className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!assessment || !filters) return null;

  const statusStyles: Record<AssessmentStatus, string> = {
    draft: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
    published: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300",
    archived: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  };

const tabs: EditorTab[] = [
  "Details",
  "Topics",
  "Questions",
  "Settings",
  "Publishing",
];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Link
            href="/admin/assessments"
            className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-blue-600 dark:text-gray-400"
          >
            <ArrowLeft size={16} />
            Back to assessments
          </Link>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-3xl">
              Assessment editor
            </h1>

            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusStyles[assessment.status]}`}
            >
              {assessment.status}
            </span>
          </div>

          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
            Configure and manage {assessment.title}.
          </p>
        </div>

    {activeTab === "Details" && (
  <button
    type="submit"
    form="assessment-details-form"
    disabled={saving}
    className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
  >
    {saving ? (
      <Loader2 size={17} className="animate-spin" />
    ) : (
      <Save size={17} />
    )}
    {saving ? "Saving..." : "Save changes"}
  </button>
)}
      </div>

      <div className="flex gap-6 overflow-x-auto border-b border-gray-200 dark:border-gray-800">
  {tabs.map((tab) => (
    <button
      key={tab}
      type="button"
      onClick={() => setActiveTab(tab)}
      className={`shrink-0 border-b-2 px-1 pb-3 text-sm font-medium transition ${
        activeTab === tab
          ? "border-blue-600 text-blue-600"
          : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
      }`}
    >
      {tab}
    </button>
  ))}
</div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400">
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700 dark:border-green-900 dark:bg-green-950/30 dark:text-green-400">
          <CheckCircle2 size={17} />
          {success}
        </div>
      )}
        {activeTab === "Topics" && (
  <AssessmentTopicsClient assessmentId={assessmentId} />
)}

{activeTab === "Questions" && (
  <AssessmentQuestionsClient assessmentId={assessmentId} />
)}

{activeTab === "Settings" && (
  <AssessmentSettingsClient assessmentId={assessmentId} />
)}

{activeTab === "Publishing" && (
  <AssessmentPublishingClient assessmentId={assessmentId} />
)}

{activeTab === "Details" && (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form
          id="assessment-details-form"
          onSubmit={handleSave}
          className="space-y-6 lg:col-span-2"
        >
          <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900 sm:p-6">
            <div className="mb-6 flex items-start gap-3">
              <div className="rounded-lg bg-blue-50 p-2.5 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
                <BookOpen size={20} />
              </div>

              <div>
                <h2 className="font-semibold text-gray-900 dark:text-white">
                  Basic information
                </h2>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Set the assessment name and academic classification.
                </p>
              </div>
            </div>

            <div className="space-y-5">
              <div>
                <label className={labelClass} htmlFor="title">
                  Assessment title
                </label>
                <input
                  id="title"
                  className={inputClass}
                  value={assessment.title}
                  onChange={(event) =>
                    updateField("title", event.target.value)
                  }
                  required
                  minLength={3}
                  maxLength={200}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="description">
                  Description
                </label>
                <textarea
                  id="description"
                  className={inputClass}
                  rows={4}
                  value={assessment.description ?? ""}
                  onChange={(event) =>
                    updateField("description", event.target.value || null)
                  }
                  placeholder="Describe the purpose and scope of this assessment..."
                />
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="classLevel">
                    Class level
                  </label>
                  <select
                    id="classLevel"
                    className={inputClass}
                    value={assessment.classLevelId}
                    onChange={(event) =>
                      updateField("classLevelId", event.target.value)
                    }
                  >
                    {filters.classLevels.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass} htmlFor="subject">
                    Subject
                  </label>
                  <select
                    id="subject"
                    className={inputClass}
                    value={assessment.subjectId}
                    onChange={(event) =>
                      updateField("subjectId", event.target.value)
                    }
                  >
                    {filters.subjects.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass} htmlFor="examBody">
                    Examination body
                  </label>
                  <select
                    id="examBody"
                    className={inputClass}
                    value={assessment.examBodyId ?? ""}
                    onChange={(event) =>
                      updateField("examBodyId", event.target.value || null)
                    }
                  >
                    <option value="">None selected</option>
                    {filters.examBodies.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass} htmlFor="mode">
                    Assessment mode
                  </label>
                  <select
                    id="mode"
                    className={inputClass}
                    value={assessment.mode}
                    onChange={(event) =>
                      updateField("mode", event.target.value as AssessmentMode)
                    }
                  >
                    <option value="topic_practice">Topic practice</option>
                    <option value="timed_practice">Timed practice</option>
                    <option value="full_exam">Full examination</option>
                  </select>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900 sm:p-6">
            <h2 className="font-semibold text-gray-900 dark:text-white">
              Question selection
            </h2>

            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Choose how questions will be assembled for this assessment.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label
                className={`cursor-pointer rounded-xl border p-4 transition ${
                  assessment.selectionMode === "fixed"
                    ? "border-blue-500 bg-blue-50 dark:bg-blue-950/30"
                    : "border-gray-200 dark:border-gray-700"
                }`}
              >
                <input
                  type="radio"
                  name="selectionMode"
                  value="fixed"
                  checked={assessment.selectionMode === "fixed"}
                  onChange={() => updateField("selectionMode", "fixed")}
                  className="mr-2 accent-blue-600"
                />
                <span className="font-medium text-gray-900 dark:text-white">
                  Fixed questions
                </span>
                <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                  Select the exact questions learners will receive.
                </p>
              </label>

              <label
                className={`cursor-pointer rounded-xl border p-4 transition ${
                  assessment.selectionMode === "random"
                    ? "border-blue-500 bg-blue-50 dark:bg-blue-950/30"
                    : "border-gray-200 dark:border-gray-700"
                }`}
              >
                <input
                  type="radio"
                  name="selectionMode"
                  value="random"
                  checked={assessment.selectionMode === "random"}
                  onChange={() => updateField("selectionMode", "random")}
                  className="mr-2 accent-blue-600"
                />
                <span className="font-medium text-gray-900 dark:text-white">
                  Random questions
                </span>
                <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                  Generate question sets from configured topics.
                </p>
              </label>
            </div>
          </section>
        </form>

        <aside className="space-y-6">
          <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
            <h2 className="font-semibold text-gray-900 dark:text-white">
              Assessment summary
            </h2>

            <div className="mt-5 space-y-4 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-gray-500 dark:text-gray-400">
                  Status
                </span>
                <span className="font-medium capitalize text-gray-900 dark:text-white">
                  {assessment.status}
                </span>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-gray-500 dark:text-gray-400">
                  Class
                </span>
                <span className="font-medium text-right text-gray-900 dark:text-white">
                  {filters.classLevels.find(
                    (item) => item.id === assessment.classLevelId,
                  )?.name ?? assessment.classLevelName ?? "Not selected"}
                </span>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-gray-500 dark:text-gray-400">
                  Subject
                </span>
                <span className="font-medium text-right text-gray-900 dark:text-white">
                  {filters.subjects.find(
                    (item) => item.id === assessment.subjectId,
                  )?.name ?? assessment.subjectName ?? "Not selected"}
                </span>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-gray-500 dark:text-gray-400">
                  Topics
                </span>
                <span className="font-medium text-gray-900 dark:text-white">
                  {assessment.topics.length}
                </span>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-gray-500 dark:text-gray-400">
                  Fixed questions
                </span>
                <span className="font-medium text-gray-900 dark:text-white">
                  {assessment.questions.length}
                </span>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-gray-500 dark:text-gray-400">
                  Configured count
                </span>
                <span className="font-medium text-gray-900 dark:text-white">
                  {assessment.questionCount ?? "Not set"}
                </span>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
            <h2 className="font-semibold text-gray-900 dark:text-white">
              Assessment identifier
            </h2>
            <p className="mt-3 break-all rounded-lg bg-gray-50 p-3 text-xs text-gray-600 dark:bg-gray-950 dark:text-gray-400">
              {assessment.slug}
            </p>
          </section>
        </aside>
      </div>
      )}
    </div>
  );
}
