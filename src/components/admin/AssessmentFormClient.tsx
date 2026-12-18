
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock3,
  FileText,
  Loader2,
  Save,
} from "lucide-react";

type AssessmentMode =
  | "topic_practice"
  | "timed_practice"
  | "full_exam";

type SelectionMode = "fixed" | "random";

type FilterResponse = {
  filters: {
    classLevels: {
      id: string;
      name: string;
      sortOrder: number;
    }[];
    subjects: {
      id: string;
      name: string;
    }[];
    examBodies: {
      id: string;
      name: string;
    }[];
  };
  message?: string;
};

type FormValues = {
  title: string;
  description: string;
  mode: AssessmentMode;
  selectionMode: SelectionMode;
  classLevelId: string;
  subjectId: string;
  examBodyId: string;
  durationMinutes: string;
  questionCount: string;
  maxAttempts: string;
  isPublic: boolean;
  showSolutionsAfterSubmission: boolean;
  allowRetake: boolean;
};

const initialValues: FormValues = {
  title: "",
  description: "",
  mode: "full_exam",
  selectionMode: "fixed",
  classLevelId: "",
  subjectId: "",
  examBodyId: "",
  durationMinutes: "",
  questionCount: "",
  maxAttempts: "",
  isPublic: false,
  showSolutionsAfterSubmission: false,
  allowRetake: false,
};

