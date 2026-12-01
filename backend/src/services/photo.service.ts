import { prisma } from "../config/prisma";
import { AppError } from "../middlewares/error.middleware";
import { buildPhotoStorageKey, photoStorage } from "./storage.service";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB

function getExtensionForMime(mimeType: string): string {
  switch (mimeType) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    default:
      return "bin";
  }
}

/**
 * Validate magic bytes of uploaded image buffer so disguised files are rejected.
 */
export function hasValidImageMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;
  if (mimeType === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (mimeType === "image/webp") {
    return (
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

export async function uploadPhotoBinary(params: {
  userId: string;
  photoId: string;
  variant: "original" | "thumbnail";
  mimeType: string;
  buffer: Buffer;
}) {
  const { userId, photoId, variant, mimeType, buffer } = params;

  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    throw new AppError(400, "Unsupported image format");
  }
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    throw new AppError(400, "Invalid image file size");
  }
  if (!hasValidImageMagicBytes(buffer, mimeType)) {
    throw new AppError(400, "File content does not match declared image format");
  }

  const photo = await prisma.photoAttachment.findFirst({
    where: { id: photoId, userId, deletedAt: null },
  });
  if (!photo) {
    throw new AppError(404, "Photo attachment not found");
  }

  const ext = getExtensionForMime(mimeType);
  const storageKey = buildPhotoStorageKey(userId, photoId, variant, ext);
  await photoStorage.putObject(storageKey, buffer);

  if (variant === "original") {
    const updated = await prisma.photoAttachment.update({
      where: { id: photoId },
      data: {
        remoteStorageKey: storageKey,
        fileSize: buffer.length,
      },
    });
    return {
      id: updated.id,
      remoteStorageKey: updated.remoteStorageKey,
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  return {
    id: photo.id,
    thumbnailKey: storageKey,
    updatedAt: photo.updatedAt.toISOString(),
  };
}

export async function getPhotoBinary(params: {
  userId: string;
  photoId: string;
  variant: "original" | "thumbnail";
}): Promise<{ buffer: Buffer; mimeType: string; fileName: string }> {
  const { userId, photoId, variant } = params;

  const photo = await prisma.photoAttachment.findFirst({
    where: { id: photoId, userId, deletedAt: null },
  });

  if (!photo) {
    throw new AppError(404, "Photo attachment not found");
  }

  const ext = getExtensionForMime(photo.mimeType);
  const candidateKeys =
    variant === "original"
      ? [
          photo.remoteStorageKey,
          buildPhotoStorageKey(userId, photoId, "original", ext),
        ].filter((k): k is string => Boolean(k))
      : [
          buildPhotoStorageKey(userId, photoId, "thumbnail", "webp"),
          buildPhotoStorageKey(userId, photoId, "thumbnail", "jpg"),
          buildPhotoStorageKey(userId, photoId, "thumbnail", ext),
        ];

  for (const key of candidateKeys) {
    const buffer = await photoStorage.getObject(key);
    if (buffer) {
      const mimeType =
        variant === "thumbnail" && key.endsWith(".webp")
          ? "image/webp"
          : variant === "thumbnail" && key.endsWith(".jpg")
            ? "image/jpeg"
            : photo.mimeType;
      return {
        buffer,
        mimeType,
        fileName: photo.originalFileName,
      };
    }
  }

  throw new AppError(404, "Photo binary not found");
}
