import { connection } from "next/server";
import { or } from "@prisma/orm-postgres/orm-client";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { getCurrentAdmin } from "@/lib/auth";
import bcrypt from "bcryptjs";

const allowedPageSizes = [10, 20, 50, 100];

export async function GET(request: NextRequest) {
  await connection()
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

    const page =
      Number.isInteger(requestedPage) && requestedPage > 0
        ? requestedPage
        : 1;

    const pageSize = allowedPageSizes.includes(requestedPageSize)
      ? requestedPageSize
      : 20;

    const offset = (page - 1) * pageSize;

    // Filter active learners before pagination.
    let filteredLearners = db.orm.public.User.where({
      role: "learner",
      isActive: true,
    });

    if (search) {
      filteredLearners = filteredLearners.where((user) =>
        or(
          user.fullName.ilike(`%${search}%`),
          user.email.ilike(`%${search}%`),
        ),
      );
    }

    // Fetch learners and total count concurrently.
    const [users, total] = await Promise.all([
      filteredLearners
        .select("id", "fullName", "email", "isActive")
        .orderBy((user) => user.fullName.asc())
        .limit(pageSize)
        .offset(offset)
        .all(),

      filteredLearners.aggregate((agg) => ({
        count: agg.count(),
      })),
    ]);

    const userIds = users.map((user) => user.id);

    // Fetch learner profiles in one query.
    const profiles =
      userIds.length > 0
        ? await db.orm.public.LearnerProfile
            .where((profile) => profile.userId.in(userIds))
            .select("userId", "currentClassLevelId")
            .all()
        : [];

   const classLevels = await db.orm.public.ClassLevel
  .select("id", "name", "sortOrder")
  .orderBy((level) => level.sortOrder.asc())
  .all();

    const profileMap = new Map(
      profiles.map((profile) => [profile.userId, profile]),
    );

    const classLevelMap = new Map(
      classLevels.map((level) => [level.id, level.name]),
    );

    const totalPages = Math.ceil(total.count / pageSize);

    return NextResponse.json({
      learners: users.map((user) => {
        const profile = profileMap.get(user.id);

        return {
          ...user,
          classLevel: profile?.currentClassLevelId
            ? classLevelMap.get(profile.currentClassLevelId) ?? null
            : null,
        };
      }),

      classLevels,

      pagination: {
        page,
        pageSize,
        total: total.count,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    });
  } catch (error) {
    console.error("Admin learner listing error:", error);

    return NextResponse.json(
      { message: "Unable to load learners." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  await connection();

  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    // Reject cross-origin requests.
    const origin = request.headers.get("origin");

    if (origin && origin !== request.nextUrl.origin) {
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
        { message: "Invalid request body." },
        { status: 400 },
      );
    }

    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        { message: "Invalid request body." },
        { status: 400 },
      );
    }

    const {
      fullName,
      email,
      password,
      classLevelId,
    } = body as Record<string, unknown>;

    if (
      typeof fullName !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      typeof classLevelId !== "string"
    ) {
      return NextResponse.json(
        { message: "All learner account fields are required." },
        { status: 400 },
      );
    }

    const normalizedName = fullName.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedClassLevelId = classLevelId.trim();

    if (
      !normalizedName ||
      !normalizedEmail ||
      !password ||
      !normalizedClassLevelId
    ) {
      return NextResponse.json(
        { message: "All learner account fields are required." },
        { status: 400 },
      );
    }

    if (normalizedName.length > 150) {
      return NextResponse.json(
        { message: "Full name must not exceed 150 characters." },
        { status: 400 },
      );
    }

    if (
      normalizedEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    ) {
      return NextResponse.json(
        { message: "Enter a valid email address." },
        { status: 400 },
      );
    }

    if (password.length < 8 || password.length > 72) {
      return NextResponse.json(
        { message: "Password must be between 8 and 72 characters." },
        { status: 400 },
      );
    }

    const [existingUser, classLevel] = await Promise.all([
      db.orm.public.User
        .where({ email: normalizedEmail })
        .select("id")
        .first(),

      db.orm.public.ClassLevel
        .where({ id: normalizedClassLevelId })
        .select("id", "name")
        .first(),
    ]);

    if (existingUser) {
      return NextResponse.json(
        { message: "An account with this email address already exists." },
        { status: 409 },
      );
    }

    if (!classLevel) {
      return NextResponse.json(
        { message: "The selected class level does not exist." },
        { status: 400 },
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const learner = await db.transaction(async (tx) => {
      const user = await tx.orm.public.User.create({
        fullName: normalizedName,
        email: normalizedEmail,
        passwordHash,
        role: "learner",
        isActive: true,
      });

      await tx.orm.public.LearnerProfile.create({
        userId: user.id,
        currentClassLevelId: classLevel.id,
      });

      return {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        isActive: user.isActive,
        classLevel: classLevel.name,
      };
    });

    return NextResponse.json(
      {
        message: "Learner account created successfully.",
        learner,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Admin learner creation error:", error);

    return NextResponse.json(
      { message: "Unable to create learner account." },
      { status: 500 },
    );
  }
}