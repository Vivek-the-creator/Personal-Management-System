import {
  db,
  type LocalPhotoAttachment,
  type LocalPhotoBlob,
  type SyncStatus,
} from "@/db";
import type { PhotoUploadStatus } from "@/types";

export class StorageQuotaExceededError extends Error {
  constructor(message = "Device storage is full. Free up space before attaching more photos.") {
    super(message);
    this.name = "StorageQuotaExceededError";
  }
}

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const name = (err as { name?: string }).name;
  const msg = (err as { message?: string }).message ?? "";
  return (
    name === "QuotaExceededError" ||
    name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    msg.toLowerCase().includes("quota")
  );
}

function sortPhotos(photos: LocalPhotoAttachment[]): LocalPhotoAttachment[] {
  return [...photos].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export const photoRepository = {
  /** List non-deleted photo attachments for a user within a date range or specific date */
  async listByDateRange(
    userId: string,
    startDate?: string,
    endDate?: string,
    date?: string
  ): Promise<LocalPhotoAttachment[]> {
    const all = await db.photos.where("userId").equals(userId).toArray();

    const filtered = all.filter((p) => {
      if (p.deletedAt) return false;
      const photoDate = p.date.split("T")[0];

      if (date) {
        return photoDate === date.split("T")[0];
      }
      if (startDate && photoDate < startDate.split("T")[0]) return false;
      if (endDate && photoDate > endDate.split("T")[0]) return false;
      return true;
    });

    return sortPhotos(filtered);
  },

  /** List non-deleted photo attachments for a specific note */
  async listByNoteId(noteId: string): Promise<LocalPhotoAttachment[]> {
    const all = await db.photos.where("noteId").equals(noteId).toArray();
    return sortPhotos(all.filter((p) => !p.deletedAt));
  },

  /** Get a single photo attachment by ID */
  async getById(id: string): Promise<LocalPhotoAttachment | undefined> {
    return db.photos.get(id);
  },

  /** Save photo metadata + binary blobs atomically, handling IndexedDB quota errors */
  async upsertWithBlobs(
    photo: LocalPhotoAttachment,
    blobs: Omit<LocalPhotoBlob, "photoId" | "userId" | "updatedAt">
  ): Promise<void> {
    try {
      await db.transaction("rw", db.photos, db.photoBlobs, async () => {
        await db.photos.put(photo);
        await db.photoBlobs.put({
          photoId: photo.id,
          userId: photo.userId,
          originalBlob: blobs.originalBlob,
          thumbnailBlob: blobs.thumbnailBlob,
          updatedAt: photo.localUpdatedAt,
        });
      });
    } catch (err) {
      if (isQuotaError(err)) {
        throw new StorageQuotaExceededError();
      }
      throw err;
    }
  },

  /** Upsert metadata only (used for caption/order updates and sync pull) */
  async upsertMetadata(photo: LocalPhotoAttachment): Promise<void> {
    await db.photos.put(photo);
  },

  /** Batch upsert metadata — used during sync pull */
  async batchUpsertMetadata(photos: LocalPhotoAttachment[]): Promise<void> {
    await db.photos.bulkPut(photos);
  },

  /** Retrieve thumbnail Blob for a photo */
  async getThumbnailBlob(photoId: string): Promise<Blob | null> {
    const record = await db.photoBlobs.get(photoId);
    return record?.thumbnailBlob ?? null;
  },

  /** Retrieve original Blob for a photo */
  async getOriginalBlob(photoId: string): Promise<Blob | null> {
    const record = await db.photoBlobs.get(photoId);
    return record?.originalBlob ?? null;
  },

  /** Save or update blobs for an existing photo (e.g., after remote pull download) */
  async saveBlobs(
    photoId: string,
    userId: string,
    originalBlob: Blob | null,
    thumbnailBlob: Blob
  ): Promise<void> {
    try {
      await db.photoBlobs.put({
        photoId,
        userId,
        originalBlob,
        thumbnailBlob,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      if (isQuotaError(err)) {
        throw new StorageQuotaExceededError();
      }
      throw err;
    }
  },

  /** Soft-delete a photo locally and remove its binary blobs to reclaim space */
  async softDelete(id: string): Promise<void> {
    const now = new Date().toISOString();
    await db.transaction("rw", db.photos, db.photoBlobs, async () => {
      await db.photos.where("id").equals(id).modify({
        deletedAt: now,
        localUpdatedAt: now,
        syncStatus: "pending" as SyncStatus,
      });
      await db.photoBlobs.delete(id);
    });
  },

  /** Soft-delete all photos belonging to a note */
  async softDeleteByNoteId(noteId: string): Promise<string[]> {
    const photos = await db.photos
      .where("noteId")
      .equals(noteId)
      .filter((p) => !p.deletedAt)
      .toArray();
    const ids = photos.map((p) => p.id);
    if (ids.length === 0) return [];

    const now = new Date().toISOString();
    await db.transaction("rw", db.photos, db.photoBlobs, async () => {
      await db.photos
        .where("noteId")
        .equals(noteId)
        .filter((p) => !p.deletedAt)
        .modify({
          deletedAt: now,
          localUpdatedAt: now,
          syncStatus: "pending" as SyncStatus,
        });
      await db.photoBlobs.bulkDelete(ids);
    });
    return ids;
  },

  /** Hard delete metadata and blobs */
  async hardDelete(id: string): Promise<void> {
    await db.transaction("rw", db.photos, db.photoBlobs, async () => {
      await db.photos.delete(id);
      await db.photoBlobs.delete(id);
    });
  },

  /** Update upload status */
  async markUploadStatus(
    id: string,
    uploadStatus: PhotoUploadStatus,
    remoteStorageKey?: string | null,
    uploadError?: string | null
  ): Promise<void> {
    await db.photos.where("id").equals(id).modify((p) => {
      p.uploadStatus = uploadStatus;
      if (remoteStorageKey !== undefined) p.remoteStorageKey = remoteStorageKey;
      if (uploadError !== undefined) p.uploadError = uploadError;
    });
  },

  /** Mark metadata as synced */
  async markSynced(id: string, serverUpdatedAt: string): Promise<void> {
    await db.photos.where("id").equals(id).modify({
      syncStatus: "synced" as SyncStatus,
      serverUpdatedAt,
    });
  },

  /** Get photos needing binary upload */
  async getPendingUploads(userId: string): Promise<LocalPhotoAttachment[]> {
    const all = await db.photos.where("userId").equals(userId).toArray();
    return sortPhotos(
      all.filter(
        (p) =>
          !p.deletedAt &&
          (p.uploadStatus === "pending" ||
            p.uploadStatus === "failed" ||
            p.uploadStatus === "uploading")
      )
    );
  },

  /** Clear all photos and blobs for a user (logout) */
  async clearForUser(userId: string): Promise<void> {
    await db.transaction("rw", db.photos, db.photoBlobs, async () => {
      await db.photos.where("userId").equals(userId).delete();
      await db.photoBlobs.where("userId").equals(userId).delete();
    });
  },
};
