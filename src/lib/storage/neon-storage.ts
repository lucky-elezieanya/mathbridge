
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

type StorageConfig = {
  endpoint: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
};

type UploadObjectInput = {
  key: string;
  body: Uint8Array;
  contentType: string;
  cacheControl?: string;
};

let storageClient: S3Client | null = null;

function getStorageConfig(): StorageConfig {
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
    .filter(([, value]) => !value?.trim())
    .map(([name]) => name);

  if (missingVariables.length > 0) {
    throw new Error(
      `Missing Neon storage environment variables: ${missingVariables.join(", ")}`,
    );
  }

  let endpoint: URL;

  try {
    endpoint = new URL(AWS_ENDPOINT_URL_S3!);
  } catch {
    throw new Error("Invalid Neon storage endpoint URL.");
  }

  if (endpoint.protocol !== "https:") {
    throw new Error("Neon storage endpoint must use HTTPS.");
  }

  return {
    endpoint: endpoint.toString().replace(/\/$/, ""),
    region: AWS_REGION!,
    accessKeyId: AWS_ACCESS_KEY_ID!,
    secretAccessKey: AWS_SECRET_ACCESS_KEY!,
    bucket: NEON_STORAGE_BUCKET!,
  };
}

function getStorageClient(): S3Client {
  if (storageClient) {
    return storageClient;
  }

  const config = getStorageConfig();

  storageClient = new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
  });

  return storageClient;
}

/**
 * Returns the configured private Neon storage bucket name.
 */
export function getStorageBucketName(): string {
  return getStorageConfig().bucket;
}

function validateObjectKey(key: string): void {
  if (
    !key.trim() ||
    key.startsWith("/") ||
    key.includes("\\") ||
    key.split("/").some((part) => part === "..")
  ) {
    throw new Error("Invalid storage object key.");
  }
}

/**
 * Uploads an object to the private Neon storage bucket.
 */
export async function uploadStorageObject(
  input: UploadObjectInput,
): Promise<void> {
  validateObjectKey(input.key);

  if (input.body.byteLength === 0) {
    throw new Error("Cannot upload an empty file.");
  }

  if (!input.contentType.trim()) {
    throw new Error("A content type is required.");
  }

  const client = getStorageClient();
  const bucket = getStorageBucketName();

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: input.key,
      Body: input.body,
      ContentType: input.contentType,
      ContentLength: input.body.byteLength,
      CacheControl: input.cacheControl ?? "private, no-store",
    }),
  );
}

/**
 * Generates a temporary signed URL for downloading an object.
 * Default expiration: five minutes.
 */
export async function createStorageDownloadUrl(
  key: string,
  expiresIn = 300,
): Promise<string> {
  validateObjectKey(key);

  if (
    !Number.isInteger(expiresIn) ||
    expiresIn < 1 ||
    expiresIn > 3600
  ) {
    throw new Error(
      "Download URL expiration must be between 1 and 3600 seconds.",
    );
  }

  const client = getStorageClient();
  const bucket = getStorageBucketName();

  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: key,
  });

  return getSignedUrl(client, command, {
    expiresIn,
  });
}

/**
 * Deletes an object from the private Neon storage bucket.
 */
export async function deleteStorageObject(
  key: string,
): Promise<void> {
  validateObjectKey(key);

  const client = getStorageClient();
  const bucket = getStorageBucketName();

  await client.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
  );
}

/**
 * Downloads an object from Neon as a Uint8Array.
 */
export async function downloadStorageObject(
  key: string,
): Promise<Uint8Array> {
  validateObjectKey(key);

  const client = getStorageClient();
  const bucket = getStorageBucketName();

  const response = await client.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
  );

  if (!response.Body) {
    throw new Error("Storage returned an empty response.");
  }

  return response.Body.transformToByteArray();
}
