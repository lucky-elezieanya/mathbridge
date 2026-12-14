
import Link from "next/link";
import { ArrowRight, BookOpen, Calculator, Target } from "lucide-react";

const steps = [
  {
    number: "01",
    title: "Understand",
    description:
      "We break down mathematical ideas into clear, manageable explanations so learners understand the principles behind every solution.",
    icon: BookOpen,
  },
  {
    number: "02",
    title: "Practise",
    description:
      "Learners work through carefully selected examples and questions, moving from basic understanding to more challenging problems.",
    icon: Calculator,
  },
  {
    number: "03",
    title: "Improve",
    description:
      "Regular assessments help identify learning gaps, reinforce strengths and guide each learner's next steps.",
    icon: Target,
  },
];

export default function TeachingApproach() {
  return (
    <section id="about" className="scroll-mt-24 bg-[#f6f8fc] py-20 sm:py-24">
      <div className="mx-auto grid max-w-7xl gap-14 px-5 sm:px-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:px-10">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#bd8a31]">
            How We Teach
          </p>

          <h2 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-navy sm:text-4xl">
            We teach for understanding, not just memorisation.
          </h2>

          <p className="mt-6 leading-8 text-slate-600">
            Mathematics becomes easier when learners understand why a method
            works. Our lessons combine clear explanations, guided practice
            and regular assessment to help learners make steady progress.
          </p>

          <Link
            href="#contact"
            className="mt-8 inline-flex items-center gap-2 font-bold text-navy transition hover:text-[#b78127]"
          >
            Talk to us about your child <ArrowRight size={17} />
          </Link>
        </div>

        <div className="space-y-4">
          {steps.map((step) => {
            const Icon = step.icon;

            return (
              <div
                key={step.number}
                className="flex gap-5 rounded-2xl border border-slate-200 bg-white p-6 sm:p-7"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#f8f1e4] text-navy">
                  <Icon size={23} />
                </div>

                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-extrabold tracking-widest text-[#bd8a31]">
                      {step.number}
                    </span>
                    <h3 className="text-lg font-extrabold text-navy">
                      {step.title}
                    </h3>
                  </div>

                  <p className="mt-2 text-sm leading-7 text-slate-600">
                    {step.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
