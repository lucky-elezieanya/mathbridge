import { connection } from "next/server";
import { NextResponse } from "next/server";
import { getCurrentLearner } from "@/lib/auth";
import { db } from "@/prisma/db";

export async function GET(request: Request) {
  await connection()
  try {
    const learner = await getCurrentLearner();

    if (!learner) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);

    const requestedPage = Number(searchParams.get("page") ?? 1);
    const requestedPageSize = Number(
      searchParams.get("pageSize") ?? 10,
    );

    const page =
      Number.isInteger(requestedPage) && requestedPage > 0
        ? requestedPage
        : 1;

    const pageSize =
      Number.isInteger(requestedPageSize) &&
      requestedPageSize > 0
        ? Math.min(requestedPageSize, 50)
        : 10;

    const attempts = await db.orm.public.Attempt
      .where({ learnerId: learner.id })
      .orderBy((attempt) => attempt.startedAt.desc())
      .limit(pageSize + 1)
      .offset((page - 1) * pageSize)
      .all();

    const hasMore = attempts.length > pageSize;
    const pageAttempts = attempts.slice(0, pageSize);

    const assessmentIds = [
      ...new Set(
        pageAttempts.map((attempt) => attempt.assessmentId),
      ),
    ];

    const assessments =
      assessmentIds.length > 0
        ? await db.orm.public.Assessment
            .where((assessment) =>
              assessment.id.in(assessmentIds),
            )
            .all()
        : [];

    const assessmentMap = new Map(
      assessments.map((assessment) => [
        assessment.id,
        assessment,
      ]),
    );

    const history = pageAttempts.map((attempt) => {
      const assessment = assessmentMap.get(
        attempt.assessmentId,
      );

      return {
        id: attempt.id,
        assessmentId: attempt.assessmentId,
        assessmentTitle:
          assessment?.title ?? "Assessment unavailable",
        assessmentMode: assessment?.mode ?? null,
        status: attempt.status,
        startedAt: attempt.startedAt,
        submittedAt: attempt.submittedAt,
        totalMarks:
          attempt.totalMarks === null
            ? null
            : Number(attempt.totalMarks),
        score:
          attempt.score === null
            ? null
            : Number(attempt.score),
        percentage:
          attempt.percentage === null
            ? null
            : Number(attempt.percentage),
        timeSpentSeconds: attempt.timeSpentSeconds,
        resultUrl: `/learner/attempts/${attempt.id}/result`,
      };
    });

    return NextResponse.json({
      history,
      pagination: {
        page,
        pageSize,
        hasMore,
      },
    });
  } catch (error) {
    console.error("GET learner attempt history error:", error);

    return NextResponse.json(
      { message: "Unable to load your assessment history." },
      { status: 500 },
    );
  }
}
