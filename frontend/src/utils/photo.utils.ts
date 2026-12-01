import type { PhotoValidationResult } from "@/types";

export const MAX_PHOTO_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB
export const MAX_PHOTO_DIMENSION_PX = 8000;
export const THUMBNAIL_MAX_PX = 240;
export const UPLOAD_MAX_PX = 2048;

export const SUPPORTED_PHOTO_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

/**
 * Inspects file magic bytes to verify the actual binary format matches a supported image type.
 * Prevents arbitrary files disguised with an image extension from being accepted.
 */
export function detectImageMimeFromBytes(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: RIFF....WEBP
  const isRiff =
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
  const isWebp =
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  if (isRiff && isWebp) {
    return "image/webp";
  }

  // HEIC / HEIF ftyp box check (not natively decodable in most browsers)
  const isFtyp =
    bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70;
  if (isFtyp) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase();
    if (["heic", "heix", "hevc", "hevx", "mif1", "msf1"].includes(brand)) {
      return "image/heic";
    }
  }

  return null;
}

export function validatePhotoBinary(
  bytes: Uint8Array,
  declaredMimeType: string,
  fileSize: number,
  fileName: string
): PhotoValidationResult {
  if (fileSize <= 0) {
    return { valid: false, error: `"${fileName}" is empty.` };
  }

  if (fileSize > MAX_PHOTO_FILE_SIZE_BYTES) {
    const mb = (fileSize / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: `"${fileName}" (${mb} MB) exceeds the 20 MB maximum file size.`,
    };
  }

  const detected = detectImageMimeFromBytes(bytes);
  if (!detected) {
    return {
      valid: false,
      error: `"${fileName}" is not a valid JPEG, PNG, or WebP image.`,
    };
  }

  if (detected === "image/heic") {
    return {
      valid: false,
      error: `"${fileName}" is HEIC/HEIF, which is not supported in this browser. Please convert to JPEG, PNG, or WebP.`,
    };
  }

  if (!SUPPORTED_PHOTO_MIME_TYPES.has(detected)) {
    return {
      valid: false,
      error: `Unsupported image format for "${fileName}". Supported: JPEG, PNG, WebP.`,
    };
  }

  // If browser provided a non-empty MIME type, ensure it isn't claiming a completely non-image type
  if (declaredMimeType && !declaredMimeType.startsWith("image/")) {
    return {
      valid: false,
      error: `"${fileName}" has an invalid file type (${declaredMimeType}).`,
    };
  }

  return { valid: true, detectedMimeType: detected };
}

export async function validatePhotoFile(file: File): Promise<PhotoValidationResult> {
  if (file.size === 0) {
    return { valid: false, error: `"${file.name}" is empty.` };
  }
  if (file.size > MAX_PHOTO_FILE_SIZE_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: `"${file.name}" (${mb} MB) exceeds the 20 MB maximum file size.`,
    };
  }

  const headerSlice = file.slice(0, 16);
  const buffer = await headerSlice.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  return validatePhotoBinary(bytes, file.type, file.size, file.name);
}

export async function checkStorageQuotaAvailable(
  estimatedBytesNeeded: number
): Promise<{ ok: boolean; message?: string }> {
  if (typeof navigator === "undefined" || !navigator.storage?.estimate) {
    return { ok: true };
  }
  try {
    const { quota, usage } = await navigator.storage.estimate();
    if (typeof quota === "number" && typeof usage === "number") {
      const remaining = quota - usage;
      // Keep a 5 MB safety buffer
      if (remaining < estimatedBytesNeeded + 5 * 1024 * 1024) {
        return {
          ok: false,
          message:
            "Not enough local storage space remaining on this device to save this photo.",
        };
      }
    }
  } catch {
    // Ignore estimate errors and let IndexedDB attempt write
  }
  return { ok: true };
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Failed to encode image."));
      },
      mimeType,
      quality
    );
  });
}

async function decodeImageBitmap(
  file: Blob
): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        close: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth,
        height: img.naturalHeight,
        draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
        close: () => URL.revokeObjectURL(url),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Unable to decode image."));
    };
    img.src = url;
  });
}

export interface ProcessedPhotoResult {
  originalBlob: Blob;
  thumbnailBlob: Blob;
  width: number;
  height: number;
  mimeType: string;
  fileSize: number;
}

/**
 * Validates, decodes (respecting EXIF orientation), strips EXIF/GPS metadata,
 * generates an optimized thumbnail, and prepares a compressed/clean original blob.
 */
export async function processPhotoFile(file: File): Promise<ProcessedPhotoResult> {
  const validation = await validatePhotoFile(file);
  if (!validation.valid || !validation.detectedMimeType) {
    throw new Error(validation.error || "Invalid image file.");
  }

  const detectedMime = validation.detectedMimeType;
  const decoded = await decodeImageBitmap(file);

  try {
    const { width: srcWidth, height: srcHeight } = decoded;
    if (
      srcWidth < 1 ||
      srcHeight < 1 ||
      srcWidth > MAX_PHOTO_DIMENSION_PX ||
      srcHeight > MAX_PHOTO_DIMENSION_PX
    ) {
      throw new Error(
        `"${file.name}" dimensions (${srcWidth}×${srcHeight}) exceed the ${MAX_PHOTO_DIMENSION_PX}px limit.`
      );
    }

    // 1. Generate thumbnail (max 240px on longest edge, aspect ratio preserved)
    const thumbScale = Math.min(1, THUMBNAIL_MAX_PX / Math.max(srcWidth, srcHeight));
    const thumbW = Math.max(1, Math.round(srcWidth * thumbScale));
    const thumbH = Math.max(1, Math.round(srcHeight * thumbScale));

    const thumbCanvas = document.createElement("canvas");
    thumbCanvas.width = thumbW;
    thumbCanvas.height = thumbH;
    const thumbCtx = thumbCanvas.getContext("2d");
    if (!thumbCtx) throw new Error("Canvas 2D context unavailable.");
    decoded.draw(thumbCtx, thumbW, thumbH);

    let thumbnailBlob: Blob;
    try {
      thumbnailBlob = await canvasToBlob(thumbCanvas, "image/webp", 0.78);
      if (thumbnailBlob.type !== "image/webp") {
        thumbnailBlob = await canvasToBlob(thumbCanvas, "image/jpeg", 0.8);
      }
    } catch {
      thumbnailBlob = await canvasToBlob(thumbCanvas, "image/jpeg", 0.8);
    }

    // 2. Generate clean original/upload copy (re-encoded via canvas to strip EXIF GPS & bake orientation)
    const uploadScale = Math.min(1, UPLOAD_MAX_PX / Math.max(srcWidth, srcHeight));
    const outW = Math.max(1, Math.round(srcWidth * uploadScale));
    const outH = Math.max(1, Math.round(srcHeight * uploadScale));

    const outCanvas = document.createElement("canvas");
    outCanvas.width = outW;
    outCanvas.height = outH;
    const outCtx = outCanvas.getContext("2d");
    if (!outCtx) throw new Error("Canvas 2D context unavailable.");
    decoded.draw(outCtx, outW, outH);

    const targetMime = detectedMime === "image/png" ? "image/png" : "image/jpeg";
    const quality = targetMime === "image/jpeg" ? 0.86 : 0.92;
    const originalBlob = await canvasToBlob(outCanvas, targetMime, quality);

    return {
      originalBlob,
      thumbnailBlob,
      width: outW,
      height: outH,
      mimeType: originalBlob.type || targetMime,
      fileSize: originalBlob.size,
    };
  } finally {
    decoded.close();
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
