
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/prisma/db";
import { createLearnerSession } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const origin = request.headers.get("origin");

    if (origin && origin !== new URL(request.url).origin) {
      return NextResponse.json(
        { message: "Invalid request origin." },
        { status: 403 },
      );
    }

    const body: unknown = await request.json();

    if (
      typeof body !== "object" ||
      body === null ||
      !("email" in body) ||
      !("password" in body) ||
      typeof body.email !== "string" ||
      typeof body.password !== "string"
    ) {
      return NextResponse.json(
        { message: "Email and password are required." },
        { status: 400 },
      );
    }

    const email = body.email.trim().toLowerCase();
    const password = body.password;

    if (!email || !password) {
      return NextResponse.json(
        { message: "Email and password are required." },
        { status: 400 },
      );
    }

    const user = await db.orm.public.User
      .where({ email })
      .first();

    if (
      !user ||
      user.role !== "learner" ||
      !user.isActive
    ) {
      return NextResponse.json(
        { message: "Invalid email or password." },
        { status: 401 },
      );
    }

    const passwordIsValid = await bcrypt.compare(
      password,
      user.passwordHash,
    );

    if (!passwordIsValid) {
      return NextResponse.json(
        { message: "Invalid email or password." },
        { status: 401 },
      );
    }

    const profile = await db.orm.public.LearnerProfile
      .where({ userId: user.id })
      .first();

    if (!profile) {
      return NextResponse.json(
        { message: "Your learner profile is incomplete. Contact the administrator." },
        { status: 403 },
      );
    }

    await createLearnerSession(user.id);

    const classLevel = profile.currentClassLevelId
      ? await db.orm.public.ClassLevel
          .where({ id: profile.currentClassLevelId })
          .first()
      : null;

    return NextResponse.json({
      message: "Login successful.",
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        classLevel: classLevel
          ? {
              id: classLevel.id,
              name: classLevel.name,
            }
          : null,
      },
    });
  } catch (error) {
    console.error("Learner login error:", error);

    return NextResponse.json(
      { message: "An unexpected error occurred." },
      { status: 500 },
    );
  }
}
