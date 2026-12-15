import { db } from "@/prisma/db";
import QuizClient from "@/components/practice/QuizClient";
import { Suspense } from "react";
import { io } from "next/cache";

function shuffle<T>(items: T[]): T[] {
  const shuffled = [...items];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled;
}

export default async function PracticeQuizPage() {
  await io();

  const questions = await db.orm.public.Question
    .where({ status: "published" })
    .include("options")
    .include("topic")
    .all();

  if (questions.length === 0) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-20">
        <h1 className="text-3xl font-bold">Practice Quiz</h1>
        <p className="mt-4 text-gray-600">
          No published questions are available yet. Please check back soon.
        </p>
      </main>
    );
  }

  const shuffledQuestions = shuffle(questions).map((question) => ({
    id: question.id,
    prompt: question.prompt,
    difficulty: question.difficulty,
    marks: Number(question.marks),
    topic: {
      name: question.topic.name,
    },
    options: shuffle(question.options).map((option, index) => ({
      id: option.id,
      label: option.label,
      position: index + 1,
    })),
  }));

  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-3xl font-bold">Practice Quiz</h1>

      <p className="mt-2 text-gray-600">
        Test your knowledge with questions from MathBridge Academy.
      </p>
    <Suspense fallback={<p className="mt-4 text-gray-600">Loading quiz...</p>}  >
      
          <QuizClient questions={shuffledQuestions} />
    </Suspense>
    </main>
  );
}
