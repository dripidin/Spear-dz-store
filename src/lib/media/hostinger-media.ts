/**
 * Spear DZ — Media Storage Engine (Supabase Storage `product-images` + local-dev fallback)
 *
 * Fail-Closed Media Architecture:
 * 1. Primary: Supabase Storage bucket `product-images` (`products/<filename>`, `branding/<filename>`).
 * 2. Local-dev fallback (only when NODE_ENV !== 'production' or MEDIA_STORAGE_PROVIDER=local-dev): `public/uploads/`.
 */

import { getDatabaseClient, isDatabaseConfigured, resolveSupabaseConfig } from "@/lib/db";
import { getMediaSettingsInternal } from "@/lib/settings/server";
import { clampMaxUploadSizeMb } from "@/lib/settings/settings-store";

import { inspectImageBuffer } from "./image-metadata";
import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";

export type MediaFolder = "products" | "branding";
export type MediaProviderMode = "supabase-storage" | "local-dev" | "hostinger-fs" | "hostinger-bridge";

export interface MediaAssetItem {
  folder: MediaFolder;
  filename: string;
  url: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  mimeType: string;
  updatedAt: string;
}

export interface MediaUploadResult {
  item: MediaAssetItem;
  url: string;
  provider: MediaProviderMode;
}

const SUPABASE_MEDIA_BUCKET = "product-images";
const ALLOWED_FOLDERS = new Set<MediaFolder>(["products", "branding"]);
const ALLOWED_EXT_RE = /\.(jpg|jpeg|png|webp|gif|avif)$/i;
const SAFE_FILENAME_RE = /^[a-z0-9][a-z0-9._-]{0,115}\.(jpg|jpeg|png|webp|gif|avif)$/i;

function inferMimeFromExt(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  if (ext === ".avif") return "image/avif";
  return "image/jpeg";
}

export function sanitizeMediaFolder(value: unknown, fallback: MediaFolder = "products"): MediaFolder {
  const clean = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (ALLOWED_FOLDERS.has(clean as MediaFolder)) {
    return clean as MediaFolder;
  }
  return fallback;
}

export function slugifyMediaStem(input: string): string {
  const cleaned = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned || "image";
}

export function assertSafeFilename(filename: string): string {
  const raw = String(filename || "").trim();
  if (!raw || raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error("اسم الملف غير صالح.");
  }
  if (!SAFE_FILENAME_RE.test(raw)) {
    throw new Error("اسم الملف يحتوي على أحرف أو امتداد غير مسموح به.");
  }
  return raw;
}

export function buildMediaPublicUrl(publicBaseUrl: string, folder: MediaFolder, filename: string): string {
  const base = publicBaseUrl.replace(/\/+$/, "");
  return `${base}/${folder}/${encodeURIComponent(filename)}`;
}

function getLocalDevUploadsDir(): string {
  const cwd = process.cwd();
  const inner = path.join(cwd, "next-shadcn-admin-dashboard-baseui-main", "public", "uploads");
  if (fs.existsSync(path.join(cwd, "next-shadcn-admin-dashboard-baseui-main", "public"))) {
    return inner;
  }
  return path.join(cwd, "public", "uploads");
}

export interface ResolvedMediaBackend {
  mode: MediaProviderMode;
  fsRootDir: string | null;
  publicBaseUrl: string;
  bucketName: string;
}

