
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentLearner } from "@/lib/auth";
import AttemptHistoryClient from "@/components/learner/AttemptHistoryClient";
import AttemptHistorySkeleton from "@/components/learner/AttemptHistorySkeleton";

async function AttemptHistoryContent() {
  const learner = await getCurrentLearner();

  if (!learner) {
    redirect("/learner/login");
  }

  return <AttemptHistoryClient />;
}

export default function AttemptHistoryPage() {
  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <Suspense fallback={<AttemptHistorySkeleton />}>
          <AttemptHistoryContent />
        </Suspense>
      </div>
    </main>
  );
}
