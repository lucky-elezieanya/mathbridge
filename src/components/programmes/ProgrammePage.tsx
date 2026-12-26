
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Target,
} from "lucide-react";
import ButtonLink from "@/components/ui/ButtonLink";
import SectionHeading from "@/components/ui/SectionHeading";

export type ProgrammePageData = {
  name: string;
  shortName: string;
  category: string;
  description: string | null;
  introduction: string | null;
  objectives: readonly string[];
  learningFeatures: readonly string[];
  assessmentFeatures: readonly string[];
  classLevel: string;
  examination: string[];
  classLevels: {
    id: string;
    name: string;
    practiceUrl: string;
  }[];
};
type ProgrammePageProps = {
  programme: ProgrammePageData;
};

export default function ProgrammePage({
  programme,
}: ProgrammePageProps) {
  const objectives = programme.objectives.filter(
    (item) => item.trim().length > 0
  );

  const learningFeatures = programme.learningFeatures.filter(
    (item) => item.trim().length > 0
  );

  const assessmentFeatures = programme.assessmentFeatures.filter(
    (item) => item.trim().length > 0
  );

  const defaultObjectives = [
    "Develop a clear understanding of important mathematical concepts and principles.",
    "Apply appropriate mathematical methods to solve problems accurately.",
    "Improve logical reasoning, analytical thinking and problem-solving skills.",
    "Build confidence when answering examination questions independently.",
  ];

  const defaultLearningFeatures = [
    "Live online lessons with clear explanations of concepts and worked examples.",
    "Step-by-step demonstrations that help learners understand how to approach mathematical problems.",
    "Guided practice during lessons, with opportunities to ask questions and clarify difficult topics.",
    "Structured learning materials and exercises to reinforce understanding between lessons.",
  ];

  const defaultAssessmentFeatures = [
    "Regular exercises and topic-based assessments to check understanding.",
    "Timed examination-style practice to improve accuracy and time management.",
    "Review of incorrect answers to identify learning gaps and areas requiring improvement.",
    "Constructive feedback and guidance on how learners can improve their performance.",
  ];

  const displayedObjectives =
    objectives.length > 0 ? objectives : defaultObjectives;

  const displayedLearningFeatures =
    learningFeatures.length > 0
      ? learningFeatures
      : defaultLearningFeatures;

  const displayedAssessmentFeatures =
    assessmentFeatures.length > 0
      ? assessmentFeatures
      : defaultAssessmentFeatures;

  const description =
    programme.description?.trim() ||
    `Build mathematical understanding, strengthen problem-solving skills and prepare confidently for your ${programme.name} learning goals with MathBridge Academy.`;

  const introduction =
    programme.introduction?.trim() ||
    `The ${programme.name} programme provides structured mathematics instruction, guided practice and regular assessment to help learners develop the knowledge and confidence needed for academic success.`;

  return (
    <main>
      {/* Breadcrumb */}
      <div className="border-b border-slate-100 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-4 sm:px-8 lg:px-10">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-navy"
          >
            <ArrowLeft size={16} />
            Back to Home
          </Link>
        </div>
      </div>

      {/* Programme hero */}
      <section className="relative overflow-hidden bg-[#f6f8fc] py-20 sm:py-24">
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full border border-[#e6d7b9]/60" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-[1.2fr_0.8fr] lg:px-10">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#e8d9b9] bg-white px-4 py-2 text-xs font-bold uppercase tracking-wide text-navy">
              <span className="h-2 w-2 rounded-full bg-gold" />
              {programme.category}
            </div>

            <h1 className="mt-6 text-4xl font-extrabold leading-tight tracking-tight text-navy sm:text-5xl lg:text-6xl">
              {programme.name}
            </h1>

            <p className="mt-3 text-sm font-bold text-[#b78127]">
              {programme.classLevel}
            </p>

            <p className="mt-6 max-w-xl text-base leading-8 text-slate-600 sm:text-lg">
              {description}
            </p>

                        
            
<div className="mt-8 flex flex-wrap gap-3">
  <ButtonLink href="/#contact">
    Enquire About This Programme
  </ButtonLink>

  <ButtonLink
    href="/practice"
    variant="secondary"
    showArrow={false}
  >
    Explore Practice Centre
  </ButtonLink>
</div>

{programme.classLevels.length > 0 && (
  <div className="mt-8">
    <p className="mb-3 text-sm font-bold text-navy">
      Try a free practice quiz
    </p>

    <div className="flex flex-wrap gap-3">
      {programme.classLevels.map((level) => (
        <Link
          key={level.id}
          href={level.practiceUrl}
          className="inline-flex items-center gap-2 rounded-lg border border-[#d9bd85] bg-white px-5 py-3 text-sm font-bold text-navy transition hover:border-gold hover:bg-[#f8f1e4]"
        >
          Practice {level.name}
        </Link>
      ))}
    </div>
  </div>
)}


            {programme.classLevels.length > 0 && (
              <div className="mt-8">
                <p className="mb-3 text-sm font-bold text-navy">
                  Try a free practice quiz
                </p>

                <div className="flex flex-wrap gap-3">
                  {programme.classLevels.map((level) => (
                    <Link
                      key={level.id}
                      href={level.practiceUrl}
                      className="inline-flex items-center gap-2 rounded-lg border border-[#d9bd85] bg-white px-5 py-3 text-sm font-bold text-navy transition hover:border-gold hover:bg-[#f8f1e4]"
                    >
                      Practice {level.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}

          </div>

          <div className="rounded-3xl bg-navy p-7 text-white shadow-xl shadow-navy/10 sm:p-9">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-[#edc875]">
              <GraduationCap size={30} />
            </div>

            <p className="mt-7 text-xs font-bold uppercase tracking-[0.2em] text-[#edc875]">
              Programme Overview
            </p>

            <h2 className="mt-3 text-2xl font-extrabold">
              Prepare with purpose.
            </h2>

            <p className="mt-4 text-sm leading-7 text-slate-300">
              {introduction}
            </p>

            <div className="mt-7 border-t border-white/15 pt-6">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Examination focus
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                {programme.examination.length > 0 ? (
                  programme.examination.map((exam) => (
                    <span
                      key={exam}
                      className="rounded-full bg-white/10 px-3 py-2 text-xs font-semibold text-white"
                    >
                      {exam}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-slate-300">
                    Mathematics examination preparation
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Programme objectives */}
      <section className="bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <SectionHeading
            eyebrow="Learning Objectives"
            title="What learners will develop"
            description="Our goal is to help learners build understanding, improve their mathematical skills and approach examination questions with confidence."
          />

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {displayedObjectives.map((objective, index) => (
              <div
                key={`${index}-${objective}`}
                className="rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-[#d9bd85] hover:shadow-lg"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#f8f1e4] text-navy">
                  <Target size={22} />
                </div>

                <p className="mt-5 text-xs font-extrabold tracking-widest text-[#bd8a31]">
                  OBJECTIVE {String(index + 1).padStart(2, "0")}
                </p>

                <p className="mt-3 text-sm leading-7 text-slate-600">
                  {objective}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Learning approach */}
      <section className="bg-[#f6f8fc] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <SectionHeading
            eyebrow="The Learning Experience"
            title="How we support learning"
            description="Every MathBridge programme combines structured instruction, guided practice and continuous assessment to support measurable learning progress."
          />

          <div className="mt-12 grid gap-8 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-9">
              <div className="flex items-center gap-3">
                <BookOpen className="text-[#bd8a31]" size={25} />

                <h3 className="text-xl font-extrabold text-navy">
                  Teaching and practice
                </h3>
              </div>

              <ul className="mt-7 space-y-5">
                {displayedLearningFeatures.map((feature, index) => (
                  <li
                    key={`${index}-${feature}`}
                    className="flex gap-3 text-sm leading-7 text-slate-600"
                  >
                    <CheckCircle2
                      className="mt-1 shrink-0 text-gold"
                      size={18}
                    />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-9">
              <div className="flex items-center gap-3">
                <ClipboardCheck className="text-[#bd8a31]" size={25} />

                <h3 className="text-xl font-extrabold text-navy">
                  Assessment and feedback
                </h3>
              </div>

              <ul className="mt-7 space-y-5">
                {displayedAssessmentFeatures.map((feature, index) => (
                  <li
                    key={`${index}-${feature}`}
                    className="flex gap-3 text-sm leading-7 text-slate-600"
                  >
                    <CheckCircle2
                      className="mt-1 shrink-0 text-gold"
                      size={18}
                    />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Enrolment CTA */}
      <section className="bg-white px-5 py-20 sm:px-8 sm:py-24">
        <div className="mx-auto max-w-4xl rounded-3xl bg-navy px-7 py-12 text-center sm:px-12">
          <GraduationCap className="mx-auto text-[#edc875]" size={38} />

          <h2 className="mt-6 text-3xl font-extrabold text-white sm:text-4xl">
            Ready to take the next step?
          </h2>

          <p className="mx-auto mt-5 max-w-2xl leading-8 text-slate-300">
            Contact MathBridge Academy to discuss your child&apos;s class,
            examination goals and the programme that is right for them.
          </p>

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <ButtonLink href="/#contact" variant="gold">
              Enquire Now
            </ButtonLink>

            <ButtonLink
              href="/programmes"
              variant="secondary"
              showArrow={false}
            >
              Explore All Programmes
            </ButtonLink>
          </div>
        </div>
      </section>
    </main>
  );
}
