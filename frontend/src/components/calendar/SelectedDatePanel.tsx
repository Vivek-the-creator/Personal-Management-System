import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, BookOpen, Calculator, Camera, Plus, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PhotoThumbnail } from "@/components/photos/PhotoThumbnail";
import type { EventItem, FestivalRecord, NoteItem, PhotoAttachmentItem } from "@/types";
import type { DateOperation, DurationUnit } from "@/types/tools.types";
import { dateKey, formatDateLabel, formatSelectedDate } from "@/utils/calendar";
import { getDerivedColorStyles } from "@/utils/color-contrast.utils";
import { calculateDateOffset } from "@/utils/date-calculator.utils";
import { extractPlainTextSnippet } from "@/utils/html-sanitizer.utils";
import { FESTIVAL_CATEGORY_LABELS } from "@/utils/festival.utils";

interface SelectedDatePanelProps {
  selectedDate: Date | null;
  events?: EventItem[];
  notes?: NoteItem[];
  festivals?: FestivalRecord[];
  photos?: PhotoAttachmentItem[];
  isOpen: boolean;
  onClose: () => void;
  onAddEvent: () => void;
  onAddNote: () => void;
  onEventClick: (event: EventItem) => void;
  onNoteClick: (note: NoteItem) => void;
  onPhotoClick?: (photos: PhotoAttachmentItem[], initialIndex?: number) => void;
  onJumpToDate?: (date: Date) => void;
}

