
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Upload,
  FileJson,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Download,
  BookOpen,
  XCircle,
} from "lucide-react";

type ClassLevel = {
  id: string;
  name: string;
  code: string;
};

type Subject = {
  id: string;
  name: string;
  code: string;
};

type PreviewQuestion = {
  index: number;
  valid: boolean;
  duplicate?: boolean;
  errors: string[];
  topic: {
    id: string;
    name: string;
    slug: string;
  } | null;
  prompt: string;
  difficulty: string | null;
  marks: number | null;
  curriculumSlugs: string[];
 resolvedCurriculumTopicIds: string[];
  options: {
    label: string;
    position: number;
    isCorrect: boolean;
  }[];
};

type PreviewResponse = {
  message: string;
  classLevel: {
    id: string;
    name: string;
  };
  subject: {
    id: string;
    name: string;
  };
  summary: {
    total: number;
    valid: number;
    invalid: number;
    duplicates: number;
    importable: number;
  };
  questions: PreviewQuestion[];
};

type ImportResponse = {
  message: string;
  summary?: {
    imported: number;
    status: string;
  };
  questions?: {
    id: string;
    prompt: string;
    topicName: string;
  }[];
};

export default function QuestionImportClient() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [classLevels, setClassLevels] = useState<ClassLevel[]>([]);
const [subjects, setSubjects] = useState<Subject[]>([]);

const [classLevelId, setClassLevelId] = useState("");
const [subjectId, setSubjectId] = useState("");

const [fileName, setFileName] = useState("");
const [questions, setQuestions] = useState<unknown[]>([]);
const [preview, setPreview] = useState<PreviewResponse | null>(null);

const [loadingOptions, setLoadingOptions] = useState(true);
const [validating, setValidating] = useState(false);
const [importing, setImporting] = useState(false);

const [error, setError] = useState("");
const [success, setSuccess] = useState("");

async function loadImportOptions() {
  setLoadingOptions(true);
  setError("");

  try {
    const [classLevelsResponse, subjectsResponse] = await Promise.all([
      fetch("/api/admin/class-levels", {
        cache: "no-store",
      }),
      fetch("/api/admin/subjects", {
        cache: "no-store",
      }),
    ]);

    const [classLevelsResult, subjectsResult] = await Promise.all([
      classLevelsResponse.json(),
      subjectsResponse.json(),
    ]);

    if (!classLevelsResponse.ok) {
      throw new Error(
        classLevelsResult.message ?? "Unable to load class levels.",
      );
    }

    if (!subjectsResponse.ok) {
      throw new Error(
        subjectsResult.message ?? "Unable to load subjects.",
      );
    }

    setClassLevels(classLevelsResult.classLevels ?? []);
    setSubjects(subjectsResult.subjects ?? []);
  } catch (err) {
    setError(
      err instanceof Error
        ? err.message
        : "Unable to load import options.",
    );
  } finally {
    setLoadingOptions(false);
  }
}
  // Load subjects when the component first mounts.
