
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProgrammePage from "@/components/programmes/ProgrammePage";
import { getProgrammeBySlug } from "@/lib/programmes";

export const metadata: Metadata = {
  title: "SS3 WAEC and NECO Mathematics",
  description:
    "Senior secondary mathematics preparation for WAEC and NECO candidates at MathBridge Academy.",
};

export default function SS3Page() {
  const programme = getProgrammeBySlug("ss3");

  if (!programme) notFound();

  return <ProgrammePage programme={programme} />;
}
