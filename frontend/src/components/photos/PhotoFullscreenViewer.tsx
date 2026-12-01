import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  FileText,
  Loader2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePhotoUrl } from "@/hooks/usePhotos";
import type { PhotoAttachmentItem } from "@/types";
import { formatFileSize } from "@/utils/photo.utils";

export interface ViewerPhotoItem {
  id: string;
  noteId?: string;
  date: string;
  originalFileName: string;
  caption?: string;
  width?: number;
  height?: number;
  fileSize?: number;
  uploadStatus?: PhotoAttachmentItem["uploadStatus"];
  /** Optional direct object URL (used for unsaved staged previews in NoteEditorModal) */
  previewUrl?: string;
}

interface PhotoFullscreenViewerProps {
  photos: ViewerPhotoItem[];
  initialIndex?: number;
  open: boolean;
  onClose: () => void;
  onOpenNote?: (noteId: string) => void;
}

export function PhotoFullscreenViewer({
  photos,
  initialIndex = 0,
  open,
  onClose,
  onOpenNote,
}: PhotoFullscreenViewerProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const pushedHistoryRef = useRef(false);

  useEffect(() => {
    if (open) {
      const clamped = Math.max(0, Math.min(initialIndex, Math.max(0, photos.length - 1)));
      setCurrentIndex(clamped);
    }
  }, [open, initialIndex, photos.length]);

  const total = photos.length;
  const activePhoto = photos[currentIndex];

  const { url: loadedUrl, isLoading, hasError } = usePhotoUrl(
    open && activePhoto && !activePhoto.previewUrl ? activePhoto.id : undefined,
    "original"
  );
  const displayUrl = activePhoto?.previewUrl ?? loadedUrl;

  const goPrev = useCallback(() => {
    if (total <= 1) return;
    setCurrentIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  const goNext = useCallback(() => {
    if (total <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % total);
  }, [total]);

  // Prevent background page scroll while viewer is open
  useEffect(() => {
    if (!open || typeof document === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Browser back navigation support
  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    pushedHistoryRef.current = true;
    window.history.pushState({ doodoPhotoViewer: true }, "");

    const handlePopState = () => {
      pushedHistoryRef.current = false;
      onClose();
    };
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        if (window.history.state?.doodoPhotoViewer) {
          window.history.back();
        }
      }
    };
  }, [open, onClose]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose, goPrev, goNext]);

  function handleTouchStart(e: React.TouchEvent) {
    if (e.touches.length !== 1) return;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;

    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx > 0) goPrev();
      else goNext();
    }
  }

  const formattedDate = activePhoto
    ? new Date(activePhoto.date).toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "";

  return (
    <AnimatePresence>
      {open && activePhoto && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          role="dialog"
          aria-modal="true"
          aria-label="Photo viewer"
          className="fixed inset-0 z-[70] flex flex-col bg-[#0B1222]/96 text-white select-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {/* Top Bar */}
          <div className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium tabular-nums text-white/90">
                {currentIndex + 1} of {total}
              </span>
              <span className="inline-flex items-center gap-1.5 truncate text-xs text-white/80 sm:text-sm">
                <Calendar className="h-3.5 w-3.5 shrink-0" />
                {formattedDate}
              </span>
              {activePhoto.uploadStatus && (
                <span
                  className="hidden items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-white/75 sm:inline-flex"
                  title={`Sync status: ${activePhoto.uploadStatus}`}
                >
                  {activePhoto.uploadStatus === "synced" ? (
                    <Cloud className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <CloudOff className="h-3 w-3 text-amber-300" />
                  )}
                  {activePhoto.uploadStatus === "synced" ? "Synced" : "Saved locally"}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {onOpenNote && activePhoto.noteId && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    onClose();
                    onOpenNote(activePhoto.noteId!);
                  }}
                  className="h-9 gap-1.5 rounded-full bg-brand-teal px-3.5 text-xs font-semibold text-white shadow-lg hover:bg-brand-teal/90 hover:text-white"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Open Note</span>
                </Button>
              )}

              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={onClose}
                aria-label="Close photo viewer"
                className="h-10 w-10 rounded-full bg-white text-slate-900 shadow-lg hover:bg-white/90 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
          </div>

          {/* Main Image Viewport */}
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 py-2 sm:px-14">
            {total > 1 && (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={goPrev}
                aria-label="Previous photo"
                className="absolute left-2 z-10 h-11 w-11 rounded-full bg-black/45 text-white backdrop-blur-xs hover:bg-black/70 hover:text-white sm:left-4"
              >
                <ChevronLeft className="h-6 w-6" />
              </Button>
            )}

            <div className="flex h-full w-full items-center justify-center">
              {!displayUrl && isLoading && (
                <div className="flex flex-col items-center gap-2 text-white/70">
                  <Loader2 className="h-7 w-7 animate-spin" />
                  <span className="text-xs">Loading photo...</span>
                </div>
              )}

              {!displayUrl && !isLoading && hasError && (
                <div className="rounded-xl border border-white/15 bg-white/5 px-5 py-4 text-center text-xs text-white/80">
                  Unable to load this photograph offline.
                </div>
              )}

              {displayUrl && (
                <img
                  src={displayUrl}
                  alt={activePhoto.caption || activePhoto.originalFileName}
                  className="max-h-full max-w-full rounded-sm object-contain"
                />
              )}
            </div>

            {total > 1 && (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={goNext}
                aria-label="Next photo"
                className="absolute right-2 z-10 h-11 w-11 rounded-full bg-black/45 text-white backdrop-blur-xs hover:bg-black/70 hover:text-white sm:right-4"
              >
                <ChevronRight className="h-6 w-6" />
              </Button>
            )}
          </div>

          {/* Bottom Caption & Metadata Bar */}
          <div className="shrink-0 px-4 py-3 sm:px-6">
            <div className="mx-auto max-w-2xl rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-center backdrop-blur-md">
              {activePhoto.caption ? (
                <p className="text-sm font-medium text-white/95">
                  {activePhoto.caption}
                </p>
              ) : (
                <p className="text-xs text-white/65">
                  {activePhoto.originalFileName}
                  {activePhoto.width && activePhoto.height
                    ? ` · ${activePhoto.width}×${activePhoto.height}`
                    : ""}
                  {activePhoto.fileSize ? ` · ${formatFileSize(activePhoto.fileSize)}` : ""}
                </p>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
