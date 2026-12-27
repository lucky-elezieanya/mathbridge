import { connection } from "next/server";
import { NextResponse } from "next/server";
import { getCurrentAdmin, getCurrentLearner } from "@/lib/auth";

export async function GET() {
  await connection()
  try {
    const admin = await getCurrentAdmin();

    if (admin) {
      return NextResponse.json({
        authenticated: true,
        role: "admin",
        name: admin.fullName
      });
    }

    const learner = await getCurrentLearner();

    if (learner) {
      return NextResponse.json({
        authenticated: true,
        role: "learner",
        name: learner.fullName
      });
    }

    return NextResponse.json({
      authenticated: false,
      role: null,
    });
  } catch (error) {
    console.error("Session check error:", error);

    return NextResponse.json(
      { message: "Unable to verify session." },
      { status: 500 },
    );
  }
}
