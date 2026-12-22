
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  Globe,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
} from "lucide-react";

type AssessmentStatus = "draft" | "published" | "archived";

type PublishingData = {
  id: string;
  title: string;
  status: AssessmentStatus;
  isPublic: boolean;
  selectionMode: "fixed" | "random";
};


type PublishingAction = "publish" | "unpublish" | "archive";

type AssessmentPublishingClientProps = {
  assessmentId: string;
};

export default function AssessmentPublishingClient({
  assessmentId,
}: AssessmentPublishingClientProps) {
  const [assessment, setAssessment] = useState<PublishingData | null>(null);
  const [issues, setIssues] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadAssessment = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/admin/assessments/${assessmentId}`,
      );

      const data: unknown = await response.json();

      if (!response.ok) {
        throw new Error("Unable to load assessment details.");
      }

      if (
        typeof data !== "object" ||
        data === null ||
        !("assessment" in data) ||
        typeof data.assessment !== "object" ||
        data.assessment === null
      ) {
        throw new Error("Invalid assessment response.");
      }

      const record = data.assessment as Record<string, unknown>;

      if (
        typeof record.id !== "string" ||
        typeof record.title !== "string" ||
        !["draft", "published", "archived"].includes(
          String(record.status),
        )
      ) {
        throw new Error("Assessment information is incomplete.");
      }

      setAssessment({
        id: record.id,
        title: record.title,
        status: record.status as AssessmentStatus,
        isPublic: record.isPublic === true,
        selectionMode:
          record.selectionMode === "random" ? "random" : "fixed",
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load publishing information.",
      );
    } finally {
      setLoading(false);
    }
  }, [assessmentId]);

  useEffect(() => {
    const fetchAssessment = async () => {
      await loadAssessment();
    };

    void fetchAssessment();
  }, [loadAssessment]);

  async function performAction(action: PublishingAction) {
    if (action === "archive") {
      const confirmed = window.confirm(
        "Are you sure you want to archive this assessment?",
      );

      if (!confirmed) return;
    }

    if (action === "unpublish") {
      const confirmed = window.confirm(
        "Unpublish this assessment? It will return to Draft and will no longer be available to learners through published assessment listings. Its questions, topics and settings will be preserved.",
      );

      if (!confirmed) return;
    }

    setSaving(true);
    setError("");
    setSuccess("");
    setIssues([]);

    try {
      const response = await fetch(
        `/api/admin/assessments/${assessmentId}/publish`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ action }),
        },
      );

      const data: unknown = await response.json();

      if (typeof data !== "object" || data === null) {
        throw new Error("Invalid server response.");
      }

      const result = data as Record<string, unknown>;

      if (!response.ok) {
        if (Array.isArray(result.issues)) {
          setIssues(
            result.issues.filter(
              (item): item is string => typeof item === "string",
            ),
          );
        }

        throw new Error(
          typeof result.message === "string"
            ? result.message
            : "Unable to update publishing status.",
        );
      }

      setSuccess(
        typeof result.message === "string"
          ? result.message
          : "Publishing status updated.",
      );

      await loadAssessment();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update publishing status.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function checkReadiness() {
    setChecking(true);
    setError("");
    setIssues([]);
    setSuccess("");

    try {
      const response = await fetch(
        `/api/admin/assessments/${assessmentId}/publish`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ action: "check" }),
        },
      );

      const data: unknown = await response.json();

      if (typeof data !== "object" || data === null) {
        throw new Error("Invalid server response.");
      }

      const result = data as Record<string, unknown>;

      if (!response.ok) {
        if (Array.isArray(result.issues)) {
          setIssues(
            result.issues.filter(
              (item): item is string => typeof item === "string",
            ),
          );
        }

        throw new Error(
          typeof result.message === "string"
            ? result.message
            : "Readiness check failed.",
        );
      }

      setSuccess("Assessment passed all publishing checks.");
      await loadAssessment();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to check assessment readiness.",
      );
    } finally {
      setChecking(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-7 w-56 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
        <div className="grid gap-5 md:grid-cols-2">
          <div className="h-40 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-900" />
          <div className="h-40 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-900" />
        </div>
        <div className="h-32 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-900" />
      </div>
    );
  }

  if (!assessment) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
        {error || "Assessment information is unavailable."}
        <button
          type="button"
          onClick={() => void loadAssessment()}
          className="ml-2 font-semibold underline"
        >
          Try again
        </button>
      </div>
    );
  }

  const statusStyles: Record<AssessmentStatus, string> = {
    draft:
      "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
    published:
      "bg-green-100 text-green-800 dark:bg-green-950/40 dark:text-green-300",
    archived:
      "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-blue-600" />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Publishing and readiness
          </h2>
        </div>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Review the assessment status and verify its configuration before
          making it available.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">{error}</p>
            {issues.length > 0 && (
              <ul className="mt-2 list-inside list-disc space-y-1">
                {issues.map((issue, index) => (
                  <li key={`${index}-${issue}`}>{issue}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700 dark:border-green-900 dark:bg-green-950/30 dark:text-green-300">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{success}</p>
        </div>
      )}

      <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Current status
            </p>
            <div className="mt-2 flex items-center gap-3">
              <span
                className={`rounded-full px-3 py-1 text-sm font-semibold capitalize ${statusStyles[assessment.status]}`}
              >
                {assessment.status}
              </span>
              <span className="text-sm text-gray-600 dark:text-gray-300">
                {assessment.title}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadAssessment()}
            disabled={loading || saving || checking}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center gap-3">
            {assessment.isPublic ? (
              <Globe className="h-5 w-5 text-green-600" />
            ) : (
              <Lock className="h-5 w-5 text-gray-500" />
            )}
            <h3 className="font-semibold text-gray-900 dark:text-white">
              Access visibility
            </h3>
          </div>

          <p className="mt-3 text-sm font-medium text-gray-900 dark:text-white">
            {assessment.isPublic ? "Public assessment" : "Restricted assessment"}
          </p>

          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {assessment.isPublic
              ? "This assessment is marked as public. Its availability still depends on the learner access rules."
              : "This assessment is not marked as public. Access must be controlled through the appropriate learner flow."}
          </p>

          <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
            Visibility is configured separately in the Details tab.
          </p>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 text-blue-600" />
            <h3 className="font-semibold text-gray-900 dark:text-white">
              Question selection
            </h3>
          </div>

          <p className="mt-3 text-sm font-medium capitalize text-gray-900 dark:text-white">
            {assessment.selectionMode} selection
          </p>

          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {assessment.selectionMode === "fixed"
              ? "Learners receive the questions configured in the Questions tab."
              : "Questions are selected dynamically from the configured topics."}
          </p>
        </section>
      </div>

      <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
        <h3 className="font-semibold text-gray-900 dark:text-white">
          Publishing readiness
        </h3>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Run the server-side checks before publishing. Any configuration
          problems will be listed here.
        </p>

        <button
          type="button"
          onClick={() => void checkReadiness()}
          disabled={checking || saving}
          className="mt-4 inline-flex items-center gap-2 rounded-lg border border-blue-200 px-4 py-2.5 text-sm font-medium text-blue-700 transition hover:bg-blue-50 disabled:opacity-50 dark:border-blue-900 dark:text-blue-300 dark:hover:bg-blue-950/30"
        >
          {checking ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ShieldCheck className="h-4 w-4" />
          )}
          {checking ? "Checking..." : "Check readiness"}
        </button>
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
        <h3 className="font-semibold text-gray-900 dark:text-white">
          Publishing actions
        </h3>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Publishing makes the assessment available according to its access
          settings. Unpublishing returns it to Draft. Archiving removes it from
          active assessment listings.
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          {assessment.status !== "published" && (
            <button
              type="button"
              onClick={() => void performAction("publish")}
              disabled={saving || checking}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Publish assessment
            </button>
          )}

          {assessment.status === "published" && (
            <button
              type="button"
              onClick={() => void performAction("unpublish")}
              disabled={saving || checking}
              className="inline-flex items-center gap-2 rounded-lg border border-amber-300 px-5 py-2.5 text-sm font-medium text-amber-700 transition hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/30"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RotateCcw className="h-4 w-4" />
              )}
              Unpublish assessment
            </button>
          )}

          <button
            type="button"
            onClick={() => void performAction("archive")}
            disabled={saving || checking || assessment.status === "archived"}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            <Archive className="h-4 w-4" />
            Archive assessment
          </button>
        </div>
      </section>
    </div>
  );
}
