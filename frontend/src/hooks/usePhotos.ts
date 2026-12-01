import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { LocalPhotoAttachment } from "@/db";
import { photoRepository } from "@/db/repositories/photoRepository";
import { syncRepository } from "@/db/repositories/syncRepository";
import { fetchPhotoBinary, syncPendingPhotoUploads } from "@/services/photo.service";
import { useUserStore } from "@/store";
import { syncEngine } from "@/sync";
import type { PhotoAttachmentItem, StagedPhotoAttachment } from "@/types";
import { dateKey } from "@/utils/calendar";
import { checkStorageQuotaAvailable } from "@/utils/photo.utils";

export function toPhotoAttachmentItem(local: LocalPhotoAttachment): PhotoAttachmentItem {
  return {
    id: local.id,
    userId: local.userId,
    noteId: local.noteId,
    date: local.date,
    originalFileName: local.originalFileName,
    mimeType: local.mimeType,
    fileSize: local.fileSize,
    width: local.width,
    height: local.height,
    caption: local.caption,
    sortOrder: local.sortOrder,
    remoteStorageKey: local.remoteStorageKey,
    uploadStatus: local.uploadStatus,
    uploadError: local.uploadError,
    createdAt: local.createdAt,
    updatedAt: local.localUpdatedAt,
  };
}

async function getEffectiveUserId(storeUserId?: string): Promise<string> {
  if (storeUserId) return storeUserId;
  const synced = await syncRepository.getSyncedUserId();
  if (synced) return synced;
  return "offline-user";
}

export function usePhotosByDateRange(startDate?: string, endDate?: string, date?: string) {
  const user = useUserStore((state) => state.user);

  const queryKey = useMemo(
    () => ["photos", "range", user?.id, startDate, endDate, date] as const,
    [user?.id, startDate, endDate, date]
  );

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const userId = await getEffectiveUserId(user?.id);
      const locals = await photoRepository.listByDateRange(userId, startDate, endDate, date);
      return locals.map(toPhotoAttachmentItem);
    },
  });

  const photos = query.data ?? [];

  const photosByDate = useMemo(() => {
    const list = query.data ?? [];
    const map: Record<string, PhotoAttachmentItem[]> = {};
    for (const p of list) {
      const key = dateKey(new Date(p.date));
      if (!map[key]) map[key] = [];
      map[key].push(p);
    }
    return map;
  }, [query.data]);

  return {
    ...query,
    photos,
    photosByDate,
  };
}

export function usePhotosByNote(noteId?: string) {
  const query = useQuery({
    queryKey: ["photos", "note", noteId] as const,
    enabled: Boolean(noteId),
    queryFn: async () => {
      if (!noteId) return [];
      const locals = await photoRepository.listByNoteId(noteId);
      return locals.map(toPhotoAttachmentItem);
    },
  });

  return {
    ...query,
    photos: query.data ?? [],
  };
}

