import fs from "fs";
import path from "path";
import crypto from "crypto";

const UPLOAD_DIR = path.join(process.cwd(), "uploads");

export interface StoredFile {
  key: string;
  originalName: string;
  sizeBytes: number;
  mimeType: string;
  url: string;
}

interface S3Config {
  host: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl?: string;
}

function getS3Config(provider: string): S3Config | null {
  if (provider === "r2") {
    const accountId = (process.env.R2_ACCOUNT_ID || "").trim();
    const accessKeyId = (process.env.R2_ACCESS_KEY_ID || "").trim();
    const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || "").trim();
    const bucketName = (process.env.R2_BUCKET_NAME || "printflow-temp-files").trim();
    const publicUrl = (process.env.R2_PUBLIC_URL || "").trim();
    if (!accountId || !accessKeyId || !secretAccessKey) return null;
    return {
      host: `${accountId}.r2.cloudflarestorage.com`,
      region: "auto",
      accessKeyId,
      secretAccessKey,
      bucketName,
      publicUrl,
    };
  }

  if (provider === "b2" || provider === "s3") {
    const rawEndpoint = (process.env.S3_ENDPOINT || "").trim();
    const host = rawEndpoint.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
    const accessKeyId = (process.env.S3_ACCESS_KEY_ID || "").trim();
    const secretAccessKey = (process.env.S3_SECRET_ACCESS_KEY || "").trim();
    const bucketName = (process.env.S3_BUCKET_NAME || "printflow-temp-files").trim();
    const publicUrl = (process.env.S3_PUBLIC_URL || "").trim();
    const inferredRegion = host.match(/^s3\.([^.]+)\.backblazeb2\.com$/i)?.[1] || "us-east-1";
    const region = (process.env.S3_REGION || inferredRegion).trim();
    if (!host || !accessKeyId || !secretAccessKey || !bucketName) return null;
    return { host, region, accessKeyId, secretAccessKey, bucketName, publicUrl };
  }

  return null;
}

function isObjectStorageProvider(provider: string): boolean {
  return provider === "r2" || provider === "b2" || provider === "s3";
}

function hmacSha256(key: string | Buffer, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data).digest();
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function signS3Request(
  cfg: S3Config,
  method: "PUT" | "GET" | "DELETE",
  key: string,
  payloadHash: string,
  contentType?: string
): { endpoint: string; headers: Record<string, string> } {
  const host = cfg.host;
  const strictEncode = (s: string) =>
    encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  const canonicalUri = `/${cfg.bucketName}/${strictEncode(key).replace(/%2F/g, "/")}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const region = cfg.region;
  const service = "s3";

  const headersToSign: Record<string, string> = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (contentType) {
    headersToSign["content-type"] = contentType;
  }

  const sortedKeys = Object.keys(headersToSign).sort();
  const canonicalHeaders = sortedKeys.map((k) => `${k}:${headersToSign[k]}\n`).join("");
  const signedHeaders = sortedKeys.join(";");

  const canonicalRequest = [
    method,
    canonicalUri,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${cfg.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto
    .createHmac("sha256", kSigning)
    .update(stringToSign)
    .digest("hex");

  return {
    endpoint: `https://${host}${canonicalUri}`,
    headers: {
      ...headersToSign,
      Authorization: `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
  };
}

export class StorageService {
  private static initLocalDir() {
    if (!fs.existsSync(UPLOAD_DIR)) {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    }
  }

  private static resolveLocalPath(key: string): string | null {
    if (!key || key.includes("..") || key.includes("/") || key.includes("\\")) {
      return null;
    }
    const root = path.resolve(UPLOAD_DIR);
    const resolved = path.resolve(root, key);
    if (!resolved.startsWith(root + path.sep)) {
      return null;
    }
    return resolved;
  }

  /**
   * Save an uploaded file buffer to storage (local dev or Cloudflare R2 / Backblaze B2)
   */
  static async saveFile(
    fileBuffer: Buffer,
    originalName: string,
    mimeType: string
  ): Promise<StoredFile> {
    const ext = path.extname(originalName) || (mimeType.includes("pdf") ? ".pdf" : ".bin");
    const uniqueId = crypto.randomUUID();
    const key = `${uniqueId}${ext}`;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const provider = process.env.STORAGE_PROVIDER || "local";

    if (isObjectStorageProvider(provider)) {
      const s3 = getS3Config(provider);
      if (!s3) {
        throw new Error(
          provider === "r2"
            ? "Cloudflare R2 credentials (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY) are missing."
            : "S3/Backblaze B2 credentials (S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_BUCKET_NAME) are missing."
        );
      }

      const contentType = mimeType || "application/octet-stream";
      const { endpoint, headers } = signS3Request(
        s3,
        "PUT",
        key,
        sha256Hex(fileBuffer),
        contentType
      );

      const res = await fetch(endpoint, {
        method: "PUT",
        headers,
        body: new Uint8Array(fileBuffer),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => res.statusText);
        throw new Error(`Object storage (${provider}) upload failed (${res.status}): ${text}`);
      }

      const url = s3.publicUrl
        ? `${s3.publicUrl.replace(/\/$/, "")}/${key}`
        : `${appUrl}/api/files/${key}`;

      return {
        key,
        originalName,
        sizeBytes: fileBuffer.length,
        mimeType: contentType,
        url,
      };
    }

    // Default local filesystem storage
    this.initLocalDir();
    const filePath = path.join(UPLOAD_DIR, key);
    await fs.promises.writeFile(filePath, fileBuffer);

    return {
      key,
      originalName,
      sizeBytes: fileBuffer.length,
      mimeType,
      url: `${appUrl}/api/files/${key}`,
    };
  }

  /**
   * Read file stream or buffer for download/agent polling
   */
  static async getFile(key: string): Promise<{ buffer: Buffer; filePath: string } | null> {
    const provider = process.env.STORAGE_PROVIDER || "local";

    if (isObjectStorageProvider(provider)) {
      const s3 = getS3Config(provider);
      if (!s3) return null;
      const { endpoint, headers } = signS3Request(s3, "GET", key, sha256Hex(""));
      const res = await fetch(endpoint, { method: "GET", headers });
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      return { buffer: Buffer.from(arr), filePath: endpoint };
    }

    const filePath = this.resolveLocalPath(key);
    if (!filePath || !fs.existsSync(filePath)) {
      return null;
    }
    const buffer = await fs.promises.readFile(filePath);
    return { buffer, filePath };
  }

  /**
   * Purge temporary file after printing or on expiry timeout
   */
  static async deleteFile(key: string): Promise<boolean> {
    const provider = process.env.STORAGE_PROVIDER || "local";

    if (isObjectStorageProvider(provider)) {
      const s3 = getS3Config(provider);
      if (!s3) return false;
      try {
        const { endpoint, headers } = signS3Request(s3, "DELETE", key, sha256Hex(""));
        const res = await fetch(endpoint, { method: "DELETE", headers });
        return res.ok || res.status === 204;
      } catch (err) {
        console.error(`[Storage ${provider}] Failed to delete temporary file ${key}:`, err);
        return false;
      }
    }

    const filePath = this.resolveLocalPath(key);
    if (!filePath) return false;
    try {
      if (fs.existsSync(filePath)) {
        await fs.promises.unlink(filePath);
        return true;
      }
    } catch (err) {
      console.error(`[Storage] Failed to delete temporary file ${key}:`, err);
    }
    return false;
  }
}
