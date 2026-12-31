"use client"
import { ArrowDown, ArrowUp } from "lucide-react";

export default function FloatingNavigation() {
  return (
  <section className="z-9999">
              {/* Floating page navigation */}
      <div className="fixed bottom-6 right-5 z-50 flex flex-col gap-2 sm:right-7">
            <button
              type="button"
              onClick={() =>
                window.scrollTo({
                  top: 0,
                  behavior: "smooth",
                })
              }
              title="Back to top"
              aria-label="Scroll to top"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-lg transition hover:-translate-y-1 hover:bg-blue-50 hover:text-blue-700"
            >
              <ArrowUp size={19} />
            </button>
    
            <button
              type="button"
              onClick={() =>
                window.scrollTo({
                  top: document.documentElement.scrollHeight,
                  behavior: "smooth",
                })
              }
              title="Go to bottom"
              aria-label="Scroll to bottom"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-lg transition hover:translate-y-1 hover:bg-blue-50 hover:text-blue-700"
            >
              <ArrowDown size={19} />
            </button>
          </div>
  </section>
  )
}
