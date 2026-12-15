
export type QuestionDifficulty =
  | "beginner"
  | "intermediate"
  | "advanced";

export type SelectionMode = "fixed" | "random";

export interface CandidateOption {
  id: string;
  label: string;
  isCorrect: boolean;
  position: number;
}

export interface CandidateQuestion {
  id: string;
  topicId: string;
  prompt: string;
  explanation: string | null;
  difficulty: QuestionDifficulty;
  marks: number;
  status: string;
  options: CandidateOption[];
}

export interface TopicQuota {
  topicId: string;
  questionCount: number | null;
}

export interface FixedQuestion {
  questionId: string;
  position: number;
}

export interface SelectionConfig {
  selectionMode: SelectionMode;
  questionCount: number | null;
  eligibleTopicIds: string[];
  topicQuotas: TopicQuota[];
  fixedQuestions: FixedQuestion[];
  difficulties?: QuestionDifficulty[];
}

export interface SelectionResult {
  questions: CandidateQuestion[];
  requestedCount: number;
  selectedCount: number;
  notice: string | null;
}

function shuffle<T>(items: T[]): T[] {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

function isValidQuestion(question: CandidateQuestion): boolean {
  return (
    question.status === "published" &&
    question.options.length === 4 &&
    question.options.filter((option) => option.isCorrect).length === 1
  );
}

export function selectAssessmentQuestions(
  candidates: CandidateQuestion[],
  config: SelectionConfig
): SelectionResult {
  const requestedCount =
    config.questionCount ??
    (config.selectionMode === "fixed"
      ? config.fixedQuestions.length
      : 0);

  if (!Number.isInteger(requestedCount) || requestedCount < 1) {
    throw new Error("The assessment must request at least one question.");
  }

  const validCandidates = candidates.filter(isValidQuestion);

  const candidateMap = new Map(
    validCandidates.map((question) => [question.id, question])
  );

  // FIXED: retain the administrator's selected question order.
  if (config.selectionMode === "fixed") {
    const fixedQuestions = [...config.fixedQuestions]
      .sort((a, b) => a.position - b.position);

    const selected: CandidateQuestion[] = [];
    const seen = new Set<string>();

    for (const item of fixedQuestions) {
      if (seen.has(item.questionId)) continue;

      const question = candidateMap.get(item.questionId);

      if (question) {
        selected.push(question);
        seen.add(question.id);
      }

      if (selected.length === requestedCount) break;
    }

    return {
      questions: selected,
      requestedCount,
      selectedCount: selected.length,
      notice:
        selected.length < requestedCount
          ? `Only ${selected.length} of ${requestedCount} requested questions are currently available and published.`
          : null,
    };
  }

  // RANDOM: restrict the question pool to eligible curriculum topics.
  const eligibleTopicIds = new Set(config.eligibleTopicIds);

  let pool = validCandidates.filter((question) =>
    eligibleTopicIds.has(question.topicId)
  );

  if (config.difficulties?.length) {
    const allowedDifficulties = new Set(config.difficulties);

    pool = pool.filter((question) =>
      allowedDifficulties.has(question.difficulty)
    );
  }

  const selected: CandidateQuestion[] = [];
  const selectedIds = new Set<string>();

  // Apply administrator-defined topic quotas first.
  const quotas = config.topicQuotas.filter(
    (quota) => quota.questionCount !== null && quota.questionCount > 0
  );

  const totalQuota = quotas.reduce(
    (sum, quota) => sum + (quota.questionCount ?? 0),
    0
  );

  if (totalQuota > requestedCount) {
    throw new Error(
      "The combined topic quotas cannot exceed the assessment question count."
    );
  }

  for (const quota of quotas) {
    const topicQuestions = shuffle(
      pool.filter((question) => question.topicId === quota.topicId)
    );

    const quotaCount = quota.questionCount ?? 0;

    for (const question of topicQuestions.slice(0, quotaCount)) {
      if (selected.length >= requestedCount) break;

      if (!selectedIds.has(question.id)) {
        selected.push(question);
        selectedIds.add(question.id);
      }
    }
  }

  // Fill any remaining places from the other eligible questions.
  const remainingQuestions = shuffle(
    pool.filter((question) => !selectedIds.has(question.id))
  );

  for (const question of remainingQuestions) {
    if (selected.length >= requestedCount) break;

    selected.push(question);
    selectedIds.add(question.id);
  }

  return {
    questions: shuffle(selected),
    requestedCount,
    selectedCount: selected.length,
    notice:
      selected.length < requestedCount
        ? `Only ${selected.length} of ${requestedCount} requested questions are currently available for this assessment.`
        : null,
  };
}
