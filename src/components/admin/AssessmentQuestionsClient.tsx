
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Save,
  Search,
  X,
} from "lucide-react";

type AssessmentQuestion = {
  id: string;
  prompt: string;
  difficulty: string;
  marks: number;
  topicId: string;
  topicName: string;
};

type TopicFilter = {
  id: string;
  name: string;
};

type QuestionsResponse = {
  selectionMode: "fixed" | "random";
  topics: number;
  selectedQuestionIds: string[];
  questions: AssessmentQuestion[];
  selectedCount: number;
  availableCount: number;
};

type Props = {
  assessmentId: string;
};

const difficultyStyles: Record<string, string> = {
  beginner:
    "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300",
  intermediate:
    "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  advanced:
    "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
};

export default function AssessmentQuestionsClient({
  assessmentId,
}: Props) {
  const [questions, setQuestions] = useState<AssessmentQuestion[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectionMode, setSelectionMode] = useState<"fixed" | "random">(
    "fixed",
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [topicFilter, setTopicFilter] = useState("all");
  const [difficultyFilter, setDifficultyFilter] = useState("all");

  const loadQuestions = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `/api/admin/assessments/${assessmentId}/questions`,
        { cache: "no-store" },
      );

      const data = (await response.json()) as QuestionsResponse & {
        message?: string;
      };

      if (!response.ok) {
        throw new Error(data.message || "Unable to load questions.");
      }

      setQuestions(data.questions);
      setSelectedIds(data.selectedQuestionIds);
      setSelectionMode(data.selectionMode);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load assessment questions.",
      );
    } finally {
      setLoading(false);
    }
  }, [assessmentId]);

  useEffect(() => {
    const fetchQuestions = async () => {
      await loadQuestions();
    };

    fetchQuestions();
  }, [loadQuestions]);

  const topics = useMemo<TopicFilter[]>(() => {
    const uniqueTopics = new Map<string, string>();

    for (const question of questions) {
      uniqueTopics.set(question.topicId, question.topicName);
    }

    return Array.from(uniqueTopics.entries()).map(([id, name]) => ({
      id,
      name,
    }));
  }, [questions]);

  const selectedQuestions = useMemo(() => {
    const questionMap = new Map(
      questions.map((question) => [question.id, question]),
    );

    return selectedIds
      .map((id) => questionMap.get(id))
      .filter(
        (question): question is AssessmentQuestion =>
          question !== undefined,
      );
  }, [questions, selectedIds]);

  const filteredQuestions = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return questions.filter((question) => {
      const matchesSearch =
        !normalizedSearch ||
        question.prompt.toLowerCase().includes(normalizedSearch);

      const matchesTopic =
        topicFilter === "all" || question.topicId === topicFilter;

      const matchesDifficulty =
        difficultyFilter === "all" ||
        question.difficulty === difficultyFilter;

      return matchesSearch && matchesTopic && matchesDifficulty;
    });
  }, [questions, search, topicFilter, difficultyFilter]);

  const totalMarks = selectedQuestions.reduce(
    (total, question) => total + question.marks,
    0,
  );

  function toggleQuestion(questionId: string) {
    setSelectedIds((current) =>
      current.includes(questionId)
        ? current.filter((id) => id !== questionId)
        : [...current, questionId],
    );

    setSuccess("");
  }

  function moveQuestion(index: number, direction: -1 | 1) {
    setSelectedIds((current) => {
      const targetIndex = index + direction;

      if (targetIndex < 0 || targetIndex >= current.length) {
        return current;
      }

      const updated = [...current];

      [updated[index], updated[targetIndex]] = [
        updated[targetIndex],
        updated[index],
      ];

      return updated;
    });

    setSuccess("");
  }

  function removeQuestion(questionId: string) {
    setSelectedIds((current) =>
      current.filter((id) => id !== questionId),
    );

    setSuccess("");
  }

  async function saveQuestions() {
    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const response = await fetch(
        `/api/admin/assessments/${assessmentId}/questions`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            questionIds: selectedIds,
          }),
        },
      );

      const data = (await response.json()) as {
        message?: string;
      };

      if (!response.ok) {
        throw new Error(data.message || "Unable to save questions.");
      }

      setSuccess(
        data.message || "Assessment questions saved successfully.",
      );

      await loadQuestions();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save assessment questions.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex flex-wrap gap-3">
          <div className="h-24 flex-1 rounded-xl bg-gray-100 dark:bg-gray-800" />
          <div className="h-24 flex-1 rounded-xl bg-gray-100 dark:bg-gray-800" />
          <div className="h-24 flex-1 rounded-xl bg-gray-100 dark:bg-gray-800" />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {[0, 1].map((item) => (
            <div
              key={item}
              className="space-y-4 rounded-xl border border-gray-200 p-5 dark:border-gray-800"
            >
              <div className="h-6 w-40 rounded bg-gray-200 dark:bg-gray-700" />
              {Array.from({ length: 4 }).map((_, index) => (
                <div
                  key={index}
                  className="h-20 rounded-lg bg-gray-100 dark:bg-gray-800"
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (selectionMode === "random") {
    return (
      <div className="space-y-5">
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-5 dark:border-blue-900 dark:bg-blue-950/30">
          <div className="flex items-start gap-3">
            <ClipboardList className="mt-0.5 h-6 w-6 shrink-0 text-blue-600 dark:text-blue-400" />
            <div>
              <h2 className="font-semibold text-blue-900 dark:text-blue-200">
                Random question selection is enabled
              </h2>
              <p className="mt-2 text-sm leading-6 text-blue-800 dark:text-blue-300">
                This assessment draws questions dynamically from its
                configured topics. Individual questions are not assigned
                here. Configure the topics and their question counts in
                the Topics tab.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
          <h3 className="font-semibold text-gray-900 dark:text-white">
            Available question bank
          </h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {questions.length} published questions are currently available
            across the configured topics.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Available questions
          </p>
          <p className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">
            {questions.length}
          </p>
        </div>

        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/30">
          <p className="text-sm text-blue-700 dark:text-blue-300">
            Selected questions
          </p>
          <p className="mt-2 text-2xl font-bold text-blue-900 dark:text-blue-200">
            {selectedIds.length}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Total marks
          </p>
          <p className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">
            {totalMarks}
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700 dark:border-green-900 dark:bg-green-950/30 dark:text-green-400">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{success}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="min-w-0 rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
          <div className="border-b border-gray-200 p-5 dark:border-gray-800">
            <h2 className="font-semibold text-gray-900 dark:text-white">
              Available questions
            </h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Select questions from your configured curriculum topics.
            </p>

            <div className="relative mt-4">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search question wording..."
                className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-10 pr-3 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <select
                value={topicFilter}
                onChange={(event) => setTopicFilter(event.target.value)}
                className="min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-300"
              >
                <option value="all">All topics</option>
                {topics.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.name}
                  </option>
                ))}
              </select>

              <select
                value={difficultyFilter}
                onChange={(event) =>
                  setDifficultyFilter(event.target.value)
                }
                className="min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-300"
              >
                <option value="all">All difficulties</option>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div className="max-h-[650px] space-y-3 overflow-y-auto p-4">
            {filteredQuestions.length === 0 ? (
              <div className="py-10 text-center">
                <Search className="mx-auto h-8 w-8 text-gray-400" />
                <p className="mt-3 text-sm font-medium text-gray-700 dark:text-gray-300">
                  No questions found
                </p>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  Try adjusting your search or filters.
                </p>
              </div>
            ) : (
              filteredQuestions.map((question) => {
                const selected = selectedIds.includes(question.id);

                return (
                  <div
                    key={question.id}
                    className={`rounded-lg border p-4 transition ${
                      selected
                        ? "border-blue-300 bg-blue-50/50 dark:border-blue-800 dark:bg-blue-950/20"
                        : "border-gray-200 dark:border-gray-800"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => toggleQuestion(question.id)}
                        aria-label={
                          selected
                            ? "Remove question from assessment"
                            : "Add question to assessment"
                        }
                        aria-pressed={selected}
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                          selected
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-gray-300 dark:border-gray-600"
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5" />}
                      </button>

                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-4 whitespace-pre-wrap text-sm leading-6 text-gray-800 dark:text-gray-200">
                          {question.prompt}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                            {question.topicName}
                          </span>

                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${
                              difficultyStyles[question.difficulty] ??
                              "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                            }`}
                          >
                            {question.difficulty}
                          </span>

                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            {question.marks} marks
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <section className="min-w-0 rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
          <div className="border-b border-gray-200 p-5 dark:border-gray-800">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-gray-900 dark:text-white">
                  Selected questions
                </h2>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Arrange questions in the order learners will receive them.
                </p>
              </div>

              <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                {selectedIds.length} selected
              </span>
            </div>
          </div>

          <div className="max-h-[650px] space-y-3 overflow-y-auto p-4">
            {selectedQuestions.length === 0 ? (
              <div className="py-12 text-center">
                <ClipboardList className="mx-auto h-9 w-9 text-gray-400" />
                <p className="mt-3 font-medium text-gray-700 dark:text-gray-300">
                  No questions selected
                </p>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Select questions from the available question bank.
                </p>
              </div>
            ) : (
              selectedQuestions.map((question, index) => (
                <div
                  key={question.id}
                  className="rounded-lg border border-gray-200 p-4 dark:border-gray-800"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-xs font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                      {index + 1}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-4 whitespace-pre-wrap text-sm leading-6 text-gray-800 dark:text-gray-200">
                        {question.prompt}
                      </p>

                      <div className="mt-2 flex flex-wrap gap-2 text-xs text-gray-500 dark:text-gray-400">
                        <span>{question.topicName}</span>
                        <span>•</span>
                        <span>{question.marks} marks</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col gap-1">
                      <button
                        type="button"
                        onClick={() => moveQuestion(index, -1)}
                        disabled={index === 0}
                        aria-label="Move question up"
                        className="rounded p-1.5 text-gray-500 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-gray-800"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => moveQuestion(index, 1)}
                        disabled={index === selectedQuestions.length - 1}
                        aria-label="Move question down"
                        className="rounded p-1.5 text-gray-500 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-gray-800"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => removeQuestion(question.id)}
                        aria-label="Remove question"
                        className="rounded p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <div className="flex flex-col gap-3 border-t border-gray-200 pt-5 sm:flex-row sm:items-center sm:justify-between dark:border-gray-800">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {selectedIds.length} questions · {totalMarks} total marks
        </p>

        <button
          type="button"
          onClick={() => void saveQuestions()}
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {saving ? "Saving..." : "Save question selection"}
        </button>
      </div>
    </div>
  );
}
