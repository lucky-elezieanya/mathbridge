
import { connection } from "next/server";
import { NextResponse } from "next/server";

import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

export async function GET() {
  await connection();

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
      classLevels,
      curricula,
      curriculumTopics,
      topics,
    ] = await Promise.all([
      db.orm.public.Subject
        .select("id", "name", "code")
        .all(),

      db.orm.public.ClassLevel
        .select("id", "name", "code", "sortOrder")
        .all(),

      db.orm.public.Curriculum
        .select("id", "subjectId", "classLevelId")
        .all(),

      db.orm.public.CurriculumTopic
        .select("id", "curriculumId", "name", "sequence", "isCore")
        .all(),

      db.orm.public.Topic
        .select(
          "id",
          "name",
          "slug",
          "curriculumTopicId",
          "sortOrder",
        )
        .all(),
    ]);

    return NextResponse.json({
      subjects,
      classLevels,
      curricula,
      curriculumTopics,
      topics,
    });
  } catch (error) {
    console.error("Admin question form data error:", error);

    return NextResponse.json(
      { message: "Unable to load question form data." },
      { status: 500 },
    );
  }
}
