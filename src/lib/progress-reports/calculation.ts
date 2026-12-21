
export type ReportAttemptQuestion = {
  id: string;
  marksSnapshot: number | string | { toString(): string };
  topicIdSnapshot: string | null;
  topicNameSnapshot: string | null;
  answer: {
    awardedMarks: number | string | { toString(): string } | null;
  } | null;
};

export type ReportAttempt = {
  id: string;
  learnerId: string;
  submittedAt: Date;
  totalMarks: number | string | { toString(): string };
  score: number | string | { toString(): string };
  percentage: number | string | { toString(): string };
  timeSpentSeconds: number | null;
  assessment: {
    id: string;
    title: string;
    mode: string;
  };
  questions: ReportAttemptQuestion[];
};

export type ReportLearner = {
  id: string;
  fullName: string;
  email: string;
  guardianName: string | null;
  guardianEmail: string | null;
};

export type ReportClass = {
  id: string;
  name: string;
  programmeName: string;
  classLevelName: string;
  subjectName: string;
};

export type TopicPerformance = {
  topicId: string;
  topicName: string;
  questionsAttempted: number;
  marksEarned: number;
  totalMarks: number;
  percentage: number;
};

export type AssessmentPerformance = {
  attemptId: string;
  assessmentId: string;
  assessmentTitle: string;
  assessmentMode: string;
  completedAt: string;
  score: number;
  totalMarks: number;
  percentage: number;
  timeSpentSeconds: number | null;
};

export type ProgressReportData = {
  schemaVersion: 1;
  learner: ReportLearner;
  class: ReportClass;
  period: {
    type: "weekly" | "monthly";
    start: string;
    end: string;
    timeZone: "Africa/Lagos";
  };
  summary: {
    activityStatus: "activity" | "no_activity";
    assessmentsCompleted: number;
    totalMarksEarned: number;
    totalMarksAvailable: number;
    overallPercentage: number | null;
    averageTimeSpentSeconds: number | null;
    bestAssessment: AssessmentPerformance | null;
    weakestAssessment: AssessmentPerformance | null;
    performanceChange: number | null;
  };
  assessments: AssessmentPerformance[];
  topics: {
    available: boolean;
    strengths: TopicPerformance[];
    areasForImprovement: TopicPerformance[];
  };
  generatedAt: string;
};

type CalculationInput = {
  learner: ReportLearner;
  teachingClass: ReportClass;
  period: {
    type: "weekly" | "monthly";
    start: string;
    end: string;
  };
  attempts: ReportAttempt[];
  generatedAt?: Date;
};

function toNumber(
  value: number | string | { toString(): string },
): number {
  const result = Number(value);

  if (!Number.isFinite(result)) {
    throw new Error("Invalid numeric value in assessment results.");
  }

  return result;
}

