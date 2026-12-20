
import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { db } from "@/prisma/db";
import ProgrammePage from "@/components/programmes/ProgrammePage";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  await connection();

  const { slug } = await params;

  try {
    const programme = await db.orm.public.Programme
      .select("name", "description")
      .where({ slug, isActive: true })
      .first();

    if (!programme) {
      return {
        title: "Programme Not Found | MathBridge Academy",
      };
    }

    return {
      title: `${programme.name} | MathBridge Academy`,
      description:
        programme.description ||
        `Explore the ${programme.name} mathematics programme at MathBridge Academy.`,
    };
  } catch {
    return {
      title: "Programme | MathBridge Academy",
      description: "Explore mathematics programmes at MathBridge Academy.",
    };
  }
}

function ProgrammeSkeleton() {
  return (
    <main>
      <div className="border-b border-slate-100 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-4 sm:px-8 lg:px-10">
          <div className="h-5 w-28 animate-pulse rounded bg-slate-100" />
        </div>
      </div>

      <section className="bg-[#f6f8fc] py-20 sm:py-24">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[1.2fr_0.8fr] lg:px-10">
          <div className="space-y-6">
            <div className="h-8 w-36 animate-pulse rounded-full bg-slate-200" />
            <div className="h-14 max-w-lg animate-pulse rounded bg-slate-200" />
            <div className="h-5 w-40 animate-pulse rounded bg-slate-100" />

            <div className="space-y-3">
              <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
              <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100" />
            </div>

            <div className="h-12 w-48 animate-pulse rounded-lg bg-slate-200" />
          </div>

          <div className="min-h-80 animate-pulse rounded-3xl bg-navy/10" />
        </div>
      </section>

      <section className="bg-white py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="h-10 max-w-sm animate-pulse rounded bg-slate-200" />

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-48 animate-pulse rounded-2xl bg-slate-100"
              />
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

async function ProgrammeContent({ params }: PageProps) {
  await connection();

  const { slug } = await params;

  const [
    programme,
    programmeClassLevels,
    programmeExamBodies,
    classLevels,
    examBodies,
  ] = await Promise.all([
    db.orm.public.Programme
      .select(
        "id",
        "name",
        "shortName",
        "slug",
        "category",
        "description",
        "introduction",
        "objectives",
        "learningFeatures",
        "assessmentFeatures",
        "subjectId"
      )
      .where({ slug, isActive: true })
      .include("subject", (subject) =>
        subject.select("id", "name", "code")
      )
      .first(),

    db.orm.public.ProgrammeClassLevel
      .select("programmeId", "classLevelId")
      .all(),

    db.orm.public.ProgrammeExamBody
      .select("programmeId", "examBodyId")
      .all(),

    db.orm.public.ClassLevel
      .select("id", "name", "sortOrder")
      .orderBy((classLevel) => classLevel.sortOrder.asc())
      .all(),

    db.orm.public.ExamBody
      .select("id", "name")
      .orderBy((examBody) => examBody.name.asc())
      .all(),
  ]);

  if (!programme) {
    notFound();
  }

  const classLevelMap = new Map(
    classLevels.map((level) => [level.id, level.name])
  );

  const examBodyMap = new Map(
    examBodies.map((body) => [body.id, body.name])
  );

  const assignedClassLevels = programmeClassLevels
    .filter((item) => item.programmeId === programme.id)
    .map((item) => classLevelMap.get(item.classLevelId))
    .filter((name): name is string => Boolean(name));

  const assignedExamBodies = programmeExamBodies
    .filter((item) => item.programmeId === programme.id)
    .map((item) => examBodyMap.get(item.examBodyId))
    .filter((name): name is string => Boolean(name));

  return (
    <ProgrammePage
      programme={{
        name: programme.name,
        shortName: programme.shortName,
        category: programme.category,
        description: programme.description,
        introduction: programme.introduction,
        objectives: programme.objectives ?? [],
        learningFeatures: programme.learningFeatures ?? [],
        assessmentFeatures: programme.assessmentFeatures ?? [],
        classLevel:
          assignedClassLevels.join(", ") || "Mathematics Programme",
        examination: assignedExamBodies,
      }}
    />
  );
}

export default function ProgrammeDetailPage({ params }: PageProps) {
  return (
    <Suspense fallback={<ProgrammeSkeleton />}>
      <ProgrammeContent params={params} />
    </Suspense>
  );
}
