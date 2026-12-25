
import { NextRequest, NextResponse } from "next/server";

import { getCurrentAdmin } from "@/lib/auth";
import { createStorageDownloadUrl } from "@/lib/storage/neon-storage";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    mediaAssetId: string;
  }>;
};

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    { message },
    {
      status,
      headers: {
        "Cache-Control": "private, no-store",
      },
    },
  );
}

export async function GET(
  _request: NextRequest,
  context: RouteContext,
) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return errorResponse("Unauthorized.", 401);
    }

    const { mediaAssetId } = await context.params;

    if (!mediaAssetId || mediaAssetId.length > 100) {
      return errorResponse("Invalid media asset ID.", 400);
    }

    const mediaAsset = await db.orm.public.MediaAsset
      .where({ id: mediaAssetId })
      .select("id", "storageKey")
      .first();

    if (!mediaAsset) {
      return errorResponse("Image not found.", 404);
    }

    const signedUrl = await createStorageDownloadUrl(
      mediaAsset.storageKey,
      300,
    );

    return NextResponse.redirect(signedUrl, {
      status: 302,
      headers: {
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Question image retrieval error:", error);

    return errorResponse(
      "Unable to retrieve the image.",
      500,
    );
  }
}
