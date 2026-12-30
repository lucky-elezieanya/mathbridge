
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Timer,
} from "lucide-react";
import { Suspense } from "react";
import { connection } from "next/server";

import { db } from "@/prisma/db";
import SectionHeading from "@/components/ui/SectionHeading";

const practiceModes = [
  {
    title: "Topic Practice",
    description:
      "Focus on a particular mathematics topic, strengthen understanding and learn from detailed corrections.",
    icon: BookOpen,
    features: [
      "Choose a topic",
      "Practise at your own pace",
      "Review answers and explanations",
    ],
  },
  {
    title: "Timed Practice",
    description:
      "Build confidence, speed and accuracy by answering questions against the clock.",
    icon: Timer,
    features: [
      "Set question targets",
      "Countdown timer",
      "Performance summary",
    ],
  },
  {
    title: "Full Practice Examination",
    description:
      "Experience structured examination-style practice designed to prepare you for your actual examinations.",
    icon: ClipboardCheck,
    features: [
      "Exam-style questions",
      "Fixed examination duration",
      "Automatic marking and results",
    ],
  },
];

export const metadata = {
  title: "Mathematics Practice Centre | MathBridge Academy",
  description:
    "Practise mathematics with topic exercises, timed tests and examination-style practice at MathBridge Academy.",
};

