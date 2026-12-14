
import Link from "next/link";
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Clock3,
  ShieldCheck,
} from "lucide-react";

const options = ["40", "50", "60", "80"];

export default function PracticePreview() {
  return (
    <section id="practice" className="scroll-mt-24 bg-white py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="overflow-hidden rounded-[28px] bg-navy">
          <div className="grid lg:grid-cols-[1fr_0.85fr]">
            <div className="px-7 py-12 sm:px-12 sm:py-14 lg:px-14">
              <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#edc875]">
                Learn Beyond the Classroom
              </p>

              <h2 className="mt-4 max-w-xl text-3xl font-extrabold leading-tight text-white sm:text-4xl">
                Practise more. Understand better. Improve every day.
              </h2>

              <p className="mt-5 max-w-xl leading-8 text-slate-300">
                The MathBridge Practice Centre is designed to help learners
                strengthen their skills with topic-based exercises, timed
                practice and examination-style questions.
              </p>

              <div className="mt-8 flex flex-wrap gap-5 text-sm text-slate-200">
                <span className="flex items-center gap-2">
                  <CheckCircle2 size={17} className="text-[#edc875]" />
                  Topic practice
                </span>
                <span className="flex items-center gap-2">
                  <Clock3 size={17} className="text-[#edc875]" />
                  Timed quizzes
                </span>
                <span className="flex items-center gap-2">
                  <ShieldCheck size={17} className="text-[#edc875]" />
                  Instant results
                </span>
              </div>

              <Link
                href="/practice"
                className="mt-9 inline-flex items-center gap-2 rounded-lg bg-gold px-6 py-3.5 text-sm font-extrabold text-navy-dark transition hover:bg-[#edc875]"
              >
                Explore Practice Centre <ArrowRight size={17} />
              </Link>
            </div>

            <div className="relative flex min-h-[290px] items-center justify-center overflow-hidden bg-[#142f59] p-8">
              <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full border border-white/10" />
              <div className="absolute -bottom-24 -left-10 h-64 w-64 rounded-full border border-white/10" />

              <div className="relative w-full max-w-sm rotate-1 rounded-2xl bg-white p-6 shadow-2xl">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#bd8a31]">
                      Practice preview
                    </p>
                    <h3 className="mt-1 font-extrabold text-navy">
                      Test your understanding
                    </h3>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f8f1e4] text-navy">
                    <Calculator size={21} />
                  </div>
                </div>

                <div className="mt-6 rounded-xl bg-[#f6f8fc] p-4">
                  <p className="text-xs font-semibold text-slate-500">
                    QUESTION 01
                  </p>
                  <p className="mt-2 font-bold text-navy">
                    What is 25% of 240?
                  </p>

                  <div className="mt-4 space-y-2">
                    {options.map((option, index) => (
                      <div
                        key={option}
                        className={`rounded-lg border px-3 py-2.5 text-sm font-medium ${
                          index === 2
                            ? "border-gold bg-[#fbf5e9] text-navy"
                            : "border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        <span className="mr-3 text-xs text-slate-400">
                          {String.fromCharCode(65 + index)}.
                        </span>
                        {option}
                        {index === 2 && (
                          <CheckCircle2
                            size={16}
                            className="float-right text-[#bd8a31]"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <p className="mt-4 text-center text-xs font-semibold text-slate-400">
                  A sample of the learning experience
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
