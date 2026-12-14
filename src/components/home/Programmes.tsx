
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  GraduationCap,
} from "lucide-react";
import { programmes } from "@/lib/programmes";

export default function Programmes() {
  return (
    <section id="programmes" className="scroll-mt-24 bg-white py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#bd8a31]">
            Our Programmes
          </p>

          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">
            The right preparation for every stage
          </h2>

          <p className="mt-5 leading-7 text-slate-600">
            Focused mathematics coaching designed around the needs of
            learners at different stages of their academic journey.
          </p>
        </div>

        <div className="mt-14 grid gap-6 lg:grid-cols-3">
          {programmes.map((programme) => {
            const featured = programme.slug === "jss3";

            return (
              <article
                key={programme.slug}
                className={`relative flex flex-col rounded-2xl border p-7 transition duration-300 hover:-translate-y-1 hover:shadow-xl ${
                  featured
                    ? "border-navy bg-navy text-white shadow-xl shadow-navy/10"
                    : "border-slate-200 bg-white text-ink hover:border-[#d9bd85]"
                }`}
              >
                {featured && (
                  <span className="absolute -top-3 left-7 rounded-full bg-gold px-4 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-navy-dark">
                    Featured Programme
                  </span>
                )}

                <div
                  className={`mb-6 flex h-12 w-12 items-center justify-center rounded-xl ${
                    featured
                      ? "bg-white/10 text-[#edc875]"
                      : "bg-[#f8f1e4] text-navy"
                  }`}
                >
                  <GraduationCap size={25} />
                </div>

                <p
                  className={`text-[10px] font-extrabold tracking-[0.18em] ${
                    featured ? "text-[#edc875]" : "text-[#b78127]"
                  }`}
                >
                  {programme.category}
                </p>

                <h3 className="mt-2 text-2xl font-extrabold">
                  {programme.shortName}
                </h3>

                <p
                  className={`mt-1 text-sm font-semibold ${
                    featured ? "text-slate-300" : "text-slate-500"
                  }`}
                >
                  {programme.classLevel}
                </p>

                <p
                  className={`mt-5 min-h-[76px] text-sm leading-7 ${
                    featured ? "text-slate-300" : "text-slate-600"
                  }`}
                >
                  {programme.description}
                </p>

                <div
                  className={`my-6 h-px ${
                    featured ? "bg-white/15" : "bg-slate-100"
                  }`}
                />

                <ul className="flex-1 space-y-4">
                  {programme.learningFeatures.slice(0, 3).map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-3 text-sm"
                    >
                      <CheckCircle2
                        size={17}
                        className={`mt-0.5 shrink-0 ${
                          featured ? "text-[#edc875]" : "text-gold"
                        }`}
                      />

                      <span
                        className={
                          featured ? "text-slate-200" : "text-slate-600"
                        }
                      >
                        {feature}
                      </span>
                    </li>
                  ))}
                </ul>

                <Link
                  href={`/programmes/${programme.slug}`}
                  className={`mt-8 inline-flex items-center justify-between rounded-lg px-5 py-3.5 text-sm font-bold transition ${
                    featured
                      ? "bg-gold text-navy-dark hover:bg-[#e9bd62]"
                      : "bg-navy text-white hover:bg-navy-dark"
                  }`}
                >
                  Explore Programme <ArrowRight size={17} />
                </Link>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
