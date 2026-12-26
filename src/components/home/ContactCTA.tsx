
import Link from "next/link";
import { ArrowRight, GraduationCap } from "lucide-react";

export default function ContactCTA() {
  return (
    <section id="contact" className="scroll-mt-24 bg-white py-20 sm:py-24">
      <div className="mx-auto max-w-5xl px-5 text-center sm:px-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f8f1e4] text-navy">
          <GraduationCap size={29} />
        </div>

        <p className="mt-6 text-xs font-extrabold uppercase tracking-[0.22em] text-[#bd8a31]">
          Take the Next Step
        </p>

        <h2 className="mx-auto mt-4 max-w-3xl text-3xl font-extrabold leading-tight tracking-tight text-navy sm:text-5xl">
          Give your child the confidence to excel in mathematics.
        </h2>

        <p className="mx-auto mt-6 max-w-2xl leading-8 text-slate-600">
          Tell us your child&apos;s class and examination goal. We&apos;ll
          help you identify the right MathBridge programme.
        </p>

        <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
          <a
            href="https://wa.me/message/7ONXXIDW2XPPN1"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-navy px-7 py-4 text-sm font-bold text-white transition hover:bg-navy-dark"
          target="_blank"
          >
            Contact MathBridge <ArrowRight size={17} />
          </a>

          <Link
            href="programmes"
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-7 py-4 text-sm font-bold text-navy transition hover:border-gold"
          >
            View Programmes
          </Link>
        </div>

        <p className="mt-5 text-xs text-slate-400">
          Online mathematics coaching for learners across Nigeria.
        </p>
      </div>
    </section>
  );
}
