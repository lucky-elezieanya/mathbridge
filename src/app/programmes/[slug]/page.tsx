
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

  const programme = await db.orm.public.Programme
    .select(
      "id",
      "name",
      "shortName",
      "category",
      "description",
      "introduction",
      "objectives",
      "learningFeatures",
      "assessmentFeatures"
    )
    .where({ slug, isActive: true })
    .include("classLevels", (assignment) =>
      assignment.include("classLevel", (classLevel) =>
        classLevel.select("id", "name", "sortOrder")
      )
    )
    .include("examBodies", (assignment) =>
      assignment.include("examBody", (examBody) =>
        examBody.select("id", "name")
      )
    )
    .first();

  if (!programme) {
    notFound();
  }

  // Remove missing class-level relations before accessing their properties.
  const assignedClassLevels = programme.classLevels
    .flatMap((assignment) =>
      assignment.classLevel ? [assignment.classLevel] : []
    )
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((level) => ({
      id: level.id,
      name: level.name,
      practiceUrl: `/practice/quiz?classLevel=${encodeURIComponent(level.id)}`,
    }));

  // Remove missing exam-body relations and retain only valid names.
  const assignedExamBodies = programme.examBodies
    .flatMap((assignment) =>
      assignment.examBody?.name
        ? [assignment.examBody.name]
        : []
    );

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
          assignedClassLevels.map((level) => level.name).join(", ") ||
          "Mathematics Programme",
        classLevels: assignedClassLevels,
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
