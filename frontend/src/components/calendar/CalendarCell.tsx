import { memo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { BookOpen, Sparkles } from "lucide-react";
import { PhotoThumbnail } from "@/components/photos/PhotoThumbnail";
import { useTheme } from "@/contexts";
import { cn } from "@/lib/utils";
import type { CalendarDay, EventItem, FestivalRecord, NoteItem, PhotoAttachmentItem } from "@/types";
import { getDerivedColorStyles } from "@/utils/color-contrast.utils";

interface CalendarCellProps {
  day: CalendarDay;
  isSelected: boolean;
  events?: EventItem[];
  festivals?: FestivalRecord[];
  notes?: NoteItem[];
  hasNotes?: boolean;
  photos?: PhotoAttachmentItem[];
  onSelect: (date: Date) => void;
  onEventClick?: (event: EventItem) => void;
  onPhotoClick?: (photos: PhotoAttachmentItem[]) => void;
}

function CalendarCellComponent({
  day,
  isSelected,
  events = [],
  festivals = [],
  notes = [],
  hasNotes = false,
  photos = [],
  onSelect,
  onEventClick,
  onPhotoClick,
}: CalendarCellProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const visibleEvents = events.slice(0, 2);
  const overflowCount = events.length - visibleEvents.length;
  const mobileDots = events.slice(0, 3);
  const mobileOverflow = events.length - mobileDots.length;

  const visibleFestivals = festivals.slice(0, 2);
  const extraFestivalsCount = festivals.length - visibleFestivals.length;

  const representativePhoto = photos[0];
  const extraPhotosCount = photos.length > 1 ? photos.length - 1 : 0;

  const noteWithEmoji = notes.find((n) => Boolean(n.emoji));
  const eventWithEmoji = events.find((e) => Boolean(e.emoji));
  const prefersReducedMotion = useReducedMotion();

  // Whole-cell highlight driven by the primary event's highlightStyle & highlightColor
  const primaryEvent = events[0];
  const primaryStyles = primaryEvent
    ? getDerivedColorStyles(primaryEvent.highlightColor, isDark)
    : null;
  const primaryMode = primaryEvent?.highlightStyle || "background";

  const cellHighlightStyle: React.CSSProperties = {};
  if (!representativePhoto && primaryStyles) {
    if (primaryMode === "background") {
      cellHighlightStyle.backgroundColor = primaryStyles.softBg;
    } else if (primaryMode === "outline") {
      cellHighlightStyle.boxShadow = `inset 0 0 0 2px ${primaryStyles.hex}`;
    } else if (primaryMode === "top_accent") {
      cellHighlightStyle.boxShadow = `inset 0 3px 0 0 ${primaryStyles.hex}`;
    } else if (primaryMode === "bottom_accent") {
      cellHighlightStyle.boxShadow = `inset 0 -3px 0 0 ${primaryStyles.hex}`;
    } else if (primaryMode === "left_accent") {
      cellHighlightStyle.boxShadow = `inset 3px 0 0 0 ${primaryStyles.hex}`;
    }
  }

  return (
    <motion.button
      type="button"
      whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
      onClick={() => onSelect(day.date)}
      style={cellHighlightStyle}
      aria-label={day.date.toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      })}
      aria-current={day.isToday ? "date" : undefined}
      aria-pressed={isSelected}
      className={cn(
        "group relative flex h-full min-h-0 min-w-0 flex-col items-start gap-1 overflow-hidden border-r border-t border-border/40 p-1 text-left",
        "transition-colors duration-150 hover:z-10 hover:bg-brand-lavender/40 dark:hover:bg-brand-lavender/30",
        "focus-visible:z-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
        "sm:gap-1 sm:p-1.5 lg:p-2",
        "[&:nth-child(7n)]:border-r-0",
        !day.isCurrentMonth
          ? "bg-muted/25"
          : day.isWeekend
            ? "bg-muted/10"
            : "bg-card",
        isSelected &&
          "z-10 bg-brand-lavender/80 ring-2 ring-inset ring-primary/50 dark:bg-brand-lavender/45 dark:ring-primary/60"
      )}
    >
      {/* Full-Bleed Photo Memory covering the entire 1:1 date box (no date number overlay) */}
      {representativePhoto ? (
        <div
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            if (onPhotoClick) onPhotoClick(photos);
            else onSelect(day.date);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              e.stopPropagation();
              if (onPhotoClick) onPhotoClick(photos);
              else onSelect(day.date);
            }
          }}
          aria-label={`View ${photos.length} ${photos.length === 1 ? "photo" : "photos"} for ${day.dateKey}`}
          title={
            extraPhotosCount > 0
              ? `${photos.length} photos — click to view collection`
              : representativePhoto.caption || representativePhoto.originalFileName
          }
          className="group/photo absolute inset-0 h-full w-full overflow-hidden bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <PhotoThumbnail
            photoId={representativePhoto.id}
            alt={representativePhoto.caption || representativePhoto.originalFileName}
            className="h-full w-full"
            imgClassName="h-full w-full object-cover transition-transform duration-200 group-hover/photo:scale-[1.03]"
          />
          {extraPhotosCount > 0 && (
            <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white backdrop-blur-xs">
              +{extraPhotosCount}
            </span>
          )}
        </div>
      ) : (
        <>
          {/* Centered Event Emoji (without affecting the date number) */}
          {eventWithEmoji?.emoji && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 grid place-items-center text-xl opacity-85 sm:text-2xl"
            >
              {eventWithEmoji.emoji}
            </span>
          )}

          {/* Date Number + Note Symbol & Optional Note Emoji */}
          <div className="relative z-10 flex w-full items-center justify-between gap-1">
            <span
              className={cn(
                "grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-medium tabular-nums transition-colors sm:h-7 sm:w-7 sm:text-[13px]",
                day.isToday
                  ? "bg-primary font-semibold text-primary-foreground shadow-2xs"
                  : isSelected
                    ? "bg-primary/12 font-semibold text-primary dark:bg-primary/20"
                    : day.isCurrentMonth
                      ? "text-foreground group-hover:bg-muted/70"
                      : "text-muted-foreground/45"
              )}
            >
              {day.dayOfMonth}
            </span>

            {hasNotes && (
              <span className="inline-flex shrink-0 items-center gap-1">
                {noteWithEmoji?.emoji && (
                  <span className="text-xs leading-none sm:text-sm" aria-label="Note emoji">
                    {noteWithEmoji.emoji}
                  </span>
                )}
                <span
                  className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-brand-teal/12 text-brand-teal transition-colors group-hover:bg-brand-teal/20"
                  title="Diary note recorded for this date"
                  aria-label="Has diary note"
                >
                  <BookOpen className="h-3 w-3" />
                </span>
              </span>
            )}
          </div>

          {/* Professional Royal-Purple Festival / Holiday Indicators (no emojis) */}
          {visibleFestivals.length > 0 && (
            <div className="relative z-10 flex w-full flex-col gap-0.5">
              {visibleFestivals.map((fest) => (
                <div
                  key={fest.id}
                  className="flex w-full items-center gap-1 overflow-hidden rounded-r border-l-2 border-brand-purple bg-brand-purple/8 px-1.5 py-0.5 text-[10px] font-medium text-brand-purple"
                  title={`${fest.name}${fest.localizedName ? ` (${fest.localizedName})` : ""}`}
                >
                  <Sparkles className="h-2.5 w-2.5 shrink-0" />
                  <span className="hidden truncate sm:inline">{fest.name}</span>
                </div>
              ))}
              {extraFestivalsCount > 0 && (
                <span className="px-1 text-[9px] font-semibold text-brand-purple/80">
                  +{extraFestivalsCount} more
                </span>
              )}
            </div>
          )}

          {/* Event Titles / Dots */}
          {events.length > 0 && (
            <>
              {/* Mobile (<sm): only show dots when Dot Indicator style is chosen or multiple events exist */}
              {(events.length > 1 || primaryMode === "dot") && (
                <div className="relative z-10 mt-auto flex w-full flex-wrap items-center gap-1 pt-0.5 sm:hidden">
                  {mobileDots.map((evt) => {
                    const styles = getDerivedColorStyles(evt.highlightColor, isDark);
                    return (
                      <span
                        key={evt.id}
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: styles.hex }}
                        title={evt.title}
                      />
                    );
                  })}
                  {mobileOverflow > 0 && (
                    <span className="text-[9px] font-semibold leading-none text-muted-foreground">
                      +{mobileOverflow}
                    </span>
                  )}
                </div>
              )}

              {/* Tablet/Desktop (sm+): compact event labels */}
              <div className="relative z-10 mt-auto hidden w-full flex-col gap-0.5 overflow-hidden sm:flex">
                {visibleEvents.map((evt) => {
                  const styles = getDerivedColorStyles(evt.highlightColor, isDark);

                  return (
                    <div
                      key={evt.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onEventClick) onEventClick(evt);
                        else onSelect(day.date);
                      }}
                      className="flex items-center gap-1.5 overflow-hidden rounded px-1 py-0.5 text-[11px] font-medium leading-tight text-foreground/90 transition hover:bg-black/5 dark:hover:bg-white/10"
                      title={evt.title}
                    >
                      {evt.highlightStyle === "dot" && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: styles.hex }}
                        />
                      )}
                      <span className="truncate">{evt.title}</span>
                    </div>
                  );
                })}

                {overflowCount > 0 && (
                  <span className="px-1 text-[10px] font-semibold text-muted-foreground">
                    +{overflowCount} more
                  </span>
                )}
              </div>
            </>
          )}
        </>
      )}
    </motion.button>
  );
}

export const CalendarCell = memo(CalendarCellComponent);
