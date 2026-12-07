"use client";

import { useEffect } from "react";

export function ServiceWorkerRegister() {
  useEffect(() => {
    try {
      if (typeof window === "undefined") return;
      if (!("serviceWorker" in navigator) || !navigator.serviceWorker) return;

      const isLocalhost =
        window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1";
      const isEmbedded = window.self !== window.top;

      // On localhost or inside embedded preview iframes, actively unregister any old SW
      // and clear stale caches so fresh JS chunks always load cleanly.
      if (isLocalhost || isEmbedded) {
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => {
            regs.forEach((r) => {
              r.unregister().catch(() => undefined);
            });
          })
          .catch(() => undefined);

        if ("caches" in window) {
          caches
            .keys()
            .then((keys) => {
              keys.forEach((k) => {
                caches.delete(k).catch(() => undefined);
              });
            })
            .catch(() => undefined);
        }
        return;
      }

      // Register offline PWA service worker on deployed HTTPS origins
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    } catch {
      // Ignore SecurityError in sandboxed contexts
    }
  }, []);

  return null;
}
