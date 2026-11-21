import React, { useEffect, useState } from "react";
import { X, Download, Smartphone } from "lucide-react";
import { Card } from "./ui/card";
import { Button } from "./ui/button";
import { appConfig } from "../../config/appConfig";
import { showError, showAppSuccess } from "./AppAlert";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface PWAInstallPromptProps {
  storageKey?: string;
}

const DEFAULT_STORAGE_KEY = "pwa_install_prompt_seen";
const DISMISS_KEY = "pwa_install_prompt_dismissed";

export function PWAInstallPrompt({
  storageKey = DEFAULT_STORAGE_KEY,
}: PWAInstallPromptProps) {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [canPrompt, setCanPrompt] = useState(false);

  useEffect(() => {
    const seen = localStorage.getItem(storageKey);

    if (!seen) {
      localStorage.setItem(storageKey, "true");
      setCanPrompt(true);
      return;
    }

    setCanPrompt(false);
  }, [storageKey]);

  useEffect(() => {
    if (!canPrompt) return;

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

    if (isStandalone) return;

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      window.requestAnimationFrame(() => setShowPrompt(true));
    };

    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, [canPrompt]);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;

      if (outcome === "accepted") {
        showAppSuccess(
          "App installed",
          `${appConfig.name} is ready on this device. Open it from your home screen.`,
          "Open",
          () => window.location.reload()
        );
      }

      setDeferredPrompt(null);
      setShowPrompt(false);
      localStorage.setItem(DISMISS_KEY, "true");
    } catch (error) {
      showError(error, "PWA install", "PWA_INSTALL_FAILED");
    }
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    localStorage.setItem(DISMISS_KEY, "true");
  };

  if (!showPrompt) return null;

  return (
    <div className="fixed inset-x-0 bottom-6 z-50 px-4 sm:bottom-8">
      <div className="mx-auto max-w-xl">
        <Card className="relative overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-950/95 shadow-[0_30px_80px_rgba(15,23,42,0.45)] backdrop-blur-xl">
          <button
            onClick={handleDismiss}
            className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900/90 text-zinc-400 transition hover:bg-zinc-900 hover:text-white"
            aria-label="Dismiss install prompt"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex flex-col gap-5 px-6 py-6 sm:flex-row sm:items-center sm:gap-6">
            <div className="relative flex h-20 w-20 items-center justify-center rounded-[26px] bg-gradient-to-br from-primary/15 to-secondary/15 shadow-lg shadow-primary/10">
              <div className="flex h-14 w-14 items-center justify-center rounded-3xl bg-gradient-to-br from-primary to-secondary text-white shadow-2xl shadow-primary/20">
                <Smartphone className="h-7 w-7" />
              </div>
            </div>

            <div className="flex-1 space-y-3">
              <div>
                <p className="text-sm uppercase tracking-[0.28em] text-primary/80">
                  App install ready
                </p>
                <h3 className="mt-2 text-xl font-semibold text-white sm:text-2xl">
                  Install {appConfig.name} for faster study
                </h3>
              </div>
              <p className="text-sm leading-6 text-zinc-400">
                Add the app to your home screen to launch instantly, study
                offline, and keep your exam prep available across devices.
              </p>

              <div className="grid gap-3 sm:flex sm:items-center sm:justify-start">
                <Button
                  size="lg"
                  className="w-full bg-primary text-primary-foreground sm:w-auto"
                  onClick={handleInstall}
                >
                  <Download className="h-4 w-4" />
                  Install App
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="w-full border-zinc-800 bg-zinc-900 text-zinc-200 hover:bg-zinc-800 hover:text-white sm:w-auto"
                  onClick={handleDismiss}
                >
                  Maybe later
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