export async function resolveMediaBackend(): Promise<ResolvedMediaBackend> {
  const forced = (process.env.MEDIA_STORAGE_PROVIDER || "").trim().toLowerCase();

  if (forced !== "local-dev" && isDatabaseConfigured()) {
    const cfg = resolveSupabaseConfig();
    const explicitBase = (process.env.MEDIA_PUBLIC_BASE_URL || "").trim().replace(/\/+$/, "");
    const publicBaseUrl =
      explicitBase ||
      (cfg
        ? `${cfg.url.replace(/\/+$/, "")}/storage/v1/object/public/${SUPABASE_MEDIA_BUCKET}`
        : `https://supabase.local/storage/v1/object/public/${SUPABASE_MEDIA_BUCKET}`);

    return {
      mode: "supabase-storage",
      fsRootDir: null,
      publicBaseUrl,
      bucketName: SUPABASE_MEDIA_BUCKET,
    };
  }

  if (process.env.NODE_ENV !== "production" || forced === "local-dev") {
    return {
      mode: "local-dev",
      fsRootDir: getLocalDevUploadsDir(),
      publicBaseUrl: "/uploads",
      bucketName: SUPABASE_MEDIA_BUCKET,
    };
  }

  throw new Error(
    "تعذر الوصول إلى مخزن الوسائط (Supabase Storage). تأكد من إعداد SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY.",
  );
}

async function resolveMaxUploadBytes(explicitMaxMb?: number): Promise<{ maxMb: number; maxBytes: number }> {
  if (explicitMaxMb !== undefined) {
    const clamped = clampMaxUploadSizeMb(explicitMaxMb);
    return { maxMb: clamped, maxBytes: clamped * 1024 * 1024 };
  }
  const settings = await getMediaSettingsInternal().catch(() => ({
    maxUploadSizeMb: 10,
    webpCompressionEnabled: true,
    webpQuality: 0.85,
  }));
  const clamped = clampMaxUploadSizeMb(settings.maxUploadSizeMb);
  return { maxMb: clamped, maxBytes: clamped * 1024 * 1024 };
}

async function writeAtomicFsFile(
  rootDir: string,
  folder: MediaFolder,
  filename: string,
  bytes: Buffer,
  publicBaseUrl: string,
): Promise<MediaAssetItem> {
  const folderDir = path.join(rootDir, folder);
  await fsp.mkdir(folderDir, { recursive: true });
  const targetPath = path.join(folderDir, filename);
  const stagePath = path.join(folderDir, `.tmp-${crypto.randomBytes(8).toString("hex")}-${filename}`);

  try {
    await fsp.writeFile(stagePath, bytes);
    await fsp.chmod(stagePath, 0o644).catch(() => undefined);
    await fsp.rename(stagePath, targetPath);
  } catch (err) {
    await fsp.unlink(stagePath).catch(() => undefined);
    throw err;
  }

  const stat = await fsp.stat(targetPath);
  const inspected = inspectImageBuffer(bytes);
  return {
    folder,
    filename,
    url: buildMediaPublicUrl(publicBaseUrl, folder, filename),
    sizeBytes: stat.size,
    width: inspected.width,
    height: inspected.height,
    mimeType: inspected.mimeType,
    updatedAt: stat.mtime.toISOString(),
  };
}

function resolveSupabasePublicUrl(
  storageBucket: ReturnType<ReturnType<typeof getDatabaseClient>["storage"]["from"]>,
  backend: ResolvedMediaBackend,
  folder: MediaFolder,
  filename: string,
): string {
  const objectPath = `${folder}/${filename}`;
  const pub = storageBucket.getPublicUrl(objectPath);
  return pub?.data?.publicUrl || buildMediaPublicUrl(backend.publicBaseUrl, folder, filename);
}

