"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Save } from "lucide-react";

type Difficulty = "beginner" | "intermediate" | "advanced";

interface Subject {
  id: string;
  name: string;
  code: string;
}

interface Topic {
  id: string;
  name: string;
  slug: string;
  subjectId: string;
  parentTopicId: string | null;
  sortOrder: number;
}

interface ClassLevel {
  id: string;
  name: string;
  code: string;
  sortOrder: number;
}

interface ExamBody {
  id: string;
  name: string;
  code: string;
}

interface CurriculumTopic {
  id: string;
  topicId: string;
  topicName: string;
  classLevelId: string;
  classLevelName: string;
  examBodyId: string;
  examBodyName: string;
  sequence: number;
  isCore: boolean;
}

interface FormOptions {
  subjects: Subject[];
  topics: Topic[];
  classLevels: ClassLevel[];
  examBodies: ExamBody[];
  curriculumTopics: CurriculumTopic[];
}

interface FormOptionsResponse extends Partial<FormOptions> {
  message?: string;
}

interface QuestionOption {
  id?: string;
  label: string;
  isCorrect: boolean;
}

interface ExistingQuestion {
  id: string;
  prompt: string;
  explanation: string | null;
  difficulty: Difficulty;
  status: string;
  marks: number;
  topicId: string;
  topicName: string;
  sourceLabel: string | null;
  sourceYear: number | null;
  sourceReference: string | null;
  options: QuestionOption[];
  curriculumTopicIds: string[];
}

interface ExistingQuestionResponse {
  question?: ExistingQuestion;
  message?: string;
}

const initialOptions: QuestionOption[] = [
  { label: "", isCorrect: true },
  { label: "", isCorrect: false },
  { label: "", isCorrect: false },
  { label: "", isCorrect: false },
];

const inputClass =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const labelClass = "mb-1.5 block text-sm font-medium text-slate-700";

interface QuestionFormProps {
  questionId?: string;
}

