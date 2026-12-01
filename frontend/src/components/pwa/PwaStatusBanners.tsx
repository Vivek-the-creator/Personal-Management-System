import { useEffect, useState } from "react";
import { Bell, Download, RefreshCw, Share, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { applyServiceWorkerUpdate, subscribeToSwUpdates } from "@/lib/sw-registration";

const NOTIF_ONBOARD_DISMISS_KEY = "doodo-notif-onboard-dismissed-v1";

export function PwaStatusBanners() {
  const [hasUpdate, setHasUpdate] = useState(false);
  const [notifDismissed, setNotifDismissed] = useState(() => {
    if (typeof localStorage === "undefined") return false;
    return localStorage.getItem(NOTIF_ONBOARD_DISMISS_KEY) === "true";
  });

  const {
    isInstalled,
    isDismissed,
    canPromptInstall,
    showIosGuide,
    promptInstall,
    dismiss,
  } = usePwaInstall();

  const { permission, isSubscribed, isLoading, requestPermissionAndSubscribe } =
    usePushNotifications();

  useEffect(() => {
    return subscribeToSwUpdates(setHasUpdate);
  }, []);

  function dismissNotifOnboard() {
    setNotifDismissed(true);
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(NOTIF_ONBOARD_DISMISS_KEY, "true");
    }
  }

  const showInstallBanner = !isInstalled && !isDismissed && (canPromptInstall || showIosGuide);
  const showNotificationOnboarding =
    isInstalled &&
    !notifDismissed &&
    permission === "default" &&
    !isSubscribed;

  if (!hasUpdate && !showInstallBanner && !showNotificationOnboarding) {
    return null;
  }

  return (
    <div className="space-y-2 px-2 pt-2 sm:px-4 lg:px-5">
      <div className="mx-auto flex w-full max-w-[96rem] flex-col gap-2">
        {/* Service Worker Update Ready Banner */}
        {hasUpdate && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-teal/35 bg-brand-teal/10 px-3.5 py-2.5 text-xs text-foreground shadow-2xs"
          >
            <div className="flex items-center gap-2">
              <RefreshCw className="h-4 w-4 shrink-0 text-brand-teal" />
              <span className="font-medium">
                A new version of Doodo is ready. Refresh to update safely.
              </span>
            </div>
            <Button
              size="sm"
              onClick={applyServiceWorkerUpdate}
              className="h-7 rounded-lg bg-primary px-3 text-xs text-primary-foreground"
            >
              Refresh
            </Button>
          </div>
        )}

        {/* Android / Desktop Chromium Install Prompt */}
        {showInstallBanner && canPromptInstall && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/20 bg-brand-lavender/70 px-3.5 py-2.5 text-xs shadow-2xs dark:bg-brand-lavender/40">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
                <Download className="h-4 w-4" />
              </span>
              <div>
                <p className="font-semibold text-foreground">Install Doodo</p>
                <p className="text-[11px] text-muted-foreground">
                  Launch faster offline and receive background reminders.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Button size="sm" onClick={() => void promptInstall()} className="h-8 rounded-lg px-3 text-xs">
                Install
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={dismiss}
                aria-label="Dismiss install prompt"
                className="h-8 w-8"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {/* iOS Safari Install Guide */}
        {showInstallBanner && showIosGuide && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-brand-purple/25 bg-brand-lavender/65 px-3.5 py-3 text-xs shadow-2xs dark:bg-brand-lavender/35">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
                <Share className="h-4 w-4" />
              </span>
              <div className="space-y-1">
                <p className="font-semibold text-foreground">Install Doodo on your iPhone / iPad</p>
                <ol className="list-inside list-decimal space-y-0.5 text-[11px] text-muted-foreground">
                  <li>Open Doodo in Safari.</li>
                  <li>Tap the <strong>Share</strong> icon in the browser bar.</li>
                  <li>Select <strong>Add to Home Screen</strong>.</li>
                  <li>Tap <strong>Add</strong> to install as an app.</li>
                </ol>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={dismiss}
              aria-label="Dismiss iOS install guide"
              className="h-8 w-8 shrink-0"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* Post-Install Contextual Notification Onboarding */}
        {showNotificationOnboarding && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-teal/30 bg-card px-3.5 py-2.5 text-xs shadow-2xs">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-teal/15 text-brand-teal">
                <Bell className="h-4 w-4" />
              </span>
              <div>
                <p className="flex items-center gap-1 font-semibold text-foreground">
                  <Sparkles className="h-3.5 w-3.5 text-brand-teal" />
                  Never miss an important moment
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Enable notifications to receive your Doodo reminders even when the app is closed.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                disabled={isLoading}
                onClick={() => void requestPermissionAndSubscribe()}
                className="h-8 rounded-lg px-3 text-xs"
              >
                {isLoading ? "Enabling..." : "Enable Notifications"}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={dismissNotifOnboard}
                aria-label="Dismiss notification prompt"
                className="h-8 w-8"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
