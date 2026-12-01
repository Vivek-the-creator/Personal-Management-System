import { useMemo, useState } from "react";
import { BookOpen, Calendar, Camera, ChevronDown, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import type { EventItem, FestivalRecord, NoteItem, PhotoAttachmentItem } from "@/types";
import { dateKey } from "@/utils/calendar";

interface TodayHighlightsBarProps {
  events: EventItem[];
  notes: NoteItem[];
  festivalsByDate: Record<string, FestivalRecord[]>;
  photosByDate: Record<string, PhotoAttachmentItem[]>;
  onJumpToDate: (date: Date) => void;
  onEventClick: (event: EventItem) => void;
  onNoteClick: (note: NoteItem) => void;
  onPhotoClick: (photos: PhotoAttachmentItem[], index?: number) => void;
}

export function TodayHighlightsBar({
  events,
  notes,
  festivalsByDate,
  photosByDate,
  onJumpToDate,
  onEventClick,
  onNoteClick,
  onPhotoClick,
}: TodayHighlightsBarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => dateKey(today), [today]);

  const todayEvents = useMemo(
    () => events.filter((evt) => dateKey(new Date(evt.startAt)) === todayKey),
    [events, todayKey]
  );

  const upcomingEvent = useMemo(() => {
    const nowMs = Date.now();
    return events
      .filter((evt) => new Date(evt.startAt).getTime() > nowMs && dateKey(new Date(evt.startAt)) !== todayKey)
      .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())[0];
  }, [events, todayKey]);

  const latestNote = useMemo(() => {
    if (notes.length === 0) return undefined;
    return [...notes].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    )[0];
  }, [notes]);

  const latestPhotoGroup = useMemo(() => {
    const keys = Object.keys(photosByDate).sort((a, b) => b.localeCompare(a));
    for (const k of keys) {
      if (photosByDate[k]?.length) {
        return { dateKey: k, photos: photosByDate[k] };
      }
    }
    return undefined;
  }, [photosByDate]);

  const todayFestival = festivalsByDate[todayKey]?.[0];

  const highlightCount =
    (todayEvents.length > 0 ? 1 : 0) +
    (upcomingEvent ? 1 : 0) +
    (latestNote ? 1 : 0) +
    (latestPhotoGroup ? 1 : 0) +
    (todayFestival ? 1 : 0);

  if (highlightCount === 0) return null;

  return (
    <div className="relative mb-3" aria-label="Today's highlights">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="inline-flex items-center gap-2 rounded-xl border border-border/60 bg-card px-3 py-1.5 text-xs font-semibold text-primary shadow-2xs transition hover:bg-brand-lavender/50 dark:hover:bg-brand-lavender/30"
      >
        <Sparkles className="h-3.5 w-3.5 text-brand-teal" />
        <span>Highlights</span>
        <span className="rounded-full bg-brand-lavender px-1.5 py-0.5 text-[10px] font-bold text-primary dark:bg-brand-lavender/70">
          {highlightCount}
        </span>
        <ChevronDown
          className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform duration-150", isOpen && "rotate-180")}
        />
      </button>

      {isOpen && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-xl border border-border/60 bg-card p-2.5 shadow-sm">
          {todayEvents.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                if (todayEvents.length === 1) onEventClick(todayEvents[0]);
                else onJumpToDate(today);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-lavender/70 px-2.5 py-1 text-[11px] font-medium text-primary transition hover:bg-brand-lavender dark:bg-brand-lavender/50"
            >
              <Calendar className="h-3 w-3 shrink-0" />
              <span className="max-w-[180px] truncate">
                Today: {todayEvents.length === 1 ? todayEvents[0].title : `${todayEvents.length} events`}
              </span>
            </button>
          )}

          {todayFestival && (
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onJumpToDate(today);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border-l-2 border-brand-purple bg-brand-purple/10 px-2.5 py-1 text-[11px] font-medium text-brand-purple transition hover:bg-brand-purple/15"
            >
              <Sparkles className="h-3 w-3 shrink-0" />
              <span className="max-w-[160px] truncate">{todayFestival.name}</span>
            </button>
          )}

          {upcomingEvent && (
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onEventClick(upcomingEvent);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-background px-2.5 py-1 text-[11px] font-medium text-foreground/85 transition hover:border-primary/40 hover:bg-muted/50"
            >
              <span className="text-muted-foreground">Next:</span>
              <span className="max-w-[150px] truncate">{upcomingEvent.title}</span>
            </button>
          )}

          {latestNote && (
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onNoteClick(latestNote);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-teal/10 px-2.5 py-1 text-[11px] font-medium text-brand-teal transition hover:bg-brand-teal/15"
            >
              <BookOpen className="h-3 w-3 shrink-0" />
              <span className="max-w-[160px] truncate">
                {latestNote.title || "Recent memory"}
              </span>
            </button>
          )}

          {latestPhotoGroup && (
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onPhotoClick(latestPhotoGroup.photos, 0);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-background px-2.5 py-1 text-[11px] font-medium text-foreground/85 transition hover:border-brand-teal/50 hover:bg-brand-teal/5"
            >
              <Camera className="h-3 w-3 shrink-0 text-brand-teal" />
              <span>
                {latestPhotoGroup.photos.length}{" "}
                {latestPhotoGroup.photos.length === 1 ? "photo" : "photos"}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