export function usePhotoMutations() {
  const queryClient = useQueryClient();
  const user = useUserStore((state) => state.user);

  const invalidatePhotos = () => {
    queryClient.invalidateQueries({ queryKey: ["photos"] });
    queryClient.invalidateQueries({ queryKey: ["timeline"] });
    queryClient.invalidateQueries({ queryKey: ["global-search"] });
  };

  const attachPhotosMutation = useMutation({
    mutationFn: async (params: {
      noteId: string;
      date: string;
      stagedPhotos: StagedPhotoAttachment[];
    }) => {
      const { noteId, date, stagedPhotos } = params;
      if (stagedPhotos.length === 0) return [];

      const userId = await getEffectiveUserId(user?.id);
      const totalEstimatedBytes = stagedPhotos.reduce(
        (sum, p) => sum + p.originalBlob.size + p.thumbnailBlob.size,
        0
      );

      const quotaCheck = await checkStorageQuotaAvailable(totalEstimatedBytes);
      if (!quotaCheck.ok) {
        throw new Error(quotaCheck.message);
      }

      const created: PhotoAttachmentItem[] = [];
      const isAuthenticated = Boolean(user?.id);

      for (let i = 0; i < stagedPhotos.length; i++) {
        const staged = stagedPhotos[i];
        const now = new Date().toISOString();
        const photoId = staged.id || crypto.randomUUID();

        const localPhoto: LocalPhotoAttachment = {
          id: photoId,
          userId,
          noteId,
          date,
          originalFileName: staged.originalFileName,
          mimeType: staged.mimeType,
          fileSize: staged.fileSize,
          width: staged.width,
          height: staged.height,
          caption: staged.caption?.trim() || undefined,
          sortOrder: staged.sortOrder ?? i,
          remoteStorageKey: null,
          uploadStatus: isAuthenticated ? "pending" : "local-only",
          uploadError: null,
          createdAt: now,
          localUpdatedAt: now,
          serverUpdatedAt: null,
          syncStatus: "pending",
          deletedAt: null,
        };

        await photoRepository.upsertWithBlobs(localPhoto, {
          originalBlob: staged.originalBlob,
          thumbnailBlob: staged.thumbnailBlob,
        });

        await syncRepository.enqueue({
          operationId: crypto.randomUUID(),
          operation: "CREATE_PHOTO",
          entityId: photoId,
          payload: {
            noteId,
            date,
            originalFileName: localPhoto.originalFileName,
            mimeType: localPhoto.mimeType,
            fileSize: localPhoto.fileSize,
            width: localPhoto.width,
            height: localPhoto.height,
            caption: localPhoto.caption,
            sortOrder: localPhoto.sortOrder,
          },
        });

        created.push(toPhotoAttachmentItem(localPhoto));
      }

      syncEngine.trigger("attach-photos");
      return created;
    },
    onSuccess: invalidatePhotos,
  });

  const updatePhotoMutation = useMutation({
    mutationFn: async (params: {
      id: string;
      caption?: string;
      sortOrder?: number;
      date?: string;
    }) => {
      const existing = await photoRepository.getById(params.id);
      if (!existing) throw new Error("Photo not found");

      const now = new Date().toISOString();
      const updated: LocalPhotoAttachment = {
        ...existing,
        ...(params.caption !== undefined && { caption: params.caption.trim() || undefined }),
        ...(params.sortOrder !== undefined && { sortOrder: params.sortOrder }),
        ...(params.date !== undefined && { date: params.date }),
        localUpdatedAt: now,
        syncStatus: "pending",
      };

      await photoRepository.upsertMetadata(updated);

      await syncRepository.enqueue({
        operationId: crypto.randomUUID(),
        operation: "UPDATE_PHOTO",
        entityId: params.id,
        payload: {
          ...(params.caption !== undefined && { caption: updated.caption ?? "" }),
          ...(params.sortOrder !== undefined && { sortOrder: updated.sortOrder }),
          ...(params.date !== undefined && { date: updated.date }),
        },
      });

      syncEngine.trigger("update-photo");
      return toPhotoAttachmentItem(updated);
    },
    onSuccess: invalidatePhotos,
  });

  const deletePhotoMutation = useMutation({
    mutationFn: async (id: string) => {
      await photoRepository.softDelete(id);
      await syncRepository.enqueue({
        operationId: crypto.randomUUID(),
        operation: "DELETE_PHOTO",
        entityId: id,
        payload: {},
      });
      syncEngine.trigger("delete-photo");
    },
    onSuccess: invalidatePhotos,
  });

  const retryUpload = async (photoId: string) => {
    const userId = await getEffectiveUserId(user?.id);
    await photoRepository.markUploadStatus(photoId, "pending", undefined, null);
    invalidatePhotos();
    await syncPendingPhotoUploads(userId);
    invalidatePhotos();
  };

  return {
    attachPhotos: attachPhotosMutation.mutateAsync,
    updatePhoto: updatePhotoMutation.mutateAsync,
    deletePhoto: deletePhotoMutation.mutateAsync,
    retryUpload,
    isMutating:
      attachPhotosMutation.isPending ||
      updatePhotoMutation.isPending ||
      deletePhotoMutation.isPending,
  };
}

/**
 * Loads a photo Blob from IndexedDB (or falls back to authenticated remote fetch)
 * and safely manages the Object URL lifecycle with cleanup on unmount.
 */
export function usePhotoUrl(
  photoId: string | undefined,
  variant: "thumbnail" | "original" = "thumbnail"
): { url: string | null; isLoading: boolean; hasError: boolean } {
  const [url, setUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(photoId));
  const [hasError, setHasError] = useState<boolean>(false);

  useEffect(() => {
    if (!photoId) {
      setUrl(null);
      setIsLoading(false);
      setHasError(false);
      return;
    }

    let cancelled = false;
    let createdObjectUrl: string | null = null;

    setIsLoading(true);
    setHasError(false);

    async function load() {
      try {
        let blob =
          variant === "thumbnail"
            ? await photoRepository.getThumbnailBlob(photoId!)
            : await photoRepository.getOriginalBlob(photoId!);

        // Fallback to thumbnail if original isn't cached yet, or fetch from server
        if (!blob) {
          const meta = await photoRepository.getById(photoId!);
          if (meta?.remoteStorageKey && typeof navigator !== "undefined" && navigator.onLine) {
            try {
              const remoteBlob = await fetchPhotoBinary(photoId!, variant);
              blob = remoteBlob;
              const existingThumb =
                variant === "thumbnail"
                  ? remoteBlob
                  : (await photoRepository.getThumbnailBlob(photoId!)) ?? remoteBlob;
              const existingOrig =
                variant === "original"
                  ? remoteBlob
                  : await photoRepository.getOriginalBlob(photoId!);
              await photoRepository.saveBlobs(
                photoId!,
                meta.userId,
                existingOrig,
                existingThumb
              );
            } catch {
              // If original remote fetch fails, fall back to local thumbnail if available
              if (variant === "original") {
                blob = await photoRepository.getThumbnailBlob(photoId!);
              }
            }
          } else if (variant === "original") {
            blob = await photoRepository.getThumbnailBlob(photoId!);
          }
        }

        if (cancelled) return;

        if (!blob) {
          setUrl(null);
          setHasError(true);
          setIsLoading(false);
          return;
        }

        createdObjectUrl = URL.createObjectURL(blob);
        setUrl(createdObjectUrl);
        setIsLoading(false);
      } catch {
        if (!cancelled) {
          setUrl(null);
          setHasError(true);
          setIsLoading(false);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [photoId, variant]);

  return { url, isLoading, hasError };
}