function round(value: number, decimalPlaces = 2): number {
  const factor = 10 ** decimalPlaces;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function calculatePercentage(
  earned: number,
  available: number,
): number {
  if (available <= 0) {
    return 0;
  }

  return round((earned / available) * 100);
}

function buildAssessmentPerformance(
  attempt: ReportAttempt,
): AssessmentPerformance {
  const score = toNumber(attempt.score);
  const totalMarks = toNumber(attempt.totalMarks);

  return {
    attemptId: attempt.id,
    assessmentId: attempt.assessment.id,
    assessmentTitle: attempt.assessment.title,
    assessmentMode: attempt.assessment.mode,
    completedAt: attempt.submittedAt.toISOString(),
    score,
    totalMarks,
    percentage: calculatePercentage(score, totalMarks),
    timeSpentSeconds: attempt.timeSpentSeconds,
  };
}

function calculateTopicPerformance(
  attempts: ReportAttempt[],
): {
  available: boolean;
  strengths: TopicPerformance[];
  areasForImprovement: TopicPerformance[];
} {
  const topics = new Map<
    string,
    {
      topicId: string;
      topicName: string;
      questionsAttempted: number;
      marksEarned: number;
      totalMarks: number;
    }
  >();

  for (const attempt of attempts) {
    for (const question of attempt.questions) {
      if (!question.topicIdSnapshot) {
        continue;
      }

      const topicId = question.topicIdSnapshot;
      const topicName =
        question.topicNameSnapshot?.trim() || "Unnamed topic";

      const existing = topics.get(topicId) ?? {
        topicId,
        topicName,
        questionsAttempted: 0,
        marksEarned: 0,
        totalMarks: 0,
      };

      const availableMarks = toNumber(question.marksSnapshot);

      const earnedMarks = question.answer?.awardedMarks == null
        ? 0
        : toNumber(question.answer.awardedMarks);

      existing.questionsAttempted += 1;
      existing.marksEarned += earnedMarks;
      existing.totalMarks += availableMarks;

      topics.set(topicId, existing);
    }
  }

  const performance = Array.from(topics.values())
    .filter((topic) => topic.totalMarks > 0)
    .map((topic): TopicPerformance => ({
      ...topic,
      marksEarned: round(topic.marksEarned),
      totalMarks: round(topic.totalMarks),
      percentage: calculatePercentage(
        topic.marksEarned,
        topic.totalMarks,
      ),
    }))
    .sort((a, b) => b.percentage - a.percentage);

  return {
    available: performance.length > 0,
    strengths: performance.slice(0, 3),
    areasForImprovement: [...performance]
      .reverse()
      .slice(0, 3),
  };
}

export function calculateProgressReport(
  input: CalculationInput,
): ProgressReportData {
  const attempts = [...input.attempts].sort(
    (a, b) =>
      a.submittedAt.getTime() - b.submittedAt.getTime(),
  );

  const assessments = attempts.map(buildAssessmentPerformance);

  const totalMarksEarned = attempts.reduce(
    (total, attempt) => total + toNumber(attempt.score),
    0,
  );

  const totalMarksAvailable = attempts.reduce(
    (total, attempt) => total + toNumber(attempt.totalMarks),
    0,
  );

  const overallPercentage = attempts.length > 0
    ? calculatePercentage(
        totalMarksEarned,
        totalMarksAvailable,
      )
    : null;

  const sortedByPerformance = [...assessments].sort(
    (a, b) => b.percentage - a.percentage,
  );

  const averageTimeSpentSeconds = attempts.some(
    (attempt) => attempt.timeSpentSeconds !== null,
  )
    ? round(
        attempts.reduce(
          (total, attempt) =>
            total + (attempt.timeSpentSeconds ?? 0),
          0,
        ) /
          attempts.filter(
            (attempt) => attempt.timeSpentSeconds !== null,
          ).length,
      )
    : null;

  const performanceChange =
    assessments.length >= 2
      ? round(
          assessments[assessments.length - 1].percentage -
            assessments[0].percentage,
        )
      : null;

  const topicPerformance = calculateTopicPerformance(attempts);

  return {
    schemaVersion: 1,

    learner: input.learner,

    class: input.teachingClass,

    period: {
      type: input.period.type,
      start: input.period.start,
      end: input.period.end,
      timeZone: "Africa/Lagos",
    },

    summary: {
      activityStatus:
        attempts.length > 0 ? "activity" : "no_activity",

      assessmentsCompleted: attempts.length,

      totalMarksEarned: round(totalMarksEarned),

      totalMarksAvailable: round(totalMarksAvailable),

      overallPercentage,

      averageTimeSpentSeconds,

      bestAssessment: sortedByPerformance[0] ?? null,

      weakestAssessment:
        sortedByPerformance.at(-1) ?? null,

      performanceChange,
    },

    assessments,

    topics: topicPerformance,

    generatedAt: (
      input.generatedAt ?? new Date()
    ).toISOString(),
  };
}
