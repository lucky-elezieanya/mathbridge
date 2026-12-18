
import { NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { getCurrentAdmin } from "@/lib/auth";

const SETTINGS_ID = "00000000-0000-7000-8000-000000000001";

const SETTINGS_FIELDS = [
  "topicPracticeQuestionCount",
  "mixedPracticeQuestionCount",
  "timedPracticeQuestionCount",
  "timedPracticeDurationMinutes",
  "fullExamQuestionCount",
  "minLearnerQuestionCount",
  "maxLearnerQuestionCount",
  "allowLearnerQuestionCountChoice",
  "shuffleQuestions",
  "shuffleAnswerOptions",
  "allowPracticeRetakes",
  "showSolutionsAfterPractice",

  // Public practice settings
  "publicPracticeEnabled",
  "publicPracticeQuestionCount",
  "publicPracticeShuffleQuestions",
  "publicPracticeShuffleAnswerOptions",
  "publicPracticeShowSolutions",
  "publicPracticeAllowRetakes",
  "publicPracticeIntroMessage",
] as const;

type SettingsField = (typeof SETTINGS_FIELDS)[number];

function validateSettings(body: unknown): string | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Invalid settings payload.";
  }

  const values = body as Record<string, unknown>;

  for (const field of SETTINGS_FIELDS) {
    if (!(field in values)) {
      return `Missing setting: ${field}`;
    }
  }

  const countFields = [
    "topicPracticeQuestionCount",
    "mixedPracticeQuestionCount",
    "timedPracticeQuestionCount",
    "fullExamQuestionCount",
    "minLearnerQuestionCount",
    "maxLearnerQuestionCount",
    "publicPracticeQuestionCount",
  ] as const;

  for (const field of countFields) {
    const value = values[field];

    if (
      typeof value !== "number" ||
      !Number.isInteger(value) ||
      value < 1 ||
      value > 500
    ) {
      return `${field} must be a whole number between 1 and 500.`;
    }
  }

  if (
    Number(values.minLearnerQuestionCount) >
    Number(values.maxLearnerQuestionCount)
  ) {
    return "Minimum learner question count cannot exceed the maximum.";
  }

    const duration = values.timedPracticeDurationMinutes;

  if (
    typeof duration !== "number" ||
    !Number.isInteger(duration) ||
    duration < 1 ||
    duration > 300
  ) {
    return "Timed practice duration must be a whole number between 1 and 300 minutes.";
  }

  const booleanFields = [
    "allowLearnerQuestionCountChoice",
    "shuffleQuestions",
    "shuffleAnswerOptions",
    "allowPracticeRetakes",
    "showSolutionsAfterPractice",
    "publicPracticeEnabled",
    "publicPracticeShuffleQuestions",
    "publicPracticeShuffleAnswerOptions",
    "publicPracticeShowSolutions",
    "publicPracticeAllowRetakes",
  ] as const;

  for (const field of booleanFields) {
    if (typeof values[field] !== "boolean") {
      return `${field} must be true or false.`;
    }
  }

  if (
    typeof values.publicPracticeIntroMessage !== "string" ||
    values.publicPracticeIntroMessage.trim().length === 0 ||
    values.publicPracticeIntroMessage.length > 500
  ) {
    return "Public practice introductory message must contain between 1 and 500 characters.";
  }

  return null;
}

async function getOrCreateSettings() {
  const existing = await db.orm.public.PlatformSettings
    .where({ id: SETTINGS_ID })
    .first();

  if (existing) {
    return existing;
  }

  const plan = db.sql.public.PlatformSettings
    .insert([{ id: SETTINGS_ID }])
    .build();

  try {
    await db.runtime().execute(plan);
  } catch (error) {
    const concurrentRecord = await db.orm.public.PlatformSettings
      .where({ id: SETTINGS_ID })
      .first();

    if (concurrentRecord) {
      return concurrentRecord;
    }

    throw error;
  }

  const settings = await db.orm.public.PlatformSettings
    .where({ id: SETTINGS_ID })
    .first();

  if (!settings) {
    throw new Error("Unable to initialize platform settings.");
  }

  return settings;
}

export async function GET() {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 },
      );
    }

    const settings = await getOrCreateSettings();

    return NextResponse.json({ settings });
  } catch (error) {
    console.error("Settings GET error:", error);

    return NextResponse.json(
      { error: "Unable to retrieve platform settings." },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 },
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid settings payload." },
        { status: 400 },
      );
    }

    const validationError = validateSettings(body);

    if (validationError) {
      return NextResponse.json(
        { error: validationError },
        { status: 400 },
      );
    }

    const values = body as Record<SettingsField, unknown>;
    const existing = await getOrCreateSettings();

    await db.orm.public.PlatformSettings
      .where({ id: existing.id })
      .update({
        topicPracticeQuestionCount: values.topicPracticeQuestionCount as number,
        mixedPracticeQuestionCount: values.mixedPracticeQuestionCount as number,
        timedPracticeQuestionCount: values.timedPracticeQuestionCount as number,
        timedPracticeDurationMinutes: values.timedPracticeDurationMinutes as number,
        fullExamQuestionCount: values.fullExamQuestionCount as number,
        minLearnerQuestionCount: values.minLearnerQuestionCount as number,
        maxLearnerQuestionCount: values.maxLearnerQuestionCount as number,
        allowLearnerQuestionCountChoice: values.allowLearnerQuestionCountChoice as boolean,
        shuffleQuestions: values.shuffleQuestions as boolean,
        shuffleAnswerOptions: values.shuffleAnswerOptions as boolean,
        allowPracticeRetakes: values.allowPracticeRetakes as boolean,
        showSolutionsAfterPractice: values.showSolutionsAfterPractice as boolean,

        // Public practice settings
        publicPracticeEnabled: values.publicPracticeEnabled as boolean,
        publicPracticeQuestionCount: values.publicPracticeQuestionCount as number,
        publicPracticeShuffleQuestions: values.publicPracticeShuffleQuestions as boolean,
        publicPracticeShuffleAnswerOptions: values.publicPracticeShuffleAnswerOptions as boolean,
        publicPracticeShowSolutions: values.publicPracticeShowSolutions as boolean,
        publicPracticeAllowRetakes: values.publicPracticeAllowRetakes as boolean,
        publicPracticeIntroMessage: (values.publicPracticeIntroMessage as string).trim(),
      });

    const updated = await db.orm.public.PlatformSettings
      .where({ id: existing.id })
      .first();

    return NextResponse.json({
      message: "Settings updated successfully.",
      settings: updated,
    });
  } catch (error) {
    console.error("Settings PUT error:", error);

    return NextResponse.json(
      { error: "Unable to update platform settings." },
      { status: 500 },
    );
  }
}
