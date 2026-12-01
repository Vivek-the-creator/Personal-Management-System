import { BookOpen, Camera, FileText } from "lucide-react";
import { PhotoThumbnail } from "@/components/photos/PhotoThumbnail";
import { cn } from "@/lib/utils";
import type { PhotoAttachmentItem } from "@/types";
import type { TimelineNoteEntry } from "@/types/timeline.types";

interface TimelineNoteCardProps {
  entry: TimelineNoteEntry;
  onClick: () => void;
  onSelectPhoto?: (photos: PhotoAttachmentItem[], initialIndex?: number) => void;
}

export function TimelineNoteCard({ entry, onClick, onSelectPhoto }: TimelineNoteCardProps) {
  const updatedDate = new Date(entry.updatedAt);
  const timeStr = updatedDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const photos = entry.photos ?? [];
  const visiblePhotos = photos.slice(0, 4);
  const extraPhotos = photos.length - visiblePhotos.length;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      aria-label={`Note: ${entry.title || "Untitled"}`}
      className={cn(
        "group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border border-border/60 bg-card p-3.5 transition-all duration-150",
        "border-l-4 border-l-brand-teal hover:border-border hover:bg-brand-lavender/25 hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-brand-lavender/15"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-teal/12 text-brand-teal">
            <BookOpen className="h-4 w-4" />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h3 className="truncate text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                {entry.title || "Untitled Diary Entry"}
              </h3>
              <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground uppercase">
                Note
              </span>
            </div>

            {/* Note Snippet */}
            {entry.plainTextPreview && (
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground line-clamp-2">
                {entry.plainTextPreview}
              </p>
            )}

            {/* Compact Photo Memory Strip */}
            {visiblePhotos.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {visiblePhotos.map((photo, idx) => {
                  const isLastWithOverflow = idx === visiblePhotos.length - 1 && extraPhotos > 0;
                  return (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectPhoto?.(photos, idx);
                      }}
                      aria-label={`View photo ${photo.caption || photo.originalFileName}`}
                      className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-border/60 bg-muted/30 transition hover:scale-105 hover:border-brand-teal/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-14 sm:w-[4.5rem]"
                    >
                      <PhotoThumbnail
                        photoId={photo.id}
                        alt={photo.caption || photo.originalFileName}
                        className="h-full w-full"
                      />
                      {isLastWithOverflow && (
                        <div className="absolute inset-0 grid place-items-center bg-black/55 text-[11px] font-semibold text-white">
                          +{extraPhotos}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="mt-1.5 flex items-center gap-2 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <FileText className="h-3 w-3" />
                Updated at {timeStr}
              </span>
              {photos.length > 0 && (
                <span className="inline-flex items-center gap-1">
                  · <Camera className="h-3 w-3" /> {photos.length}{" "}
                  {photos.length === 1 ? "photo" : "photos"}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Calendar Badge (if linked) */}
        {entry.calendar && (
          <span
            className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
            style={{
              backgroundColor: `${entry.calendar.color}18`,
              color: entry.calendar.color,
            }}
          >
            <span>{entry.calendar.emoji}</span>
            <span className="max-w-[70px] truncate">{entry.calendar.name}</span>
          </span>
        )}
      </div>
    </div>
  );
}