useEffect(() => {
  const fetchOptions = async () => {
    await loadImportOptions();
  };

  fetchOptions();
}, []);

  function resetImport() {
    setFileName("");
    setQuestions([]);
    setPreview(null);
    setSuccess("");
    setError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleFileChange(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];

    setPreview(null);
    setSuccess("");
    setError("");
    setQuestions([]);

    if (!file) {
      setFileName("");
      return;
    }

    if (!file.name.toLowerCase().endsWith(".json")) {
      setError("Please select a JSON file.");
      setFileName("");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("The JSON file cannot exceed 5 MB.");
      setFileName("");
      return;
    }

    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);

      if (!Array.isArray(parsed)) {
        throw new Error(
          "The JSON file must contain an array of question objects.",
        );
      }

      if (parsed.length === 0) {
        throw new Error("The JSON file contains no questions.");
      }

      if (parsed.length > 500) {
        throw new Error("A maximum of 500 questions is allowed per file.");
      }

      setQuestions(parsed);
      setFileName(file.name);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to read the JSON file.",
      );
      setFileName("");
    }
  }

  async function validateQuestions() {
if (!classLevelId) {
  setError("Select a class level first.");
  return;
}

if (!subjectId) {
  setError("Select a subject first.");
  return;
}

    if (questions.length === 0) {
      setError("Select a valid JSON file first.");
      return;
    }

    setValidating(true);
    setError("");
    setSuccess("");
    setPreview(null);

    try {
      const response = await fetch(
        "/api/admin/questions/import/preview",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            classLevelId,
            subjectId,
            questions,
          }),
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message ?? "Unable to validate questions.");
      }

      setPreview(result as PreviewResponse);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Question validation failed.",
      );
    } finally {
      setValidating(false);
    }
  }

  async function importQuestions() {
    if (!classLevelId || !subjectId) {
      setError("Select a class level and subject before importing.");
      return;
    }
    if (!preview || preview.summary.valid === 0) {
      setError("There are no valid questions to import.");
      return;
    }

    const confirmed = window.confirm(
      `Import ${preview.summary.valid} valid question(s) as drafts?`,
    );

    if (!confirmed) return;

    setImporting(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/admin/questions/import", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
       body: JSON.stringify({
          classLevelId,
          subjectId,
          questions: preview.questions
            .filter((question) => question.valid)
            .map((question) => questions[question.index]),
        }),
      });

      const result: ImportResponse = await response.json();

      if (!response.ok) {
        throw new Error(result.message ?? "Unable to import questions.");
      }

      setSuccess(result.message);
      setPreview(null);
      setQuestions([]);
      setFileName("");

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Question import failed.",
      );
    } finally {
      setImporting(false);
    }
  }

  function downloadSample() {
    const sample = [
      {
        topicSlug: "algebra",
        curriculumSlugs: ["JSS3-BECE", "SS3-WAEC"],
        prompt: "If 3x + 5 = 20, find the value of x.",
        difficulty: "beginner",
        marks: 2,
        explanation: "Subtract 5 from both sides, then divide by 3.",
        source: {
          label: "WAEC",
          year: 2024,
          reference: "Question 12",
        },
        options: [
          { label: "3", position: 1, isCorrect: false },
          { label: "5", position: 2, isCorrect: true },
          { label: "7", position: 3, isCorrect: false },
          { label: "8", position: 4, isCorrect: false },
        ],
      },
    ];

    const blob = new Blob(
      [JSON.stringify(sample, null, 2)],
      { type: "application/json" },
    );

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = "mathbridge-question-import-sample.json";
    anchor.click();

    URL.revokeObjectURL(url);
  }

  const summaryCards = preview
    ? [
        {
          label: "Total questions",
          value: preview.summary.total,
          icon: BookOpen,
          color: "bg-blue-50 text-blue-700",
        },
        {
          label: "Valid questions",
          value: preview.summary.valid,
          icon: CheckCircle2,
          color: "bg-emerald-50 text-emerald-700",
        },
        {
          label: "Invalid / duplicates",
          value: preview.summary.invalid,
          icon: XCircle,
          color: "bg-red-50 text-red-700",
        },
      ]
    : [];

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-5">
          <Link
            href="/admin/questions"
            className="mb-3 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
          >
            <ArrowLeft size={16} />
            Back to question bank
          </Link>

          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Import questions
              </h1>

              <p className="mt-1 text-sm text-slate-500">
                Upload questions in JSON format and validate them before
                adding them to your question bank.
              </p>
            </div>

            <button
              type="button"
              onClick={downloadSample}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download size={16} />
              Download sample JSON
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-6 px-5 py-8">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
          >
            <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
            <p>{success}</p>
          </div>
        )}

        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="mb-6">
            <h2 className="font-semibold text-slate-900">
              1. Configure your import
            </h2>

           <p className="mt-1 text-sm text-slate-500">
  Select the class level and subject whose curriculum contains the questions.
</p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            <div>
  <label
    htmlFor="import-class-level"
    className="mb-2 block text-sm font-medium text-slate-700"
  >
    Class level
  </label>

  <select
    id="import-class-level"
    value={classLevelId}
    onChange={(event) => {
      setClassLevelId(event.target.value);
      setPreview(null);
      setSuccess("");
      setError("");
    }}
    disabled={loadingOptions || validating || importing}
    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500 disabled:opacity-50"
  >
    <option value="">
      {loadingOptions ? "Loading class levels..." : "Select class level"}
    </option>

    {classLevels.map((classLevel) => (
      <option key={classLevel.id} value={classLevel.id}>
        {classLevel.name} ({classLevel.code})
      </option>
    ))}
  </select>

  {!loadingOptions && classLevels.length === 0 && (
    <p className="mt-2 text-xs text-amber-600">
      No class levels found. Create a class level before importing.
    </p>
  )}
</div>
            <div>
              <label
                htmlFor="import-subject"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Subject
              </label>

              <select
                id="import-subject"
                value={subjectId}
                onChange={(event) => {
                  setSubjectId(event.target.value);
                  setPreview(null);
                  setSuccess("");
                }}
             disabled={loadingOptions || validating || importing}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500 disabled:opacity-50"
              >
              <option value="">
  {loadingOptions ? "Loading subjects..." : "Select subject"}
