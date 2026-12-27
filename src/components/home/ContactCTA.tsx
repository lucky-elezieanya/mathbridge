"use client";

import { useState, type FormEvent, useEffect } from "react";
import Link from "next/link";
import { ArrowRight, GraduationCap, Loader2 } from "lucide-react";

type ClassLevelOption = {
  id: string;
  name: string;
  sortOrder: number;
};

export default function ContactCTA() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
const [classLevels, setClassLevels] = useState<ClassLevelOption[]>([]);
const [isLoadingClassLevels, setIsLoadingClassLevels] = useState(true);
const [classLevelsError, setClassLevelsError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    const formData = new FormData(form);

    setIsSubmitting(true);
    setSuccessMessage("");
    setErrorMessage("");

    const payload = {
      parentName: String(formData.get("parentName") ?? ""),
      email: String(formData.get("email") ?? ""),
      phone: String(formData.get("phone") ?? ""),
      learnerClass: String(formData.get("learnerClass") ?? ""),
      examinationGoal: String(formData.get("examinationGoal") ?? ""),
      message: String(formData.get("message") ?? ""),
      marketingConsent: formData.get("marketingConsent") === "on",
      website: String(formData.get("website") ?? ""),
    };

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = (await response.json().catch(() => null)) as {
        message?: string;
      } | null;

      if (!response.ok) {
        throw new Error(
          result?.message || "We could not submit your enquiry. Please try again.",
        );
      }

      setSuccessMessage(
        result?.message || "Your enquiry has been received. Thank you!",
      );

      form.reset();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  useEffect(() => {
  let cancelled = false;

  async function loadClassLevels() {
    try {
      const response = await fetch("/api/public/class-levels");

      if (!response.ok) {
        throw new Error("Unable to load available classes.");
      }

      const result = (await response.json()) as {
        classLevels: ClassLevelOption[];
      };

      if (!cancelled) {
        setClassLevels(result.classLevels);
      }
    } catch {
      if (!cancelled) {
        setClassLevelsError(
          "We could not load the available classes. Please refresh the page and try again.",
        );
      }
    } finally {
      if (!cancelled) {
        setIsLoadingClassLevels(false);
      }
    }
  }

  void loadClassLevels();

  return () => {
    cancelled = true;
  };
}, []);

  return (
    <section id="contact" className="scroll-mt-24 bg-white py-20 sm:py-24">
      <div className="mx-auto max-w-5xl px-5 sm:px-8">
        <div className="text-center">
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
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2.5 rounded-lg bg-[#25D366] px-7 py-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#1ebe5d] focus:outline-none focus:ring-2 focus:ring-[#25D366]/40"
            >
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
                className="h-5 w-5 shrink-0"
              >
                <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.141 5.266-1.375c1.453.797 3.094 1.219 4.766 1.219 5.516 0 9.969-4.453 9.969-9.969s-4.453-10.126-9.969-10.126zm5.813 14.156c-.25.703-1.438 1.344-1.984 1.422-.516.078-1.188.109-1.922-.125-.438-.141-1-.328-1.734-.641-3.047-1.313-5.031-4.391-5.188-4.594-.156-.203-1.234-1.641-1.234-3.125s.781-2.219 1.063-2.516c.281-.297.609-.375.813-.375.203 0 .406 0 .578.016.188.016.438-.078.688.516.25.609.859 2.094.938 2.25.078.156.125.344.031.547-.094.203-.141.328-.281.5-.141.172-.297.391-.422.516-.141.141-.297.297-.125.594.172.297.766 1.266 1.641 2.047 1.125 1 2.078 1.313 2.375 1.453.297.141.469.125.641-.078.172-.203.734-.859.938-1.156.203-.297.391-.25.656-.156.266.094 1.703.803 1.995 1.003.297.203.484.297.563.453.078.156.078.906-.172 1.609z" />
              </svg>
              Meet Us on WhatsApp <ArrowRight size={17} />
            </a>

            <Link
              href="/programmes"
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-7 py-4 text-sm font-bold text-navy transition hover:border-gold"
            >
              View Programmes
            </Link>
          </div>
        </div>

        <div className="mx-auto mt-14 max-w-3xl rounded-2xl border border-slate-200 bg-slate-50 p-6 shadow-sm sm:p-9">
          <div className="mb-7">
            <h3 className="text-2xl font-extrabold tracking-tight text-navy">
              Send us an enquiry
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Complete the form below and our team will get back to you.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Honeypot field for basic bot detection. */}
            <div
              className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden"
              aria-hidden="true"
            >
              <label htmlFor="contact-website">
                Leave this field empty
              </label>
              <input
                id="contact-website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="contact-parent-name"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Parent/Guardian Name *
                </label>
                <input
                  id="contact-parent-name"
                  name="parentName"
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={120}
                  placeholder="Your full name"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-navy focus:ring-2 focus:ring-navy/10"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-email"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Email Address *
                </label>
                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-navy focus:ring-2 focus:ring-navy/10"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-phone"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Phone Number
                </label>
                <input
                  id="contact-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  maxLength={40}
                  placeholder="e.g. 08012345678"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-navy focus:ring-2 focus:ring-navy/10"
                />
              </div>

              <div>
  <label
    htmlFor="contact-learner-class"
    className="mb-2 block text-sm font-semibold text-slate-700"
  >
    Learner&apos;s Class *
  </label>

  <select
    id="contact-learner-class"
    name="learnerClass"
    required
    disabled={isLoadingClassLevels || classLevels.length === 0}
    defaultValue=""
    className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-navy focus:ring-2 focus:ring-navy/10 disabled:cursor-not-allowed disabled:bg-slate-100"
  >
    <option value="" disabled>
      {isLoadingClassLevels
        ? "Loading available classes..."
        : classLevels.length === 0
          ? "No classes available"
          : "Select learner's class"}
    </option>

    {classLevels.map((classLevel) => (
      <option key={classLevel.id} value={classLevel.name}>
        {classLevel.name}
      </option>
    ))}
  </select>

  {classLevelsError && (
    <p className="mt-2 text-xs text-red-600" role="alert">
      {classLevelsError}
    </p>
  )}
</div>
            </div>

            <div>
              <label
                htmlFor="contact-examination-goal"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Examination Goal
                <span className="ml-1 font-normal text-slate-400">
                  (Optional)
                </span>
              </label>
              <input
                id="contact-examination-goal"
                name="examinationGoal"
                type="text"
                maxLength={120}
                placeholder="e.g. WAEC, JAMB, Common Entrance"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-navy focus:ring-2 focus:ring-navy/10"
              />
            </div>

            <div>
              <label
                htmlFor="contact-message"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                How can we help? *
              </label>
              <textarea
                id="contact-message"
                name="message"
                required
                minLength={10}
                maxLength={5000}
                rows={5}
                placeholder="Tell us about your child's mathematics learning needs or ask us a question..."
                className="w-full resize-y rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-navy focus:ring-2 focus:ring-navy/10"
              />
            </div>

            <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-slate-600">
              <input
                type="checkbox"
                name="marketingConsent"
                className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 accent-navy"
              />
              <span>
                I would like to receive occasional MathBridge Academy updates,
                learning tips and programme announcements by email.
              </span>
            </label>

            {errorMessage && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {errorMessage}
              </p>
            )}

            {successMessage && (
              <p
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
              >
                {successMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-navy px-7 py-4 text-sm font-bold text-white transition hover:bg-navy-dark disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  Sending enquiry...
                </>
              ) : (
                <>
                  Send Enquiry <ArrowRight size={17} />
                </>
              )}
            </button>

            <p className="text-xs leading-5 text-slate-400">
              Your information will only be used to respond to your enquiry.
              Email updates are optional and require your consent.
            </p>
          </form>
        </div>

        <p className="mt-7 text-center text-xs text-slate-400">
          Online mathematics coaching for learners across Nigeria.
        </p>
      </div>
    </section>
  );
}