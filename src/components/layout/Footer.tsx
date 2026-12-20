import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { connection } from "next/server";
import { Suspense } from "react";

async function Copyright() {
  await connection();
  const currentYear = new Date().getFullYear();

  return (
    <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
      <p>© {currentYear} MathBridge Academy. All rights reserved.</p>
      <p>Learn with Confidence. Excel with Excellence.</p>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="bg-[#0a1932] text-white">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-10">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_0.8fr_0.8fr]">
          <div>
            <Link href="/" className="inline-flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-[#edc875]">
                <GraduationCap size={26} />
              </div>
              <div>
                <p className="text-lg font-extrabold">MathBridge</p>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#edc875]">
                  Academy
                </p>
              </div>
            </Link>
            <p className="mt-5 max-w-sm text-sm leading-7 text-slate-400">
              Learn with Confidence. Excel with Excellence. Helping learners
              build strong mathematical understanding and examination
              confidence.
            </p>
          </div>

          <div>
            <h3 className="font-bold text-white">Explore</h3>
            <ul className="mt-5 space-y-3 text-sm text-slate-400">
              <li><a href="#programmes" className="hover:text-white">Our Programmes</a></li>
              <li><a href="#practice" className="hover:text-white">Practice Centre</a></li>
              <li><a href="#about" className="hover:text-white">Our Approach</a></li>
              <li><a href="#contact" className="hover:text-white">Contact Us</a></li>
            </ul>
          </div>

          <div>
            <h3 className="font-bold text-white">Programmes</h3>
            <ul className="mt-5 space-y-3 text-sm text-slate-400">
              <li><a href="#programmes" className="hover:text-white">Common Entrance</a></li>
              <li><a href="#programmes" className="hover:text-white">Junior WAEC</a></li>
              <li><a href="#programmes" className="hover:text-white">SS3 WAEC &amp; NECO</a></li>
            </ul>
          </div>
        </div>

        <Suspense
          fallback={
            <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
              <p>© MathBridge Academy. All rights reserved.</p>
              <p>Learn with Confidence. Excel with Excellence.</p>
            </div>
          }
        >
          <Copyright />
        </Suspense>
      </div>
    </footer>
  );
}