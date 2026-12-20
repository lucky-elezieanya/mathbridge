
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type CreateCurriculumBody = {
  classLevelId?: unknown;
  examBodyId?: unknown;
  subjectId?: unknown;
  topicId?: unknown;
  sequence?: unknown;
  isCore?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

export async function GET(request: NextRequest) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    const searchParams = request.nextUrl.searchParams;

    const classLevelId = searchParams.get("classLevelId")?.trim();
    const examBodyId = searchParams.get("examBodyId")?.trim();
    const subjectId = searchParams.get("subjectId")?.trim();



    const [
      curriculumEntries,
      classLevels,
      examBodies,
      subjects,
    ] = await Promise.all([
        classLevelId && examBodyId
          ? db.orm.public.CurriculumTopic
              .where({ classLevelId, examBodyId })
              .select(
                "id",
                "sequence",
                "isCore",
                "classLevelId",
                "examBodyId",
                "topicId",
              )
              .include("topic", (topic) =>
                topic.select(
                  "id",
                  "name",
                  "slug",
                  "description",
                  "sortOrder",
                  "subjectId",
                ),
              )
              .orderBy([
                (entry) => entry.sequence.asc(),
                (entry) => entry.id.asc(),
              ])
              .all()
              : Promise.resolve([]),

      db.orm.public.ClassLevel
        .select("id", "name", "code", "sortOrder")
        .orderBy((item) => item.sortOrder.asc())
        .all(),

      db.orm.public.ExamBody
        .select("id", "name", "code")
        .orderBy((item) => item.name.asc())
        .all(),

      db.orm.public.Subject
        .select("id", "name", "code")
        .orderBy((item) => item.name.asc())
        .all(),
    ]);

    const filteredEntries = subjectId
      ? curriculumEntries.filter(
          (entry) => entry.topic?.subjectId === subjectId,
        )
      : curriculumEntries;

    return NextResponse.json({
      curriculum: filteredEntries.map((entry) => ({
        id: entry.id,
        sequence: entry.sequence,
        isCore: entry.isCore,
        classLevelId: entry.classLevelId,
        examBodyId: entry.examBodyId,
        topicId: entry.topicId,
        topic: entry.topic,
      })),
      filters: {
        classLevels,
        examBodies,
        subjects,
      },
    });
  } catch (error) {
    console.error("Admin curriculum listing error:", error);

    return NextResponse.json(
      { message: "Unable to load curriculum." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    const origin = request.headers.get("origin");

    if (origin && origin !== new URL(request.url).origin) {
      return NextResponse.json(
        { message: "Invalid request origin." },
        { status: 403 },
      );
    }

    const body: unknown = await request.json();

    if (!isRecord(body)) {
      return NextResponse.json(
        { message: "Invalid curriculum data." },
        { status: 400 },
      );
    }

    const data = body as CreateCurriculumBody;

    if (
      typeof data.classLevelId !== "string" ||
      !data.classLevelId.trim()
    ) {
      return NextResponse.json(
        { message: "Select a class level." },
        { status: 400 },
      );
    }

    if (
      typeof data.examBodyId !== "string" ||
      !data.examBodyId.trim()
    ) {
      return NextResponse.json(
        { message: "Select an examination body." },
        { status: 400 },
      );
    }

    if (
      typeof data.subjectId !== "string" ||
      !data.subjectId.trim()
    ) {
      return NextResponse.json(
        { message: "Select a subject." },
        { status: 400 },
      );
    }

    if (
      typeof data.topicId !== "string" ||
      !data.topicId.trim()
    ) {
      return NextResponse.json(
        { message: "Select a topic." },
        { status: 400 },
      );
    }

    if (
      data.sequence !== undefined &&
      (
        typeof data.sequence !== "number" ||
        !Number.isInteger(data.sequence) ||
        data.sequence < 1
      )
    ) {
      return NextResponse.json(
        { message: "Sequence must be a positive whole number." },
        { status: 400 },
      );
    }

    if (
      data.isCore !== undefined &&
      typeof data.isCore !== "boolean"
    ) {
      return NextResponse.json(
        { message: "Invalid core-topic setting." },
        { status: 400 },
      );
    }

    const classLevelId = data.classLevelId.trim();
    const examBodyId = data.examBodyId.trim();
    const subjectId = data.subjectId.trim();
    const topicId = data.topicId.trim();

    const result = await db.transaction(async (tx) => {
      const [
        classLevel,
        examBody,
        subject,
        topic,
      ] = await Promise.all([
        tx.orm.public.ClassLevel
          .where({ id: classLevelId })
          .first(),

        tx.orm.public.ExamBody
          .where({ id: examBodyId })
          .first(),

        tx.orm.public.Subject
          .where({ id: subjectId })
          .first(),

        tx.orm.public.Topic
          .where({ id: topicId })
          .first(),
      ]);

      if (!classLevel) {
        throw new Error("The selected class level does not exist.");
      }

      if (!examBody) {
        throw new Error("The selected examination body does not exist.");
      }

      if (!subject) {
        throw new Error("The selected subject does not exist.");
      }

      if (!topic || topic.subjectId !== subjectId) {
        throw new Error(
          "The selected topic does not belong to this subject.",
        );
      }

      const existingEntry = await tx.orm.public.CurriculumTopic
        .where({
          classLevelId,
          examBodyId,
          topicId,
        })
        .first();

      if (existingEntry) {
        throw new Error(
          "This topic is already assigned to the selected curriculum.",
        );
      }

      const existingEntries = await tx.orm.public.CurriculumTopic
        .where({ classLevelId, examBodyId })
        .all();

      const sequence =
        typeof data.sequence === "number"
          ? data.sequence
          : existingEntries.length + 1;

      const entry = await tx.orm.public.CurriculumTopic.create({
        sequence,
        isCore: data.isCore === true,
        classLevelId,
        examBodyId,
        topicId,
      });

      return {
        entry,
        topic,
        classLevel,
        examBody,
      };
    });

    return NextResponse.json(
      {
        message: "Topic added to curriculum successfully.",
        curriculumTopic: {
          id: result.entry.id,
          sequence: result.entry.sequence,
          isCore: result.entry.isCore,
          classLevelId: result.entry.classLevelId,
          examBodyId: result.entry.examBodyId,
          topicId: result.entry.topicId,
          topic: {
            id: result.topic.id,
            name: result.topic.name,
            slug: result.topic.slug,
          },
        },
      },
      { status: 201 },
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to add topic to curriculum.";

    if (
      message === "The selected class level does not exist." ||
      message === "The selected examination body does not exist." ||
      message === "The selected subject does not exist." ||
      message === "The selected topic does not belong to this subject." ||
      message ===
        "This topic is already assigned to the selected curriculum."
    ) {
      return NextResponse.json(
        { message },
        { status: 400 },
      );
    }

    console.error("Admin curriculum creation error:", error);

    return NextResponse.json(
      { message: "Unable to add topic to curriculum." },
      { status: 500 },
    );
  }
}
