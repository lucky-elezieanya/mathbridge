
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

async function canAccessPublicQuestionImage(
  mediaAssetId: string,
  questionId: string,
  classLevelId: string,
) {
  const question = await db.orm.public.Question
    .where({
      id: questionId,
      status: "published",
    })
    .where((item) =>
      item.curriculumLinks.some((link) =>
        link.curriculumTopic.some({ classLevelId }),
      ),
    )
    .include("media")
    .include("options", (option) =>
      option.include("media"),
    )
    .first();

  if (!question) {
    return false;
  }

  // Images attached through the question/option media relations.
  const isAttached =
    question.media.some(
      (media) => media.mediaAssetId === mediaAssetId,
    ) ||
    question.options.some((option) =>
      option.media.some(
        (media) => media.mediaAssetId === mediaAssetId,
      ),
    );

  // Also support images referenced directly inside rich HTML.
  const isInline =
    question.prompt.includes(mediaAssetId) ||
    question.options.some((option) =>
      option.label.includes(mediaAssetId),
    );

  return isAttached || isInline;
}

async function canAccessLearnerAttemptImage(
  learnerId: string,
  mediaAssetId: string,
) {
  const learnerAttempts = await db.orm.public.Attempt
    .where({
      learnerId,
      status: "in_progress",
    })
    .select("id")
    .all();

  const attemptIds = learnerAttempts.map(
    (attempt) => attempt.id,
  );

  if (attemptIds.length === 0) {
    return false;
  }

  const attemptQuestions = await db.orm.public.AttemptQuestion
    .where((question) =>
      question.attemptId.in(attemptIds),
    )
    .select("id", "promptSnapshot")
    .all();

  if (attemptQuestions.length === 0) {
    return false;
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
      .select("id", "labelSnapshot")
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

  const inlineImageReference = [
    ...attemptQuestions.map(
      (question) => question.promptSnapshot ?? "",
    ),
    ...attemptOptions.map(
      (option) => option.labelSnapshot ?? "",
    ),
  ].some((content) => content.includes(mediaAssetId));

  return (
    questionMediaLinks.length > 0 ||
    optionMediaLinks.length > 0 ||
    inlineImageReference
  );
}

export async function GET(
  request: NextRequest,
  context: RouteContext,
) {
  try {
    const { mediaAssetId } = await context.params;

    if (!mediaAssetId || mediaAssetId.length > 100) {
      return errorResponse("Invalid media asset ID.", 400);
    }

    const url = new URL(request.url);
    const questionId = url.searchParams.get("questionId");
    const classLevelId = url.searchParams.get("classLevelId");

    let authorized = false;

    // Public practice access is explicitly scoped to a question
    // and class level. It takes precedence when those parameters
    // are supplied, even if the visitor is logged in.
    if (questionId && classLevelId) {
      authorized = await canAccessPublicQuestionImage(
        mediaAssetId,
        questionId,
        classLevelId,
      );
    } else {
      // Otherwise, require an authenticated learner with an
      // active attempt containing this image.
      const learner = await getCurrentLearner();

      if (!learner) {
        return errorResponse("Image not found.", 404);
      }

      authorized = await canAccessLearnerAttemptImage(
        learner.id,
        mediaAssetId,
      );
    }

    if (!authorized) {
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
    console.error("Question image retrieval error:", error);

    return errorResponse(
      "Unable to retrieve the image.",
      500,
    );
  }
}
