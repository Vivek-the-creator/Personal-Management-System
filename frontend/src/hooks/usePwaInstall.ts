import { useCallback, useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_KEY = "doodo-pwa-install-dismissed-v1";

export function detectIsIos(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isClassicIos = /iPad|iPhone|iPod/.test(ua);
  const isIpadOs = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return isClassicIos || isIpadOs;
}

export function detectIsStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState<boolean>(() => detectIsStandalone());
  const [isIos] = useState<boolean>(() => detectIsIos());
  const [isDismissed, setIsDismissed] = useState<boolean>(() => {
    if (typeof localStorage === "undefined") return false;
    return localStorage.getItem(DISMISS_KEY) === "true";
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    const mq = window.matchMedia("(display-mode: standalone)");
    const handleDisplayChange = () => setIsStandalone(detectIsStandalone());
    mq.addEventListener("change", handleDisplayChange);

    // Never attach beforeinstallprompt on iOS
    const handleBeforeInstallPrompt = (e: Event) => {
      if (isIos) return;
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      mq.removeEventListener("change", handleDisplayChange);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, [isIos]);

  const promptInstall = useCallback(async (): Promise<boolean> => {
    if (!deferredPrompt || isIos) return false;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    if (choice.outcome === "accepted") {
      setIsStandalone(true);
      return true;
    }
    return false;
  }, [deferredPrompt, isIos]);

  const dismiss = useCallback(() => {
    setIsDismissed(true);
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(DISMISS_KEY, "true");
    }
  }, []);

  const canPromptInstall = !isStandalone && !isIos && deferredPrompt !== null;
  const showIosGuide = !isStandalone && isIos;

  return {
    isStandalone,
    isInstalled: isStandalone,
    isIos,
    isDismissed,
    canPromptInstall,
    showIosGuide,
    promptInstall,
    dismiss,
  };
}