function SelectedDateContent({
  selectedDate,
  events = [],
  notes = [],
  festivals = [],
  photos = [],
  onAddEvent,
  onAddNote,
  onEventClick,
  onNoteClick,
  onPhotoClick,
  onJumpToDate,
}: {
  selectedDate: Date;
  events?: EventItem[];
  notes?: NoteItem[];
  festivals?: FestivalRecord[];
  photos?: PhotoAttachmentItem[];
  onAddEvent: () => void;
  onAddNote: () => void;
  onEventClick: (event: EventItem) => void;
  onNoteClick: (note: NoteItem) => void;
  onPhotoClick?: (photos: PhotoAttachmentItem[], initialIndex?: number) => void;
  onJumpToDate?: (date: Date) => void;
}) {
  const date = formatSelectedDate(selectedDate);
  const selectedKey = dateKey(selectedDate);

  const [showTools, setShowTools] = useState(false);
  const [operation, setOperation] = useState<DateOperation>("add");
  const [amountRaw, setAmountRaw] = useState("7");
  const [unit, setUnit] = useState<DurationUnit>("days");

  useEffect(() => {
    setShowTools(false);
  }, [selectedKey]);

  const calcOutcome = useMemo(() => {
    const trimmed = amountRaw.trim();
    if (!trimmed) return { result: null, error: "Enter a number." };
    try {
      const result = calculateDateOffset(selectedKey, Number(trimmed), unit, operation);
      return { result, error: null };
    } catch (err) {
      return {
        result: null,
        error: err instanceof Error ? err.message : "Invalid input.",
      };
    }
  }, [selectedKey, amountRaw, unit, operation]);

  return (
    <div className="flex h-full flex-col">
      {/* Date Header */}
      <div className="rounded-xl bg-brand-lavender/65 px-4 py-3.5 dark:bg-brand-lavender/40">
        <p className="text-xs font-medium text-muted-foreground">{date.fullDate}</p>
        <div className="mt-1.5 flex items-end gap-3">
          <span className="text-4xl font-bold leading-none tabular-nums text-primary sm:text-5xl">
            {date.largeDate}
          </span>
          <span className="pb-0.5 text-sm font-medium text-foreground/85">
            {date.dayName}
            <br />
            <span className="text-xs text-muted-foreground">
              {date.monthName} {date.year}
            </span>
          </span>
        </div>
      </div>

      {/* Quick Action Buttons */}
      <div className="mt-3 flex shrink-0 flex-wrap items-center gap-1.5">
        <Button
          size="sm"
          className="flex-1 gap-1 rounded-xl px-2.5 shadow-2xs"
          onClick={onAddEvent}
        >
          <Plus className="h-3.5 w-3.5 shrink-0" /> Event
        </Button>
        <Button
          size="sm"
          variant="secondary"
          className="flex-1 gap-1 rounded-xl px-2.5 text-primary shadow-2xs hover:bg-brand-lavender"
          onClick={onAddNote}
        >
          <Plus className="h-3.5 w-3.5 shrink-0 text-brand-teal" /> Note
        </Button>
        <Button
          size="sm"
          variant={showTools ? "secondary" : "outline"}
          className="gap-1 rounded-xl px-2.5 shadow-2xs"
          onClick={() => setShowTools((prev) => !prev)}
          aria-expanded={showTools}
          title="Calculate dates from this date"
        >
          <Calculator className="h-3.5 w-3.5 shrink-0" /> Tools
        </Button>
      </div>

      {/* Inline Quick Date Calculator */}
      {showTools && (
        <div className="mt-3 space-y-2.5 rounded-xl border border-primary/20 bg-brand-lavender/45 p-3 dark:bg-brand-lavender/30">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
              Calculate from {selectedKey}
            </span>
          </div>

          <div className="grid grid-cols-[auto_1fr_auto] items-center gap-1.5">
            <div className="flex rounded-lg border border-input bg-background p-0.5">
              <button
                type="button"
                onClick={() => setOperation("add")}
                className={`rounded-md px-2 py-1 text-xs font-medium transition ${operation === "add"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
                  }`}
                aria-label="Add duration"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => setOperation("subtract")}
                className={`rounded-md px-2 py-1 text-xs font-medium transition ${operation === "subtract"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
                  }`}
                aria-label="Subtract duration"
              >
                −
              </button>
            </div>

            <input
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              aria-label="Number of units"
              value={amountRaw}
              onChange={(e) => setAmountRaw(e.target.value)}
              className="h-8 w-full min-w-0 rounded-lg border border-input bg-background px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />

            <select
              aria-label="Duration unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value as DurationUnit)}
              className="h-8 rounded-lg border border-input bg-background px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="days">Days</option>
              <option value="weeks">Weeks</option>
              <option value="months">Months</option>
              <option value="years">Years</option>
            </select>
          </div>

          {calcOutcome.error ? (
            <p className="text-xs text-destructive" role="alert">
              {calcOutcome.error}
            </p>
          ) : (
            calcOutcome.result && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-card px-2.5 py-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-foreground">
                    {formatDateLabel(calcOutcome.result.calculatedDate)}
                  </p>
                  {calcOutcome.result.wasMonthEndClamped && (
                    <p className="text-[10px] text-muted-foreground">
                      Clamped to month end
                    </p>
                  )}
                </div>
                {onJumpToDate && (
                  <Button
                    size="sm"
                    variant="default"
                    className="h-7 shrink-0 gap-1 rounded-lg px-2.5 text-xs"
                    onClick={() => onJumpToDate(calcOutcome.result!.calculatedDate)}
                  >
                    Go
                    <ArrowRight className="h-3 w-3" />
                  </Button>
                )}
              </div>
            )
          )}
        </div>
      )}

      {/* Content Scroll Area */}
      <div className="mt-4 flex flex-1 flex-col gap-5 overflow-y-auto pr-1">
        {/* Photo Memories Section */}
        {photos.length > 0 && (
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-brand-teal">
                <Camera className="h-3.5 w-3.5" />
                Photo Memories ({photos.length})
              </h3>
              {onPhotoClick && (
                <button
                  type="button"
                  onClick={() => onPhotoClick(photos, 0)}
                  className="text-[11px] font-semibold text-brand-teal hover:underline"
                >
                  View all
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {photos.slice(0, 6).map((photo, idx) => {
                const isLastVisible = idx === 5 && photos.length > 6;
                return (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => onPhotoClick?.(photos, idx)}
                    className="group relative aspect-[4/3] overflow-hidden rounded-lg border border-border/60 bg-muted/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={`Open photo ${photo.caption || photo.originalFileName}`}
                  >
                    <PhotoThumbnail
                      photoId={photo.id}
                      alt={photo.caption || photo.originalFileName}
                      className="h-full w-full transition-transform duration-200 group-hover:scale-105"
                    />
                    {isLastVisible && (
                      <div className="absolute inset-0 grid place-items-center bg-black/55 text-xs font-semibold text-white">
                        +{photos.length - 5}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Events Section */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Events ({events.length})
            </h3>
          </div>

          {events.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/70 bg-muted/15 p-3 text-center text-xs text-muted-foreground">
              No events scheduled for this day.
            </div>
          ) : (
            <div className="grid gap-1.5">
              {events.map((evt) => {
                const styles = getDerivedColorStyles(evt.highlightColor);
                const startTime = new Date(evt.startAt);

                return (
                  <button
                    key={evt.id}
                    type="button"
                    onClick={() => onEventClick(evt)}
                    className="group flex w-full items-center justify-between rounded-xl border border-border/55 bg-card p-2.5 text-left transition hover:border-primary/35 hover:bg-brand-lavender/35 dark:hover:bg-brand-lavender/25"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: styles.hex }}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-foreground">
                          {evt.emoji ? `${evt.emoji} ` : ""}
                          {evt.title}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {evt.isAllDay
                            ? "All Day"
                            : startTime.toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Notes & Diary Section */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-brand-teal">
              <BookOpen className="h-3.5 w-3.5" />
              Diary &amp; Notes ({notes.length})
            </h3>
          </div>

          {notes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/70 bg-muted/15 p-3 text-center text-xs text-muted-foreground">
              No diary notes for this day.
            </div>
          ) : (
            <div className="grid gap-2">
              {notes.map((note) => {
                const snippet = extractPlainTextSnippet(note.content, 90);

                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => onNoteClick(note)}
                    className="group flex w-full flex-col gap-1 rounded-xl border border-brand-teal/20 bg-brand-lavender/45 p-3 text-left transition hover:border-brand-teal/45 hover:bg-brand-lavender/75 dark:bg-brand-lavender/30"
                  >
                    <div className="flex items-center gap-2">
                      <BookOpen className="h-3.5 w-3.5 shrink-0 text-brand-teal" />
                      <h4 className="truncate text-xs font-semibold text-foreground">
                        {note.title || "Untitled Entry"}
                      </h4>
                    </div>
                    {snippet && (
                      <p className="line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                        &quot;{snippet}&quot;
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Festivals & Holidays Section */}
        {festivals.length > 0 && (
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-brand-purple">
                <Sparkles className="h-3.5 w-3.5" />
                Festivals &amp; Holidays ({festivals.length})
              </h3>
            </div>
            <div className="grid gap-2">
              {festivals.map((fest) => (
                <div
                  key={fest.id}
                  className="rounded-xl border border-brand-purple/20 bg-brand-purple/5 p-3"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand-purple/12 text-brand-purple shadow-2xs">
                      <Sparkles className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-xs font-semibold text-foreground">
                          {fest.name}
                        </p>
                        <span className="rounded bg-brand-purple/12 px-1.5 py-0.5 text-[10px] font-medium text-brand-purple">
                          {FESTIVAL_CATEGORY_LABELS[fest.category]}
                        </span>
                      </div>
                      {fest.localizedName && (
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {fest.localizedName}
                        </p>
                      )}
                      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                        {fest.description}
                      </p>
                      <p className="mt-1.5 text-[10px] text-muted-foreground/80">
                        {fest.isEstimate ? "Estimated date · " : "Confirmed · "}
                        {fest.source}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function SelectedDatePanel({
  selectedDate,
  events = [],
  notes = [],
  festivals = [],
  photos = [],
  isOpen,
  onClose,
  onAddEvent,
  onAddNote,
  onEventClick,
  onNoteClick,
  onPhotoClick,
  onJumpToDate,
}: SelectedDatePanelProps) {
  return (
    <>
      <AnimatePresence>
        {isOpen && selectedDate && (
          <motion.aside
            key="desktop-date-panel"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="hidden w-80 shrink-0 flex-col rounded-2xl border border-border/60 bg-card p-5 shadow-xs lg:flex"
            aria-label="Selected date details"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Day Summary
              </span>
              <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close details">
                <X className="h-4 w-4" />
              </Button>
            </div>
            <SelectedDateContent
              selectedDate={selectedDate}
              events={events}
              notes={notes}
              festivals={festivals}
              photos={photos}
              onAddEvent={onAddEvent}
              onAddNote={onAddNote}
              onEventClick={onEventClick}
              onNoteClick={onNoteClick}
              onPhotoClick={onPhotoClick}
              onJumpToDate={onJumpToDate}
            />
          </motion.aside>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen && selectedDate && (
          <motion.div
            key="mobile-date-panel"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="fixed inset-0 z-50 bg-foreground/20 backdrop-blur-[2px] lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Selected date details"
          >
            <button className="absolute inset-0" type="button" onClick={onClose} aria-label="Close details" />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.24, ease: "easeOut" }}
              className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-2xl border border-border/60 bg-card p-5 pb-[calc(5rem+env(safe-area-inset-bottom))] shadow-2xl"
            >
              <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-muted-foreground/30" />
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Day Summary
                </span>
                <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close details">
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <SelectedDateContent
                selectedDate={selectedDate}
                events={events}
                notes={notes}
                festivals={festivals}
                photos={photos}
                onAddEvent={onAddEvent}
                onAddNote={onAddNote}
                onEventClick={onEventClick}
                onNoteClick={onNoteClick}
                onPhotoClick={onPhotoClick}
                onJumpToDate={onJumpToDate}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
