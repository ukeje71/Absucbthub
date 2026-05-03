import React from "react";
import { useEffect, useState } from "react";
import { X, Download, Smartphone } from "lucide-react";
import { Card } from "./ui/card";
import { Button } from "./ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    // Check if user has already dismissed the prompt
    const dismissed = localStorage.getItem("pwa_prompt_dismissed");
    if (dismissed === "true") {
      return;
    }

    // Check if app is already installed
    if (window.matchMedia("(display-mode: standalone)").matches) {
      return;
    }

    // Listen for the beforeinstallprompt event
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowPrompt(true);
    };

    window.addEventListener("beforeinstallprompt", handler);

    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) {
      return;
    }

    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;

      if (outcome === "accepted") {
        console.log("PWA installed");
      }

      setDeferredPrompt(null);
      setShowPrompt(false);
      localStorage.setItem("pwa_prompt_dismissed", "true");
    } catch (error) {
      console.error("Error installing PWA:", error);
    }
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    localStorage.setItem("pwa_prompt_dismissed", "true");
  };

  if (!showPrompt) {
    return null;
  }

  return (
    <div className="fixed bottom-20 left-0 right-0 z-50 px-4 pb-safe animate-in slide-in-from-bottom-5 duration-500">
      <Card className="max-w-screen-sm mx-auto bg-gradient-to-br from-primary to-primary/80 border-0 shadow-2xl shadow-primary/20 p-5">
        <button
          onClick={handleDismiss}
          className="absolute top-3 right-3 w-8 h-8 rounded-sm bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4 text-white" />
        </button>

        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-sm bg-white/10 flex items-center justify-center shrink-0">
            <Smartphone className="w-6 h-6 text-white" />
          </div>

          <div className="flex-1 pr-6">
            <h3 className="font-bold text-white mb-1">
              Install ABSU Past Questions
            </h3>
            <p className="text-primary-foreground text-sm mb-4 leading-relaxed">
              Add this app to your home screen for quick access, offline study,
              and a better experience!
            </p>

            <div className="flex gap-2">
              <Button
                onClick={handleInstall}
                className="bg-white text-primary hover:bg-primary-foreground font-semibold rounded-sm h-10 px-4 flex-1"
              >
                <Download className="w-4 h-4 mr-2" />
                Install App
              </Button>
              <Button
                onClick={handleDismiss}
                variant="ghost"
                className="text-white hover:bg-white/10 rounded-sm h-10 px-4"
              >
                Not now
              </Button>
            </div>
          </div>
        </div>

        {/* Feature highlights */}
        <div className="mt-4 pt-4 border-t border-white/10 grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="text-white/70 text-xs mb-1">Fast Access</p>
            <p className="text-white text-sm font-semibold">⚡ Quick</p>
          </div>
          <div>
            <p className="text-white/70 text-xs mb-1">Offline Mode</p>
            <p className="text-white text-sm font-semibold">📚 Study</p>
          </div>
          <div>
            <p className="text-white/70 text-xs mb-1">No Browser</p>
            <p className="text-white text-sm font-semibold">📱 Native</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
