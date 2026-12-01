import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, BookOpen, Camera, Check, ImagePlus, Loader2, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichTextEditor } from "@/components/notes/RichTextEditor";
import { PhotoCropModal } from "@/components/photos/PhotoCropModal";
import { PhotoThumbnail } from "@/components/photos/PhotoThumbnail";
import {
  PhotoFullscreenViewer,
  type ViewerPhotoItem,
} from "@/components/photos/PhotoFullscreenViewer";
import { useMediaQuery, usePhotoMutations, usePhotosByNote } from "@/hooks";
import type { NoteItem, StagedPhotoAttachment } from "@/types";
import { dateKey } from "@/utils/calendar";
import { processPhotoFile } from "@/utils/photo.utils";

function getDeviceCellAspectRatio(): number {
  if (typeof window === "undefined") return 1;
  const cellEl = document.querySelector('[role="grid"] button');
  if (cellEl) {
    const rect = cellEl.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return Number((rect.width / rect.height).toFixed(3));
    }
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  const cellW = Math.min(w - 32, 1536) / 7;
  const chromeH = w < 768 ? 235 : w < 1024 ? 200 : 145;
  const cellH = Math.max(64, (h - chromeH) / 5);
  return Number((cellW / cellH).toFixed(3));
}

const NOTE_EMOJI_OPTIONS = [
  "📝", "💭", "✨", "🌿", "☕", "🌙", "❤️", "📸", "🎵", "📚", "✈️", "🙏",
] as const;

interface NoteEditorModalProps {
  open: boolean;
  initialDate?: Date | null;
  note?: NoteItem | null;
  onSave: (values: { title?: string; emoji?: string; content: string; date: string }) => Promise<NoteItem | void>;
  onClose: () => void;
}

