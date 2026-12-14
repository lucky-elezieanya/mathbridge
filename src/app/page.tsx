
import Hero from "@/components/home/Hero";
import Programmes from "@/components/home/Programmes";
import TeachingApproach from "@/components/home/TeachingApproach";
import PracticePreview from "@/components/home/PracticePreview";
import ParentFAQs from "@/components/home/ParentFAQs";
import ContactCTA from "@/components/home/ContactCTA";

export default function Home() {
  return (
    <main>
      <Hero />
      <Programmes />
      <TeachingApproach />
      <PracticePreview />
      <ParentFAQs />
      <ContactCTA />
    </main>
  );
}
