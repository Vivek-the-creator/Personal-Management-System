import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Calendar, FileText, Pencil, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PhotoThumbnail } from "@/components/photos/PhotoThumbnail";
import { PhotoFullscreenViewer } from "@/components/photos/PhotoFullscreenViewer";
import { usePhotosByNote } from "@/hooks";
import type { NoteItem } from "@/types";
import { sanitizeHtml } from "@/utils/html-sanitizer.utils";

interface NoteDetailModalProps {
  note: NoteItem | null;
  onClose: () => void;
  onEdit: (note: NoteItem) => void;
  onDelete: (noteId: string) => Promise<void>;
}

export function NoteDetailModal({
  note,
  onClose,
  onEdit,
  onDelete,
}: NoteDetailModalProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const { photos } = usePhotosByNote(note?.id);

  if (!note) return null;

  const dateStr = new Date(note.date).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const updatedStr = new Date(note.updatedAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  async function handleDelete() {
    if (!note) return;
    setIsDeleting(true);
    try {
      await onDelete(note.id);
      onClose();
    } finally {
      setIsDeleting(false);
      setShowConfirm(false);
    }
  }

  const cleanContentHtml = sanitizeHtml(note.content);

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/20 p-0 backdrop-blur-[2px] sm:items-center sm:p-4 md:p-6"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        role="dialog"
        aria-modal="true"
      >
        <button className="absolute inset-0" type="button" onClick={onClose} aria-label="Close" />

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="relative z-10 flex max-h-[88vh] sm:max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-border/60 bg-card p-5 shadow-xl"
        >
          {/* Header */}
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border/50 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-teal/12 text-brand-teal">
                <FileText className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-bold text-foreground">
                  {note.title || "Untitled Memory"}
                </h2>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5 text-brand-teal" /> {dateStr} · Updated at {updatedStr}
                </span>
              </div>
            </div>

            <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Sanitized Rich Text Content & Photo Memories */}
          <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
            {photos.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-brand-teal">
                  Photo Memories ({photos.length})
                </h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {photos.map((photo, idx) => (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => setViewerIndex(idx)}
                      className="group relative overflow-hidden rounded-xl border border-border/60 bg-muted/20 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label={`Open photo ${photo.caption || photo.originalFileName}`}
                    >
                      <PhotoThumbnail
                        photoId={photo.id}
                        alt={photo.caption || photo.originalFileName}
                        className="aspect-[4/3] w-full transition-transform duration-200 group-hover:scale-[1.03]"
                      />
                      {photo.caption && (
                        <p className="truncate border-t border-border/50 bg-card/90 px-2 py-1 text-[11px] text-foreground">
                          {photo.caption}
                        </p>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {note.content.trim() ? (
              <div
                className="prose dark:prose-invert prose-sm rounded-xl border border-border/55 bg-brand-lavender/35 p-4 text-foreground leading-relaxed dark:bg-brand-lavender/20"
                dangerouslySetInnerHTML={{ __html: cleanContentHtml }}
              />
            ) : (
              photos.length === 0 && (
                <div className="rounded-xl border border-dashed border-border/60 bg-muted/15 p-4 text-center text-xs text-muted-foreground">
                  Empty note
                </div>
              )
            )}
          </div>

          {/* Delete Confirmation Banner */}
          {showConfirm && (
            <div className="mt-4 shrink-0 rounded-xl border border-destructive/30 bg-destructive/8 p-3 text-xs text-destructive">
              <p className="font-semibold">Permanently delete this note?</p>
              <p className="mt-1">This action soft deletes the entry.</p>
              <div className="mt-3 flex justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => setShowConfirm(false)}>
                  Cancel
                </Button>
                <Button size="sm" variant="destructive" onClick={handleDelete} disabled={isDeleting}>
                  {isDeleting ? "Deleting..." : "Confirm Delete"}
                </Button>
              </div>
            </div>
          )}

          {/* Footer Actions */}
          {!showConfirm && (
            <div className="mt-4 flex shrink-0 justify-between gap-2 border-t border-border/60 pt-3">
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => setShowConfirm(true)}
              >
                <Trash2 className="h-4 w-4" /> Delete
              </Button>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={onClose}>
                  Close
                </Button>
                <Button size="sm" onClick={() => onEdit(note)}>
                  <Pencil className="h-4 w-4" /> Edit
                </Button>
              </div>
            </div>
          )}
        </motion.div>

        <PhotoFullscreenViewer
          photos={photos}
          initialIndex={viewerIndex ?? 0}
          open={viewerIndex !== null}
          onClose={() => setViewerIndex(null)}
        />
      </motion.div>
    </AnimatePresence>
  );
}
