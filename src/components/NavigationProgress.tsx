"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import TopProgressBar from "@/components/ui/TopProgressBar";

/**
 * Shows a thin progress bar as soon as the user clicks an internal page link,
 * so slow navigations never look frozen. It hides itself once the pathname
 * changes (derived in render) or after a safety timeout. Query-only links (e.g.
 * `?edit=...`) are ignored because their forms already show a pending button.
 */
export default function NavigationProgress() {
  const pathname = usePathname();
  const [pendingTo, setPendingTo] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = useCallback(() => {
    setPendingTo(null);
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as Element | null;
      const anchor = target?.closest("a");
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        anchor.getAttribute("target") === "_blank" ||
        anchor.hasAttribute("download")
      ) {
        return;
      }

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      // Same pathname => query-only update; the form/button handles feedback.
      if (url.pathname === window.location.pathname) return;

      if (timer.current) clearTimeout(timer.current);
      setPendingTo(url.pathname);
      timer.current = setTimeout(() => setPendingTo(null), 10000);
    }

    function onPopState() {
      clear();
    }

    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
    };
  }, [clear]);

  // Clear a pending timer if the component ever unmounts.
  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  // Once the pathname reaches the clicked target, navigation has completed.
  const show = pendingTo !== null && pendingTo !== pathname;
  if (!show) return null;
  return <TopProgressBar label="Loading page" />;
}
