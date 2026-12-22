
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  BookOpen,
  Users,
  Shuffle,
  RotateCcw,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Globe,
  MessageSquare,
} from "lucide-react";

type Settings = {
  topicPracticeQuestionCount: number;
  mixedPracticeQuestionCount: number;
  timedPracticeQuestionCount: number;
  timedPracticeDurationMinutes: number;
  fullExamQuestionCount: number;
  minLearnerQuestionCount: number;
  maxLearnerQuestionCount: number;
  allowLearnerQuestionCountChoice: boolean;
  shuffleQuestions: boolean;
  shuffleAnswerOptions: boolean;
  allowPracticeRetakes: boolean;
  showSolutionsAfterPractice: boolean;

  // Public practice
  publicPracticeEnabled: boolean;
  publicPracticeQuestionCount: number;
  publicPracticeShuffleQuestions: boolean;
  publicPracticeShuffleAnswerOptions: boolean;
  publicPracticeShowSolutions: boolean;
  publicPracticeAllowRetakes: boolean;
  publicPracticeIntroMessage: string;
};

const DEFAULT_SETTINGS: Settings = {
  topicPracticeQuestionCount: 10,
  mixedPracticeQuestionCount: 20,
  timedPracticeQuestionCount: 30,
  timedPracticeDurationMinutes: 30,
  fullExamQuestionCount: 40,
  minLearnerQuestionCount: 5,
  maxLearnerQuestionCount: 100,
  allowLearnerQuestionCountChoice: false,
  shuffleQuestions: true,
  shuffleAnswerOptions: true,
  allowPracticeRetakes: true,
  showSolutionsAfterPractice: true,

  publicPracticeEnabled: true,
  publicPracticeQuestionCount: 10,
  publicPracticeShuffleQuestions: true,
  publicPracticeShuffleAnswerOptions: true,
  publicPracticeShowSolutions: true,
  publicPracticeAllowRetakes: true,
  publicPracticeIntroMessage:
    "Test your mathematics skills with a free practice quiz.",
};

type ToggleProps = {
  title: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
};

function Toggle({
  title,
  description,
  checked,
  onChange,
}: ToggleProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <div className="min-w-0">
        <p className="font-medium text-gray-900">{title}</p>
        <p className="mt-1 text-sm text-gray-500">{description}</p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
          checked ? "bg-blue-600" : "bg-gray-300"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}

type NumberFieldProps = {
  label: string;
  description: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
};

function NumberField({
  label,
  description,
  value,
  onChange,
  min = 1,
  max = 500,
}: NumberFieldProps) {
  return (
    <label className="block">
      <span className="block text-sm font-semibold text-gray-800">
        {label}
      </span>

      <span className="mt-1 block text-xs text-gray-500">
        {description}
      </span>

      <input
        type="number"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(event) => {
          const next = event.target.value;
          onChange(next === "" ? 0 : Number(next));
        }}
        className="mt-2 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm font-medium text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:max-w-xs"
      />
    </label>
  );
}

