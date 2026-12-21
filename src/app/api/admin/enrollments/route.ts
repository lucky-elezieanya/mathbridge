
import { or } from "@prisma/orm-postgres/orm-client";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { getCurrentAdmin } from "@/lib/auth";
import { createEnrollment } from "@/lib/enrollments";

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

const allowedStatuses = [
  "active",
  "suspended",
  "completed",
  "cancelled",
] as const;

const allowedSources = ["manual", "payment"] as const;

const allowedPageSizes = [10, 20, 50, 100];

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

    const search = searchParams.get("search")?.trim() ?? "";
    const requestedPage = Number(searchParams.get("page") ?? 1);
    const requestedPageSize = Number(
      searchParams.get("pageSize") ?? 20,
    );

    const requestedStatus = searchParams.get("status")?.trim() ?? "";
    const requestedSource = searchParams.get("source")?.trim() ?? "";
    const programmeId = searchParams.get("programmeId")?.trim() ?? "";

    if (
      requestedStatus &&
      !allowedStatuses.includes(
        requestedStatus as (typeof allowedStatuses)[number],
      )
    ) {
      return NextResponse.json(
        { message: "Invalid enrollment status filter." },
        { status: 400 },
      );
    }

    if (
      requestedSource &&
      !allowedSources.includes(
        requestedSource as (typeof allowedSources)[number],
      )
    ) {
      return NextResponse.json(
        { message: "Invalid enrollment source filter." },
        { status: 400 },
      );
    }

    const page =
      Number.isInteger(requestedPage) && requestedPage > 0
        ? requestedPage
        : 1;

    const pageSize = allowedPageSizes.includes(requestedPageSize)
      ? requestedPageSize
      : 20;

    const offset = (page - 1) * pageSize;

    let matchingUserIds: string[] = [];
    let matchingProgrammeIds: string[] = [];

    if (search) {
      const [matchingUsers, matchingProgrammes] = await Promise.all([
        db.orm.public.User
          .where((user) =>
            or(
              user.fullName.ilike(`%${search}%`),
              user.email.ilike(`%${search}%`),
            ),
          )
          .select("id")
          .all(),

        db.orm.public.Programme
          .where((programme) =>
            programme.name.ilike(`%${search}%`),
          )
          .select("id")
          .all(),
      ]);

      matchingUserIds = matchingUsers.map((user) => user.id);
      matchingProgrammeIds = matchingProgrammes.map(
        (programme) => programme.id,
      );

      if (
        matchingUserIds.length === 0 &&
        matchingProgrammeIds.length === 0
      ) {
        return NextResponse.json({
          pagination: {
            page,
            pageSize,
            total: 0,
            totalPages: 0,
            hasNextPage: false,
            hasPreviousPage: false,
          },
          enrollments: [],
        });
      }
    }

    const baseEnrollments = db.orm.public.Enrollment.where({
      ...(requestedStatus ? { status: requestedStatus } : {}),
      ...(requestedSource ? { source: requestedSource } : {}),
      ...(programmeId ? { programmeId } : {}),
    });

    const filteredEnrollments = search
      ? baseEnrollments.where((enrollment) =>
          or(
            ...(matchingUserIds.length > 0
              ? [enrollment.userId.in(matchingUserIds)]
              : []),
            ...(matchingProgrammeIds.length > 0
              ? [enrollment.programmeId.in(matchingProgrammeIds)]
              : []),
          ),
        )
      : baseEnrollments;

    const [enrollments, total] = await Promise.all([
      filteredEnrollments
        .select(
          "id",
          "userId",
          "programmeId",
          "status",
          "source",
          "enrolledAt",
          "completedAt",
          "paymentAmount",
          "paymentCurrency",
          "createdAt",
        )
        .orderBy((enrollment) => enrollment.enrolledAt.desc())
        .limit(pageSize)
        .offset(offset)
        .all(),

      filteredEnrollments.aggregate((agg) => ({
        count: agg.count(),
      })),
    ]);

    const userIds = [...new Set(enrollments.map((item) => item.userId))];
    const programmeIds = [
      ...new Set(enrollments.map((item) => item.programmeId)),
    ];

    const [learners, programmes] = await Promise.all([
      userIds.length > 0
        ? db.orm.public.User
            .where((user) => user.id.in(userIds))
            .select("id", "fullName", "email", "isActive")
            .all()
        : [],

      programmeIds.length > 0
        ? db.orm.public.Programme
            .where((programme) => programme.id.in(programmeIds))
            .select("id", "name", "shortName", "slug")
            .all()
        : [],
    ]);

    const learnerMap = new Map(
      learners.map((learner) => [learner.id, learner]),
    );

    const programmeMap = new Map(
      programmes.map((programme) => [programme.id, programme]),
    );

    const totalPages = Math.ceil(total.count / pageSize);

    return NextResponse.json({
      pagination: {
        page,
        pageSize,
        total: total.count,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
      enrollments: enrollments.map((enrollment) => ({
        ...enrollment,
        learner: learnerMap.get(enrollment.userId) ?? null,
        programme: programmeMap.get(enrollment.programmeId) ?? null,
      })),
    });
  } catch (error) {
    console.error("Admin enrollment listing error:", error);

    return NextResponse.json(
      { message: "Unable to load enrollments." },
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

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    if (!isRecord(body)) {
      return NextResponse.json(
        { message: "Invalid enrollment data." },
        { status: 400 },
      );
    }

    const { userId, programmeId, notes } = body;

    if (
      typeof userId !== "string" ||
      !userId.trim() ||
      typeof programmeId !== "string" ||
      !programmeId.trim()
    ) {
      return NextResponse.json(
        { message: "Learner and programme are required." },
        { status: 400 },
      );
    }

    if (
      notes !== undefined &&
      notes !== null &&
      typeof notes !== "string"
    ) {
      return NextResponse.json(
        { message: "Invalid enrollment notes." },
        { status: 400 },
      );
    }

    if (typeof notes === "string" && notes.trim().length > 2000) {
      return NextResponse.json(
        { message: "Enrollment notes cannot exceed 2000 characters." },
        { status: 400 },
      );
    }

    const result = await createEnrollment({
      userId: userId.trim(),
      programmeId: programmeId.trim(),
      source: "manual",
      enrolledById: admin.id,
      notes: typeof notes === "string" ? notes.trim() : undefined,
    });

    if (!result.success) {
      const statusByCode: Record<string, number> = {
        INVALID_INPUT: 400,
        LEARNER_NOT_FOUND: 404,
        PROGRAMME_NOT_FOUND: 404,
        ADMIN_NOT_FOUND: 403,
        PAYMENT_REFERENCE_EXISTS: 409,
        ALREADY_ENROLLED: 409,
        PREVIOUS_ENROLLMENT_EXISTS: 409,
        ENROLLMENT_NOT_FOUND: 404,
        ENROLLMENT_NOT_CANCELLABLE: 409,
        ENROLLMENT_NOT_REACTIVATABLE: 409,
      };

      return NextResponse.json(
        {
          message: result.message,
          code: result.code,
        },
        { status: statusByCode[result.code] ?? 400 },
      );
    }

    return NextResponse.json(
      {
        message: "Learner enrolled successfully.",
        enrollment: result.enrollment,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Admin manual enrollment error:", error);

    return NextResponse.json(
      { message: "Unable to create enrollment." },
      { status: 500 },
    );
  }
}