export default function QuestionForm({
  questionId,
}: QuestionFormProps) {
  const isEditing = Boolean(questionId);

  const [formData, setFormData] = useState<FormOptions | null>(null);
 const [loadingOptions, setLoadingOptions] = useState(true);
const [loadingQuestion, setLoadingQuestion] = useState(Boolean(questionId));
const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [subjectId, setSubjectId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [classLevelId, setClassLevelId] = useState("");
  const [examBodyId, setExamBodyId] = useState("");
  const [curriculumTopicIds, setCurriculumTopicIds] = useState<string[]>([]);

  const [prompt, setPrompt] = useState("");
  const [explanation, setExplanation] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("intermediate");
  const [marks, setMarks] = useState("1");
  const [sourceLabel, setSourceLabel] = useState("");
  const [sourceYear, setSourceYear] = useState("");
  const [sourceReference, setSourceReference] = useState("");
  const [options, setOptions] = useState<QuestionOption[]>(initialOptions);

  useEffect(() => {
    async function loadOptions() {
      try {
        const response = await fetch("/api/admin/questions/options", {
          cache: "no-store",
        });

        const result: FormOptionsResponse = await response.json();

        if (!response.ok) {
          throw new Error(result.message ?? "Unable to load form data.");
        }

        if (
          !result.subjects ||
          !result.topics ||
          !result.classLevels ||
          !result.examBodies ||
          !result.curriculumTopics
        ) {
          throw new Error("The question form data is incomplete.");
        }

        setFormData({
          subjects: result.subjects,
          topics: result.topics,
          classLevels: result.classLevels,
          examBodies: result.examBodies,
          curriculumTopics: result.curriculumTopics,
        });
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load form data.",
        );
      } finally {
        setLoadingOptions(false);
      }
    }

    void loadOptions();
  }, []);

  useEffect(() => {
    if (!questionId || !formData) return;

    async function loadQuestion() {
      try {
        const response = await fetch(
          `/api/admin/questions/${questionId}`,
          { cache: "no-store" },
        );

        const result: ExistingQuestionResponse = await response.json();

        if (!response.ok || !result.question) {
          throw new Error(
            result.message ?? "Unable to load question.",
          );
        }

        const question = result.question;

        const matchingTopic = formData?.topics.find(
          (topic) => topic.id === question.topicId,
        );

        if (matchingTopic) {
          setSubjectId(matchingTopic.subjectId);
        }

       setTopicId(question.topicId);

        const firstMapping = formData && formData.curriculumTopics.find(
            (mapping) => question.curriculumTopicIds.includes(mapping.id),
          );

          if (firstMapping) {
            setClassLevelId(firstMapping.classLevelId);
            setExamBodyId(firstMapping.examBodyId);
          }

          setPrompt(question.prompt);
        setExplanation(question.explanation ?? "");
        setDifficulty(question.difficulty);
        setMarks(String(question.marks));
        setSourceLabel(question.sourceLabel ?? "");
        setSourceYear(
          question.sourceYear === null
            ? ""
            : String(question.sourceYear),
        );
        setSourceReference(question.sourceReference ?? "");
        setOptions(question.options);
        setCurriculumTopicIds(question.curriculumTopicIds);
     } catch (err) {
  setError(
    err instanceof Error
      ? err.message
      : "Unable to load question.",
  );
} finally {
  setLoadingQuestion(false);
}
    }

    void loadQuestion();
  }, [questionId, formData]);

  const availableTopics = useMemo(() => {
    if (!formData || !subjectId) return [];

    return formData.topics
      .filter((topic) => topic.subjectId === subjectId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [formData, subjectId]);

  const availableMappings = useMemo(() => {
    if (!formData || !topicId || !classLevelId || !examBodyId) return [];

    return formData.curriculumTopics
      .filter(
        (mapping) =>
          mapping.topicId === topicId &&
          mapping.classLevelId === classLevelId &&
          mapping.examBodyId === examBodyId,
      )
      .sort((a, b) => a.sequence - b.sequence);
  }, [formData, topicId, classLevelId, examBodyId]);

  function updateOption(index: number, label: string) {
    setOptions((current) =>
      current.map((option, optionIndex) =>
        optionIndex === index ? { ...option, label } : option,
      ),
    );
  }

  function selectCorrectOption(index: number) {
    setOptions((current) =>
      current.map((option, optionIndex) => ({
        ...option,
        isCorrect: optionIndex === index,
      })),
    );
  }

  function toggleCurriculumMapping(id: string) {
    setCurriculumTopicIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!topicId) {
      setError("Please select a topic.");
      return;
    }

    if (curriculumTopicIds.length === 0) {
      setError("Please select at least one curriculum mapping.");
      return;
    }

    if (options.some((option) => !option.label.trim())) {
      setError("Please fill in all four answer options.");
      return;
    }

    if (options.filter((option) => option.isCorrect).length !== 1) {
      setError("Select exactly one correct answer.");
      return;
    }

    const numericMarks = Number(marks);

    if (!Number.isFinite(numericMarks) || numericMarks <= 0) {
      setError("Enter a valid positive mark value.");
      return;
    }

    const numericYear = sourceYear.trim() ? Number(sourceYear) : null;

    if (
      numericYear !== null &&
      (!Number.isInteger(numericYear) ||
        numericYear < 1900 ||
        numericYear > 2100)
    ) {
      setError("Enter a valid source year between 1900 and 2100.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(
        isEditing
          ? `/api/admin/questions/${questionId}`
          : "/api/admin/questions",
        {
          method: isEditing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: prompt.trim(),
          explanation: explanation.trim() || null,
          topicId,
          difficulty,
          marks: numericMarks,
          sourceLabel: sourceLabel.trim() || null,
          sourceYear: numericYear,
          sourceReference: sourceReference.trim() || null,
          options: options.map((option) => ({
            ...(option.id ? { id: option.id } : {}),
            label: option.label.trim(),
            isCorrect: option.isCorrect,
          })),
          curriculumTopicIds,
        }),
      });

      const result: { id?: string; message?: string } =
        await response.json();

      if (!response.ok) {
        throw new Error(result.message ?? "Unable to create question.");
      }

      setSuccess(
        isEditing
          ? "Question updated successfully."
          : `Question created successfully as a draft. Reference: ${result.id ?? "Created"}`,
      );

      if (!isEditing) {
        setPrompt("");
        setExplanation("");
        setDifficulty("intermediate");
        setMarks("1");
        setSourceLabel("");
        setSourceYear("");
        setSourceReference("");
        setOptions(initialOptions);
        setCurriculumTopicIds([]);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-5 py-5">
          <Link
            href="/admin/questions"
            className="mb-3 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
          >
            <ArrowLeft size={16} />
            Back to question bank
          </Link>

          {isEditing ? "Edit question" : "Add a question"}
          <p className="mt-1 text-sm text-slate-500">
            Create a mathematics question and assign it to the appropriate
            curriculum.
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-5 py-8">
        {loadingOptions || loadingQuestion ? (
          <div className="flex items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white py-20 text-slate-500">
            <Loader2 size={22} className="animate-spin" />
            Loading subjects, topics and curriculum data...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div
                role="alert"
                className="rounded-lg bg-red-50 p-4 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            {success && (
              <div
                role="status"
                className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800"
              >
                <p className="font-medium">{success}</p>
                <Link
                  href="/admin/questions"
                  className="mt-2 inline-block font-semibold underline"
                >
                  Return to question bank
                </Link>
              </div>
            )}

            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="mb-5 font-semibold text-slate-900">
                1. Question details
              </h2>

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label htmlFor="subject" className={labelClass}>
                    Subject
                  </label>
                  <select
                    id="subject"
                    required
                    value={subjectId}
                    onChange={(event) => {
                      setSubjectId(event.target.value);
                      setTopicId("");
                      setCurriculumTopicIds([]);
                    }}
                    className={inputClass}
                  >
                    <option value="">Select subject</option>
                    {formData?.subjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="topic" className={labelClass}>
                    Topic
                  </label>
                  <select
                    id="topic"
                    required
                    value={topicId}
                    disabled={!subjectId}
                    onChange={(event) => {
                      setTopicId(event.target.value);
                      setCurriculumTopicIds([]);
                    }}
                    className={inputClass}
                  >
                    <option value="">Select topic</option>
                    {availableTopics.map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.name}
                      </option>
                    ))}
                  </select>
                  {subjectId && availableTopics.length === 0 && (
                    <p className="mt-1 text-xs text-amber-700">
                      No topics are currently available for this subject.
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="classLevel" className={labelClass}>
                    Class level
                  </label>
                  <select
                    id="classLevel"
                    required
                    value={classLevelId}
                    onChange={(event) => {
                      setClassLevelId(event.target.value);
                      setCurriculumTopicIds([]);
                    }}
                    className={inputClass}
                  >
                    <option value="">Select class level</option>
                    {formData?.classLevels
                      .slice()
                      .sort((a, b) => a.sortOrder - b.sortOrder)
                      .map((level) => (
                        <option key={level.id} value={level.id}>
                          {level.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="examBody" className={labelClass}>
                    Examination body
                  </label>
                  <select
                    id="examBody"
                    required
                    value={examBodyId}
                    onChange={(event) => {
                      setExamBodyId(event.target.value);
                      setCurriculumTopicIds([]);
                    }}
                    className={inputClass}
                  >
                    <option value="">Select examination body</option>
                    {formData?.examBodies.map((body) => (
                      <option key={body.id} value={body.id}>
                        {body.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-6 border-t border-slate-100 pt-5">
                <h3 className="mb-2 text-sm font-semibold text-slate-800">
                  Curriculum mappings
                </h3>
                <p className="mb-4 text-xs leading-5 text-slate-500">
                  Select the curriculum topic or topics this question belongs
                  to. Available mappings depend on your selections above.
                </p>

                {!topicId || !classLevelId || !examBodyId ? (
                  <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                    Select a subject, topic, class level and examination body
                    to view available curriculum mappings.
                  </p>
                ) : availableMappings.length === 0 ? (
                  <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
                    No curriculum mapping exists for this combination.
                    Choose another class level or examination body, or add
                    the curriculum mapping to your database first.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {availableMappings.map((mapping) => (
                      <label
                        key={mapping.id}
                        className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3 hover:border-blue-300"
                      >
                        <input
                          type="checkbox"
                          checked={curriculumTopicIds.includes(mapping.id)}
                          onChange={() =>
                            toggleCurriculumMapping(mapping.id)
                          }
                          className="mt-1 h-4 w-4 accent-blue-600"
                        />
                        <span className="text-sm text-slate-700">
                          <span className="font-medium">
                            {mapping.topicName}
                          </span>
                          <span className="mt-1 block text-xs text-slate-500">
                            {mapping.classLevelName} · {mapping.examBodyName}
                            {mapping.isCore ? " · Core topic" : ""}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                )}

                <p className="mt-3 text-xs text-slate-500">
                  {curriculumTopicIds.length} mapping(s) selected
                </p>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="mb-5 font-semibold text-slate-900">
                2. Question content
              </h2>

              <div className="space-y-5">
                <div>
                  <label htmlFor="prompt" className={labelClass}>
                    Question
                  </label>
                  <textarea
                    id="prompt"
                    required
                    rows={5}
                    value={prompt}
                    onChange={(event) => setPrompt(event.target.value)}
                    placeholder="Enter the question. Mathematical notation can be included."
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="explanation" className={labelClass}>
                    Explanation or solution (optional)
                  </label>
                  <textarea
                    id="explanation"
                    rows={4}
                    value={explanation}
                    onChange={(event) => setExplanation(event.target.value)}
                    placeholder="Enter the correct answer explanation or working."
                    className={inputClass}
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="difficulty" className={labelClass}>
                      Difficulty
                    </label>
                    <select
                      id="difficulty"
                      value={difficulty}
                      onChange={(event) =>
                        setDifficulty(event.target.value as Difficulty)
                      }
                      className={inputClass}
                    >
                      <option value="beginner">Beginner</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="marks" className={labelClass}>
                      Marks
                    </label>
                    <input
                      id="marks"
                      type="number"
                      min="0.01"
                      max="999999.99"
                      step="0.01"
                      required
                      value={marks}
                      onChange={(event) => setMarks(event.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="mb-2 font-semibold text-slate-900">
                3. Answer options
              </h2>
              <p className="mb-5 text-sm text-slate-500">
                Enter four options and select the radio button beside the
                correct answer.
              </p>

              <div className="space-y-4">
                {options.map((option, index) => (
                  <div key={index}>
                    <label
                      htmlFor={`option-${index}`}
                      className={labelClass}
                    >
                      Option {index + 1}
                    </label>
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="correctOption"
                        checked={option.isCorrect}
                        onChange={() => selectCorrectOption(index)}
                        aria-label={`Mark option ${index + 1} as correct`}
                        className="h-4 w-4 shrink-0 accent-emerald-600"
                      />
                      <input
                        id={`option-${index}`}
                        type="text"
                        required
                        value={option.label}
                        onChange={(event) =>
                          updateOption(index, event.target.value)
                        }
                        placeholder={`Enter option ${index + 1}`}
                        className={inputClass}
                      />
                      {option.isCorrect && (
                        <span className="shrink-0 text-xs font-medium text-emerald-700">
                          Correct
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="mb-5 font-semibold text-slate-900">
                4. Source information (optional)
              </h2>

              <div className="grid gap-5 md:grid-cols-3">
                <div>
                  <label htmlFor="sourceLabel" className={labelClass}>
                    Source name
                  </label>
                  <input
                    id="sourceLabel"
                    type="text"
                    value={sourceLabel}
                    onChange={(event) => setSourceLabel(event.target.value)}
                    placeholder="e.g. WAEC"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="sourceYear" className={labelClass}>
                    Source year
                  </label>
                  <input
                    id="sourceYear"
                    type="number"
                    min="1900"
                    max="2100"
                    value={sourceYear}
                    onChange={(event) => setSourceYear(event.target.value)}
                    placeholder="e.g. 2024"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="sourceReference" className={labelClass}>
                    Question reference
                  </label>
                  <input
                    id="sourceReference"
                    type="text"
                    value={sourceReference}
                    onChange={(event) =>
                      setSourceReference(event.target.value)
                    }
                    placeholder="e.g. Paper 2, Question 5"
                    className={inputClass}
                  />
                </div>
              </div>
            </section>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Link
                href="/admin/questions"
                className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </Link>

              <button
                type="submit"
                disabled={
                  submitting ||
                  loadingOptions ||
                  loadingQuestion ||
                  !formData
                }
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : (
                  <Save size={17} />
                )}
                    {submitting
                    ? isEditing
                      ? "Updating question..."
                      : "Saving question..."
                    : isEditing
                      ? "Update question"
                      : "Save as draft"}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
