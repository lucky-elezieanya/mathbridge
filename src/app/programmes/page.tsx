import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, GraduationCap } from "lucide-react";
import { db } from "@/prisma/db";
import SectionHeading from "@/components/ui/SectionHeading";
import { connection } from "next/server";

export const metadata: Metadata = {
  title: "Our Mathematics Programmes",
  description:
    "Explore mathematics programmes at MathBridge Academy and find the right preparation for your child's class and examination goals.",
};

function ProgrammesSkeleton() {
  return (
    <main>
      <section className="bg-[#f6f8fc] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-2xl text-center">
            <div className="mx-auto h-4 w-36 animate-pulse rounded bg-slate-200" />
            <div className="mx-auto mt-5 h-10 max-w-md animate-pulse rounded bg-slate-200" />
            <div className="mx-auto mt-5 h-5 max-w-xl animate-pulse rounded bg-slate-100" />
          </div>

          <div className="mt-14 flex flex-wrap justify-center gap-6">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="rounded-2xl border border-slate-200 bg-white p-7"
              >
                <div className="h-12 w-12 animate-pulse rounded-xl bg-slate-100" />
                <div className="mt-7 h-3 w-28 animate-pulse rounded bg-slate-100" />
                <div className="mt-3 h-7 w-40 animate-pulse rounded bg-slate-200" />
                <div className="mt-3 h-4 w-32 animate-pulse rounded bg-slate-100" />
                <div className="mt-7 space-y-3">
                  <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                  <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100" />
                  <div className="h-4 w-4/6 animate-pulse rounded bg-slate-100" />
                </div>
                <div className="mt-8 h-5 w-32 animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

async function ProgrammesContent() {
  await connection()
  const [programmes, programmeClassLevels, classLevels] =
    await Promise.all([
      db.orm.public.Programme
        .select(
          "id",
          "shortName",
          "slug",
          "category",
          "description",
          "createdAt"
        )
        .where({ isActive: true })
        .orderBy((programme) => programme.createdAt.desc())
        .all(),

      db.orm.public.ProgrammeClassLevel
        .select("programmeId", "classLevelId")
        .all(),

      db.orm.public.ClassLevel
        .select("id", "name", "sortOrder")
        .orderBy((classLevel) => classLevel.sortOrder.asc())
        .all(),
    ]);


  const programmeData = programmes.map((programme) => ({
    ...programme,
    classLevels: programmeClassLevels
      .filter((item) => item.programmeId === programme.id)
      .map((item) =>
        classLevels.find((level) => level.id === item.classLevelId) ?? null
      )
      .filter((item) => item !== null),
  }));

  return (
    <main>
      <section className="bg-[#f6f8fc] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <SectionHeading
            eyebrow="MathBridge Academy"
            title="Explore our programmes"
            description="Find the mathematics preparation programme that matches your child's current class and examination goals."
            align="center"
          />

          {programmeData.length > 0 ? (
            <div className="mt-14 grid gap-6 lg:grid-cols-3">
              {programmeData.map((programme) => {
                const classLevelNames = programme.classLevels
                  .map((level) => level.name)
                  .join(", ");

                return (
                  <article
                    key={programme.id}
                    className="flex w-full max-w-md flex-col rounded-2xl border border-slate-200 bg-white p-7 transition hover:-translate-y-1 hover:shadow-xl"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#f8f1e4] text-navy">
                      <GraduationCap size={25} />
                    </div>

                    <p className="mt-6 text-xl font-bold uppercase tracking-widest text-[#bd8a31]">
                      {programme.category}
                    </p>

                    <h2 className="mt-2 text-2xl font-extrabold text-navy">
                      {programme.shortName}
                    </h2>

                    <p className="mt-2 text-sm font-semibold text-slate-500">
                      {classLevelNames || "Mathematics Programme"}
                    </p>

                    <p className="mt-5 min-h-20 text-sm leading-7 text-slate-600">
                      {programme.description || ""}
                    </p>

                    <Link
                      href={`/programmes/${programme.slug}`}
                      className="mt-7 inline-flex items-center gap-2 font-bold text-navy hover:text-[#b78127]"
                    >
                      View Programme <ArrowRight size={17} />
                    </Link>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="mt-14 rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
              <GraduationCap
                size={36}
                className="mx-auto text-slate-400"
              />
              <h2 className="mt-4 text-xl font-extrabold text-navy">
                No programmes available yet
              </h2>
              <p className="mt-2 text-sm leading-7 text-slate-500">
                Our mathematics programmes will be published here soon.
                Please check back later.
              </p>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export default function ProgrammesPage() {
  return (
    <Suspense fallback={<ProgrammesSkeleton />}>
      <ProgrammesContent />
    </Suspense>
  );
}
