
"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";

const faqs = [
  {
    question: "Are the lessons conducted online?",
    answer:
      "Yes. MathBridge Academy delivers live online mathematics lessons, allowing learners to participate from home.",
  },
  {
    question: "Which learners can enrol?",
    answer:
      "Our initial programmes are designed for Basic 5 and Basic 6 learners preparing for Common Entrance, JSS3 learners preparing for BECE, and SS3 learners preparing for WAEC and NECO.",
  },
  {
    question: "How do you monitor learners' progress?",
    answer:
      "We use class exercises, weekly assessments, corrections and exam-style practice to identify areas that need more attention.",
  },
  {
    question: "Can my child practise mathematics outside class?",
    answer:
      "Yes. The MathBridge Practice Centre is being developed to provide topic-based exercises, timed practice and examination-style questions.",
  },
];

export default function ParentFAQs() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <section className="bg-[#f6f8fc] py-20 sm:py-24">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[0.75fr_1.25fr] lg:px-10">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#bd8a31]">
            Parent Information
          </p>

          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">
            Questions parents often ask.
          </h2>

          <p className="mt-5 leading-8 text-slate-600">
            Choosing the right mathematics support for your child matters.
            Here are answers to some common questions about learning with
            MathBridge Academy.
          </p>

          <Link
            href="#contact"
            className="mt-7 inline-flex items-center gap-2 font-bold text-navy hover:text-[#b78127]"
          >
            Ask us a question <ArrowRight size={17} />
          </Link>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, index) => (
            <div
              key={faq.question}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white"
            >
              <button
                type="button"
                onClick={() =>
                  setOpenFaq(openFaq === index ? null : index)
                }
                aria-expanded={openFaq === index}
                className="flex w-full items-center justify-between gap-5 px-5 py-5 text-left sm:px-6"
              >
                <span className="font-bold text-navy">{faq.question}</span>

                <ChevronDown
                  size={19}
                  className={`shrink-0 text-[#bd8a31] transition-transform ${
                    openFaq === index ? "rotate-180" : ""
                  }`}
                />
              </button>

              {openFaq === index && (
                <div className="border-t border-slate-100 px-5 pb-5 pt-4 text-sm leading-7 text-slate-600 sm:px-6">
                  {faq.answer}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