export default function PracticePage() {
  return (
    <>
      {/* Static content can render immediately. */}
      <main className="bg-white">
        {/* Hero */}
        <section className="relative overflow-hidden bg-navy py-20 text-white sm:py-24">
          <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-gold/10 blur-3xl" />
          <div className="absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-blue-400/10 blur-3xl" />

          <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
            <div className="max-w-3xl">
              <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#edc875]">
                MathBridge Practice Centre
              </p>

              <h1 className="mt-5 text-4xl font-extrabold leading-tight sm:text-5xl lg:text-6xl">
                Practise More.
                <span className="block text-[#edc875]">
                  Understand Better.
                </span>
                Achieve More.
              </h1>

              <p className="mt-6 max-w-2xl text-base leading-8 text-slate-300 sm:text-lg">
                Improve your mathematics skills through structured exercises,
                timed challenges and examination-style practice designed for
                your academic level.
              </p>

              <div className="mt-9 flex flex-wrap gap-3">
                <a
                  href="/practice#choose-class"
                  className="inline-flex items-center gap-2 rounded-lg bg-gold px-6 py-3.5 text-sm font-bold text-navy-dark transition hover:bg-[#e9bd62]"
                >
                  Start Practising <ArrowRight size={17} />
                </a>

                <Link
                  href="/programmes"
                  className="inline-flex items-center rounded-lg border border-white/25 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-white/10"
                >
                  Explore Our Programmes
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Practice modes */}
        <section className="py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
            <SectionHeading
              eyebrow="How You Can Practise"
              title="Choose your practice style"
              description="Whether you are learning a new topic or preparing for an examination, there is a practice approach to support your progress."
              align="center"
            />

            <div className="mt-14 grid gap-6 md:grid-cols-3">
              {practiceModes.map((mode, index) => {
                const Icon = mode.icon;

                return (
                  <article
                    key={mode.title}
                    className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition hover:-translate-y-1 hover:border-[#d9bd85] hover:shadow-lg"
                  >
                    <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#f8f1e4] text-navy">
                      <Icon size={27} />
                    </div>

                    <p className="mt-7 text-xs font-extrabold uppercase tracking-wider text-[#b78127]">
                      Practice Mode 0{index + 1}
                    </p>

                    <h2 className="mt-2 text-xl font-extrabold text-navy">
                      {mode.title}
                    </h2>

                    <p className="mt-4 min-h-20 text-sm leading-7 text-slate-600">
                      {mode.description}
                    </p>

                    <ul className="mt-6 space-y-3">
                      {mode.features.map((feature) => (
                        <li
                          key={feature}
                          className="flex items-start gap-2.5 text-sm text-slate-600"
                        >
                          <CheckCircle2
                            size={17}
                            className="mt-0.5 shrink-0 text-[#b78127]"
                          />
                          {feature}
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Class selection: dynamic database content */}
        <Suspense fallback={<ClassSelectionSkeleton />}>
          <PracticeClassSelection />
        </Suspense>

        {/* Closing CTA */}
        <section className="bg-navy py-16 text-center text-white">
          <div className="mx-auto max-w-3xl px-5">
            <h2 className="text-3xl font-extrabold sm:text-4xl">
              Every great result begins with practice.
            </h2>

            <p className="mt-5 leading-7 text-slate-300">
              Build your understanding, work on your weak areas and approach
              your examinations with greater confidence.
            </p>

            <Link
              href="/programmes"
              className="mt-8 inline-flex items-center gap-2 rounded-lg bg-gold px-6 py-3.5 text-sm font-bold text-navy-dark transition hover:bg-[#e9bd62]"
            >
              Explore Learning Programmes <ArrowRight size={17} />
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}

/**
 * Fetches database-dependent practice content at request time.
 */
async function PracticeClassSelection() {
  await connection();

  const [classLevels, settings] = await Promise.all([
   db.orm.public.ClassLevel
  .select("id", "name", "sortOrder")
  .all(),
    db.orm.public.PlatformSettings.first(),
  ]);

  const sortedClassLevels = [...classLevels].sort(
    (a, b) => a.sortOrder - b.sortOrder,
  );

  const publicPracticeEnabled =
    settings?.publicPracticeEnabled ?? false;

  return (
    <section
      id="choose-class"
      className="scroll-mt-24 bg-slate-50 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <SectionHeading
          eyebrow="Free Mathematics Practice"
          title="Select your class to begin"
          description="Choose your current class to access mathematics practice questions suitable for your academic level."
          align="center"
        />

        {!publicPracticeEnabled ? (
          <div className="mx-auto mt-12 max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <h2 className="text-xl font-bold text-navy">
              Public practice is temporarily unavailable
            </h2>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              Please check back soon. We are working to make practice
              available again.
            </p>
          </div>
        ) : sortedClassLevels.length === 0 ? (
          <div className="mx-auto mt-12 max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-sm text-slate-600">
              No class levels are currently available.
            </p>
          </div>
        ) : (
          <div className="mt-14 flex flex-wrap justify-center gap-6">
            {sortedClassLevels.map((classLevel) => (
              <article
                key={classLevel.id}
                className="flex w-full max-w-md flex-col rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition hover:-translate-y-1 hover:border-[#d9bd85] hover:shadow-lg"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#f8f1e4] text-navy">
                  <GraduationCap size={45} />
                </div>

                <h2 className="mt-6 text-2xl font-extrabold text-navy">
                  {classLevel.name}
                </h2>

                <p className="mt-3 flex-1 text-sm leading-7 text-slate-600">
                Strengthen your mathematics skills with carefully selected practice
                questions designed for {classLevel.name}. Test your understanding of
                important topics, improve your problem-solving abilities, and build
                confidence as you work through questions at different difficulty
                levels. Practise at your own pace and track how well you understand
                the mathematics concepts covered in {classLevel.name}.
              </p>

                <Link
                  href={`/practice/quiz?classLevel=${encodeURIComponent(classLevel.id)}`}
                  className="mt-7 inline-flex items-center justify-between rounded-lg bg-navy px-5 py-3.5 text-sm font-bold text-white transition hover:bg-navy-dark"
                >
                  Start Practice <ArrowRight size={17} />
                </Link>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function ClassSelectionSkeleton() {
  return (
    <section
      id="choose-class"
      className="scroll-mt-24 bg-slate-50 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-2xl animate-pulse text-center">
          <div className="mx-auto h-3 w-40 rounded bg-slate-200" />
          <div className="mx-auto mt-5 h-9 w-72 max-w-full rounded bg-slate-200" />
          <div className="mx-auto mt-4 h-4 w-full max-w-xl rounded bg-slate-200" />
        </div>

        <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="animate-pulse rounded-2xl border border-slate-200 bg-white p-7"
            >
              <div className="h-12 w-12 rounded-xl bg-slate-200" />
              <div className="mt-6 h-7 w-3/4 rounded bg-slate-200" />
              <div className="mt-4 h-4 w-full rounded bg-slate-200" />
              <div className="mt-3 h-4 w-2/3 rounded bg-slate-200" />
              <div className="mt-7 h-11 w-full rounded-lg bg-slate-200" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
