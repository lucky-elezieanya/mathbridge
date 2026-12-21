import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createHash } from "node:crypto";

type NeonStorageConfig = {
  endpoint: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
};

type UploadPrivateObjectInput = {
  key: string;
  body: Uint8Array;
  contentType: string;
};

export type StoredObjectMetadata = {
  storageProvider: "neon";
  storageBucket: string;
  storageKey: string;
  mimeType: string;
  fileSizeBytes: number;
  checksumSha256: string;
};

let s3Client: S3Client | null = null;

function getStorageConfig(): NeonStorageConfig {
  const {
    AWS_ENDPOINT_URL_S3,
    AWS_REGION,
    AWS_ACCESS_KEY_ID,
    AWS_SECRET_ACCESS_KEY,
    NEON_STORAGE_BUCKET,
  } = process.env;

  const missingVariables = [
    ["AWS_ENDPOINT_URL_S3", AWS_ENDPOINT_URL_S3],
    ["AWS_REGION", AWS_REGION],
    ["AWS_ACCESS_KEY_ID", AWS_ACCESS_KEY_ID],
    ["AWS_SECRET_ACCESS_KEY", AWS_SECRET_ACCESS_KEY],
    ["NEON_STORAGE_BUCKET", NEON_STORAGE_BUCKET],
  ]
    .filter(([, value]) => !value)
    .map(([name]) => name);

  if (missingVariables.length > 0) {
    throw new Error(
      `Missing Neon storage configuration: ${missingVariables.join(", ")}`,
    );
  }

  if (!AWS_ENDPOINT_URL_S3!.startsWith("https://")) {
    throw new Error(
      "AWS_ENDPOINT_URL_S3 must be a valid HTTPS endpoint.",
    );
  }

  return {
    endpoint: AWS_ENDPOINT_URL_S3!,
    region: AWS_REGION!,
    accessKeyId: AWS_ACCESS_KEY_ID!,
    secretAccessKey: AWS_SECRET_ACCESS_KEY!,
    bucket: NEON_STORAGE_BUCKET!,
  };
}

function getS3Client(): S3Client {
  if (s3Client) {
    return s3Client;
  }

  const config = getStorageConfig();

  s3Client = new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
  });

  return s3Client;
}

function getBucket(): string {
  return getStorageConfig().bucket;
}

function validateObjectKey(key: string): void {
  if (
    !key.trim() ||
    key.startsWith("/") ||
    key.includes("\\")
  ) {
    throw new Error("Invalid storage object key.");
  }
}

/**
 * Uploads an object to a private Neon Object Storage bucket.
 * Returns metadata suitable for saving in ProgressReport.
 */
export async function uploadPrivateObject(
  input: UploadPrivateObjectInput,
): Promise<StoredObjectMetadata> {
  validateObjectKey(input.key);

  if (input.body.byteLength === 0) {
    throw new Error("Cannot upload an empty file.");
  }

  if (!input.contentType.trim()) {
    throw new Error("A content type is required.");
  }

  const bucket = getBucket();
  const client = getS3Client();

  const checksumSha256 = createHash("sha256")
    .update(input.body)
    .digest("hex");

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: input.key,
      Body: input.body,
      ContentType: input.contentType,
      ContentLength: input.body.byteLength,
    }),
  );

  return {
    storageProvider: "neon",
    storageBucket: bucket,
    storageKey: input.key,
    mimeType: input.contentType,
    fileSizeBytes: input.body.byteLength,
    checksumSha256,
  };
}

/**
 * Creates a temporary signed URL for downloading or previewing
 * an object from the private bucket.
 */
export async function createPrivateObjectDownloadUrl(
  key: string,
  expiresIn = 300,
): Promise<string> {
  validateObjectKey(key);

  if (
    !Number.isInteger(expiresIn) ||
    expiresIn < 60 ||
    expiresIn > 3600
  ) {
    throw new Error(
      "Signed URL expiry must be between 60 and 3600 seconds.",
    );
  }

  const client = getS3Client();

  const command = new GetObjectCommand({
    Bucket: getBucket(),
    Key: key,
  });

  return getSignedUrl(client, command, {
    expiresIn,
  });
}

/**
 * Deletes an object from Neon Object Storage.
 * Useful for cleanup if a later database operation fails.
 */
export async function deletePrivateObject(
  key: string,
): Promise<void> {
  validateObjectKey(key);

  await getS3Client().send(
    new DeleteObjectCommand({
      Bucket: getBucket(),
      Key: key,
    }),
  );
}
