
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type CreateSubjectBody = {
  name?: unknown;
  code?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function normalizeCode(value: string) {
  return value.trim().toUpperCase().replace(/\s+/g, "-");
}

export async function GET() {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    const subjects = await db.orm.public.Subject
      .select("id", "name", "code")
      .orderBy((subject) => subject.name.asc())
      .all();

    return NextResponse.json({ subjects });
  } catch (error) {
    console.error("Admin subject listing error:", error);

    return NextResponse.json(
      { message: "Unable to load subjects." },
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
        { message: "Invalid subject data." },
        { status: 400 },
      );
    }

    const data = body as CreateSubjectBody;

    if (typeof data.name !== "string" || !data.name.trim()) {
      return NextResponse.json(
        { message: "Subject name is required." },
        { status: 400 },
      );
    }

    if (data.name.trim().length > 100) {
      return NextResponse.json(
        { message: "Subject name cannot exceed 100 characters." },
        { status: 400 },
      );
    }

    if (typeof data.code !== "string" || !data.code.trim()) {
      return NextResponse.json(
        { message: "Subject code is required." },
        { status: 400 },
      );
    }

    const name = data.name.trim();
    const code = normalizeCode(data.code);

    if (code.length > 30 || !/^[A-Z0-9-]+$/.test(code)) {
      return NextResponse.json(
        {
          message:
            "Subject code must contain only letters, numbers, and hyphens, and cannot exceed 30 characters.",
        },
        { status: 400 },
      );
    }

    const existingSubject = await db.orm.public.Subject
      .where({ code })
      .first();

    if (existingSubject) {
      return NextResponse.json(
        { message: "A subject with this code already exists." },
        { status: 409 },
      );
    }

    const subject = await db.orm.public.Subject.create({
      name,
      code,
    });

    return NextResponse.json(
      {
        message: "Subject created successfully.",
        subject: {
          id: subject.id,
          name: subject.name,
          code: subject.code,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Admin subject creation error:", error);

    return NextResponse.json(
      { message: "Unable to create subject." },
      { status: 500 },
    );
  }
}