</option>

                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name} ({subject.code})
                  </option>
                ))}
              </select>

              {!loadingOptions && subjects.length === 0 && (
                <p className="mt-2 text-xs text-amber-600">
                  No subjects found. Create a subject before importing.
                </p>
              )}
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                JSON file
              </label>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={validating || importing}
                className="flex w-full items-center gap-3 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-left transition hover:border-blue-400 hover:bg-blue-50 disabled:opacity-50"
              >
                <FileJson className="shrink-0 text-blue-600" size={24} />

                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-slate-800">
                    {fileName || "Choose a JSON file"}
                  </span>

                  <span className="mt-1 block text-xs text-slate-500">
                    Maximum 5 MB · Up to 500 questions
                  </span>
                </span>

                <Upload size={18} className="shrink-0 text-slate-500" />
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(event) => void handleFileChange(event)}
                className="hidden"
              />
            </div>
          </div>

          {questions.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-blue-50 p-4">
              <div className="text-sm text-blue-800">
                <span className="font-semibold">{questions.length}</span>{" "}
                question(s) loaded from{" "}
                <span className="font-semibold">{fileName}</span>.
              </div>

              <button
                type="button"
                onClick={resetImport}
                disabled={validating || importing}
                className="text-sm font-medium text-blue-700 hover:text-blue-900 disabled:opacity-50"
              >
                Remove file
              </button>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void validateQuestions()}
             disabled={
                !classLevelId ||
                !subjectId ||
                questions.length === 0 ||
                validating ||
                importing
              }
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {validating ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  Validating...
                </>
              ) : (
                <>
                  <CheckCircle2 size={17} />
                  Validate and preview
                </>
              )}
            </button>

            <button
              type="button"
              onClick={resetImport}
              disabled={validating || importing}
              className="rounded-lg border border-slate-200 px-5 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              Reset
            </button>
          </div>
        </section>

      
