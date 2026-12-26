import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Target,
} from "lucide-react";
import { db } from "@/prisma/db";

function truncateWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) {
    return words.join(" ");
  }
  return `${words.slice(0, maxWords).join(" ")}…`;
}

function ProgrammesSkeleton() {
  return (
    <section
      id="programmes"
      className="scroll-mt-24 bg-slate-50 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-2xl text-center">
          <div className="mx-auto h-4 w-32 animate-pulse rounded bg-slate-200" />
          <div className="mx-auto mt-5 h-10 max-w-md animate-pulse rounded bg-slate-200" />
          <div className="mx-auto mt-5 h-5 max-w-xl animate-pulse rounded bg-slate-200" />
        </div>

        <div className="mt-14 grid gap-7 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="overflow-hidden rounded-3xl border border-slate-200 bg-white"
            >
              <div className="h-36 animate-pulse bg-slate-200" />
              <div className="space-y-5 p-7">
                <div className="h-7 w-40 animate-pulse rounded bg-slate-200" />
                <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100" />
                <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
                <div className="h-12 animate-pulse rounded-lg bg-slate-200" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

async function ProgrammesContent() {
  await connection();

  const [programmes, programmeClassLevels, classLevels] =
    await Promise.all([
      db.orm.public.Programme
        .select(
          "id",
          "shortName",
          "slug",
          "category",
          "description",
          "introduction",
          "objectives",
          "learningFeatures",
          "assessmentFeatures",
          "createdAt"
        )
        .where({ isActive: true })
        .orderBy((programme) => programme.createdAt.desc())
        .all(),

      db.orm.public.ProgrammeClassLevel
        .select("programmeId", "classLevelId")
        .all(),

      db.orm.public.ClassLevel
        .select("id", "name", "code", "sortOrder")
        .orderBy((classLevel) => classLevel.sortOrder.asc())
        .all(),
    ]);

  const programmeData = programmes.map((programme) => ({
    ...programme,
    objectives: programme.objectives ?? [],
    learningFeatures: programme.learningFeatures ?? [],
    assessmentFeatures: programme.assessmentFeatures ?? [],
    classLevels: programmeClassLevels
      .filter((item) => item.programmeId === programme.id)
      .map((item) =>
        classLevels.find((level) => level.id === item.classLevelId) ?? null
      )
      .filter((item) => item !== null),
  }));

  return (
    <section
      id="programmes"
      className="scroll-mt-24 bg-slate-50 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#e9d9b9] bg-[#fbf6ec] px-4 py-2 text-xs font-extrabold uppercase tracking-[0.18em] text-[#a87522]">
            <GraduationCap size={15} />
            Learn with confidence
          </span>

          <h2 className="mt-6 text-3xl font-extrabold tracking-tight text-navy sm:text-4xl lg:text-5xl">
            The right preparation for every stage
          </h2>

          <p className="mx-auto mt-5 max-w-xl text-base leading-8 text-slate-600">
            Explore structured mathematics programmes designed to help
            learners build understanding, develop problem-solving skills
            and prepare confidently for important examinations.
          </p>
        </div>

        {programmeData.length > 0 ? (
          <div className="mt-14 grid items-stretch gap-7 lg:grid-cols-3">
            {programmeData.map((programme) => {
              const featured = programme.slug === "jss3";

              const classLevelNames = programme.classLevels
                .map((level) => level.name)
                .join(", ");

              const rawIntroduction =
                programme.introduction?.trim() ||
                programme.description?.trim() ||
                "A structured mathematics programme designed to strengthen understanding and develop confidence.";

              const introduction = truncateWords(rawIntroduction, 200);

              const highlights = [
                ...programme.learningFeatures,
                ...programme.assessmentFeatures,
              ].filter((item) => item.trim().length > 0).slice(0, 4);

              const objective = programme.objectives.find(
                (item) => item.trim().length > 0
              );

              return (
                <article
                  key={programme.id}
                  className={`group relative flex flex-col overflow-hidden rounded-3xl border bg-white shadow-sm transition duration-300 hover:-translate-y-2 hover:shadow-xl ${
                    featured
                      ? "border-navy ring-2 ring-navy/10"
                      : "border-slate-200 hover:border-[#d9bd85]"
                  }`}
                >
                  {/* Card header */}
                  <div
                    className={`relative overflow-hidden px-7 pb-8 pt-8 ${
                      featured
                        ? "bg-navy text-white"
                        : "bg-white text-navy"
                    }`}
                  >
                    <div
                      className={`absolute -right-10 -top-16 h-48 w-48 rounded-full ${
                        featured ? "bg-white/5" : "bg-[#f8f1e4]"
                      }`}
                    />

                    <div className="relative z-10 flex items-start justify-between gap-4">
                      <div
                        className={`flex h-14 w-14 items-center justify-center rounded-2xl ${
                          featured
                            ? "bg-white/10 text-[#edc875]"
                            : "bg-[#f8f1e4] text-navy"
                        }`}
                      >
                        <GraduationCap size={29} />
                      </div>

                      {featured && (
                        <span className="rounded-full bg-gold px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-navy-dark">
                          Featured
                        </span>
                      )}
                    </div>

                    <p
                      className={`relative z-10 mt-7 text-[10px] font-extrabold uppercase tracking-[0.2em] ${
                        featured ? "text-[#edc875]" : "text-[#b78127]"
                      }`}
                    >
                      {programme.category}
                    </p>

                    <h3 className="relative z-10 mt-2 text-2xl font-extrabold sm:text-3xl">
                      {programme.shortName}
                    </h3>

                    <div
                      className={`relative z-10 mt-4 flex items-center gap-2 text-sm font-medium ${
                        featured ? "text-slate-300" : "text-slate-500"
                      }`}
                    >
                      <GraduationCap size={16} />
                      <span>
                        {classLevelNames || "Mathematics Programme"}
                      </span>
                    </div>
                  </div>

                  {/* Card content */}
                  <div className="flex flex-1 flex-col p-7">
                    <div className="rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3.5">
                      <p className="text-sm leading-7 text-slate-600 line-clamp-6">
                        {introduction}
                      </p>
                    </div>

                    {objective && (
                      <div className="mt-6 rounded-2xl border border-[#eee3d0] bg-[#fcfaf6] p-4">
                        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#a87522]">
                          <Target size={16} />
                          Learning goal
                        </div>

                        <p className="mt-2 text-sm leading-6 text-slate-700">
                          {objective}
                        </p>
                      </div>
                    )}

                    <div className="mt-7">
                      <div className="flex items-center justify-between gap-3">
                        <h4 className="text-xs font-extrabold uppercase tracking-[0.15em] text-navy">
                          Programme highlights
                        </h4>

                        <span className="h-px flex-1 bg-slate-100" />
                      </div>

                      {highlights.length > 0 ? (
                        <ul className="mt-5 space-y-4">
                          {highlights.map((feature, index) => (
                            <li
                              key={`${programme.id}-highlight-${index}`}
                              className="flex items-start gap-3 text-sm leading-6 text-slate-600"
                            >
                              <CheckCircle2
                                size={18}
                                className="mt-0.5 shrink-0 text-[#b78127]"
                              />
                              <span>{feature}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-4 text-sm leading-6 text-slate-500">
                          Explore this programme to discover its learning
                          structure and preparation approach.
                        </p>
                      )}
                    </div>

                    {programme.assessmentFeatures.length > 0 && (
                      <div className="mt-7 flex items-start gap-3 rounded-xl bg-slate-50 p-4">
                        <ClipboardCheck
                          size={19}
                          className="mt-0.5 shrink-0 text-navy"
                        />

                        <div>
                          <p className="text-xs font-bold text-navy">
                            Assessment and practice
                          </p>
                          <p className="mt-1 text-xs leading-5 text-slate-500">
                            {programme.assessmentFeatures.length} assessment
                            {programme.assessmentFeatures.length === 1
                              ? " feature"
                              : " features"}{" "}
                            included in this programme.
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="mt-auto pt-8">
                      <Link
                        href={`/programmes/${programme.slug}`}
                        className={`group/link inline-flex w-full items-center justify-between rounded-xl px-5 py-4 text-sm font-bold transition ${
                          featured
                            ? "bg-navy text-white hover:bg-navy-dark"
                            : "bg-[#f5f2eb] text-navy hover:bg-navy hover:text-white"
                        }`}
                      >
                        <span>Explore Programme</span>
                        <ArrowRight
                          size={18}
                          className="transition-transform group-hover/link:translate-x-1"
                        />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="mt-14 rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#f8f1e4] text-navy">
              <GraduationCap size={34} />
            </div>

            <h3 className="mt-5 text-xl font-extrabold text-navy">
              Our programmes are coming soon
            </h3>

            <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-slate-500">
              We are preparing structured mathematics learning
              opportunities. Please check back soon.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

export default function Programmes() {
  return (
    <Suspense fallback={<ProgrammesSkeleton />}>
      <ProgrammesContent />
    </Suspense>
  );
}