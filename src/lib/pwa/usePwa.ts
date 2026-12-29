"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { APP_VERSION } from "./version";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export interface PwaState {
  isOnline: boolean;
  isInstalled: boolean;
  canInstall: boolean;
  swRegistered: boolean;
  updateAvailable: boolean;
  checkingUpdate: boolean;
  updateMessage: string | null;
  pendingSafeReload: boolean;
  appVersion: string;
  installApp: () => Promise<{ ok: boolean; message: string }>;
  checkForUpdates: () => Promise<void>;
  applyUpdate: (hasUnsavedChanges: boolean, forceReload?: boolean) => void;
  dismissUpdatePrompt: () => void;
}

export function usePwa(): PwaState {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return Boolean(
      window.matchMedia?.("(display-mode: standalone)").matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true
    );
  });
  const [canInstall, setCanInstall] = useState<boolean>(false);
  const [swRegistered, setSwRegistered] = useState<boolean>(false);
  const [updateAvailable, setUpdateAvailable] = useState<boolean>(false);
  const [checkingUpdate, setCheckingUpdate] = useState<boolean>(false);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);
  const [pendingSafeReload, setPendingSafeReload] = useState<boolean>(false);

  const installPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const reloadingRef = useRef<boolean>(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      installPromptRef.current = e as BeforeInstallPromptEvent;
      setCanInstall(true);
    };
    const handleInstalled = () => {
      installPromptRef.current = null;
      setCanInstall(false);
      setIsInstalled(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);

    // Register Service Worker using relative ./sw.js so subpath deployments (GitHub Pages) work cleanly
    if ("serviceWorker" in navigator) {
      const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/+$/, "");
      const swUrl = `${basePath}/sw.js`;
      navigator.serviceWorker
        .register(swUrl, { scope: `${basePath}/` })
        .then((reg) => {
          registrationRef.current = reg;
          setSwRegistered(true);

          if (reg.waiting) {
            setUpdateAvailable(true);
          }

          reg.addEventListener("updatefound", () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (installing.state === "installed" && navigator.serviceWorker.controller) {
                setUpdateAvailable(true);
                setUpdateMessage("New version of MoneyLive downloaded and ready to update.");
              }
            });
          });
        })
        .catch(() => {
          setSwRegistered(false);
        });

      const handleControllerChange = () => {
        if (!reloadingRef.current) {
          reloadingRef.current = true;
          window.location.reload();
        }
      };
      navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange);

      return () => {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
        window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
        window.removeEventListener("appinstalled", handleInstalled);
        navigator.serviceWorker.removeEventListener("controllerchange", handleControllerChange);
      };
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  const installApp = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    const promptEvent = installPromptRef.current;
    if (!promptEvent) {
      return {
        ok: false,
        message: isInstalled
          ? "MoneyLive is already installed on this device."
          : "Use your browser menu -> 'Install app' / 'Add to Home Screen' (requires HTTPS or localhost).",
      };
    }
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") {
        installPromptRef.current = null;
        setCanInstall(false);
        return { ok: true, message: "MoneyLive installation started." };
      }
      return { ok: false, message: "Installation dismissed by user." };
    } catch {
      return { ok: false, message: "Could not trigger install prompt." };
    }
  }, [isInstalled]);

  const checkForUpdates = useCallback(async () => {
    if (!navigator.onLine) {
      setUpdateMessage("इंटरनेट उपलब्ध नहीं है। ऑनलाइन होने पर अपडेट जांचें। (Offline: check when online.)");
      return;
    }
    const reg = registrationRef.current;
    if (!reg) {
      setUpdateMessage("Service Worker active after production build. No update channel in dev mode.");
      return;
    }
    setCheckingUpdate(true);
    setUpdateMessage(null);
    try {
      await reg.update();
      if (reg.waiting) {
        setUpdateAvailable(true);
        setUpdateMessage("New version found and ready to install safely.");
      } else {
        setUpdateMessage(`You are on the latest version (v${APP_VERSION}).`);
      }
    } catch {
      setUpdateMessage("Could not check for updates right now.");
    } finally {
      setCheckingUpdate(false);
    }
  }, []);

  const applyUpdate = useCallback((hasUnsavedChanges: boolean, forceReload = false) => {
    if (hasUnsavedChanges && !forceReload) {
      setPendingSafeReload(true);
      setUpdateMessage(
        "Unsaved changes detected! Finish or confirm before reloading so no work is lost."
      );
      return;
    }
    setPendingSafeReload(false);
    const waiting = registrationRef.current?.waiting;
    if (waiting) {
      waiting.postMessage({ type: "SKIP_WAITING" });
    } else {
      window.location.reload();
    }
  }, []);

  const dismissUpdatePrompt = useCallback(() => {
    setPendingSafeReload(false);
  }, []);

  return {
    isOnline,
    isInstalled,
    canInstall,
    swRegistered,
    updateAvailable,
    checkingUpdate,
    updateMessage,
    pendingSafeReload,
    appVersion: APP_VERSION,
    installApp,
    checkForUpdates,
    applyUpdate,
    dismissUpdatePrompt,
  };
}
