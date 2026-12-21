
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { getCurrentAdmin } from "@/lib/auth";
import {
  changeEnrollmentStatus,
  reactivateEnrollment,
} from "@/lib/enrollments";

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

type EnrollmentStatus = (typeof allowedStatuses)[number];

const statusCodes: Record<string, number> = {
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

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(
  _request: NextRequest,
  { params }: RouteContext,
) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { message: "Enrollment ID is required." },
        { status: 400 },
      );
    }

    const enrollment = await db.orm.public.Enrollment
      .where({ id })
      .first();

    if (!enrollment) {
      return NextResponse.json(
        { message: "Enrollment not found." },
        { status: 404 },
      );
    }

    const [learner, programme, events] = await Promise.all([
      db.orm.public.User
        .where({ id: enrollment.userId })
        .select("id", "fullName", "email", "isActive")
        .first(),

      db.orm.public.Programme
        .where({ id: enrollment.programmeId })
        .select("id", "name", "shortName", "slug", "price")
        .first(),

      db.orm.public.EnrollmentEvent
        .where({ enrollmentId: id })
        .select(
          "id",
          "eventType",
          "source",
          "occurredAt",
          "actorUserId",
          "notes",
        )
        .orderBy((event) => event.occurredAt.desc())
        .all(),
    ]);

    const actorIds = [
      ...new Set(
        events
          .map((event) => event.actorUserId)
          .filter((actorId): actorId is string => actorId !== null),
      ),
    ];

    const actors = actorIds.length > 0
      ? await db.orm.public.User
          .where((user) => user.id.in(actorIds))
          .select("id", "fullName", "email")
          .all()
      : [];

    const actorMap = new Map(
      actors.map((actor) => [actor.id, actor]),
    );

    return NextResponse.json({
      enrollment: {
        ...enrollment,
        learner,
        programme,
        events: events.map((event) => ({
          ...event,
          actor: event.actorUserId
            ? actorMap.get(event.actorUserId) ?? null
            : null,
        })),
      },
    });
  } catch (error) {
    console.error("Admin enrollment details error:", error);

    return NextResponse.json(
      { message: "Unable to load enrollment details." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: RouteContext,
) {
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

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { message: "Enrollment ID is required." },
        { status: 400 },
      );
    }

    const body: unknown = await request.json();

    if (!isRecord(body)) {
      return NextResponse.json(
        { message: "Invalid enrollment update." },
        { status: 400 },
      );
    }

    const { status, notes } = body;

    if (
      typeof status !== "string" ||
      !allowedStatuses.includes(status as EnrollmentStatus)
    ) {
      return NextResponse.json(
        { message: "A valid enrollment status is required." },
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

    const normalizedNotes =
      typeof notes === "string" ? notes.trim() : undefined;

    const result = status === "active"
      ? await (async () => {
          const enrollment = await db.orm.public.Enrollment
            .where({ id })
            .select("status")
            .first();

          if (!enrollment) {
            return {
              success: false as const,
              code: "ENROLLMENT_NOT_FOUND" as const,
              message: "Enrollment not found.",
            };
          }

          if (enrollment.status === "cancelled") {
            return reactivateEnrollment({
              enrollmentId: id,
              enrolledById: admin.id,
              notes: normalizedNotes,
            });
          }

          return changeEnrollmentStatus({
            enrollmentId: id,
            actorUserId: admin.id,
            status: "active",
            notes: normalizedNotes,
          });
        })()
      : await changeEnrollmentStatus({
          enrollmentId: id,
          actorUserId: admin.id,
          status: status as EnrollmentStatus,
          notes: normalizedNotes,
        });

    if (!result.success) {
      return NextResponse.json(
        {
          message: result.message,
          code: result.code,
        },
        { status: statusCodes[result.code] ?? 400 },
      );
    }

    return NextResponse.json({
      message: "Enrollment status updated successfully.",
      enrollment: result.enrollment,
    });
  } catch (error) {
    console.error("Admin enrollment status update error:", error);

    return NextResponse.json(
      { message: "Unable to update enrollment status." },
      { status: 500 },
    );
  }
}