export async function uploadMediaBuffer(params: {
  bytes: Buffer;
  name?: string;
  folder?: MediaFolder;
  claimedMime?: string | null;
  maxUploadSizeMb?: number;
}): Promise<MediaUploadResult> {
  const folder = sanitizeMediaFolder(params.folder, "products");
  const { maxMb, maxBytes } = await resolveMaxUploadBytes(params.maxUploadSizeMb);

  if (!params.bytes || params.bytes.length === 0) {
    throw new Error("الملف المرفوع فارغ.");
  }
  if (params.bytes.length > maxBytes) {
    throw new Error(
      `حجم الصورة (${(params.bytes.length / (1024 * 1024)).toFixed(2)} MB) يتجاوز الحد الأقصى المضبوط في لوحة التحكم (${maxMb} MB).`,
    );
  }

  const inspected = inspectImageBuffer(params.bytes, params.claimedMime);
  const stem = slugifyMediaStem(params.name ?? "image");
  const uniquePrefix = `${Date.now().toString(36)}-${crypto.randomBytes(4).toString("hex")}`;
  const filename = assertSafeFilename(`${uniquePrefix}-${stem}.${inspected.ext}`);

  const backend = await resolveMediaBackend();

  if (backend.mode === "supabase-storage") {
    const supabase = getDatabaseClient();
    const bucket = supabase.storage.from(backend.bucketName);
    const objectPath = `${folder}/${filename}`;

    let { error } = await bucket.upload(objectPath, params.bytes, {
      contentType: inspected.mimeType,
      cacheControl: "31536000",
      upsert: false,
    });

    if (error && /bucket not found/i.test(error.message || "")) {
      await supabase.storage.createBucket(backend.bucketName, { public: true }).catch(() => undefined);
      const retry = await bucket.upload(objectPath, params.bytes, {
        contentType: inspected.mimeType,
        cacheControl: "31536000",
        upsert: false,
      });
      error = retry.error;
    }

    if (error) {
      throw new Error(`فشل رفع الصورة إلى Supabase Storage: ${error.message}`);
    }

    const url = resolveSupabasePublicUrl(bucket, backend, folder, filename);
    const item: MediaAssetItem = {
      folder,
      filename,
      url,
      sizeBytes: params.bytes.length,
      width: inspected.width,
      height: inspected.height,
      mimeType: inspected.mimeType,
      updatedAt: new Date().toISOString(),
    };
    return { item, url, provider: "supabase-storage" };
  }

  if (backend.mode === "local-dev" && backend.fsRootDir) {
    const item = await writeAtomicFsFile(backend.fsRootDir, folder, filename, params.bytes, backend.publicBaseUrl);
    return { item, url: item.url, provider: "local-dev" };
  }

  throw new Error("لا توجد قناة صالحة لتخزين الوسائط.");
}

export async function uploadMediaDataUrl(params: {
  dataUrl: string;
  name?: string;
  folder?: MediaFolder;
  maxUploadSizeMb?: number;
}): Promise<MediaUploadResult> {
  const match = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(params.dataUrl.trim());
  if (!match) {
    throw new Error("صيغة البيانات غير صالحة (يجب أن تكون صورة Base64).");
  }
  const [, claimedMime, base64Body] = match;
  if (claimedMime.toLowerCase().includes("svg")) {
    throw new Error("ملفات SVG غير مدعومة لأسباب أمنية. يرجى رفع PNG أو JPG أو WebP.");
  }
  const bytes = Buffer.from(base64Body, "base64");
  return uploadMediaBuffer({
    bytes,
    name: params.name,
    folder: params.folder,
    claimedMime,
    maxUploadSizeMb: params.maxUploadSizeMb,
  });
}

