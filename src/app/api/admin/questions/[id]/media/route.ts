
import { createHash, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";

import {
  deleteStorageObject,
  getStorageBucketName,
  uploadStorageObject,
} from "@/lib/storage/neon-storage";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type MediaTarget = "question" | "option";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_FILES_PER_REQUEST = 10;
const MAX_TOTAL_SIZE = 50 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
} as const;

type AllowedImageType = keyof typeof ALLOWED_IMAGE_TYPES;

type PreparedImage = {
  originalFileName: string;
  mimeType: AllowedImageType;
  body: Uint8Array;
  checksumSha256: string;
  storageKey: string;
};

function errorResponse(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

function sanitizeFileName(fileName: string): string {
  const name = fileName
    .replace(/\.[^.]+$/, "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()
    .slice(0, 80);

  return name || "question-image";
}

function isAllowedImageType(
  value: string,
): value is AllowedImageType {
  return Object.prototype.hasOwnProperty.call(
    ALLOWED_IMAGE_TYPES,
    value,
  );
}

function hasValidImageSignature(
  body: Uint8Array,
  mimeType: AllowedImageType,
): boolean {
  if (mimeType === "image/jpeg") {
    return (
      body.length >= 3 &&
      body[0] === 0xff &&
      body[1] === 0xd8 &&
      body[2] === 0xff
    );
  }

  if (mimeType === "image/png") {
    return (
      body.length >= 8 &&
      body[0] === 0x89 &&
      body[1] === 0x50 &&
      body[2] === 0x4e &&
      body[3] === 0x47 &&
      body[4] === 0x0d &&
      body[5] === 0x0a &&
      body[6] === 0x1a &&
      body[7] === 0x0a
    );
  }

  if (mimeType === "image/gif") {
    const signature = String.fromCharCode(...body.slice(0, 6));

    return (
      body.length >= 6 &&
      (signature === "GIF87a" || signature === "GIF89a")
    );
  }

  if (mimeType === "image/webp") {
    return (
      body.length >= 12 &&
      String.fromCharCode(...body.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...body.slice(8, 12)) === "WEBP"
    );
  }

  return false;
}

export async function POST(
  request: NextRequest,
  context: RouteContext,
) {
  const uploadedKeys: string[] = [];

  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return errorResponse("Unauthorized.", 401);
    }

    const origin = request.headers.get("origin");

    if (origin && origin !== new URL(request.url).origin) {
      return errorResponse("Invalid request origin.", 403);
    }

    const { id } = await context.params;
    const questionId = id;

    if (!questionId || questionId.length > 100) {
      return errorResponse("Invalid question ID.", 400);
    }

    const formData = await request.formData();

    const targetValue = formData.get("target");
    const target: MediaTarget =
      targetValue === null || targetValue === "question"
        ? "question"
        : targetValue === "option"
          ? "option"
          : (() => {
              throw new Error("INVALID_MEDIA_TARGET");
            })();

    const optionIdValue = formData.get("optionId");
    const optionId =
      typeof optionIdValue === "string"
        ? optionIdValue.trim()
        : "";

    if (target === "option" && !optionId) {
      return errorResponse(
        "An answer option must be selected for option images.",
        400,
      );
    }

    if (target === "question" && optionId) {
      return errorResponse(
        "An option ID cannot be supplied for question images.",
        400,
      );
    }

    const files = formData.getAll("files");

    if (files.length === 0) {
      return errorResponse("Select at least one image.", 400);
    }

    if (files.length > MAX_FILES_PER_REQUEST) {
      return errorResponse(
        `You can upload a maximum of ${MAX_FILES_PER_REQUEST} images at a time.`,
        400,
      );
    }

    if (!files.every((item) => item instanceof File)) {
      return errorResponse("Invalid image upload.", 400);
    }

    const imageFiles = files as File[];

    let totalSize = 0;

    for (const file of imageFiles) {
      if (!isAllowedImageType(file.type)) {
        return errorResponse(
          `${file.name}: Only JPEG, PNG, WebP and GIF images are supported.`,
          400,
        );
      }

      if (file.size === 0) {
        return errorResponse(`${file.name}: The file is empty.`, 400);
      }

      if (file.size > MAX_FILE_SIZE) {
        return errorResponse(
          `${file.name}: Images must not exceed 10 MB each.`,
          400,
        );
      }

      totalSize += file.size;
    }

    if (totalSize > MAX_TOTAL_SIZE) {
      return errorResponse(
        "The combined image upload must not exceed 50 MB.",
        400,
      );
    }

    const question = await db.orm.public.Question
      .where({ id: questionId })
      .select("id")
      .first();

    if (!question) {
      return errorResponse("Question not found.", 404);
    }

    if (target === "option") {
      const option = await db.orm.public.QuestionOption
        .where({
          id: optionId,
          questionId,
        })
        .select("id")
        .first();

      if (!option) {
        return errorResponse(
          "The selected answer option does not belong to this question.",
          400,
        );
      }
    }

    const bucket = getStorageBucketName();
    const preparedImages: PreparedImage[] = [];

    for (const file of imageFiles) {
      const mimeType = file.type as AllowedImageType;
      const body = new Uint8Array(await file.arrayBuffer());

      if (!hasValidImageSignature(body, mimeType)) {
        return errorResponse(
          `${file.name}: The file contents do not match its image type.`,
          400,
        );
      }

      const checksumSha256 = createHash("sha256")
        .update(body)
        .digest("hex");

      const safeName = sanitizeFileName(file.name);
      const uniqueId = randomUUID();

      const storageFolder =
        target === "option"
          ? `options/${optionId}`
          : "attachments";

      const storageKey =
        `Question Assets/questions/${questionId}/${storageFolder}/${safeName}-${uniqueId}.${ALLOWED_IMAGE_TYPES[mimeType]}`;

      preparedImages.push({
        originalFileName: file.name.slice(0, 255),
        mimeType,
        body,
        checksumSha256,
        storageKey,
      });
    }

    // Upload objects before creating their database references.
    // If the database transaction fails, these objects are removed.
    for (const image of preparedImages) {
      await uploadStorageObject({
        key: image.storageKey,
        body: image.body,
        contentType: image.mimeType,
        cacheControl: "private, no-store",
      });

      uploadedKeys.push(image.storageKey);
    }

    const createdMedia = await db.transaction(async (tx) => {
      let nextPosition = 1;

      if (target === "question") {
        const currentQuestion = await tx.orm.public.Question
          .where({ id: questionId })
          .include("media", (media) =>
            media.select("position"),
          )
          .first();

        if (!currentQuestion) {
          throw new Error("QUESTION_NOT_FOUND");
        }

        nextPosition =
          currentQuestion.media.reduce(
            (maximum, item) => Math.max(maximum, item.position),
            0,
          ) + 1;
      } else {
        const currentOption = await tx.orm.public.QuestionOption
          .where({
            id: optionId,
            questionId,
          })
          .include("media", (media) =>
            media.select("position"),
          )
          .first();

        if (!currentOption) {
          throw new Error("OPTION_NOT_FOUND");
        }

        nextPosition =
          currentOption.media.reduce(
            (maximum, item) => Math.max(maximum, item.position),
            0,
          ) + 1;
      }

      const results = [];

      for (let index = 0; index < preparedImages.length; index++) {
        const image = preparedImages[index];

        const mediaAsset = await tx.orm.public.MediaAsset.create({
          storageProvider: "neon",
          storageBucket: bucket,
          storageKey: image.storageKey,
          originalFileName: image.originalFileName,
          mimeType: image.mimeType,
          fileSizeBytes: image.body.byteLength,
          width: null,
          height: null,
          checksumSha256: image.checksumSha256,
        });

        const position = nextPosition + index;

        if (target === "question") {
          const questionMedia =
            await tx.orm.public.QuestionMedia.create({
              questionId,
              mediaAssetId: mediaAsset.id,
              position,
              altText: null,
              caption: null,
            });

          results.push({
            id: mediaAsset.id,
            mediaRelationId: questionMedia.id,
            target,
            originalFileName: mediaAsset.originalFileName,
            mimeType: mediaAsset.mimeType,
            fileSizeBytes: mediaAsset.fileSizeBytes,
            position: questionMedia.position,
            altText: questionMedia.altText,
            caption: questionMedia.caption,
          });
        } else {
          const optionMedia =
            await tx.orm.public.QuestionOptionMedia.create({
              questionOptionId: optionId,
              mediaAssetId: mediaAsset.id,
              position,
              altText: null,
              caption: null,
            });

          results.push({
            id: mediaAsset.id,
            mediaRelationId: optionMedia.id,
            target,
            optionId,
            originalFileName: mediaAsset.originalFileName,
            mimeType: mediaAsset.mimeType,
            fileSizeBytes: mediaAsset.fileSizeBytes,
            position: optionMedia.position,
            altText: optionMedia.altText,
            caption: optionMedia.caption,
          });
        }
      }

      return results;
    });

    return NextResponse.json(
      {
        message:
          target === "option"
            ? "Answer option images uploaded successfully."
            : "Question images uploaded successfully.",
        media: createdMedia,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Question image upload error:", error);

    if (uploadedKeys.length > 0) {
      await Promise.allSettled(
        uploadedKeys.map((key) => deleteStorageObject(key)),
      );
    }

    if (error instanceof Error) {
      if (error.message === "INVALID_MEDIA_TARGET") {
        return errorResponse("Invalid media destination.", 400);
      }

      if (error.message === "QUESTION_NOT_FOUND") {
        return errorResponse("Question not found.", 404);
      }

      if (error.message === "OPTION_NOT_FOUND") {
        return errorResponse(
          "The selected answer option does not belong to this question.",
          400,
        );
      }
    }

    return errorResponse(
      "Unable to upload question images.",
      500,
    );
  }
}
