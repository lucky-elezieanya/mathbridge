import { connection } from "next/server";
import { or } from "@prisma/orm-postgres/orm-client";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { getCurrentAdmin } from "@/lib/auth";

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

    const classLevelIds = [
      ...new Set(
        profiles
          .map((profile) => profile.currentClassLevelId)
          .filter(
            (id): id is NonNullable<typeof id> => id !== null,
          ),
      ),
    ];

    // Fetch class levels in one query.
    const classLevels =
      classLevelIds.length > 0
        ? await db.orm.public.ClassLevel
            .where((level) => level.id.in(classLevelIds))
            .select("id", "name")
            .all()
        : [];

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
