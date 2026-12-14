
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  GraduationCap,
  Target,
  Trophy,
} from "lucide-react";

export default function Hero() {
  return (
    <section
      id="home"
      className="relative isolate overflow-hidden bg-[#f6f8fc]"
    >
      <div className="pointer-events-none absolute -right-32 -top-40 h-[520px] w-[520px] rounded-full border border-[#e6d7b9]/50" />
      <div className="pointer-events-none absolute -right-16 -top-24 h-[390px] w-[390px] rounded-full border border-[#e6d7b9]/60" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-[1.05fr_0.95fr] lg:px-10 lg:py-28">
        <div className="max-w-2xl">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#e8d9b9] bg-white px-4 py-2 text-xs font-bold tracking-wide text-navy">
            <span className="h-2 w-2 rounded-full bg-gold" />
            BUILDING CONFIDENT MATHEMATICS LEARNERS
          </div>

          <h1 className="text-[42px] font-extrabold leading-[1.12] tracking-[-0.04em] text-navy sm:text-5xl lg:text-[62px]">
            Mathematics made clearer.
            <span className="mt-2 block text-[#c28b2c]">
              Confidence made stronger.
            </span>
          </h1>

          <p className="mt-7 max-w-xl text-base leading-8 text-slate-600 sm:text-lg">
            Helping learners understand mathematics, strengthen their
            problem-solving skills and prepare confidently for important
            examinations.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link
              href="#programmes"
              className="inline-flex min-h-13 items-center justify-center gap-2 rounded-lg bg-navy px-7 py-4 text-sm font-bold text-white shadow-lg shadow-navy/10 transition hover:-translate-y-0.5 hover:bg-navy-dark"
            >
              Explore Our Programmes <ArrowRight size={17} />
            </Link>

            <Link
              href="#practice"
              className="inline-flex min-h-13 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-7 py-4 text-sm font-bold text-navy transition hover:border-gold hover:bg-[#fffdf8]"
            >
              <BookOpen size={18} /> Explore Practice Centre
            </Link>
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-slate-200 pt-7">
            {[
              "Structured lessons",
              "Regular assessments",
              "Exam preparation",
            ].map((item) => (
              <div
                key={item}
                className="flex items-center gap-2 text-sm font-medium text-slate-600"
              >
                <CheckCircle2 size={17} className="text-[#bd8a31]" />
                {item}
              </div>
            ))}
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[510px]">
          <div className="absolute -left-5 top-12 h-24 w-24 rounded-full bg-[#f3e8d2] blur-2xl" />
          <div className="absolute -right-8 bottom-5 h-32 w-32 rounded-full bg-[#dce7f4] blur-2xl" />

          <div className="relative rounded-[30px] border border-white bg-white p-4 shadow-[0_30px_90px_-35px_rgba(16,38,74,0.28)] sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold">
                  The MathBridge approach
                </p>
                <h2 className="mt-1 text-lg font-extrabold text-navy">
                  Learn. Practise. Excel.
                </h2>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#f8f1e4] text-navy">
                <Calculator size={23} />
              </div>
            </div>

            <div className="my-6 rounded-2xl bg-navy p-6 text-white sm:p-7">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#e8c77f]">
                A little mathematics
              </p>
              <p className="mt-5 text-4xl font-bold tracking-tight sm:text-5xl">
                3x + 5 = 20
              </p>
              <div className="mt-5 flex items-center gap-3 text-sm text-slate-300">
                <span className="h-px flex-1 bg-white/20" />
                <span>Let&apos;s solve it together</span>
                <span className="h-px flex-1 bg-white/20" />
              </div>
              <div className="mt-5 grid grid-cols-3 gap-2 text-center text-sm">
                <div className="rounded-lg bg-white/10 p-3">
                  <span className="block text-xs text-slate-300">Step 1</span>
                  <span className="mt-1 block font-bold">3x = 15</span>
                </div>
                <div className="rounded-lg bg-white/10 p-3">
                  <span className="block text-xs text-slate-300">Step 2</span>
                  <span className="mt-1 block font-bold">x = 5</span>
                </div>
                <div className="rounded-lg bg-[#d9a441] p-3 text-navy-dark">
                  <span className="block text-xs font-semibold">Answer</span>
                  <span className="mt-1 block font-extrabold">x = 5</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-100 p-4">
                <div className="flex items-center gap-2 text-gold">
                  <Target size={18} />
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Focus
                  </span>
                </div>
                <p className="mt-2 font-bold text-navy">Real understanding</p>
              </div>
              <div className="rounded-xl border border-slate-100 p-4">
                <div className="flex items-center gap-2 text-gold">
                  <Trophy size={18} />
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Goal
                  </span>
                </div>
                <p className="mt-2 font-bold text-navy">Exam confidence</p>
              </div>
            </div>
          </div>

          <div className="absolute -bottom-6 -left-5 hidden items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-xl sm:flex">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f8f1e4] text-[#b78127]">
              <GraduationCap size={22} />
            </div>
            <div>
              <p className="text-xs font-bold text-navy">
                Learn with confidence
              </p>
              <p className="text-[11px] text-slate-500">
                Excel with excellence.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
