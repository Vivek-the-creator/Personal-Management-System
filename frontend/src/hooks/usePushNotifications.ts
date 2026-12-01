import { useCallback, useEffect, useState } from "react";
import { registerServiceWorker } from "@/lib/sw-registration";
import {
  getPushStatus,
  listPushDevices,
  removePushDevice,
  sendTestPush,
  subscribePush,
  unsubscribePush,
  type PushDevice,
} from "@/services/push.service";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function usePushNotifications() {
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported"
  );
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [vapidKey, setVapidKey] = useState("");
  const [devices, setDevices] = useState<PushDevice[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const refreshStatus = useCallback(async () => {
    if (typeof window === "undefined") return;

    if ("Notification" in window) {
      setPermission(Notification.permission);
    }

    const reg = await registerServiceWorker();
    let hasLocalSub = false;
    if (reg && "pushManager" in reg) {
      const localSub = await reg.pushManager.getSubscription().catch(() => null);
      hasLocalSub = Boolean(localSub);
    }

    if (navigator.onLine) {
      try {
        const [status, deviceList] = await Promise.all([
          getPushStatus(),
          listPushDevices().catch(() => []),
        ]);
        setVapidKey(status.vapidPublicKey);
        setDevices(deviceList);
        setIsSubscribed(hasLocalSub && status.hasSubscription);
      } catch {
        setIsSubscribed(hasLocalSub);
      }
    } else {
      setIsSubscribed(hasLocalSub);
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  async function requestPermissionAndSubscribe(): Promise<boolean> {
    setErrorMessage(null);
    if (
      typeof window === "undefined" ||
      !("Notification" in window) ||
      !("serviceWorker" in navigator)
    ) {
      setPermission("unsupported");
      setErrorMessage("Web Push notifications are not supported in this browser.");
      return false;
    }

    if (!navigator.onLine) {
      setErrorMessage("Connect to the internet to register this device for push notifications.");
      return false;
    }

    setIsLoading(true);
    try {
      const result = await Notification.requestPermission();
      setPermission(result);

      if (result !== "granted") {
        setErrorMessage(
          result === "denied"
            ? "Permission denied. Enable notifications in your browser or OS settings."
            : "Notification permission was not granted."
        );
        return false;
      }

      const reg = await registerServiceWorker();
      if (!reg || !("pushManager" in reg)) {
        setErrorMessage("PushManager is unavailable. On iOS, install Doodo to your Home Screen first.");
        return false;
      }

      const readyReg = await navigator.serviceWorker.ready;

      let key = vapidKey;
      if (!key) {
        const status = await getPushStatus();
        key = status.vapidPublicKey;
        setVapidKey(key);
      }

      if (!key) {
        setErrorMessage("Push server VAPID key is not configured.");
        return false;
      }

      // Replace any stale subscription bound to an old VAPID key
      const existingSub = await readyReg.pushManager.getSubscription();
      if (existingSub) {
        await existingSub.unsubscribe().catch(() => {});
      }

      const sub = await readyReg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(key),
      });

      await subscribePush(sub.toJSON());
      await refreshStatus();
      return true;
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to subscribe to push notifications.");
      return false;
    } finally {
      setIsLoading(false);
    }
  }

  async function unsubscribeCurrentDevice(): Promise<void> {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    setIsLoading(true);
    try {
      const readyReg = await navigator.serviceWorker.ready;
      const existingSub = await readyReg.pushManager.getSubscription();
      if (existingSub) {
        if (navigator.onLine) {
          await unsubscribePush(existingSub.endpoint).catch(() => {});
        }
        await existingSub.unsubscribe();
      }
      await refreshStatus();
    } finally {
      setIsLoading(false);
    }
  }

  async function removeDevice(id: string): Promise<void> {
    await removePushDevice(id);
    await refreshStatus();
  }

  async function triggerTestNotification() {
    return sendTestPush();
  }

  return {
    permission,
    isSubscribed,
    isLoading,
    vapidKey,
    devices,
    errorMessage,
    requestPermissionAndSubscribe,
    unsubscribeCurrentDevice,
    removeDevice,
    refreshStatus,
    triggerTestNotification,
  };
}
