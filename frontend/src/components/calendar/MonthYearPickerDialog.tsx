import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;

const MIN_YEAR = 1950;
const MAX_YEAR = 2099;
const YEARS = Array.from({ length: MAX_YEAR - MIN_YEAR + 1 }, (_, i) => MIN_YEAR + i);

interface MonthYearPickerDialogProps {
  open: boolean;
  visibleMonth: Date;
  onSelectMonthYear: (date: Date) => void;
  onGoToToday: () => void;
  onClose: () => void;
}

export function MonthYearPickerDialog({
  open,
  visibleMonth,
  onSelectMonthYear,
  onGoToToday,
  onClose,
}: MonthYearPickerDialogProps) {
  const [draftYear, setDraftYear] = useState(() => visibleMonth.getFullYear());
  const activeYearRef = useRef<HTMLButtonElement>(null);

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const activeMonth = visibleMonth.getMonth();
  const activeYear = visibleMonth.getFullYear();

  useEffect(() => {
    if (open) {
      setDraftYear(visibleMonth.getFullYear());
      // Scroll the active year into view after mount
      requestAnimationFrame(() => {
        activeYearRef.current?.scrollIntoView({ block: "center", behavior: "instant" });
      });
    }
  }, [open, visibleMonth]);

  const content = (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/25 p-3 backdrop-blur-[2px] sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-label="Select month and year"
        >
          <button className="absolute inset-0" type="button" onClick={onClose} aria-label="Close" />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="relative z-10 max-h-[88dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-border/60 bg-card p-4 shadow-2xl sm:p-5"
          >
            {/* Header */}
            <div className="mb-4 flex items-center justify-between border-b border-border/50 pb-3">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-lavender text-primary">
                  <CalendarDays className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-foreground">Jump to Month &amp; Year</h2>
                  <p className="text-[11px] text-muted-foreground">
                    Scroll to pick a year, then tap a month
                  </p>
                </div>
              </div>
              <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="grid grid-cols-[5.5rem_1fr] gap-3">
              {/* Scrollable Year Column */}
              <div
                className="h-60 overflow-y-auto rounded-xl border border-border/50 bg-muted/25 p-1.5"
                role="listbox"
                aria-label="Select year"
              >
                <div className="flex flex-col gap-1">
                  {YEARS.map((year) => {
                    const isDraft = year === draftYear;
                    const isCurrent = year === currentYear;
                    return (
                      <button
                        key={year}
                        ref={isDraft ? activeYearRef : undefined}
                        type="button"
                        role="option"
                        aria-selected={isDraft}
                        onClick={() => setDraftYear(year)}
                        className={cn(
                          "flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium tabular-nums transition",
                          isDraft
                            ? "bg-primary font-semibold text-primary-foreground shadow-2xs"
                            : "text-foreground/85 hover:bg-brand-lavender/60 dark:hover:bg-brand-lavender/35"
                        )}
                      >
                        <span>{year}</span>
                        {isCurrent && !isDraft && (
                          <span className="h-1.5 w-1.5 rounded-full bg-brand-teal" title="Current year" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 12-Month Grid */}
              <div className="grid grid-cols-3 content-start gap-2">
                {MONTHS.map((label, monthIdx) => {
                  const isSelected = draftYear === activeYear && monthIdx === activeMonth;
                  const isTodayMonth = draftYear === currentYear && monthIdx === currentMonth;

                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        onSelectMonthYear(new Date(draftYear, monthIdx, 1));
                        onClose();
                      }}
                      className={cn(
                        "relative flex h-12 flex-col items-center justify-center rounded-xl border text-xs font-semibold transition",
                        isSelected
                          ? "border-primary bg-primary text-primary-foreground shadow-xs"
                          : isTodayMonth
                            ? "border-brand-teal/50 bg-brand-teal/10 text-brand-teal hover:bg-brand-teal/20"
                            : "border-border/60 bg-background text-foreground hover:border-primary/40 hover:bg-brand-lavender/50 dark:hover:bg-brand-lavender/30"
                      )}
                    >
                      <span>{label}</span>
                      {isTodayMonth && !isSelected && (
                        <span className="mt-0.5 h-1 w-1 rounded-full bg-brand-teal" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-border/50 pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onGoToToday();
                  onClose();
                }}
                className="rounded-lg text-xs"
              >
                Jump to Today
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={onClose} className="text-xs">
                Cancel
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return null;
  return createPortal(content, document.body);
}
