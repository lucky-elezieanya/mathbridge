
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProgrammePage from "@/components/programmes/ProgrammePage";
import { getProgrammeBySlug } from "@/lib/programmes";

export const metadata: Metadata = {
  title: "Junior WAEC Mathematics",
  description:
    "JSS3 mathematics preparation for NECO BECE and Anambra State BECE at MathBridge Academy.",
};

export default function JSS3Page() {
  const programme = getProgrammeBySlug("jss3");

  if (!programme) notFound();

  return <ProgrammePage programme={programme} />;
}
