import { connection } from "next/server";
import { NextResponse } from "next/server";
import { getCurrentLearner } from "@/lib/auth";
import { db } from "@/prisma/db";

export async function GET() {
  await connection()
  try {
    const learner = await getCurrentLearner();

    if (!learner) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    const classLevel = learner.currentClassLevelId
      ? await db.orm.public.ClassLevel
          .where({ id: learner.currentClassLevelId })
          .first()
      : null;

    return NextResponse.json({
      user: {
        id: learner.id,
        fullName: learner.fullName,
        email: learner.email,
        role: learner.role,
      },
      profile: {
        id: learner.learnerProfileId,
        currentClassLevelId: learner.currentClassLevelId,
        currentClassLevel: classLevel
          ? {
              id: classLevel.id,
              name: classLevel.name,
            }
          : null,
      },
    });
  } catch (error) {
    console.error("Learner session check error:", error);

    return NextResponse.json(
      { message: "Unable to verify learner session." },
      { status: 500 },
    );
  }
}
