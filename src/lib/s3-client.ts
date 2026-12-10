import { serverEnv } from "@/env/serverEnv";
import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/*
 * Object storage (any S3-compatible service) for uploaded files, configured
 * from the `NEXT_AWS_*` env vars. Server only: it holds the secret key.
 */

let client: S3Client | undefined;

/** Created on first use, so importing this module never needs credentials. */
function s3() {
  client ??= new S3Client({
    endpoint: serverEnv.NEXT_AWS_ENDPOINT_URL_S3,
    region: serverEnv.NEXT_AWS_REGION,
    credentials: {
      accessKeyId: serverEnv.NEXT_AWS_ACCESS_KEY_ID,
      secretAccessKey: serverEnv.NEXT_AWS_SECRET_ACCESS_KEY,
    },
    forcePathStyle: true,
    // Without these, presigned PUTs carry a checksum of an empty body that
    // the browser's upload can't match, and some S3-compatible stores reject
    // the checksum headers altogether.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return client;
}

type PresignUploadParams = {
  key: string;
  contentType: string;
  /** Exact size in bytes; the upload is rejected if the body differs. */
  contentLength: number;
  /** Seconds the URL stays valid. */
  expiresIn?: number;
};

/**
 * A URL the browser can `PUT` one object to, directly, without credentials.
 * Content type and length are signed, so the request must send exactly
 * `Content-Type: contentType` and a body of `contentLength` bytes.
 */
/** The bucket for uploads; throws a clear error while it isn't configured. */
function bucket() {
  if (!serverEnv.NEXT_AWS_BUCKET)
    throw new Error(
      "Image upload isn't configured: set NEXT_AWS_BUCKET and NEXT_PUBLIC_IMAGES_BASE_URL.",
    );
  return serverEnv.NEXT_AWS_BUCKET;
}

async function presignUpload({
  key,
  contentType,
  contentLength,
  expiresIn = 300,
}: PresignUploadParams) {
  return getSignedUrl(
    s3(),
    new PutObjectCommand({
      Bucket: bucket(),
      Key: key,
      ContentType: contentType,
      ContentLength: contentLength,
    }),
    {
      expiresIn,
      signableHeaders: new Set(["content-type", "content-length"]),
    },
  );
}

async function deleteObject(key: string) {
  await s3().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
}

export { deleteObject, presignUpload, s3 };
