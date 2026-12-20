
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { getCurrentAdmin } from "@/lib/auth";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");

  return !origin || origin === new URL(request.url).origin;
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

    const teachingClass = await db.orm.public.TeachingClass
      .where({ id })
      .first();

    if (!teachingClass) {
      return NextResponse.json(
        { message: "Teaching class not found." },
        { status: 404 },
      );
    }

    const memberships = await db.orm.public.ClassMembership
      .where({ classId: id })
      .orderBy((membership) => membership.joinedAt.desc())
      .all();

    const userIds = [
      ...new Set(memberships.map((membership) => membership.userId)),
    ];

    const [learners, events] = await Promise.all([
      userIds.length > 0
        ? db.orm.public.User
            .where((user) => user.id.in(userIds))
            .select("id", "fullName", "email", "isActive", "role")
            .all()
        : Promise.resolve([]),

      db.orm.public.ClassMembershipEvent
        .where({ classId: id })
        .orderBy((event) => event.occurredAt.desc())
        .all(),
    ]);

    const learnerMap = new Map(
      learners.map((learner) => [learner.id, learner]),
    );

    const eventsMap = new Map<string, typeof events>();

    for (const event of events) {
      const existing = eventsMap.get(event.userId) ?? [];
      existing.push(event);
      eventsMap.set(event.userId, existing);
    }

    const members = memberships.map((membership) => ({
      ...membership,
      learner: learnerMap.get(membership.userId) ?? null,
      events: eventsMap.get(membership.userId) ?? [],
    }));

    return NextResponse.json({
      teachingClass: {
        id: teachingClass.id,
        name: teachingClass.name,
        programmeId: teachingClass.programmeId,
        classLevelId: teachingClass.classLevelId,
        status: teachingClass.status,
      },
      members,
      total: members.length,
      activeCount: members.filter(
        (membership) => membership.status === "active",
      ).length,
      formerCount: members.filter(
        (membership) => membership.status !== "active",
      ).length,
    });
  } catch (error) {
    console.error("Teaching class membership listing error:", error);

    return NextResponse.json(
      { message: "Unable to load teaching class members." },
      { status: 500 },
    );
  }
}

export async function POST(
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

    if (!isValidOrigin(request)) {
      return NextResponse.json(
        { message: "Invalid request origin." },
        { status: 403 },
      );
    }

    const body: unknown = await request.json();

    if (!isRecord(body) || typeof body.userId !== "string" || !body.userId.trim()) {
      return NextResponse.json(
        { message: "A valid learner ID is required." },
        { status: 400 },
      );
    }

    const { id: classId } = await params;
    const userId = body.userId.trim();

    const teachingClass = await db.orm.public.TeachingClass
      .where({ id: classId })
      .first();

    if (!teachingClass) {
      return NextResponse.json(
        { message: "Teaching class not found." },
        { status: 404 },
      );
    }

    if (teachingClass.status !== "active") {
      return NextResponse.json(
        { message: "Learners can only be assigned to active teaching classes." },
        { status: 400 },
      );
    }

    const learner = await db.orm.public.User
      .where({
        id: userId,
        role: "learner",
        isActive: true,
      })
      .first();

    if (!learner) {
      return NextResponse.json(
        { message: "The selected learner does not exist or is inactive." },
        { status: 404 },
      );
    }

    const enrollment = await db.orm.public.Enrollment
      .where({
        userId,
        programmeId: teachingClass.programmeId,
        status: "active",
      })
      .first();

    if (!enrollment) {
      return NextResponse.json(
        {
          message:
            "This learner must have an active enrolment in the teaching class programme before assignment.",
        },
        { status: 400 },
      );
    }

    const result = await db.transaction(async (tx) => {
      const existingMembership = await tx.orm.public.ClassMembership
        .where({ classId, userId })
        .first();

      if (existingMembership?.status === "active") {
        return {
          conflict: true as const,
          membership: null,
          eventType: null,
        };
      }

      const eventType = existingMembership ? "reactivated" : "joined";

      const membership = existingMembership
        ? await tx.orm.public.ClassMembership
            .where({ classId, userId })
            .update({
              status: "active",
              joinedAt: new Date(),
              leftAt: null,
            })
        : await tx.orm.public.ClassMembership.create({
            classId,
            userId,
            status: "active",
          });

      await tx.orm.public.ClassMembershipEvent.create({
        classId,
        userId,
        eventType,
      });

      return {
        conflict: false as const,
        membership,
        eventType,
      };
    });

    if (result.conflict) {
      return NextResponse.json(
        { message: "This learner is already an active member of the class." },
        { status: 409 },
      );
    }

    return NextResponse.json(
      {
        message:
          result.eventType === "reactivated"
            ? "Learner membership reactivated successfully."
            : "Learner assigned to teaching class successfully.",
        membership: result.membership,
        eventType: result.eventType,
      },
      { status: result.eventType === "reactivated" ? 200 : 201 },
    );
  } catch (error) {
    console.error("Teaching class learner assignment error:", error);

    return NextResponse.json(
      { message: "Unable to assign learner to teaching class." },
      { status: 500 },
    );
  }
}
