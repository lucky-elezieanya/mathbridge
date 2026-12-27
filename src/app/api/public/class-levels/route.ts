import { connection, NextResponse } from "next/server";

import { getAllClassLevels } from "@/lib/shared/helpers";

export async function GET() {
  await connection();

  try {
    const classLevels = await getAllClassLevels();

    return NextResponse.json({
      classLevels: classLevels.map(({ id, name, sortOrder }) => ({
        id,
        name,
        sortOrder,
      })),
    });
  } catch (error) {
    console.error("Failed to fetch public class levels:", error);

    return NextResponse.json(
      { message: "Unable to load available classes." },
      { status: 500 },
    );
  }
}
