
import { or } from "@prisma/orm-postgres/orm-client";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/prisma/db";
import { getCurrentAdmin } from "@/lib/auth";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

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

    const page =
      Number.isInteger(requestedPage) && requestedPage > 0
        ? requestedPage
        : 1;

    const allowedPageSizes = [10, 20, 50, 100];

    const pageSize = allowedPageSizes.includes(requestedPageSize)
      ? requestedPageSize
      : 20;

    const offset = (page - 1) * pageSize;

    const learnersQuery = db.orm.public.User
      .where({ role: "learner" });

    const filteredLearners = search
      ? learnersQuery.where((user) =>
          or(
            user.fullName.ilike(`%${search}%`),
            user.email.ilike(`%${search}%`),
          ),
        )
      : learnersQuery;

    const [learners, total] = await Promise.all([
      filteredLearners
        .select("id", "fullName", "email", "isActive")
        .orderBy((user) => user.id.desc())
        .limit(pageSize)
        .offset(offset)
        .all(),

      filteredLearners.aggregate((agg) => ({
        count: agg.count(),
      })),
    ]);

    const profiles = learners.length > 0
      ? await db.orm.public.LearnerProfile
          .where((profile) =>
            profile.userId.in(learners.map((learner) => learner.id)),
          )
          .select("userId", "currentClassLevelId")
          .all()
      : [];

    const learnerClassLevelIds = [
      ...new Set(
        profiles
          .map((profile) => profile.currentClassLevelId)
          .filter((id): id is string => id !== null),
      ),
    ];

    const learnerClassLevels = learnerClassLevelIds.length > 0
      ? await db.orm.public.ClassLevel
          .where((level) => level.id.in(learnerClassLevelIds))
          .select("id", "name")
          .all()
      : [];

    const profileMap = new Map(
      profiles.map((profile) => [
        profile.userId,
        profile.currentClassLevelId,
      ]),
    );

    const classLevelMap = new Map(
      learnerClassLevels.map((level) => [level.id, level.name]),
    );

    const totalPages = Math.ceil(total.count / pageSize);

    // All class levels are needed by the account-creation form.
    const classLevels = await db.orm.public.ClassLevel
      .select("id", "name", "sortOrder")
      .orderBy((level) => level.sortOrder.asc())
      .all();

    return NextResponse.json({
      pagination: {
        page,
        pageSize,
        total: total.count,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
      learners: learners.map((learner) => {
        const classLevelId = profileMap.get(learner.id) ?? null;

        return {
          ...learner,
          classLevel: classLevelId
            ? classLevelMap.get(classLevelId) ?? null
            : null,
        };
      }),
      classLevels,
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
        { message: "Invalid learner data." },
        { status: 400 },
      );
    }

    const { fullName, email, password, classLevelId } = body;

    if (
      typeof fullName !== "string" ||
      !fullName.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      typeof classLevelId !== "string" ||
      !classLevelId.trim()
    ) {
      return NextResponse.json(
        {
          message:
            "Full name, email, password and class level are required.",
        },
        { status: 400 },
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedName = fullName.trim();

    if (normalizedName.length > 150) {
      return NextResponse.json(
        { message: "Full name is too long." },
        { status: 400 },
      );
    }

    if (normalizedEmail.length > 254) {
      return NextResponse.json(
        { message: "Email address is too long." },
        { status: 400 },
      );
    }

    if (password.length < 8 || password.length > 72) {
      return NextResponse.json(
        { message: "Password must contain between 8 and 72 characters." },
        { status: 400 },
      );
    }

    const existingUser = await db.orm.public.User
      .where({ email: normalizedEmail })
      .first();

    if (existingUser) {
      return NextResponse.json(
        { message: "An account with this email already exists." },
        { status: 409 },
      );
    }

    const classLevel = await db.orm.public.ClassLevel
      .where({ id: classLevelId.trim() })
      .first();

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