export function NoteEditorModal({
  open,
  initialDate,
  note,
  onSave,
  onClose,
}: NoteEditorModalProps) {
  const isDesktop = useMediaQuery("(min-width: 768px)");

  const defaultDateStr = dateKey(initialDate ?? new Date());

  const [title, setTitle] = useState(note?.title ?? "");
  const [emoji, setEmoji] = useState<string | undefined>(note?.emoji);
  const [content, setContent] = useState(note?.content ?? "");
  const [dateStr, setDateStr] = useState(
    note?.date ? dateKey(new Date(note.date)) : defaultDateStr
  );
  const [cropQueue, setCropQueue] = useState<File[]>([]);

  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [showDraftConfirm, setShowDraftConfirm] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Photo attachment state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { photos: existingPhotos } = usePhotosByNote(open ? note?.id : undefined);
  const { attachPhotos, updatePhoto, deletePhoto } = usePhotoMutations();
  const [stagedPhotos, setStagedPhotos] = useState<StagedPhotoAttachment[]>([]);
  const [deletedPhotoIds, setDeletedPhotoIds] = useState<Set<string>>(new Set());
  const [editedCaptions, setEditedCaptions] = useState<Record<string, string>>({});
  const [photoErrors, setPhotoErrors] = useState<string[]>([]);
  const [isProcessingPhotos, setIsProcessingPhotos] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  const visibleExistingPhotos = existingPhotos.filter((p) => !deletedPhotoIds.has(p.id));
  const totalPhotoCount = visibleExistingPhotos.length + stagedPhotos.length;
  const canSave = content.trim().length > 0 || totalPhotoCount > 0;

  useEffect(() => {
    if (open) {
      setTitle(note?.title ?? "");
      setEmoji(note?.emoji);
      setContent(note?.content ?? "");
      setDateStr(note?.date ? dateKey(new Date(note.date)) : defaultDateStr);
      setCropQueue([]);
      setSaveStatus("idle");
      setShowDraftConfirm(false);
      setHasUnsavedChanges(false);
      setDeletedPhotoIds(new Set());
      setEditedCaptions({});
      setPhotoErrors([]);
      setViewerIndex(null);
      setStagedPhotos((prev) => {
        prev.forEach((p) => URL.revokeObjectURL(p.previewUrl));
        return [];
      });
    }
  }, [open, note, defaultDateStr]);

  // Revoke staged preview URLs on unmount
  useEffect(() => {
    return () => {
      stagedPhotos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleTitleChange(val: string) {
    setTitle(val);
    setHasUnsavedChanges(true);
  }

  function handleContentChange(val: string) {
    setContent(val);
    setHasUnsavedChanges(true);
  }

  function handleDateChange(val: string) {
    setDateStr(val);
    setHasUnsavedChanges(true);
  }

  function handlePhotoFilesSelected(files: FileList | null) {
    if (!files || files.length === 0) return;
    setPhotoErrors([]);
    setCropQueue((prev) => [...prev, ...Array.from(files)]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function processCroppedFile(file: File) {
    setIsProcessingPhotos(true);
    setPhotoErrors([]);
    const baseOrder = visibleExistingPhotos.length + stagedPhotos.length;
    try {
      const processed = await processPhotoFile(file);
      const previewUrl = URL.createObjectURL(processed.thumbnailBlob);
      setStagedPhotos((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          originalFileName: file.name,
          mimeType: processed.mimeType,
          fileSize: processed.fileSize,
          width: processed.width,
          height: processed.height,
          caption: "",
          sortOrder: baseOrder,
          originalBlob: processed.originalBlob,
          thumbnailBlob: processed.thumbnailBlob,
          previewUrl,
        },
      ]);
      setHasUnsavedChanges(true);
    } catch (err) {
      setPhotoErrors((prev) => [
        ...prev,
        err instanceof Error ? err.message : `Could not attach "${file.name}".`,
      ]);
    } finally {
      setIsProcessingPhotos(false);
    }
  }

  function handleRemoveStagedPhoto(id: string) {
    setStagedPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
    setHasUnsavedChanges(true);
  }

  function handleMarkExistingPhotoDeleted(id: string) {
    setDeletedPhotoIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    setHasUnsavedChanges(true);
  }

  async function handleExplicitSave() {
    if (!canSave) return;
    setSaveStatus("saving");
    setPhotoErrors([]);
    const isoDate = `${dateStr}T12:00:00.000Z`;
    try {
      const savedNote = await onSave({
        title: title.trim() || undefined,
        emoji: emoji || undefined,
        content,
        date: isoDate,
      });

      const targetNoteId = savedNote?.id ?? note?.id;
      if (targetNoteId) {
        for (const delId of deletedPhotoIds) {
          await deletePhoto(delId);
        }

        for (const existing of visibleExistingPhotos) {
          const newCaption = editedCaptions[existing.id];
          const dateChanged = dateKey(new Date(existing.date)) !== dateStr;
          if (newCaption !== undefined || dateChanged) {
            await updatePhoto({
              id: existing.id,
              ...(newCaption !== undefined && { caption: newCaption }),
              ...(dateChanged && { date: isoDate }),
            });
          }
        }

        if (stagedPhotos.length > 0) {
          await attachPhotos({
            noteId: targetNoteId,
            date: isoDate,
            stagedPhotos,
          });
        }
      }

      setSaveStatus("saved");
      setHasUnsavedChanges(false);
      onClose();
    } catch (err) {
      setSaveStatus("error");
      if (err instanceof Error) {
        setPhotoErrors([err.message]);
      }
    }
  }

  function handleRequestClose() {
    if (hasUnsavedChanges && canSave) {
      setShowDraftConfirm(true);
    } else {
      onClose();
    }
  }

  const viewerPhotos: ViewerPhotoItem[] = [
    ...visibleExistingPhotos.map((p) => ({
      id: p.id,
      noteId: p.noteId,
      date: `${dateStr}T12:00:00.000Z`,
      originalFileName: p.originalFileName,
      caption: editedCaptions[p.id] ?? p.caption,
      width: p.width,
      height: p.height,
      fileSize: p.fileSize,
      uploadStatus: p.uploadStatus,
    })),
    ...stagedPhotos.map((p) => ({
      id: p.id,
      date: `${dateStr}T12:00:00.000Z`,
      originalFileName: p.originalFileName,
      caption: p.caption,
      width: p.width,
      height: p.height,
      fileSize: p.fileSize,
      previewUrl: p.previewUrl,
    })),
  ];

  return (
    <>
      <AnimatePresence>
        {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/20 p-0 backdrop-blur-[2px] sm:items-center sm:p-4 md:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
        >
          <button className="absolute inset-0" type="button" onClick={handleRequestClose} aria-label="Close" />

          <motion.div
            initial={isDesktop ? { opacity: 0, scale: 0.96, y: 8 } : { y: "100%" }}
            animate={isDesktop ? { opacity: 1, scale: 1, y: 0 } : { y: 0 }}
            exit={isDesktop ? { opacity: 0, scale: 0.96, y: 8 } : { y: "100%" }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="relative z-10 flex max-h-[90vh] sm:max-h-[86vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-border/60 bg-card p-5 shadow-xl"
          >
            {/* Header */}
            <div className="mb-3 flex shrink-0 items-center justify-between gap-2 border-b border-border/50 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-teal/12 text-brand-teal">
                  <BookOpen className="h-4 w-4" />
                </span>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-foreground sm:text-lg">
                    {note ? "Edit Memory" : "New Memory"}
                  </h2>
                  {saveStatus === "saving" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
                      <Loader2 className="h-3 w-3 animate-spin" /> Saving...
                    </span>
                  )}
                  {saveStatus === "saved" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-teal/15 px-2 py-0.5 text-xs text-brand-teal">
                      <Check className="h-3 w-3" /> Saved
                    </span>
                  )}
                  {saveStatus === "error" && (
                    <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs text-destructive">
                      Save Error
                    </span>
                  )}
                </div>
              </div>

              <Button variant="ghost" size="icon" onClick={handleRequestClose} aria-label="Close">
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Scrollable Editor Body */}
            <div className="flex-1 overflow-y-auto pr-1">
              <div className="grid gap-4 pt-1">
                {/* Prominent Soft-Lavender Photo Upload Area */}
                <div className="grid gap-2">
                  <input
                    id="note-photo-upload"
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                    className="sr-only"
                    aria-label="Upload photos"
                    disabled={isProcessingPhotos}
                    onChange={(e) => {
                      const selected = e.target.files ? Array.from(e.target.files) : [];
                      e.target.value = "";
                      if (selected.length > 0) {
                        setPhotoErrors([]);
                        setCropQueue((prev) => [...prev, ...selected]);
                      }
                    }}
                  />
                  <label
                    htmlFor="note-photo-upload"
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handlePhotoFilesSelected(e.dataTransfer.files);
                    }}
                    className="group flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-brand-purple/30 bg-brand-lavender/55 px-4 py-4 text-center transition hover:border-brand-teal/50 hover:bg-brand-lavender/85 focus-within:ring-2 focus-within:ring-ring dark:bg-brand-lavender/30 dark:hover:bg-brand-lavender/45"
                  >
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-card text-brand-teal shadow-2xs transition-transform group-hover:scale-105">
                      {isProcessingPhotos ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Camera className="h-4 w-4" />
                      )}
                    </span>
                    <span className="text-xs font-semibold text-primary">
                      {isProcessingPhotos
                        ? "Processing photographs..."
                        : totalPhotoCount > 0
                          ? `Add more photos (${totalPhotoCount} attached)`
                          : "Add photo memories"}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      Tap to browse or drop JPEG, PNG, or WebP images
                    </span>
                  </label>

                  {photoErrors.length > 0 && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive"
                    >
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <div className="space-y-0.5">
                        {photoErrors.map((err, idx) => (
                          <p key={idx}>{err}</p>
                        ))}
                      </div>
                    </div>
                  )}

                  {totalPhotoCount > 0 && (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {visibleExistingPhotos.map((photo, idx) => (
                        <div
                          key={photo.id}
                          className="group relative flex flex-col overflow-hidden rounded-xl border border-border/60 bg-card shadow-2xs"
                        >
                          <button
                            type="button"
                            onClick={() => setViewerIndex(idx)}
                            className="relative aspect-[4/3] w-full overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            aria-label={`Preview ${photo.originalFileName}`}
                          >
                            <PhotoThumbnail
                              photoId={photo.id}
                              alt={photo.caption || photo.originalFileName}
                              className="h-full w-full"
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMarkExistingPhotoDeleted(photo.id)}
                            aria-label={`Remove ${photo.originalFileName}`}
                            className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-black/65 text-white opacity-90 transition hover:bg-destructive"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                          <input
                            type="text"
                            maxLength={140}
                            value={editedCaptions[photo.id] ?? photo.caption ?? ""}
                            onChange={(e) => {
                              setEditedCaptions((prev) => ({
                                ...prev,
                                [photo.id]: e.target.value,
                              }));
                              setHasUnsavedChanges(true);
                            }}
                            placeholder="Add caption..."
                            className="w-full border-t border-border/50 bg-background/80 px-2 py-1 text-[11px] text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
                          />
                        </div>
                      ))}

                      {stagedPhotos.map((photo, idx) => (
                        <div
                          key={photo.id}
                          className="group relative flex flex-col overflow-hidden rounded-xl border border-brand-teal/35 bg-brand-teal/5 shadow-2xs"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setViewerIndex(visibleExistingPhotos.length + idx)
                            }
                            className="relative aspect-[4/3] w-full overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            aria-label={`Preview ${photo.originalFileName}`}
                          >
                            <PhotoThumbnail
                              photoId={photo.id}
                              srcOverride={photo.previewUrl}
                              alt={photo.caption || photo.originalFileName}
                              className="h-full w-full"
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveStagedPhoto(photo.id)}
                            aria-label={`Remove ${photo.originalFileName}`}
                            className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-black/65 text-white opacity-90 transition hover:bg-destructive"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                          <input
                            type="text"
                            maxLength={140}
                            value={photo.caption ?? ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              setStagedPhotos((prev) =>
                                prev.map((item) =>
                                  item.id === photo.id ? { ...item, caption: val } : item
                                )
                              );
                              setHasUnsavedChanges(true);
                            }}
                            placeholder="Add caption..."
                            className="w-full border-t border-border/50 bg-background/80 px-2 py-1 text-[11px] text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                  <div className="grid gap-1">
                    <Label htmlFor="note-title">Title (Optional)</Label>
                    <Input
                      id="note-title"
                      value={title}
                      maxLength={150}
                      onChange={(e) => handleTitleChange(e.target.value)}
                      placeholder="Give this memory a title..."
                    />
                  </div>

                  <div className="grid gap-1">
                    <Label htmlFor="note-date">Date</Label>
                    <Input
                      id="note-date"
                      type="date"
                      value={dateStr}
                      onChange={(e) => handleDateChange(e.target.value)}
                    />
                  </div>
                </div>

                {/* Optional Note Emoji Selector */}
                <div className="grid gap-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">Mood / Emoji Icon (Optional)</Label>
                    {emoji && (
                      <button
                        type="button"
                        onClick={() => {
                          setEmoji(undefined);
                          setHasUnsavedChanges(true);
                        }}
                        className="text-[11px] text-muted-foreground hover:text-foreground"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {NOTE_EMOJI_OPTIONS.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => {
                          setEmoji(emoji === item ? undefined : item);
                          setHasUnsavedChanges(true);
                        }}
                        className={`grid h-7 w-7 place-items-center rounded-lg border text-sm transition hover:bg-accent ${
                          emoji === item ? "border-brand-teal bg-brand-teal/12" : "border-border/60"
                        }`}
                      >
                        {item}
                      </button>
                    ))}
                    <Input
                      value={emoji ?? ""}
                      maxLength={8}
                      onChange={(e) => {
                        setEmoji(e.target.value.trim() || undefined);
                        setHasUnsavedChanges(true);
                      }}
                      placeholder="Any emoji..."
                      className="h-7 w-28 text-xs"
                      aria-label="Custom note emoji"
                    />
                  </div>
                </div>

                <div className="grid gap-1">
                  <Label>
                    Story &amp; Reflections {totalPhotoCount > 0 ? "(Optional with photos)" : "*"}
                  </Label>
                  <RichTextEditor
                    value={content}
                    onChange={handleContentChange}
                    placeholder="Write what happened, how it felt, or details you want to remember..."
                  />
                </div>
              </div>
            </div>

            {/* Draft Protection Banner */}
            {showDraftConfirm && (
              <div className="mt-3 shrink-0 rounded-xl border border-brand-purple/30 bg-brand-lavender/70 p-3 text-xs text-foreground dark:bg-brand-lavender/40">
                <p className="font-semibold">Save your memory or discard changes?</p>
                <div className="mt-2.5 flex justify-end gap-2">
                  <Button size="sm" variant="ghost" onClick={onClose}>
                    Discard
                  </Button>
                  <Button size="sm" onClick={handleExplicitSave}>
                    Save &amp; Close
                  </Button>
                </div>
              </div>
            )}

            {/* Footer Buttons */}
            {!showDraftConfirm && (
              <div className="mt-4 flex shrink-0 justify-end gap-2 border-t border-border/50 pt-3">
                <Button variant="ghost" onClick={handleRequestClose}>
                  Cancel
                </Button>
                <Button
                  onClick={handleExplicitSave}
                  disabled={!canSave || isProcessingPhotos || saveStatus === "saving"}
                  className="gap-1.5"
                >
                  {saveStatus === "saving" ? "Saving..." : (
                    <>
                      <ImagePlus className="h-3.5 w-3.5" />
                      Save Memory
                    </>
                  )}
                </Button>
              </div>
            )}
          </motion.div>

          <PhotoFullscreenViewer
            photos={viewerPhotos}
            initialIndex={viewerIndex ?? 0}
            open={viewerIndex !== null}
            onClose={() => setViewerIndex(null)}
          />
        </motion.div>
      )}
    </AnimatePresence>

      <PhotoCropModal
        file={cropQueue[0] ?? null}
        aspectRatio={getDeviceCellAspectRatio()}
        onConfirm={async (croppedFile) => {
          setCropQueue((prev) => prev.slice(1));
          await processCroppedFile(croppedFile);
        }}
        onCancel={() => setCropQueue((prev) => prev.slice(1))}
      />
    </>
  );
}
