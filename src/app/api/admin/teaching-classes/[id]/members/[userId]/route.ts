
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { getCurrentAdmin } from "@/lib/auth";

type RouteContext = {
  params: Promise<{
    id: string;
    userId: string;
  }>;
};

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

    const { id: classId, userId } = await params;

    const result = await db.transaction(async (tx) => {
      const membership = await tx.orm.public.ClassMembership
        .where({ classId, userId })
        .first();

      if (!membership) {
        return { status: "not-found" as const };
      }

      if (membership.status !== "active") {
        return { status: "already-left" as const };
      }

      const leftAt = new Date();

      await tx.orm.public.ClassMembership
        .where({ classId, userId })
        .update({
          status: "left",
          leftAt,
        });

      await tx.orm.public.ClassMembershipEvent.create({
        classId,
        userId,
        eventType: "left",
        occurredAt: leftAt,
      });

      return {
        status: "success" as const,
        leftAt,
      };
    });

    if (result.status === "not-found") {
      return NextResponse.json(
        { message: "Teaching class membership not found." },
        { status: 404 },
      );
    }

    if (result.status === "already-left") {
      return NextResponse.json(
        { message: "This learner has already left the teaching class." },
        { status: 409 },
      );
    }

    return NextResponse.json({
      message: "Learner successfully removed from the teaching class.",
      membership: {
        classId,
        userId,
        status: "left",
        leftAt: result.leftAt,
      },
    });
  } catch (error) {
    console.error("Teaching class learner removal error:", error);

    return NextResponse.json(
      { message: "Unable to remove learner from teaching class." },
      { status: 500 },
    );
  }
}
