import fs from "fs/promises";
import path from "path";

/**
 * Private Object Storage Provider for Photo Memories.
 * Stores user-scoped photo binaries outside any public static directory.
 * Can be swapped to an S3/Supabase Storage adapter without changing controllers or sync.
 */
const STORAGE_ROOT = path.resolve(process.cwd(), "storage", "photos");

function sanitizeSegment(segment: string): string {
  return segment.replace(/[^a-zA-Z0-9_-]/g, "");
}

function resolveKeyPath(storageKey: string): string {
  const normalized = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.resolve(STORAGE_ROOT, normalized);
  if (!fullPath.startsWith(STORAGE_ROOT)) {
    throw new Error("Invalid storage key path");
  }
  return fullPath;
}

export function buildPhotoStorageKey(
  userId: string,
  photoId: string,
  variant: "original" | "thumbnail",
  ext: string
): string {
  const safeUser = sanitizeSegment(userId);
  const safePhoto = sanitizeSegment(photoId);
  const safeExt = sanitizeSegment(ext) || "bin";
  return `${safeUser}/${safePhoto}/${variant}.${safeExt}`;
}

export const photoStorage = {
  async putObject(storageKey: string, buffer: Buffer): Promise<void> {
    const filePath = resolveKeyPath(storageKey);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, buffer);
  },

  async getObject(storageKey: string): Promise<Buffer | null> {
    const filePath = resolveKeyPath(storageKey);
    try {
      return await fs.readFile(filePath);
    } catch (err: any) {
      if (err?.code === "ENOENT") return null;
      throw err;
    }
  },

  async deleteObject(storageKey: string): Promise<void> {
    const filePath = resolveKeyPath(storageKey);
    try {
      await fs.unlink(filePath);
    } catch (err: any) {
      if (err?.code !== "ENOENT") throw err;
    }
  },

  async deletePhotoFolder(userId: string, photoId: string): Promise<void> {
    const safeUser = sanitizeSegment(userId);
    const safePhoto = sanitizeSegment(photoId);
    const dirPath = resolveKeyPath(`${safeUser}/${safePhoto}`);
    try {
      await fs.rm(dirPath, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  },
};
