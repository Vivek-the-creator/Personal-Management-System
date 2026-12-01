import { NavLink } from "react-router-dom";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { BOTTOM_NAV_ITEMS } from "@/constants";
import { cn } from "@/lib/utils";
import { navIcons } from "./nav-icons";

export function BottomNavigation() {
  return (
    <TooltipProvider delayDuration={150}>
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-background/95 px-1.5 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
        aria-label="Bottom navigation"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-6 gap-0.5">
          {BOTTOM_NAV_ITEMS.map((item) => {
            const Icon = navIcons[item.icon];

            if (item.label === "Add") {
              return (
                <Tooltip key={item.label}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      className="mx-auto my-auto grid h-11 w-11 place-items-center rounded-full bg-primary text-primary-foreground shadow-xs transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      aria-label="Add, coming soon"
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top">Coming Soon</TooltipContent>
                </Tooltip>
              );
            }

            return (
              <NavLink
                key={item.href}
                to={item.href}
                aria-label={item.label}
                className={({ isActive }) =>
                  cn(
                    "my-1.5 flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10px] font-medium text-muted-foreground transition-colors hover:bg-brand-lavender/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-brand-lavender/35",
                    isActive && "bg-brand-lavender/85 font-semibold text-primary dark:bg-brand-lavender/50"
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="max-w-full truncate leading-tight">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </TooltipProvider>
  );
}