<section className="rounded-xl border border-slate-200 bg-white p-6">
  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
    <div>
      <h2 className="font-semibold text-slate-900">
        JSON format requirements
      </h2>

      <p className="mt-1 text-sm text-slate-500">
        Follow this structure when preparing your question import file.
      </p>
    </div>

    <button
      type="button"
      onClick={downloadSample}
      className="inline-flex items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-100"
    >
      <Download size={16} />
      Download sample JSON
    </button>
  </div>

  <div className="mt-5 grid gap-4 sm:grid-cols-2">
    <div className="rounded-lg bg-slate-50 p-4">
      <p className="font-semibold text-slate-800">
        Required question fields
      </p>

      <ul className="mt-2 space-y-1 text-sm text-slate-600">
        <li>• topicSlug</li>
        <li>• curriculumSlugs</li>
        <li>• prompt</li>
        <li>• difficulty</li>
        <li>• marks</li>
        <li>• explanation</li>
        <li>• source</li>
        <li>• options</li>
      </ul>
    </div>

    <div className="rounded-lg bg-slate-50 p-4">
      <p className="font-semibold text-slate-800">
        Important rules
      </p>

      <ul className="mt-2 space-y-1 text-sm text-slate-600">
        <li>• Exactly four answer options.</li>
        <li>• Exactly one correct answer.</li>
        <li>• Difficulty: beginner, intermediate or advanced.</li>
        <li>• At least one curriculum slug.</li>
        <li>• curriculumSlugs must match existing major curriculum topic slugs.</li>
        <li>• topicSlug must match an existing subtopic under the selected curriculum.</li>
        <li>• Imported questions start as drafts.</li>
        <li>• Maximum 500 questions per import.</li>
      </ul>
    </div>
  </div>

    <div className="mt-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 className="font-semibold text-slate-900">
          Sample JSON record
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          Your JSON file must contain an array of question objects like this.
        </p>
      </div>

      <button
        type="button"
        onClick={() =>
          void navigator.clipboard.writeText(
            JSON.stringify(
              [
              {
              topicSlug: "quadratic-equations",
              curriculumSlugs: ["algebraic-processes"],
              prompt: "If x² - 5x + 6 = 0, find the values of x.",
              difficulty: "intermediate",
              marks: 2,
              explanation:
                "Factorise the expression as (x - 2)(x - 3) = 0. Therefore, x = 2 or x = 3.",
              source: {
                label: "WAEC",
                year: 2024,
                reference: "Question 12",
              },
              options: [
                { label: "2 and 3", position: 1, isCorrect: true },
                { label: "1 and 6", position: 2, isCorrect: false },
                { label: "-2 and -3", position: 3, isCorrect: false },
                { label: "2 and 5", position: 4, isCorrect: false },
              ],
                }
              ],
              null,
              2,
            ),
          )
        }
        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
      >
        <FileJson size={15} />
        Copy JSON example
      </button>
    </div>

    <pre className="mt-4 max-h-130 overflow-auto rounded-xl bg-slate-950 p-5 text-xs leading-6 text-slate-100 sm:text-sm">
      <code>{JSON.stringify(
        [
         {
  topicSlug: "quadratic-equations",
  curriculumSlugs: ["algebraic-processes"],
  prompt: "If x² - 5x + 6 = 0, find the values of x.",
  difficulty: "intermediate",
  marks: 2,
  explanation:
    "Factorise the expression as (x - 2)(x - 3) = 0. Therefore, x = 2 or x = 3.",
  source: {
    label: "WAEC",
    year: 2024,
    reference: "Question 12",
  },
  options: [
    { label: "2 and 3", position: 1, isCorrect: true },
    { label: "1 and 6", position: 2, isCorrect: false },
    { label: "-2 and -3", position: 3, isCorrect: false },
    { label: "2 and 5", position: 4, isCorrect: false },
  ],
}
        ],
        null,
        2,
      )}</code>
    </pre>

      
      <div className="mt-4 rounded-lg border border-blue-100 bg-blue-50 p-4">
        <p className="text-sm font-semibold text-blue-900">
          Understanding the curriculum slugs
        </p>

        <p className="mt-1 text-sm leading-6 text-blue-800">
          Select the class level and subject above before validating your file.
          Each curriculumSlug identifies a major topic (CurriculumTopic) in
          that curriculum, while topicSlug identifies a subtopic (Topic)
          belonging to a major topic. Use the actual slugs configured in
          the selected curriculum.
        </p>
        </div>
      </div>
      
        </section>


        {preview && (
          <>
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-semibold text-slate-900">
                    2. Import validation report
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                  Class level: {preview.classLevel.name}
                  <span className="mx-2">·</span>
                  Subject: {preview.subject.name}
                </p>
                </div>

                <button
                  type="button"
                  onClick={() => void validateQuestions()}
                  disabled={validating || importing}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  <RefreshCw
                    size={15}
                    className={validating ? "animate-spin" : ""}
                  />
                  Revalidate
                </button>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                {summaryCards.map((item) => {
                  const Icon = item.icon;

                  return (
                    <div
                      key={item.label}
                      className="rounded-xl border border-slate-200 p-4"
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-slate-500">
                          {item.label}
                        </p>

                        <span className={`rounded-lg p-2 ${item.color}`}>
                          <Icon size={18} />
                        </span>
                      </div>

                      <p className="mt-3 text-2xl font-bold text-slate-900">
                        {item.value.toLocaleString()}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                <p>
                  <span className="font-semibold text-slate-900">
                    {preview.summary.importable}
                  </span>{" "}
                  question(s) are ready for import.
                </p>

                {preview.summary.invalid > 0 && (
                  <p className="mt-1 text-red-600">
                    {preview.summary.invalid} question(s) have validation
                    errors or duplicates and cannot be imported.
                  </p>
                )}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="mb-5">
                <h2 className="font-semibold text-slate-900">
                  3. Question review
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Review the validation results before importing.
                </p>
              </div>

              <div className="space-y-4">
                {preview.questions.map((question) => (
                  <article
                    key={question.index}
                    className={`rounded-xl border p-4 ${
                      question.valid
                        ? "border-emerald-200"
                        : "border-red-200"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-slate-500">
                          Question {question.index + 1}
                        </span>

                        {question.topic && (
                          <span className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600">
                            {question.topic.name}
                          </span>
                        )}

                        {question.difficulty && (
                          <span className="rounded-md bg-blue-50 px-2 py-1 text-xs text-blue-700">
                            {question.difficulty}
                          </span>
                        )}
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                          question.valid
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {question.valid ? (
                          <CheckCircle2 size={14} />
                        ) : (
                          <AlertCircle size={14} />
                        )}

                        {question.valid ? "Valid" : "Needs attention"}
                      </span>
                    </div>

                    <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-800">
                      {question.prompt || "No question prompt provided."}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {question.curriculumSlugs.map((slug) => (
                        <span
                          key={slug}
                          className="rounded-md bg-indigo-50 px-2 py-1 text-xs text-indigo-700"
                        >
                          {slug}
                        </span>
                      ))}
                    </div>

                    {question.errors.length > 0 && (
                      <div className="mt-4 rounded-lg bg-red-50 p-3">
                        <p className="mb-2 text-xs font-semibold text-red-800">
                          Validation issues
                        </p>

                        <ul className="space-y-1 text-xs text-red-700">
                          {question.errors.map((item, index) => (
                            <li key={index}>• {item}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </article>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5">
                <p className="text-sm text-slate-500">
                  All imported questions will have draft status.
                </p>

                <button
                  type="button"
                  onClick={() => void importQuestions()}
                  disabled={
                    preview.summary.valid === 0 ||
                    importing ||
                    validating
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {importing ? (
                    <>
                      <Loader2 size={17} className="animate-spin" />
                      Importing...
                    </>
                  ) : (
                    <>
                      <Upload size={17} />
                      Import {preview.summary.valid} valid question(s)
                    </>
                  )}
                </button>
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
