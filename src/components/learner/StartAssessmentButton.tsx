
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function StartAssessmentButton({
  assessmentId,
}: {
  assessmentId: string;
}) {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function startAssessment() {
    if (loading) return;

    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/learner/assessments/${assessmentId}/start`,
        {
          method: "POST",
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to start this assessment.",
        );
      }

      if (!data.attemptId) {
        throw new Error("The server did not return an attempt ID.");
      }

      router.push(`/learner/attempts/${data.attemptId}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again.",
      );
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={startAssessment}
        disabled={loading}
        className="w-full rounded-xl bg-blue-700 px-6 py-3 font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "Preparing your assessment..." : "Start Assessment"}
      </button>

      {error && (
        <p
          role="alert"
          className="mt-3 text-sm text-red-600"
        >
          {error}
        </p>
      )}
    </div>
  );
}