export default function SettingsClient() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadSettings = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/admin/settings", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load settings.");
      }

      setSettings({
            ...DEFAULT_SETTINGS,
            ...data.settings,
            publicPracticeIntroMessage:
              typeof data.settings?.publicPracticeIntroMessage === "string"
                ? data.settings.publicPracticeIntroMessage
                : DEFAULT_SETTINGS.publicPracticeIntroMessage,
          });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load settings.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const fetchSettings = async () => {
      await loadSettings();
    };

    fetchSettings();
  }, [loadSettings]);

  function updateSetting<K extends keyof Settings>(
    key: K,
    value: Settings[K],
  ) {
    setSettings((current) => ({
      ...current,
      [key]: value,
    }));

    setSuccess("");
  }

  function validateSettings(): string | null {
    if (
      settings.minLearnerQuestionCount < 1 ||
      settings.maxLearnerQuestionCount > 500 ||
      settings.minLearnerQuestionCount >
        settings.maxLearnerQuestionCount
    ) {
      return "Check the minimum and maximum learner question counts.";
    }

    const counts = [
      settings.topicPracticeQuestionCount,
      settings.mixedPracticeQuestionCount,
      settings.timedPracticeQuestionCount,
      settings.fullExamQuestionCount,
      settings.minLearnerQuestionCount,
      settings.maxLearnerQuestionCount,
      settings.publicPracticeQuestionCount,
    ];

    if (
      counts.some(
        (count) =>
          !Number.isInteger(count) || count < 1 || count > 500,
      )
    ) {
      return "All question counts must be whole numbers between 1 and 500.";
    }

    if (
      !settings.publicPracticeIntroMessage.trim() ||
      settings.publicPracticeIntroMessage.length > 500
    ) {
      return "The public practice introductory message must contain between 1 and 500 characters.";
    }
    if (
        !Number.isInteger(settings.timedPracticeDurationMinutes) ||
        settings.timedPracticeDurationMinutes < 1 ||
        settings.timedPracticeDurationMinutes > 300
      ) {
        return "Timed practice duration must be between 1 and 300 minutes.";
      }

    return null;
  }

  async function saveSettings(values: Settings, successMessage: string) {
    setError("");
    setSuccess("");

    try {
      setSaving(true);

      const response = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(values),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to save settings.");
      }

      setSettings({
          ...DEFAULT_SETTINGS,
          ...data.settings,
          publicPracticeIntroMessage:
            typeof data.settings?.publicPracticeIntroMessage === "string"
              ? data.settings.publicPracticeIntroMessage
              : DEFAULT_SETTINGS.publicPracticeIntroMessage,
        });
      setSuccess(successMessage);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save settings.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const validationError = validateSettings();

    if (validationError) {
      setError(validationError);
      setSuccess("");
      return;
    }

    await saveSettings(
      settings,
      "Your academy settings have been saved successfully.",
    );
  }

  async function handleReset() {
    const confirmed = window.confirm(
      "Are you sure you want to reset all academy settings to their original defaults? Your current settings will be replaced.",
    );

    if (!confirmed) return;

    await saveSettings(
      DEFAULT_SETTINGS,
      "All academy settings have been successfully restored to their defaults.",
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center rounded-xl border border-gray-200 bg-white">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        <span className="ml-3 text-sm text-gray-500">
          Loading academy settings...
        </span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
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

      {/* Existing learner practice defaults */}
      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-5 sm:px-6">
          <div className="rounded-lg bg-blue-50 p-2.5 text-blue-600">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-bold text-gray-900">
              Practice Question Defaults
            </h2>
            <p className="text-sm text-gray-500">
              Set the default number of questions for each learner practice type.
            </p>
          </div>
        </div>

        <div className="grid gap-6 p-5 sm:grid-cols-2 sm:p-6">
          <NumberField
            label="Topic Practice"
            description="Questions selected from a single topic."
            value={settings.topicPracticeQuestionCount}
            onChange={(value) =>
              updateSetting("topicPracticeQuestionCount", value)
            }
          />

          <NumberField
            label="Mixed Practice"
            description="Questions drawn from multiple topics."
            value={settings.mixedPracticeQuestionCount}
            onChange={(value) =>
              updateSetting("mixedPracticeQuestionCount", value)
            }
          />

          <NumberField
            label="Timed Practice"
            description="Default number of questions for timed practice."
            value={settings.timedPracticeQuestionCount}
            onChange={(value) =>
              updateSetting("timedPracticeQuestionCount", value)
            }
          />

          <NumberField
            label="Timed Practice Duration (Minutes)"
            description="Time allowed to complete a timed practice session."
            value={settings.timedPracticeDurationMinutes}
            min={1}
            max={300}
            onChange={(value) =>
              updateSetting("timedPracticeDurationMinutes", value)
            }
          />

          <NumberField
            label="Full Examination"
            description="Default questions for a full examination."
            value={settings.fullExamQuestionCount}
            onChange={(value) =>
              updateSetting("fullExamQuestionCount", value)
            }
          />
        </div>
      </section>

      {/* Learner question controls */}
      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-5 sm:px-6">
          <div className="rounded-lg bg-purple-50 p-2.5 text-purple-600">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-bold text-gray-900">
              Learner Question Controls
            </h2>
            <p className="text-sm text-gray-500">
              Control whether registered learners can customize their practice length.
            </p>
          </div>
        </div>

        <div className="space-y-6 p-5 sm:p-6">
          <Toggle
            title="Allow learners to choose question count"
            description="Let learners select how many questions they want to attempt."
            checked={settings.allowLearnerQuestionCountChoice}
            onChange={(value) =>
              updateSetting("allowLearnerQuestionCountChoice", value)
            }
          />

          <div className="grid gap-6 border-t border-gray-100 pt-5 sm:grid-cols-2">
            <NumberField
              label="Minimum Question Count"
              description="The smallest number learners may select."
              value={settings.minLearnerQuestionCount}
              onChange={(value) =>
                updateSetting("minLearnerQuestionCount", value)
              }
            />

            <NumberField
              label="Maximum Question Count"
              description="The largest number learners may select."
              value={settings.maxLearnerQuestionCount}
              onChange={(value) =>
                updateSetting("maxLearnerQuestionCount", value)
              }
            />
          </div>
        </div>
      </section>

      {/* Learner presentation */}
      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-5 sm:px-6">
          <div className="rounded-lg bg-amber-50 p-2.5 text-amber-600">
            <Shuffle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-bold text-gray-900">
              Learner Question Presentation
            </h2>
            <p className="text-sm text-gray-500">
              Configure question and answer ordering for learner practice.
            </p>
          </div>
        </div>

        <div className="divide-y divide-gray-100 px-5 sm:px-6">
          <Toggle
            title="Shuffle questions"
            description="Randomize the order in which questions appear."
            checked={settings.shuffleQuestions}
            onChange={(value) => updateSetting("shuffleQuestions", value)}
          />

          <Toggle
            title="Shuffle answer options"
            description="Randomize the order of answer choices for each question."
            checked={settings.shuffleAnswerOptions}
            onChange={(value) =>
              updateSetting("shuffleAnswerOptions", value)
            }
          />
        </div>
      </section>

      {/* Learner behaviour */}
      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-5 sm:px-6">
          <div className="rounded-lg bg-green-50 p-2.5 text-green-600">
            <RotateCcw className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-bold text-gray-900">
              Learner Practice Behaviour
            </h2>
            <p className="text-sm text-gray-500">
              Configure what registered learners can do after attempting a practice.
            </p>
          </div>
        </div>

        <div className="divide-y divide-gray-100 px-5 sm:px-6">
          <Toggle
            title="Allow practice retakes"
            description="Allow learners to attempt a practice again."
            checked={settings.allowPracticeRetakes}
            onChange={(value) =>
              updateSetting("allowPracticeRetakes", value)
            }
          />

          <Toggle
            title="Show solutions after submission"
            description="Display correct answers and explanations after submission."
            checked={settings.showSolutionsAfterPractice}
            onChange={(value) =>
              updateSetting("showSolutionsAfterPractice", value)
            }
          />
        </div>
      </section>

      {/* New public practice configuration */}
      <section className="rounded-xl border-2 border-blue-200 bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-5 sm:px-6">
          <div className="rounded-lg bg-blue-50 p-2.5 text-blue-600">
            <Globe className="h-5 w-5" />
          </div>

          <div>
            <h2 className="font-bold text-gray-900">
              Public Practice Configuration
            </h2>
            <p className="text-sm text-gray-500">
              Configure the free practice quiz available to visitors without signing in.
            </p>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <Toggle
            title="Enable public practice"
            description="Allow visitors to access the free practice quiz without an account."
            checked={settings.publicPracticeEnabled}
            onChange={(value) =>
              updateSetting("publicPracticeEnabled", value)
            }
          />

          <div className="grid gap-6 border-t border-gray-100 py-5 sm:grid-cols-2">
            <NumberField
              label="Public Quiz Question Count"
              description="Number of questions visitors receive in each quiz."
              value={settings.publicPracticeQuestionCount}
              onChange={(value) =>
                updateSetting("publicPracticeQuestionCount", value)
              }
            />
          </div>

          <div className="border-t border-gray-100 divide-y divide-gray-100">
            <Toggle
              title="Shuffle public quiz questions"
              description="Present questions in a randomized order."
              checked={settings.publicPracticeShuffleQuestions}
              onChange={(value) =>
                updateSetting("publicPracticeShuffleQuestions", value)
              }
            />

            <Toggle
              title="Shuffle public answer options"
              description="Randomize answer choices for each question."
              checked={settings.publicPracticeShuffleAnswerOptions}
              onChange={(value) =>
                updateSetting("publicPracticeShuffleAnswerOptions", value)
              }
            />

            <Toggle
              title="Show public quiz solutions"
              description="Reveal correct answers and explanations after submission."
              checked={settings.publicPracticeShowSolutions}
              onChange={(value) =>
                updateSetting("publicPracticeShowSolutions", value)
              }
            />

            <Toggle
              title="Allow public quiz retakes"
              description="Show visitors an option to start another quiz after submission."
              checked={settings.publicPracticeAllowRetakes}
              onChange={(value) =>
                updateSetting("publicPracticeAllowRetakes", value)
              }
            />
          </div>

          <div className="mt-5 border-t border-gray-100 pt-5">
            <label className="block">
              <span className="flex items-center gap-2 text-sm font-semibold text-gray-800">
                <MessageSquare className="h-4 w-4 text-gray-500" />
                Public Practice Introduction
              </span>

              <span className="mt-1 block text-xs text-gray-500">
                Message displayed to visitors before they start the quiz. Maximum 500 characters.
              </span>

              <textarea
                value={settings.publicPracticeIntroMessage}
                maxLength={500}
                rows={3}
                onChange={(event) =>
                  updateSetting(
                    "publicPracticeIntroMessage",
                    event.target.value,
                  )
                }
                className="mt-2 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <span className="mt-1 block text-right text-xs text-gray-400">
               {(settings.publicPracticeIntroMessage ?? "").length}/500
              </span>
            </label>
          </div>
        </div>
      </section>

      {/* Save controls */}
      <div className="sticky bottom-3 z-20 flex flex-col gap-3 rounded-xl border border-gray-200 bg-white/95 p-4 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-gray-500">
          Changes take effect when saved.
        </p>

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => void handleReset()}
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-5 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RotateCcw className="h-4 w-4" />
            )}
            Reset to Defaults
          </button>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </div>
    </form>
  );
}
