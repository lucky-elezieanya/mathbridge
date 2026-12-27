import { connection } from "next/server";
import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

export async function GET() {
  await connection()
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    const [
      subjects,
      topics,
      classLevels,
      examBodies,
      curriculumTopics,
    ] = await Promise.all([
      db.orm.public.Subject.all(),

      db.orm.public.Topic.all(),

      db.orm.public.ClassLevel.all(),

      db.orm.public.ExamBody.all(),

      db.orm.public.CurriculumTopic
        .include("classLevel")
        .include("examBody")
        .include("topic")
        .all(),
    ]);

    return NextResponse.json({
      subjects: subjects.map((subject) => ({
        id: subject.id,
        name: subject.name,
        code: subject.code,
      })),

      topics: topics.map((topic) => ({
        id: topic.id,
        name: topic.name,
        slug: topic.slug,
        subjectId: topic.subjectId,
        parentTopicId: topic.parentTopicId,
        sortOrder: topic.sortOrder,
      })),

      classLevels: classLevels.map((level) => ({
        id: level.id,
        name: level.name,
        code: level.code,
        sortOrder: level.sortOrder,
      })),

      examBodies: examBodies.map((examBody) => ({
        id: examBody.id,
        name: examBody.name,
        code: examBody.code,
      })),

      curriculumTopics: curriculumTopics.map((mapping) => ({
        id: mapping.id,
        topicId: mapping.topicId,
        topicName: mapping.topic.name,
        classLevelId: mapping.classLevelId,
        classLevelName: mapping.classLevel.name,
        examBodyId: mapping.examBodyId,
        examBodyName: mapping.examBody.name,
        sequence: mapping.sequence,
        isCore: mapping.isCore,
      })),
    });
  } catch (error) {
    console.error("Admin question form data error:", error);

    return NextResponse.json(
      { message: "Unable to load question form data." },
      { status: 500 },
    );
  }
}
