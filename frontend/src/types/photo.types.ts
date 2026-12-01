export type PhotoUploadStatus =
  | "local-only"
  | "pending"
  | "uploading"
  | "synced"
  | "failed";

export interface PhotoAttachmentItem {
  id: string;
  userId: string;
  noteId: string;
  date: string; // ISO string
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  width: number;
  height: number;
  caption?: string;
  sortOrder: number;
  remoteStorageKey?: string | null;
  uploadStatus: PhotoUploadStatus;
  uploadError?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StagedPhotoAttachment {
  /** Temporary client ID before or matching final photo ID */
  id: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  width: number;
  height: number;
  caption?: string;
  sortOrder: number;
  originalBlob: Blob;
  thumbnailBlob: Blob;
  previewUrl: string;
  isExisting?: boolean;
}

export interface PhotoValidationResult {
  valid: boolean;
  error?: string;
  detectedMimeType?: string;
}
