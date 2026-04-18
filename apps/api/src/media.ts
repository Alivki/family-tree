/**
 * S3/R2 presigned upload URLs. Works against any S3-compatible bucket —
 * set S3_ENDPOINT_URL to point at R2 or MinIO in dev. CDN URL template
 * lives in CDN_BASE_URL and is what we write into the GEDCOM.
 */
import { S3Client, HeadObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const region = process.env.S3_REGION ?? 'auto';
const endpoint = process.env.S3_ENDPOINT_URL;
const accessKeyId = process.env.S3_ACCESS_KEY_ID;
const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;

export const bucketName = process.env.S3_BUCKET ?? 'family-tree-media';
export const cdnBaseUrl = (
  process.env.CDN_BASE_URL ?? `http://localhost:9000/${bucketName}`
).replace(/\/+$/, '');

export const s3 = new S3Client({
  region,
  ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
  ...(accessKeyId && secretAccessKey
    ? { credentials: { accessKeyId, secretAccessKey } }
    : {}),
});

export async function presignPutUrl(args: {
  key: string;
  mime: string;
  sizeBytes: number;
}) {
  const cmd = new PutObjectCommand({
    Bucket: bucketName,
    Key: args.key,
    ContentType: args.mime,
    ContentLength: args.sizeBytes,
  });
  return getSignedUrl(s3, cmd, { expiresIn: 60 * 10 });
}

export async function headObject(key: string) {
  try {
    const res = await s3.send(
      new HeadObjectCommand({ Bucket: bucketName, Key: key }),
    );
    return {
      exists: true as const,
      size: res.ContentLength ?? 0,
      mime: res.ContentType ?? 'application/octet-stream',
    };
  } catch {
    return { exists: false as const };
  }
}

export function cdnUrlFor(objectKey: string): string {
  return `${cdnBaseUrl}/${objectKey}`;
}
