import { or } from "@prisma/orm-postgres/orm-client";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

type CreateTopicBody = {
  name?: unknown;
  subjectId?: unknown;
  description?: unknown;
  parentTopicId?: unknown;
  sortOrder?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function createSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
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

    const subjectId =
      searchParams.get("subjectId")?.trim() || undefined;

    const search = searchParams.get("search")?.trim() ?? "";

    const all = searchParams.get("all") === "true";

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

    let filteredTopics = db.orm.public.Topic.where({
      subjectId,
    });

    if (search) {
      filteredTopics = filteredTopics.where((topic) =>
        or(
          topic.name.ilike(`%${search}%`),
          topic.slug.ilike(`%${search}%`),
          topic.description.ilike(`%${search}%`),
        ),
      );
    }

    const topicsQuery = filteredTopics
      .select(
        "id",
        "name",
        "slug",
        "description",
        "sortOrder",
        "subjectId",
        "parentTopicId",
      )
      .include("subject", (subject) =>
        subject.select("name", "code"),
      )
      .include("parentTopic", (parent) =>
        parent.select("id", "name"),
      )
      .orderBy([
        (topic) => topic.sortOrder.asc(),
        (topic) => topic.name.asc(),
      ]);

    if (all) {
      const topics = await topicsQuery.all();

      return NextResponse.json({ topics });
    }

    const [topics, total] = await Promise.all([
      topicsQuery
        .limit(pageSize)
        .offset(offset)
        .all(),

      filteredTopics.aggregate((agg) => ({
        count: agg.count(),
      })),
    ]);

    const totalPages = Math.ceil(total.count / pageSize);

    return NextResponse.json({
      topics,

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
    console.error("Admin topic listing error:", error);

    return NextResponse.json(
      { message: "Unable to load topics." },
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
        { message: "Invalid topic data." },
        { status: 400 },
      );
    }

    const data = body as CreateTopicBody;

    if (typeof data.name !== "string" || !data.name.trim()) {
      return NextResponse.json(
        { message: "Topic name is required." },
        { status: 400 },
      );
    }

    if (data.name.trim().length > 150) {
      return NextResponse.json(
        { message: "Topic name cannot exceed 150 characters." },
        { status: 400 },
      );
    }

    if (
      typeof data.subjectId !== "string" ||
      !data.subjectId.trim()
    ) {
      return NextResponse.json(
        { message: "Select a subject." },
        { status: 400 },
      );
    }

    if (
      data.description !== undefined &&
      data.description !== null &&
      typeof data.description !== "string"
    ) {
      return NextResponse.json(
        { message: "Topic description must be text." },
        { status: 400 },
      );
    }

    if (
      data.parentTopicId !== undefined &&
      data.parentTopicId !== null &&
      (
        typeof data.parentTopicId !== "string" ||
        !data.parentTopicId.trim()
      )
    ) {
      return NextResponse.json(
        { message: "Select a valid parent topic." },
        { status: 400 },
      );
    }

    if (
      data.sortOrder !== undefined &&
      (
        typeof data.sortOrder !== "number" ||
        !Number.isInteger(data.sortOrder) ||
        data.sortOrder < 0
      )
    ) {
      return NextResponse.json(
        { message: "Sort order must be a non-negative whole number." },
        { status: 400 },
      );
    }

    const name = data.name.trim();
    const slug = createSlug(name);

    if (!slug) {
      return NextResponse.json(
        { message: "Topic name cannot generate a valid slug." },
        { status: 400 },
      );
    }

    const subjectId = data.subjectId.trim();

    const parentTopicId =
      typeof data.parentTopicId === "string"
        ? data.parentTopicId.trim()
        : null;

    const subject = await db.orm.public.Subject
      .where({ id: subjectId })
      .first();

    if (!subject) {
      return NextResponse.json(
        { message: "The selected subject does not exist." },
        { status: 400 },
      );
    }

    if (parentTopicId) {
      const parentTopic = await db.orm.public.Topic
        .where({ id: parentTopicId })
        .first();

      if (!parentTopic || parentTopic.subjectId !== subjectId) {
        return NextResponse.json(
          {
            message:
              "The parent topic must belong to the selected subject.",
          },
          { status: 400 },
        );
      }
    }

    const existingTopic = await db.orm.public.Topic
      .where({ subjectId, slug })
      .first();

    if (existingTopic) {
      return NextResponse.json(
        {
          message:
            "A topic with this name already exists under this subject.",
        },
        { status: 409 },
      );
    }

    const topic = await db.orm.public.Topic.create({
      name,
      slug,
      description:
        typeof data.description === "string"
          ? data.description.trim() || null
          : null,
      sortOrder:
        typeof data.sortOrder === "number"
          ? data.sortOrder
          : 0,
      subjectId,
      parentTopicId,
    });

    return NextResponse.json(
      {
        message: "Topic created successfully.",
        topic: {
          id: topic.id,
          name: topic.name,
          slug: topic.slug,
          description: topic.description,
          sortOrder: topic.sortOrder,
          subjectId: topic.subjectId,
          parentTopicId: topic.parentTopicId,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Admin topic creation error:", error);

    return NextResponse.json(
      { message: "Unable to create topic." },
      { status: 500 },
    );
  }
}
