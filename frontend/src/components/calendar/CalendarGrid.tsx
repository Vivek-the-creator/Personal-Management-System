import type { KeyboardEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CalendarCell } from "@/components/calendar/CalendarCell";
import { CalendarHeader } from "@/components/calendar/CalendarHeader";
import type { CalendarMonth, EventItem, FestivalRecord, NoteItem, PhotoAttachmentItem } from "@/types";
import { dateKey } from "@/utils/calendar";

interface CalendarGridProps {
  month: CalendarMonth;
  weekdayLabels: string[];
  direction: 1 | -1;
  selectedDate: Date | null;
  eventsByDate?: Record<string, EventItem[]>;
  notesByDate?: Record<string, NoteItem[]>;
  festivalsByDate?: Record<string, FestivalRecord[]>;
  photosByDate?: Record<string, PhotoAttachmentItem[]>;
  onSelectDate: (date: Date) => void;
  onEventClick?: (event: EventItem) => void;
  onPhotoClick?: (photos: PhotoAttachmentItem[]) => void;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
}

export function CalendarGrid({
  month,
  weekdayLabels,
  direction,
  selectedDate,
  eventsByDate = {},
  notesByDate = {},
  festivalsByDate = {},
  photosByDate = {},
  onSelectDate,
  onEventClick,
  onPhotoClick,
  onKeyDown,
}: CalendarGridProps) {
  const selectedKey = selectedDate ? dateKey(selectedDate) : null;
  const monthKey = `${month.year}-${month.month}`;
  const rowCount = Math.max(5, Math.ceil(month.days.length / 7));
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-xs"
      aria-label={`${month.year} month calendar`}
    >
      <div className="shrink-0">
        <CalendarHeader weekdayLabels={weekdayLabels} />
      </div>
      <div
        tabIndex={0}
        onKeyDown={onKeyDown}
        className="min-h-0 flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        role="grid"
        aria-label="Month view"
      >
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.div
            key={monthKey}
            custom={direction}
            variants={
              prefersReducedMotion
                ? undefined
                : {
                    enter: (dir: number) => ({ x: dir > 0 ? 24 : -24, opacity: 0 }),
                    center: { x: 0, opacity: 1 },
                    exit: (dir: number) => ({ x: dir > 0 ? -24 : 24, opacity: 0 }),
                  }
            }
            initial={prefersReducedMotion ? false : "enter"}
            animate="center"
            exit={prefersReducedMotion ? undefined : "exit"}
            transition={{ duration: 0.16, ease: "easeOut" }}
            style={{ gridTemplateRows: `repeat(${rowCount}, minmax(0, 1fr))` }}
            className="grid h-full grid-cols-7"
          >
            {month.days.map((day) => (
              <CalendarCell
                key={day.dateKey}
                day={day}
                isSelected={selectedKey === day.dateKey}
                events={eventsByDate[day.dateKey] || []}
                festivals={festivalsByDate[day.dateKey] || []}
                notes={notesByDate[day.dateKey] || []}
                hasNotes={Boolean(notesByDate[day.dateKey]?.length)}
                photos={photosByDate[day.dateKey] || []}
                onSelect={onSelectDate}
                onEventClick={onEventClick}
                onPhotoClick={onPhotoClick}
              />
            ))}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