async function listFsAssets(rootDir: string, publicBaseUrl: string): Promise<MediaAssetItem[]> {
  const items: MediaAssetItem[] = [];
  for (const folder of ["products", "branding"] as MediaFolder[]) {
    const dir = path.join(rootDir, folder);
    if (!fs.existsSync(dir)) continue;
    const entries = await fsp.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || entry.name.startsWith(".") || !ALLOWED_EXT_RE.test(entry.name)) continue;
      if (!SAFE_FILENAME_RE.test(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      try {
        const [stat, bytes] = await Promise.all([fsp.stat(fullPath), fsp.readFile(fullPath)]);
        const inspected = inspectImageBuffer(bytes);
        items.push({
          folder,
          filename: entry.name,
          url: buildMediaPublicUrl(publicBaseUrl, folder, entry.name),
          sizeBytes: stat.size,
          width: inspected.width,
          height: inspected.height,
          mimeType: inspected.mimeType,
          updatedAt: stat.mtime.toISOString(),
        });
      } catch {
        // Ignore corrupted or non-image stray files
      }
    }
  }
  return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

async function listSupabaseAssets(backend: ResolvedMediaBackend): Promise<MediaAssetItem[]> {
  const supabase = getDatabaseClient();
  const bucket = supabase.storage.from(backend.bucketName);
  const items: MediaAssetItem[] = [];

  for (const folder of ["products", "branding"] as MediaFolder[]) {
    const { data, error } = await bucket.list(folder, {
      limit: 1000,
      sortBy: { column: "updated_at", order: "desc" },
    });
    if (error) {
      if (/bucket not found/i.test(error.message || "")) continue;
      throw new Error(`تعذر قراءة قائمة الوسائط من Supabase Storage: ${error.message}`);
    }
    for (const entry of data ?? []) {
      if (!entry.name || entry.name.startsWith(".") || !ALLOWED_EXT_RE.test(entry.name)) continue;
      if (!SAFE_FILENAME_RE.test(entry.name)) continue;
      const meta = (entry.metadata ?? {}) as Record<string, unknown>;
      items.push({
        folder,
        filename: entry.name,
        url: resolveSupabasePublicUrl(bucket, backend, folder, entry.name),
        sizeBytes: Number(meta.size ?? 0) || 0,
        width: null,
        height: null,
        mimeType: typeof meta.mimetype === "string" ? meta.mimetype : inferMimeFromExt(entry.name),
        updatedAt: String(entry.updated_at || entry.created_at || new Date().toISOString()),
      });
    }
  }

  return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function listMediaAssets(): Promise<{
  provider: MediaProviderMode;
  publicBaseUrl: string;
  items: MediaAssetItem[];
}> {
  const backend = await resolveMediaBackend();

  if (backend.mode === "supabase-storage") {
    const items = await listSupabaseAssets(backend);
    return { provider: "supabase-storage", publicBaseUrl: backend.publicBaseUrl, items };
  }

  if (backend.mode === "local-dev" && backend.fsRootDir) {
    const items = await listFsAssets(backend.fsRootDir, backend.publicBaseUrl);
    return { provider: "local-dev", publicBaseUrl: backend.publicBaseUrl, items };
  }

  return { provider: backend.mode, publicBaseUrl: backend.publicBaseUrl, items: [] };
}

export async function renameMediaAsset(params: {
  folder: MediaFolder;
  filename: string;
  newName: string;
}): Promise<{ oldUrl: string; newUrl: string; item: MediaAssetItem; provider: MediaProviderMode }> {
  const folder = sanitizeMediaFolder(params.folder);
  const oldFilename = assertSafeFilename(params.filename);
  const currentExt = path.extname(oldFilename).replace(/^\./, "").toLowerCase();

  // Preserve original binary extension so file content and extension never diverge
  const sanitizedStem = slugifyMediaStem(params.newName);
  const targetFilename = assertSafeFilename(`${sanitizedStem}.${currentExt}`);

  const backend = await resolveMediaBackend();

  if (backend.mode === "supabase-storage") {
    const supabase = getDatabaseClient();
    const bucket = supabase.storage.from(backend.bucketName);
    const oldPath = `${folder}/${oldFilename}`;
    const newPath = `${folder}/${targetFilename}`;
    const oldUrl = resolveSupabasePublicUrl(bucket, backend, folder, oldFilename);
    const newUrl = resolveSupabasePublicUrl(bucket, backend, folder, targetFilename);

    const { data: sourceMatches, error: srcListErr } = await bucket.list(folder, { search: oldFilename });
    if (srcListErr) {
      throw new Error(`تعذر التحقق من الملف في Supabase Storage: ${srcListErr.message}`);
    }
    const sourceEntry = (sourceMatches ?? []).find((entry) => entry.name === oldFilename);
    if (!sourceEntry) {
      throw new Error("الملف المطلوب إعادة تسميته غير موجود.");
    }

    if (oldPath !== newPath) {
      const { data: targetMatches } = await bucket.list(folder, { search: targetFilename });
      if ((targetMatches ?? []).some((entry) => entry.name === targetFilename)) {
        throw new Error("يوجد ملف آخر بنفس هذا الاسم بالفعل. اختر اسماً مختلفاً.");
      }

      const { error: moveErr } = await bucket.move(oldPath, newPath);
      if (moveErr) {
        throw new Error(`فشلت إعادة التسمية في Supabase Storage: ${moveErr.message}`);
      }
    }

    const meta = (sourceEntry.metadata ?? {}) as Record<string, unknown>;
    return {
      oldUrl,
      newUrl,
      provider: "supabase-storage",
      item: {
        folder,
        filename: targetFilename,
        url: newUrl,
        sizeBytes: Number(meta.size ?? 0) || 0,
        width: null,
        height: null,
        mimeType: typeof meta.mimetype === "string" ? meta.mimetype : inferMimeFromExt(targetFilename),
        updatedAt: new Date().toISOString(),
      },
    };
  }

  if (backend.mode === "local-dev" && backend.fsRootDir) {
    const dir = path.join(backend.fsRootDir, folder);
    const oldPath = path.join(dir, oldFilename);
    const newPath = path.join(dir, targetFilename);
    if (!fs.existsSync(oldPath)) throw new Error("الملف المطلوب إعادة تسميته غير موجود.");
    if (oldPath !== newPath && fs.existsSync(newPath)) {
      throw new Error("يوجد ملف آخر بنفس هذا الاسم بالفعل. اختر اسماً مختلفاً.");
    }
    if (oldPath !== newPath) await fsp.rename(oldPath, newPath);
    const [stat, bytes] = await Promise.all([fsp.stat(newPath), fsp.readFile(newPath)]);
    const inspected = inspectImageBuffer(bytes);
    const oldUrl = buildMediaPublicUrl(backend.publicBaseUrl, folder, oldFilename);
    const newUrl = buildMediaPublicUrl(backend.publicBaseUrl, folder, targetFilename);
    return {
      oldUrl,
      newUrl,
      provider: "local-dev",
      item: {
        folder,
        filename: targetFilename,
        url: newUrl,
        sizeBytes: stat.size,
        width: inspected.width,
        height: inspected.height,
        mimeType: inspected.mimeType,
        updatedAt: stat.mtime.toISOString(),
      },
    };
  }

  throw new Error("تعذر تنفيذ إعادة التسمية.");
}

export async function deleteMediaAsset(params: {
  folder: MediaFolder;
  filename: string;
}): Promise<{ deleted: true; url: string; provider: MediaProviderMode }> {
  const folder = sanitizeMediaFolder(params.folder);
  const filename = assertSafeFilename(params.filename);
  const backend = await resolveMediaBackend();

  if (backend.mode === "supabase-storage") {
    const supabase = getDatabaseClient();
    const bucket = supabase.storage.from(backend.bucketName);
    const objectPath = `${folder}/${filename}`;
    const publicUrl = resolveSupabasePublicUrl(bucket, backend, folder, filename);

    const { data: matches, error: listErr } = await bucket.list(folder, { search: filename });
    if (listErr) {
      throw new Error(`تعذر التحقق من الملف في Supabase Storage: ${listErr.message}`);
    }
    if (!(matches ?? []).some((entry) => entry.name === filename)) {
      throw new Error("الملف غير موجود.");
    }

    const { error: rmErr } = await bucket.remove([objectPath]);
    if (rmErr) {
      throw new Error(`فشل حذف الملف من Supabase Storage: ${rmErr.message}`);
    }

    return { deleted: true, url: publicUrl, provider: "supabase-storage" };
  }

  const publicUrl = buildMediaPublicUrl(backend.publicBaseUrl, folder, filename);
  if (backend.mode === "local-dev" && backend.fsRootDir) {
    const targetPath = path.join(backend.fsRootDir, folder, filename);
    if (!fs.existsSync(targetPath)) throw new Error("الملف غير موجود.");
    await fsp.unlink(targetPath);
    return { deleted: true, url: publicUrl, provider: "local-dev" };
  }

  throw new Error("تعذر تنفيذ الحذف.");
}
