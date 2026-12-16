
import { NextRequest, NextResponse } from "next/server";
import { destroyLearnerSession, getCurrentLearner } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const origin = request.headers.get("origin");

    if (origin && origin !== new URL(request.url).origin) {
      return NextResponse.json(
        { message: "Invalid request origin." },
        { status: 403 },
      );
    }

    const learner = await getCurrentLearner();

    if (!learner) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    await destroyLearnerSession();

    return NextResponse.json({
      message: "Logout successful.",
    });
  } catch (error) {
    console.error("Learner logout error:", error);

    return NextResponse.json(
      { message: "Unable to log out." },
      { status: 500 },
    );
  }
}
