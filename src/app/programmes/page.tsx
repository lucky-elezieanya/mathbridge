
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, GraduationCap } from "lucide-react";
import { programmes } from "@/lib/programmes";
import SectionHeading from "@/components/ui/SectionHeading";

export const metadata: Metadata = {
  title: "Our Mathematics Programmes",
  description:
    "Explore Common Entrance, Junior WAEC and SS3 mathematics programmes at MathBridge Academy.",
};

export default function ProgrammesPage() {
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

          <div className="mt-14 grid gap-6 lg:grid-cols-3">
            {programmes.map((programme) => (
              <article
                key={programme.slug}
                className="rounded-2xl border border-slate-200 bg-white p-7 transition hover:-translate-y-1 hover:shadow-xl"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#f8f1e4] text-navy">
                  <GraduationCap size={25} />
                </div>

                <p className="mt-6 text-xs font-extrabold uppercase tracking-widest text-[#bd8a31]">
                  {programme.category}
                </p>

                <h2 className="mt-2 text-2xl font-extrabold text-navy">
                  {programme.shortName}
                </h2>

                <p className="mt-2 text-sm font-semibold text-slate-500">
                  {programme.classLevel}
                </p>

                <p className="mt-5 min-h-20 text-sm leading-7 text-slate-600">
                  {programme.description}
                </p>

                <Link
                  href={`/programmes/${programme.slug}`}
                  className="mt-7 inline-flex items-center gap-2 font-bold text-navy hover:text-[#b78127]"
                >
                  View Programme <ArrowRight size={17} />
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
