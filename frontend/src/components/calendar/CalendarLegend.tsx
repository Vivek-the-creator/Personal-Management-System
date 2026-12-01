import { useState } from "react";
import { BookOpen, Camera, ChevronDown, Info, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export function CalendarLegend() {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="mt-2.5 flex flex-col gap-2 rounded-xl border border-border/55 bg-card px-3 py-2 text-[11px] text-muted-foreground">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-medium text-foreground/80">
          <Info className="h-3.5 w-3.5 text-primary" />
          <span>Calendar Key</span>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground sm:hidden"
        >
          <span>{expanded ? "Hide" : "Show"}</span>
          <ChevronDown
            className={cn("h-3 w-3 transition-transform", expanded && "rotate-180")}
          />
        </button>
      </div>

      <div
        className={cn(
          "flex-wrap items-center gap-x-4 gap-y-1.5",
          expanded ? "flex" : "hidden sm:flex"
        )}
      >
        <span className="inline-flex items-center gap-1.5">
          <span className="grid h-4 w-4 place-items-center rounded-full bg-primary text-[9px] font-semibold text-primary-foreground tabular-nums">
            12
          </span>
          <span>Today</span>
        </span>

        <span className="inline-flex items-center gap-1.5">
          <span className="h-4 w-4 rounded-sm bg-brand-lavender ring-1 ring-inset ring-primary/40" />
          <span>Selected date</span>
        </span>

        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-primary" />
            <span className="h-2 w-2 rounded-full bg-brand-teal" />
          </span>
          <span>Personal events (custom colors)</span>
        </span>

        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-brand-teal/12 text-brand-teal">
            <BookOpen className="h-2.5 w-2.5" />
          </span>
          <span>Diary note</span>
        </span>

        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-4 w-5 items-center justify-center rounded border border-border/70 bg-muted/50 text-foreground/75">
            <Camera className="h-2.5 w-2.5" />
          </span>
          <span>Photo memory</span>
        </span>

        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded text-brand-purple">
            <Sparkles className="h-3 w-3" />
          </span>
          <span>Festival / Holiday</span>
        </span>
      </div>
    </div>
  );
}
