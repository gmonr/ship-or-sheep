"use client";

import { useEffect } from "react";

export function ServiceWorkerRegister() {
  useEffect(() => {
    try {
      if (typeof window === "undefined") return;
      // Skip service worker inside embedded preview iframes to avoid sandbox SecurityError or stale caches
      if (window.self !== window.top) return;
      if ("serviceWorker" in navigator && navigator.serviceWorker) {
        navigator.serviceWorker.register("/sw.js").catch(() => undefined);
      }
    } catch {
      // Ignore SecurityError in sandboxed contexts
    }
  }, []);

  return null;
}
