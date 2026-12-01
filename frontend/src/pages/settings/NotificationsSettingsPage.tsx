import { useState } from "react";
import { motion } from "framer-motion";
import {
  Bell,
  Check,
  Info,
  RefreshCw,
  Send,
  ShieldAlert,
  Smartphone,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { usePushNotifications, usePwaInstall, useSettings } from "@/hooks";
import { cn } from "@/lib/utils";

function summarizeUserAgent(ua: string | null): string {
  if (!ua) return "Registered browser";
  if (/iPhone|iPad|iPod/i.test(ua)) return "iPhone / iPad (Home Screen Web App)";
  if (/Android/i.test(ua)) return "Android Device";
  if (/Windows/i.test(ua)) return "Windows Desktop";
  if (/Macintosh|Mac OS/i.test(ua)) return "Mac Desktop";
  if (/Linux/i.test(ua)) return "Linux Desktop";
  return "Web Browser";
}

export function NotificationsSettingsPage() {
  const { settings, updateSettings } = useSettings();
  const push = usePushNotifications();
  const { isIos, isStandalone } = usePwaInstall();

  const [defaultTime, setDefaultTime] = useState("06:00");
  const [testResult, setTestResult] = useState<string | null>(null);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [isResubscribing, setIsResubscribing] = useState(false);
  const [resubscribeStatus, setResubscribeStatus] = useState<"idle" | "success" | "error">("idle");

  async function handleToggleNotifications(enabled: boolean) {
    await updateSettings({ notificationsEnabled: enabled });
    if (enabled) {
      await push.requestPermissionAndSubscribe();
    } else {
      await push.unsubscribeCurrentDevice();
    }
  }

  async function handleSendTest() {
    setIsSendingTest(true);
    setTestResult(null);
    try {
      const res = await push.triggerTestNotification();
      setTestResult(
        res.sent > 0
          ? `Remote push sent to ${res.sent} ${res.sent === 1 ? "device" : "devices"}.`
          : "No active push subscriptions delivered."
      );
      setTimeout(() => setTestResult(null), 5000);
    } finally {
      setIsSendingTest(false);
    }
  }

  async function handleResubscribe() {
    setIsResubscribing(true);
    setResubscribeStatus("idle");
    try {
      const ok = await push.requestPermissionAndSubscribe();
      setResubscribeStatus(ok ? "success" : "error");
      setTimeout(() => setResubscribeStatus("idle"), 4000);
    } finally {
      setIsResubscribing(false);
    }
  }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <Card className="border-border/60 bg-card shadow-xs">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-primary">
            <Bell className="h-5 w-5 text-brand-teal" /> Notification Settings
          </CardTitle>
          <CardDescription>
            Never miss an important moment. Manage Web Push notifications, reminder defaults, and registered devices.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          {/* iOS Safari Non-Standalone Notice */}
          {isIos && !isStandalone && (
            <div className="rounded-xl border border-brand-purple/25 bg-brand-lavender/60 p-4 text-xs dark:bg-brand-lavender/35">
              <p className="font-semibold text-primary">iOS / iPadOS Installation Required for Push</p>
              <p className="mt-1 text-muted-foreground">
                Apple Safari requires Doodo to be installed via <strong>Share → Add to Home Screen</strong> before push notifications can be enabled.
              </p>
            </div>
          )}

          {/* Main Toggle */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-border/60 p-4">
            <div>
              <Label className="text-sm font-semibold">Enable Push Reminders</Label>
              <p className="text-xs text-muted-foreground">
                Receive scheduled Doodo reminders even when the app is closed.
              </p>
            </div>
            <Switch
              checked={(settings?.notificationsEnabled ?? true) && push.isSubscribed}
              disabled={push.isLoading}
              onCheckedChange={handleToggleNotifications}
            />
          </div>

          {/* Browser Permission & Subscription Status */}
          <div className="grid gap-3 rounded-xl border border-border/60 bg-muted/20 p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">Browser Permission</span>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 font-bold uppercase tracking-wider",
                  push.permission === "granted" && "bg-brand-teal/15 text-brand-teal",
                  push.permission === "denied" && "bg-destructive/15 text-destructive",
                  push.permission === "default" && "bg-brand-purple/15 text-brand-purple",
                  push.permission === "unsupported" && "bg-muted text-muted-foreground"
                )}
              >
                {push.permission}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">This Device Subscription</span>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 font-bold uppercase tracking-wider",
                  push.isSubscribed
                    ? "bg-brand-teal/15 text-brand-teal"
                    : "bg-brand-purple/15 text-brand-purple"
                )}
              >
                {push.isSubscribed ? "Active" : "Not Subscribed"}
              </span>
            </div>

            {push.permission === "denied" && (
              <div className="space-y-1 rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-destructive">
                <div className="flex items-center gap-2 font-semibold">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>Notifications are blocked</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  <strong>Android Chrome:</strong> Tap the lock/tune icon in the address bar → Permissions → Notifications → Allow.<br />
                  <strong>iPhone/iPad:</strong> Open iOS Settings → Notifications → Doodo → Allow Notifications.<br />
                  <strong>Desktop:</strong> Click the site info icon beside the URL → Allow Notifications.
                </p>
              </div>
            )}

            {push.errorMessage && push.permission !== "denied" && (
              <p className="text-[11px] text-destructive" role="alert">
                {push.errorMessage}
              </p>
            )}
          </div>

          {/* Activate / Refresh Device Subscription */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-brand-lavender/35 p-4 dark:bg-brand-lavender/20">
            <div className="grid gap-0.5">
              <p className="text-xs font-semibold text-foreground">
                {push.isSubscribed ? "Refresh Device Subscription" : "Enable Notifications on This Device"}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Registers or refreshes this device&apos;s Web Push subscription with the server.
              </p>
            </div>
            <Button
              size="sm"
              variant={push.isSubscribed ? "outline" : "default"}
              onClick={handleResubscribe}
              disabled={isResubscribing || push.permission === "denied" || push.permission === "unsupported"}
              className="shrink-0 gap-1.5"
            >
              {resubscribeStatus === "success" ? (
                <><Check className="h-3.5 w-3.5 text-brand-teal" /> Subscribed</>
              ) : resubscribeStatus === "error" ? (
                <><ShieldAlert className="h-3.5 w-3.5 text-destructive" /> Failed</>
              ) : (
                <><RefreshCw className={cn("h-3.5 w-3.5", isResubscribing && "animate-spin")} /> {push.isSubscribed ? "Re-subscribe" : "Enable Notifications"}</>
              )}
            </Button>
          </div>

          {/* Registered Devices List */}
          <div className="grid gap-2.5 rounded-xl border border-border/60 p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Smartphone className="h-4 w-4 text-brand-teal" />
                Registered Devices ({push.devices.length})
              </span>
            </div>

            {push.devices.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No devices are currently registered for push notifications.
              </p>
            ) : (
              <div className="grid gap-2">
                {push.devices.map((device) => (
                  <div
                    key={device.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-background px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">
                        {summarizeUserAgent(device.userAgent)}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {device.endpointHost} · Updated{" "}
                        {new Date(device.updatedAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => void push.removeDevice(device.id)}
                      aria-label="Remove device"
                      className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Default Reminder Time */}
          <div className="grid gap-2 rounded-xl border border-border/60 p-4">
            <div className="grid gap-1">
              <Label htmlFor="default-time" className="text-xs font-semibold">
                Default Reminder Time (All-Day Events)
              </Label>
              <p className="text-xs text-muted-foreground">
                Default morning time for all-day reminders (Default: 6:00 AM).
              </p>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <Input
                id="default-time"
                type="time"
                value={defaultTime}
                onChange={(e) => setDefaultTime(e.target.value)}
                className="h-9 w-36 text-xs"
              />
              <span className="text-xs text-muted-foreground">Local device time</span>
            </div>
          </div>

          {/* Remote Push Test Action */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/15 p-4">
            <div className="grid gap-0.5">
              <p className="text-xs font-semibold text-foreground">Remote Web Push Test</p>
              <p className="text-[11px] text-muted-foreground">
                Sends a real push message from the Doodo backend via VAPID to all registered devices.
              </p>
              {testResult && (
                <p className="mt-1 text-[11px] font-medium text-brand-teal">{testResult}</p>
              )}
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={handleSendTest}
              disabled={isSendingTest || push.permission !== "granted" || !push.isSubscribed}
              className="gap-1.5"
            >
              <Send className="h-3.5 w-3.5" />
              {isSendingTest ? "Sending..." : "Send Remote Test"}
            </Button>
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Info className="h-4 w-4 shrink-0 text-primary" />
            <span>
              Delivery of background push notifications depends on browser, OS battery optimization, and network availability.
            </span>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
