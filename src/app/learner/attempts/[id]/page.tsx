
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentLearner } from "@/lib/auth";
import AttemptClient from "@/components/learner/AttemptClient";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

function AttemptPageSkeleton() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6">
      <div className="mx-auto max-w-6xl animate-pulse space-y-6">
        <div className="flex items-center justify-between rounded-2xl bg-white p-6">
          <div className="space-y-3">
            <div className="h-4 w-36 rounded bg-slate-200" />
            <div className="h-7 w-64 rounded bg-slate-200" />
          </div>
          <div className="h-16 w-32 rounded-xl bg-slate-200" />
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
          <div className="min-h-[440px] rounded-2xl bg-white p-8">
            <div className="h-5 w-40 rounded bg-slate-200" />
            <div className="mt-8 h-8 w-3/4 rounded bg-slate-200" />
            <div className="mt-8 space-y-4">
              <div className="h-16 rounded-xl bg-slate-200" />
              <div className="h-16 rounded-xl bg-slate-200" />
              <div className="h-16 rounded-xl bg-slate-200" />
              <div className="h-16 rounded-xl bg-slate-200" />
            </div>
          </div>

          <div className="space-y-5">
            <div className="h-64 rounded-2xl bg-white" />
            <div className="h-40 rounded-2xl bg-white" />
          </div>
        </div>
      </div>
    </main>
  );
}

async function AttemptPageContent({
  params,
}: PageProps) {
  const learner = await getCurrentLearner();

  if (!learner) {
    redirect("/learner/login");
  }

  const { id } = await params;

  return <AttemptClient attemptId={id} />;
}

export default function AttemptPage({ params }: PageProps) {
  return (
    <Suspense fallback={<AttemptPageSkeleton />}>
      <AttemptPageContent params={params} />
    </Suspense>
  );
}
