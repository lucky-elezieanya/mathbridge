import { NextResponse } from "next/server";
import { getCurrentLearner } from "@/lib/auth";
import { db } from "@/prisma/db";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

function learnerMediaUrl(mediaAssetId: string) {
  return `/api/learner/attempts/media/${mediaAssetId}`;
}

function rewriteInlineImageUrls(content: string) {
  return content.replace(
    /\/api\/admin\/questions\/media\/([A-Za-z0-9-]+)/g,
    (_match, mediaAssetId: string) =>
      learnerMediaUrl(mediaAssetId),
  );
}

export async function GET(
  _request: Request,
  { params }: RouteContext,
) {
  try {
    const learner = await getCurrentLearner();

    if (!learner) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 },
      );
    }

    const { id } = await params;

    const attempt = await db.orm.public.Attempt
      .where({
        id,
        learnerId: learner.id,
      })
      .first();

    if (!attempt) {
      return NextResponse.json(
        { message: "Assessment attempt not found." },
        { status: 404 },
      );
    }

    if (attempt.status !== "in_progress") {
      return NextResponse.json(
        {
          message: "This assessment attempt is no longer active.",
          status: attempt.status,
        },
        { status: 409 },
      );
    }

    if (
      attempt.expiresAt &&
      new Date(attempt.expiresAt).getTime() <= Date.now()
    ) {
      await db.orm.public.Attempt
        .where({ id: attempt.id })
        .update({
          status: "expired",
          submittedAt: new Date(),
        });

      return NextResponse.json(
        {
          message: "Your assessment time has expired.",
          status: "expired",
        },
        { status: 410 },
      );
    }

    const attemptQuestions = await db.orm.public.AttemptQuestion
      .where({ attemptId: attempt.id })
      .orderBy((question) => question.position.asc())
      .all();

    if (attemptQuestions.length === 0) {
      return NextResponse.json(
        { message: "No questions were found for this attempt." },
        { status: 400 },
      );
    }

    const attemptQuestionIds = attemptQuestions.map(
      (question) => question.id,
    );

    const [
      options,
      answers,
      questionMediaLinks,
    ] = await Promise.all([
      db.orm.public.AttemptQuestionOption
        .where((option) =>
          option.attemptQuestionId.in(attemptQuestionIds),
        )
        .orderBy((option) => option.position.asc())
        .all(),

      db.orm.public.AttemptAnswer
        .where((answer) =>
          answer.attemptQuestionId.in(attemptQuestionIds),
        )
        .all(),

      db.orm.public.AttemptQuestionMedia
        .where((media) =>
          media.attemptQuestionId.in(attemptQuestionIds),
        )
        .orderBy((media) => media.position.asc())
        .all(),
    ]);

    const optionIds = options.map((option) => option.id);

    const optionMediaLinks = optionIds.length
      ? await db.orm.public.AttemptQuestionOptionMedia
          .where((media) =>
            media.attemptQuestionOptionId.in(optionIds),
          )
          .orderBy((media) => media.position.asc())
          .all()
      : [];

    const mediaAssetIds = [
      ...new Set([
        ...questionMediaLinks.map((media) => media.mediaAssetId),
        ...optionMediaLinks.map((media) => media.mediaAssetId),
      ]),
    ];

    const mediaAssets = mediaAssetIds.length
      ? await db.orm.public.MediaAsset
          .where((asset) => asset.id.in(mediaAssetIds))
          .select(
            "id",
            "originalFileName",
            "mimeType",
            "width",
            "height",
          )
          .all()
      : [];

    const mediaAssetsById = new Map(
      mediaAssets.map((asset) => [asset.id, asset]),
    );

    const questionMediaByQuestion = new Map<
      string,
      typeof questionMediaLinks
    >();

    for (const media of questionMediaLinks) {
      const existing =
        questionMediaByQuestion.get(media.attemptQuestionId) ?? [];

      existing.push(media);
      questionMediaByQuestion.set(
        media.attemptQuestionId,
        existing,
      );
    }

    const optionMediaByOption = new Map<
      string,
      typeof optionMediaLinks
    >();

    for (const media of optionMediaLinks) {
      const existing =
        optionMediaByOption.get(
          media.attemptQuestionOptionId,
        ) ?? [];

      existing.push(media);
      optionMediaByOption.set(
        media.attemptQuestionOptionId,
        existing,
      );
    }

    const optionsByQuestion = new Map<
      string,
      typeof options
    >();

    for (const option of options) {
      const existing =
        optionsByQuestion.get(option.attemptQuestionId) ?? [];

      existing.push(option);

      optionsByQuestion.set(
        option.attemptQuestionId,
        existing,
      );
    }

    const answersByQuestion = new Map(
      answers.map((answer) => [
        answer.attemptQuestionId,
        answer,
      ]),
    );

    const questions = attemptQuestions.map((question) => {
      const savedAnswer = answersByQuestion.get(question.id);

      const questionMedia = (
        questionMediaByQuestion.get(question.id) ?? []
      ).flatMap((media) => {
        const asset = mediaAssetsById.get(media.mediaAssetId);

        if (!asset) return [];

        return [{
          id: media.mediaAssetId,
          url: learnerMediaUrl(media.mediaAssetId),
          originalFileName: asset.originalFileName,
          mimeType: asset.mimeType,
          width: asset.width,
          height: asset.height,
          position: media.position,
          altText: media.altTextSnapshot,
          caption: media.captionSnapshot,
        }];
      });

      return {
        id: question.id,
        position: question.position,
        prompt: rewriteInlineImageUrls(
          question.promptSnapshot,
        ),
        marks: Number(question.marksSnapshot),
        media: questionMedia,

        options: (
          optionsByQuestion.get(question.id) ?? []
        ).map((option) => {
          const optionMedia = (
            optionMediaByOption.get(option.id) ?? []
          ).flatMap((media) => {
            const asset = mediaAssetsById.get(
              media.mediaAssetId,
            );

            if (!asset) return [];

            return [{
              id: media.mediaAssetId,
              url: learnerMediaUrl(media.mediaAssetId),
              originalFileName: asset.originalFileName,
              mimeType: asset.mimeType,
              width: asset.width,
              height: asset.height,
              position: media.position,
              altText: media.altTextSnapshot,
              caption: media.captionSnapshot,
            }];
          });

          return {
            id: option.id,
            label: rewriteInlineImageUrls(
              option.labelSnapshot,
            ),
            position: option.position,
            media: optionMedia,
          };
        }),

        selectedOptionId:
          savedAnswer?.selectedOptionId ?? null,
      };
    });

    const remainingSeconds = attempt.expiresAt
      ? Math.max(
          0,
          Math.floor(
            (new Date(attempt.expiresAt).getTime() -
              Date.now()) /
              1000,
          ),
        )
      : null;

    return NextResponse.json(
      {
        attempt: {
          id: attempt.id,
          assessmentId: attempt.assessmentId,
          status: attempt.status,
          startedAt: attempt.startedAt,
          expiresAt: attempt.expiresAt,
          remainingSeconds,
          questions,
        },
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      },
    );
  } catch (error) {
    console.error("GET learner attempt error:", error);

    return NextResponse.json(
      { message: "Unable to load your assessment attempt." },
      { status: 500 },
    );
  }
}