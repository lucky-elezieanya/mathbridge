
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProgrammePage from "@/components/programmes/ProgrammePage";
import { getProgrammeBySlug } from "@/lib/programmes";

export const metadata: Metadata = {
  title: "Common Entrance Mathematics",
  description:
    "Common Entrance mathematics preparation for Basic 5 and Basic 6 learners at MathBridge Academy.",
};

export default function CommonEntrancePage() {
  const programme = getProgrammeBySlug("common-entrance");

  if (!programme) notFound();

  return <ProgrammePage programme={programme} />;
}
