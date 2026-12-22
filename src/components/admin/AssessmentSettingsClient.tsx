
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  Save,
  Settings2,
  ShieldCheck,
} from "lucide-react";

type AssessmentSettings = {
  selectionMode: "fixed" | "random";
  durationSeconds: number | null;
  questionCount: number | null;
  maxAttempts: number | null;
  allowRetake: boolean;
  showSolutionsAfterSubmission: boolean;
};

type AssessmentSettingsClientProps = {
  assessmentId: string;
};

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-white";

const labelClass =
  "mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300";

export default function AssessmentSettingsClient({
  assessmentId,
}: AssessmentSettingsClientProps) {
  const [settings, setSettings] = useState<AssessmentSettings>({
    selectionMode: "fixed",
    durationSeconds: null,
    questionCount: null,
    maxAttempts: null,
    allowRetake: true,
    showSolutionsAfterSubmission: true,
  });

  const [durationMinutes, setDurationMinutes] = useState("");
  const [questionCount, setQuestionCount] = useState("");
  const [maxAttempts, setMaxAttempts] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/admin/assessments/${assessmentId}`,
      );

      const data: unknown = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data === "object" &&
            data !== null &&
            "message" in data &&
            typeof data.message === "string"
            ? data.message
            : "Unable to load assessment settings.",
        );
      }

      if (typeof data !== "object" || data === null || !("assessment" in data)) {
        throw new Error("Invalid assessment response.");
      }

      const assessment = data.assessment;

      if (typeof assessment !== "object" || assessment === null) {
        throw new Error("Assessment details are unavailable.");
      }

      const record = assessment as Record<string, unknown>;

      const nextSettings: AssessmentSettings = {
        selectionMode:
          record.selectionMode === "random" ? "random" : "fixed",
        durationSeconds:
          typeof record.durationSeconds === "number"
            ? record.durationSeconds
            : null,
        questionCount:
          typeof record.questionCount === "number"
            ? record.questionCount
            : null,
        maxAttempts:
          typeof record.maxAttempts === "number"
            ? record.maxAttempts
            : null,
        allowRetake:
          typeof record.allowRetake === "boolean"
            ? record.allowRetake
            : true,
        showSolutionsAfterSubmission:
          typeof record.showSolutionsAfterSubmission === "boolean"
            ? record.showSolutionsAfterSubmission
            : true,
      };

      setSettings(nextSettings);
      setDurationMinutes(
        nextSettings.durationSeconds !== null
          ? String(nextSettings.durationSeconds / 60)
          : "",
      );
      setQuestionCount(
        nextSettings.questionCount !== null
          ? String(nextSettings.questionCount)
          : "",
      );
      setMaxAttempts(
        nextSettings.maxAttempts !== null
          ? String(nextSettings.maxAttempts)
          : "",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load assessment settings.",
      );
    } finally {
      setLoading(false);
    }
  }, [assessmentId]);

  useEffect(() => {
    const fetchSettings = async () => {
      await loadSettings();
    };

    fetchSettings();
  }, [loadSettings]);

  function updateSetting<K extends keyof AssessmentSettings>(
    key: K,
    value: AssessmentSettings[K],
  ) {
    setSettings((current) => ({
      ...current,
      [key]: value,
    }));
    setSuccess("");
  }

  async function handleSave() {
    setError("");
    setSuccess("");

    const parsedDuration = durationMinutes.trim()
      ? Number(durationMinutes)
      : null;

    const parsedQuestionCount = questionCount.trim()
      ? Number(questionCount)
      : null;

    const parsedMaxAttempts = maxAttempts.trim()
      ? Number(maxAttempts)
      : null;

    if (
      parsedDuration !== null &&
      (!Number.isInteger(parsedDuration) ||
        parsedDuration < 1 ||
        parsedDuration > 600)
    ) {
      setError("Duration must be between 1 and 600 minutes.");
      return;
    }

    if (
      settings.selectionMode === "random" &&
      (parsedQuestionCount === null ||
        !Number.isInteger(parsedQuestionCount) ||
        parsedQuestionCount < 1 ||
        parsedQuestionCount > 100)
    ) {
      setError("Random assessments must have between 1 and 100 questions.");
      return;
    }

    if (
      parsedMaxAttempts !== null &&
      (!Number.isInteger(parsedMaxAttempts) ||
        parsedMaxAttempts < 1 ||
        parsedMaxAttempts > 100)
    ) {
      setError("Maximum attempts must be between 1 and 100.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        durationSeconds:
          parsedDuration === null ? null : parsedDuration * 60,
        questionCount:
          settings.selectionMode === "random"
            ? parsedQuestionCount
            : null,
        maxAttempts: parsedMaxAttempts,
        allowRetake: settings.allowRetake,
        showSolutionsAfterSubmission:
          settings.showSolutionsAfterSubmission,
      };

      const response = await fetch(
        `/api/admin/assessments/${assessmentId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        },
      );

      const data: unknown = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data === "object" &&
            data !== null &&
            "message" in data &&
            typeof data.message === "string"
            ? data.message
            : "Unable to save assessment settings.",
        );
      }

      setSettings((current) => ({
        ...current,
        durationSeconds:
          parsedDuration === null ? null : parsedDuration * 60,
        questionCount:
          current.selectionMode === "random"
            ? parsedQuestionCount
            : null,
        maxAttempts: parsedMaxAttempts,
      }));

      setSuccess("Assessment settings saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save assessment settings.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-7 w-56 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
        <div className="grid gap-5 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-36 animate-pulse rounded-xl border border-gray-200 bg-gray-100 dark:border-gray-800 dark:bg-gray-900"
            />
          ))}
        </div>
        <div className="h-24 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-900" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <Settings2 className="h-5 w-5 text-blue-600" />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Assessment settings
          </h2>
        </div>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Configure timing, attempt limits and learner feedback.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700 dark:border-green-900 dark:bg-green-950/30 dark:text-green-300">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{success}</p>
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
          <div className="mb-4 flex items-center gap-2">
            <Clock className="h-5 w-5 text-blue-600" />
            <h3 className="font-semibold text-gray-900 dark:text-white">
              Time limit
            </h3>
          </div>

          <label htmlFor="durationMinutes" className={labelClass}>
            Duration in minutes
          </label>

          <input
            id="durationMinutes"
            type="number"
            min="1"
            max="600"
            value={durationMinutes}
            onChange={(event) => {
              setDurationMinutes(event.target.value);
              setSuccess("");
            }}
            placeholder="e.g. 60"
            className={inputClass}
          />

          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            Leave blank for an assessment without a time limit.
          </p>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
          <div className="mb-4 flex items-center gap-2">
            <Settings2 className="h-5 w-5 text-blue-600" />
            <h3 className="font-semibold text-gray-900 dark:text-white">
              Question selection
            </h3>
          </div>

          {settings.selectionMode === "random" ? (
            <>
              <label htmlFor="questionCount" className={labelClass}>
                Number of questions
              </label>

              <input
                id="questionCount"
                type="number"
                min="1"
                max="100"
                value={questionCount}
                onChange={(event) => {
                  setQuestionCount(event.target.value);
                  setSuccess("");
                }}
                placeholder="e.g. 30"
                className={inputClass}
              />

              <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                Questions will be selected randomly from the configured topics.
              </p>
            </>
          ) : (
            <div className="rounded-lg bg-blue-50 p-4 dark:bg-blue-950/30">
              <p className="text-sm font-medium text-blue-800 dark:text-blue-300">
                Fixed question selection
              </p>
              <p className="mt-1 text-xs text-blue-700 dark:text-blue-400">
                The assessment uses the questions selected in the Questions tab.
                Manage the question count there.
              </p>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
          <div className="mb-4 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-blue-600" />
            <h3 className="font-semibold text-gray-900 dark:text-white">
              Attempt limits
            </h3>
          </div>

          <label htmlFor="maxAttempts" className={labelClass}>
            Maximum attempts
          </label>

          <input
            id="maxAttempts"
            type="number"
            min="1"
            max="100"
            value={maxAttempts}
            onChange={(event) => {
              setMaxAttempts(event.target.value);
              setSuccess("");
            }}
            placeholder="e.g. 3"
            className={inputClass}
          />

          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            Leave blank to allow unlimited attempts, subject to retake settings.
          </p>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
          <div className="mb-4">
            <h3 className="font-semibold text-gray-900 dark:text-white">
              Retake permission
            </h3>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Control whether learners can attempt the assessment again.
            </p>
          </div>

          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={settings.allowRetake}
              onChange={(event) =>
                updateSetting("allowRetake", event.target.checked)
              }
              className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />

            <span>
              <span className="block text-sm font-medium text-gray-900 dark:text-white">
                Allow retakes
              </span>
              <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">
                Learners may start another attempt after completing an attempt,
                subject to the maximum attempts limit.
              </span>
            </span>
          </label>
        </section>
      </div>

      <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
        <h3 className="font-semibold text-gray-900 dark:text-white">
          Solution visibility
        </h3>

        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Decide whether learners can review explanations after submitting.
        </p>

        <label className="mt-4 flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={settings.showSolutionsAfterSubmission}
            onChange={(event) =>
              updateSetting(
                "showSolutionsAfterSubmission",
                event.target.checked,
              )
            }
            className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
          />

          <span>
            <span className="block text-sm font-medium text-gray-900 dark:text-white">
              Show solutions after submission
            </span>
            <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">
              When enabled, learners can see the correct answers and available
              explanations after submitting their assessment.
            </span>
          </span>
        </label>
      </section>

      <div className="flex justify-end border-t border-gray-200 pt-5 dark:border-gray-800">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {saving ? "Saving..." : "Save settings"}
        </button>
      </div>
    </div>
  );
}
