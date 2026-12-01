import { API_BASE_URL } from "@/constants";
import { getOrRefreshToken } from "@/lib/api-client";
import { photoRepository } from "@/db/repositories/photoRepository";

export async function uploadPhotoBinary(
  photoId: string,
  variant: "original" | "thumbnail",
  blob: Blob,
  mimeType: string
): Promise<{ remoteStorageKey?: string | null }> {
  const token = await getOrRefreshToken();
  if (!token) {
    throw new Error("Authentication required for photo upload");
  }

  const url = `${API_BASE_URL}/photos/${encodeURIComponent(photoId)}/file?variant=${variant}`;
  const response = await fetch(url, {
    method: "PUT",
    credentials: "include",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": mimeType || blob.type || "image/jpeg",
    },
    body: blob,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error((body as { message?: string }).message ?? `Upload failed (${response.status})`);
  }

  const json = await response.json();
  return json.data ?? {};
}

export async function fetchPhotoBinary(
  photoId: string,
  variant: "original" | "thumbnail"
): Promise<Blob> {
  const token = await getOrRefreshToken();
  if (!token) {
    throw new Error("Authentication required to fetch photo");
  }

  const url = `${API_BASE_URL}/photos/${encodeURIComponent(photoId)}/file?variant=${variant}`;
  const response = await fetch(url, {
    method: "GET",
    credentials: "include",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch photo (${response.status})`);
  }

  return response.blob();
}

let _isUploadingBatch = false;

/**
 * Uploads all pending/failed/interrupted local photo binaries to the backend
 * once metadata has been synced. Safe to call repeatedly (idempotent).
 */
export async function syncPendingPhotoUploads(userId: string): Promise<void> {
  if (_isUploadingBatch) return;
  if (typeof navigator !== "undefined" && !navigator.onLine) return;

  _isUploadingBatch = true;
  try {
    const pending = await photoRepository.getPendingUploads(userId);
    for (const photo of pending) {
      // Wait until metadata record is synced to server before uploading binary
      if (photo.syncStatus !== "synced") continue;

      const originalBlob = await photoRepository.getOriginalBlob(photo.id);
      const thumbnailBlob = await photoRepository.getThumbnailBlob(photo.id);

      if (!originalBlob && !thumbnailBlob) {
        await photoRepository.markUploadStatus(photo.id, "failed", undefined, "Local image data missing");
        continue;
      }

      await photoRepository.markUploadStatus(photo.id, "uploading", undefined, null);

      try {
        let remoteKey = photo.remoteStorageKey ?? null;
        if (thumbnailBlob) {
          await uploadPhotoBinary(
            photo.id,
            "thumbnail",
            thumbnailBlob,
            thumbnailBlob.type || "image/webp"
          );
        }
        if (originalBlob) {
          const res = await uploadPhotoBinary(
            photo.id,
            "original",
            originalBlob,
            photo.mimeType || originalBlob.type || "image/jpeg"
          );
          if (res.remoteStorageKey) {
            remoteKey = res.remoteStorageKey;
          }
        }
        await photoRepository.markUploadStatus(photo.id, "synced", remoteKey, null);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Upload failed";
        await photoRepository.markUploadStatus(photo.id, "failed", undefined, message);
      }
    }
  } finally {
    _isUploadingBatch = false;
  }
}
