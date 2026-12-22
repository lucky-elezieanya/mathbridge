
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Check,
  CheckCircle2,
  Loader2,
  Save,
  AlertCircle,
} from "lucide-react";

type TopicConfiguration = {
  questionCount: number | null;
  weightPercent: number | string | null;
};

type AssessmentTopic = {
  curriculumTopicId: string;
  topicId: string;
  name: string;
  description: string | null;
  sequence: number;
  isCore: boolean;
  selected: boolean;
  configuration: TopicConfiguration | null;
};

type TopicsResponse = {
  topics: AssessmentTopic[];
  total: number;
  selectedCount: number;
};

type TopicDraft = {
  curriculumTopicId: string;
  topicId: string;
  name: string;
  description: string | null;
  sequence: number;
  isCore: boolean;
  selected: boolean;
  questionCount: string;
  weightPercent: string;
};

type Props = {
  assessmentId: string;
};

export default function AssessmentTopicsClient({
  assessmentId,
}: Props) {
  const [topics, setTopics] = useState<TopicDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadTopics = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/admin/assessments/${assessmentId}/topics`,
        { cache: "no-store" },
      );

      const data = (await response.json()) as TopicsResponse & {
        message?: string;
      };

      if (!response.ok) {
        throw new Error(data.message || "Unable to load topics.");
      }

      setTopics(
        data.topics.map((topic) => ({
          curriculumTopicId: topic.curriculumTopicId,
          topicId: topic.topicId,
          name: topic.name,
          description: topic.description,
          sequence: topic.sequence,
          isCore: topic.isCore,
          selected: topic.selected,
          questionCount:
            topic.configuration?.questionCount?.toString() ?? "",
          weightPercent:
            topic.configuration?.weightPercent !== null &&
            topic.configuration?.weightPercent !== undefined
              ? String(topic.configuration.weightPercent)
              : "",
        })),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load curriculum topics.",
      );
    } finally {
      setLoading(false);
    }
  }, [assessmentId]);

  useEffect(() => {
    const fetchTopics = async () => {
      await loadTopics();
    };

    fetchTopics();
  }, [loadTopics]);

  function updateTopic(
    topicId: string,
    updates: Partial<TopicDraft>
  ) {
    setTopics((current) =>
      current.map((topic) =>
        topic.topicId === topicId
          ? { ...topic, ...updates }
          : topic
      ),
    );

    setSuccess("");
  }

  function toggleTopic(topicId: string) {
    const topic = topics.find((item) => item.topicId === topicId);

    if (!topic) return;

    updateTopic(topicId, { selected: !topic.selected });
  }

  async function saveTopics() {
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const selectedTopics = topics.filter((topic) => topic.selected);

      const invalidQuestionCount = selectedTopics.some((topic) => {
        if (!topic.questionCount.trim()) return false;

        const value = Number(topic.questionCount);

        return (
          !Number.isInteger(value) ||
          value < 1 ||
          value > 100
        );
      });

      if (invalidQuestionCount) {
        throw new Error(
          "Question counts must be whole numbers between 1 and 100.",
        );
      }

      const invalidWeight = selectedTopics.some((topic) => {
        if (!topic.weightPercent.trim()) return false;

        const value = Number(topic.weightPercent);

        return (
          !Number.isFinite(value) ||
          value < 0 ||
          value > 100
        );
      });

      if (invalidWeight) {
        throw new Error(
          "Topic weights must be between 0 and 100.",
        );
      }

      const response = await fetch(
        `/api/admin/assessments/${assessmentId}/topics`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            topics: selectedTopics.map((topic) => ({
              topicId: topic.topicId,
              questionCount: topic.questionCount.trim()
                ? Number(topic.questionCount)
                : null,
              weightPercent: topic.weightPercent.trim()
                ? Number(topic.weightPercent)
                : null,
            })),
          }),
        },
      );

      const data = (await response.json()) as {
        message?: string;
      };

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to save topic configuration.",
        );
      }

      setSuccess(
        data.message || "Topic configuration saved successfully.",
      );

      await loadTopics();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save topic configuration.",
      );
    } finally {
      setSaving(false);
    }
  }

  const selectedCount = topics.filter(
    (topic) => topic.selected,
  ).length;

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-7 w-56 animate-pulse rounded-lg bg-gray-200" />
        <div className="h-4 w-80 max-w-full animate-pulse rounded bg-gray-100" />

        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="animate-pulse rounded-xl border border-gray-200 p-5"
            >
              <div className="flex items-center gap-3">
                <div className="h-5 w-5 rounded bg-gray-200" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-2/5 rounded bg-gray-200" />
                  <div className="h-3 w-3/5 rounded bg-gray-100" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            Curriculum topics
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Select the topics learners will be examined on and configure
            their question distribution.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start rounded-lg bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700">
          <BookOpen className="h-4 w-4" />
          {selectedCount} of {topics.length} selected
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{success}</p>
        </div>
      )}

      {topics.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 px-6 py-12 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-gray-400" />
          <h3 className="mt-3 font-semibold text-gray-900">
            No curriculum topics found
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-gray-500">
            There are no topics available for this assessment&apos;s class,
            subject and examination body. Check your curriculum setup.
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {topics.map((topic) => (
              <div
                key={topic.topicId}
                className={`rounded-xl border p-4 transition ${
                  topic.selected
                    ? "border-blue-300 bg-blue-50/30"
                    : "border-gray-200 bg-white"
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => toggleTopic(topic.topicId)}
                    aria-label={
                      topic.selected
                        ? `Deselect ${topic.name}`
                        : `Select ${topic.name}`
                    }
                    aria-pressed={topic.selected}
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${
                      topic.selected
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-gray-300 bg-white"
                    }`}
                  >
                    {topic.selected && (
                      <Check className="h-3.5 w-3.5" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-medium text-gray-900">
                        {topic.name}
                      </h3>

                      {topic.isCore && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                          Core topic
                        </span>
                      )}
                    </div>

                    {topic.description && (
                      <p className="mt-1 text-sm text-gray-500">
                        {topic.description}
                      </p>
                    )}

                    {topic.selected && (
                      <div className="mt-4 grid gap-4 border-t border-gray-200 pt-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor={`question-count-${topic.topicId}`}
                            className="mb-1.5 block text-sm font-medium text-gray-700"
                          >
                            Question count
                          </label>

                          <input
                            id={`question-count-${topic.topicId}`}
                            type="number"
                            min="1"
                            max="100"
                            step="1"
                            value={topic.questionCount}
                            onChange={(event) =>
                              updateTopic(topic.topicId, {
                                questionCount: event.target.value,
                              })
                            }
                            placeholder="Optional"
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                          />

                          <p className="mt-1 text-xs text-gray-500">
                            Number of questions to draw from this topic.
                          </p>
                        </div>

                        <div>
                          <label
                            htmlFor={`weight-${topic.topicId}`}
                            className="mb-1.5 block text-sm font-medium text-gray-700"
                          >
                            Topic weight (%)
                          </label>

                          <input
                            id={`weight-${topic.topicId}`}
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            value={topic.weightPercent}
                            onChange={(event) =>
                              updateTopic(topic.topicId, {
                                weightPercent: event.target.value,
                              })
                            }
                            placeholder="Optional"
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                          />

                          <p className="mt-1 text-xs text-gray-500">
                            Optional percentage for topic distribution.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-3 border-t border-gray-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-gray-500">
              {selectedCount === 0
                ? "Select at least one topic to configure this assessment."
                : `${selectedCount} topic${selectedCount === 1 ? "" : "s"} selected.`}
            </p>

            <button
              type="button"
              onClick={() => void saveTopics()}
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {saving ? "Saving..." : "Save topic configuration"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
