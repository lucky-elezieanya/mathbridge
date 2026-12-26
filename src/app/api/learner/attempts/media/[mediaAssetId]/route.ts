
import { NextRequest, NextResponse } from "next/server";

import { getCurrentLearner } from "@/lib/auth";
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
    const learner = await getCurrentLearner();

    if (!learner) {
      return errorResponse("Unauthorized.", 401);
    }

    const { mediaAssetId } = await context.params;

    if (
      !mediaAssetId ||
      mediaAssetId.length > 100
    ) {
      return errorResponse("Invalid media asset ID.", 400);
    }

    // Only inspect active attempts belonging to this learner.
    const learnerAttempts = await db.orm.public.Attempt
      .where({
        learnerId: learner.id,
        status: "in_progress",
      })
      .select("id")
      .all();

    const attemptIds = learnerAttempts.map(
      (attempt) => attempt.id,
    );

    if (attemptIds.length === 0) {
      return errorResponse("Image not found.", 404);
    }

    const attemptQuestions = await db.orm.public.AttemptQuestion
      .where((question) =>
        question.attemptId.in(attemptIds),
      )
      .select(
        "id",
        "promptSnapshot",
      )
      .all();

    if (attemptQuestions.length === 0) {
      return errorResponse("Image not found.", 404);
    }

    const attemptQuestionIds = attemptQuestions.map(
      (question) => question.id,
    );

    const [
      questionMediaLinks,
      attemptOptions,
    ] = await Promise.all([
      db.orm.public.AttemptQuestionMedia
        .where((media) =>
          media.attemptQuestionId.in(attemptQuestionIds),
        )
        .where({ mediaAssetId })
        .select("id")
        .all(),

      db.orm.public.AttemptQuestionOption
        .where((option) =>
          option.attemptQuestionId.in(attemptQuestionIds),
        )
        .select(
          "id",
          "labelSnapshot",
        )
        .all(),
    ]);

    const optionIds = attemptOptions.map(
      (option) => option.id,
    );

    const optionMediaLinks = optionIds.length
      ? await db.orm.public.AttemptQuestionOptionMedia
          .where((media) =>
            media.attemptQuestionOptionId.in(optionIds),
          )
          .where({ mediaAssetId })
          .select("id")
          .all()
      : [];

    // Inline images are stored inside the question/option HTML,
    // rather than in the attachment snapshot tables.
    const inlineImageReference = [
      ...attemptQuestions.map(
        (question) => question.promptSnapshot ?? "",
      ),
      ...attemptOptions.map(
        (option) => option.labelSnapshot ?? "",
      ),
    ].some((content) => content.includes(mediaAssetId));

    const isAuthorized =
      questionMediaLinks.length > 0 ||
      optionMediaLinks.length > 0 ||
      inlineImageReference;

    if (!isAuthorized) {
      return errorResponse("Image not found.", 404);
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
    console.error(
      "Learner question image retrieval error:",
      error,
    );

    return errorResponse(
      "Unable to retrieve the image.",
      500,
    );
  }
}