export default function AssessmentFormClient() {
  const router = useRouter();

  const [values, setValues] = useState<FormValues>(initialValues);
  const [filters, setFilters] = useState<FilterResponse["filters"] | null>(
    null,
  );
  const [loadingFilters, setLoadingFilters] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    async function loadFilters() {
      try {
        const response = await fetch(
          "/api/admin/assessments?page=1&pageSize=10",
          { cache: "no-store" },
        );

        const result = (await response.json()) as FilterResponse;

        if (!response.ok) {
          throw new Error(
            result.message || "Unable to load assessment options.",
          );
        }

        if (active) {
          setFilters(result.filters);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load assessment options.",
          );
        }
      } finally {
        if (active) {
          setLoadingFilters(false);
        }
      }
    }

    void loadFilters();

    return () => {
      active = false;
    };
  }, []);

  function updateField<K extends keyof FormValues>(
    field: K,
    value: FormValues[K],
  ) {
    setValues((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!values.title.trim()) {
      setError("Enter an assessment title.");
      return;
    }

    if (!values.classLevelId || !values.subjectId) {
      setError("Select a class level and subject.");
      return;
    }

    const durationMinutes = values.durationMinutes.trim()
      ? Number(values.durationMinutes)
      : null;

    const questionCount = values.questionCount.trim()
      ? Number(values.questionCount)
      : null;

    const maxAttempts = values.maxAttempts.trim()
      ? Number(values.maxAttempts)
      : null;

    if (
      durationMinutes !== null &&
      (!Number.isInteger(durationMinutes) || durationMinutes <= 0)
    ) {
      setError("Duration must be a positive whole number of minutes.");
      return;
    }

    if (
      questionCount !== null &&
      (!Number.isInteger(questionCount) || questionCount <= 0)
    ) {
      setError("Question count must be a positive whole number.");
      return;
    }

    if (
      maxAttempts !== null &&
      (!Number.isInteger(maxAttempts) || maxAttempts <= 0)
    ) {
      setError("Maximum attempts must be a positive whole number.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch("/api/admin/assessments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: values.title.trim(),
          description: values.description.trim() || null,
          mode: values.mode,
          selectionMode: values.selectionMode,
          classLevelId: values.classLevelId,
          subjectId: values.subjectId,
          examBodyId: values.examBodyId || null,
          durationSeconds:
            durationMinutes !== null
              ? durationMinutes * 60
              : null,
          questionCount,
          maxAttempts,
          isPublic: values.isPublic,
          showSolutionsAfterSubmission:
            values.showSolutionsAfterSubmission,
          allowRetake: values.allowRetake,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to create assessment.",
        );
      }

      setSuccess("Assessment created successfully as a draft.");

      router.push(`/admin/assessments/${result.assessment.id}/edit`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while creating the assessment.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";

  const labelClass = "mb-1.5 block text-sm font-medium text-slate-700";

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <Link
          href="/admin/assessments"
          className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft size={16} />
          Back to assessments
        </Link>

        <div className="mb-7">
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-indigo-600">
            <BookOpen size={17} />
            Assessment management
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Create assessment
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Define the assessment details and examination rules. You can
            configure its questions and topics after creation.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {success && (
          <div className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            {success}
          </div>
        )}

        {loadingFilters ? (
          <div
            className="animate-pulse space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-7"
            aria-busy="true"
          >
            <div className="h-5 w-48 rounded bg-slate-200" />
            <div className="grid gap-5 sm:grid-cols-2">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="space-y-2">
                  <div className="h-4 w-28 rounded bg-slate-200" />
                  <div className="h-11 rounded-lg bg-slate-100" />
                </div>
              ))}
            </div>
          </div>
        ) : !filters ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <p className="text-sm text-slate-600">
              Assessment options could not be loaded. Please refresh the page.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-7">
              <div className="mb-6 flex items-start gap-3">
                <span className="rounded-lg bg-indigo-50 p-2.5 text-indigo-600">
                  <FileText size={20} />
                </span>
                <div>
                  <h2 className="font-semibold text-slate-900">
                    Basic information
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Identify the assessment and its intended learners.
                  </p>
                </div>
              </div>

              <div className="space-y-5">
                <div>
                  <label className={labelClass} htmlFor="title">
                    Assessment title *
                  </label>
                  <input
                    id="title"
                    required
                    maxLength={180}
                    value={values.title}
                    onChange={(event) =>
                      updateField("title", event.target.value)
                    }
                    placeholder="e.g. SS3 Mathematics Mock Examination"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass} htmlFor="description">
                    Description
                  </label>
                  <textarea
                    id="description"
                    rows={3}
                    value={values.description}
                    onChange={(event) =>
                      updateField("description", event.target.value)
                    }
                    placeholder="Describe the purpose and scope of this assessment..."
                    className={inputClass}
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label className={labelClass} htmlFor="classLevel">
                      Class level *
                    </label>
                    <select
                      id="classLevel"
                      required
                      value={values.classLevelId}
                      onChange={(event) =>
                        updateField("classLevelId", event.target.value)
                      }
                      className={inputClass}
                    >
                      <option value="">Select class level</option>
                      {filters.classLevels.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={labelClass} htmlFor="subject">
                      Subject *
                    </label>
                    <select
                      id="subject"
                      required
                      value={values.subjectId}
                      onChange={(event) =>
                        updateField("subjectId", event.target.value)
                      }
                      className={inputClass}
                    >
                      <option value="">Select subject</option>
                      {filters.subjects.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className={labelClass} htmlFor="examBody">
                      Examination body
                      <span className="ml-1 font-normal text-slate-400">
                        (optional)
                      </span>
                    </label>
                    <select
                      id="examBody"
                      value={values.examBodyId}
                      onChange={(event) =>
                        updateField("examBodyId", event.target.value)
                      }
                      className={inputClass}
                    >
                      <option value="">No examination body</option>
                      {filters.examBodies.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-7">
              <div className="mb-6 flex items-start gap-3">
                <span className="rounded-lg bg-violet-50 p-2.5 text-violet-600">
                  <BookOpen size={20} />
                </span>
                <div>
                  <h2 className="font-semibold text-slate-900">
                    Assessment structure
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Choose the assessment type and how its questions will be selected.
                  </p>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="mode">
                    Assessment type *
                  </label>
                  <select
                    id="mode"
                    value={values.mode}
                    onChange={(event) =>
                      updateField(
                        "mode",
                        event.target.value as AssessmentMode,
                      )
                    }
                    className={inputClass}
                  >
                    <option value="full_exam">Full examination</option>
                    <option value="timed_practice">Timed practice</option>
                    <option value="topic_practice">Topic practice</option>
                  </select>
                </div>

                <div>
                  <label className={labelClass} htmlFor="selectionMode">
                    Question selection *
                  </label>
                  <select
                    id="selectionMode"
                    value={values.selectionMode}
                    onChange={(event) =>
                      updateField(
                        "selectionMode",
                        event.target.value as SelectionMode,
                      )
                    }
                    className={inputClass}
                  >
                    <option value="fixed">Fixed questions</option>
                    <option value="random">Random questions</option>
                  </select>
                </div>

                <div>
                  <label className={labelClass} htmlFor="questionCount">
                    Target question count
                  </label>
                  <input
                    id="questionCount"
                    type="number"
                    min="1"
                    step="1"
                    value={values.questionCount}
                    onChange={(event) =>
                      updateField("questionCount", event.target.value)
                    }
                    placeholder="e.g. 40"
                    className={inputClass}
                  />
                  <p className="mt-1 text-xs text-slate-400">
                    Optional for now. Configure the actual questions later.
                  </p>
                </div>

                <div>
                  <label className={labelClass} htmlFor="duration">
                    Duration (minutes)
                  </label>
                  <div className="relative">
                    <Clock3
                      size={16}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="duration"
                      type="number"
                      min="1"
                      step="1"
                      value={values.durationMinutes}
                      onChange={(event) =>
                        updateField("durationMinutes", event.target.value)
                      }
                      placeholder="e.g. 120"
                      className={`${inputClass} pl-9`}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClass} htmlFor="maxAttempts">
                    Maximum attempts
                  </label>
                  <input
                    id="maxAttempts"
                    type="number"
                    min="1"
                    step="1"
                    value={values.maxAttempts}
                    onChange={(event) =>
                      updateField("maxAttempts", event.target.value)
                    }
                    placeholder="Leave blank for unlimited"
                    className={inputClass}
                  />
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-7">
              <div className="mb-6">
                <h2 className="font-semibold text-slate-900">
                  Access and learner settings
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Control visibility and what learners can do after submission.
                </p>
              </div>

              <div className="space-y-4">
                {[
                  {
                    field: "isPublic" as const,
                    title: "Public assessment",
                    description:
                      "Make this assessment publicly accessible when published.",
                  },
                  {
                    field: "allowRetake" as const,
                    title: "Allow retakes",
                    description:
                      "Allow learners to attempt the assessment again, subject to attempt limits.",
                  },
                  {
                    field: "showSolutionsAfterSubmission" as const,
                    title: "Show solutions after submission",
                    description:
                      "Allow learners to review explanations after submitting.",
                  },
                ].map((item) => (
                  <label
                    key={item.field}
                    className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-100 p-4 transition hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={values[item.field]}
                      onChange={(event) =>
                        updateField(item.field, event.target.checked)
                      }
                      className="mt-1 h-4 w-4 rounded border-slate-300 accent-indigo-600"
                    />
                    <span>
                      <span className="block text-sm font-semibold text-slate-800">
                        {item.title}
                      </span>
                      <span className="mt-1 block text-xs text-slate-500">
                        {item.description}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </section>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Link
                href="/admin/assessments"
                className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </Link>

              <button
                type="submit"
                disabled={submitting || loadingFilters}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    Creating assessment...
                  </>
                ) : (
                  <>
                    <Save size={17} />
                    Create draft assessment
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
