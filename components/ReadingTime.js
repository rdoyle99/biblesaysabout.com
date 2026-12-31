"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { isReadingPage, readingClock } from "@/lib/readingTime.mjs";

export default function ReadingTime() {
  const path = usePathname();
  useEffect(() => {
    if (!isReadingPage(path)) return;
    const clock = readingClock(seconds => {
      if (typeof window.pulseGoal !== "function") return false;
      try {
        window.pulseGoal("reading_time", { article: path, seconds });
        return true;
      } catch { return false; }
    });
    const pause = () => clock("pause", performance.now());
    const sync = () => document.visibilityState === "visible" && document.hasFocus()
      ? clock("resume", performance.now()) : pause();
    const active = () => clock("activity", performance.now());
    const controller = new AbortController();
    const options = { signal: controller.signal, passive: true };
    document.addEventListener("visibilitychange", sync, options);
    for (const name of ["blur", "pagehide"]) window.addEventListener(name, pause, options);
    for (const name of ["focus", "pageshow"]) window.addEventListener(name, sync, options);
    for (const name of ["scroll", "keydown", "pointerdown"]) window.addEventListener(name, active, options);
    sync();
    const timer = window.setInterval(() => clock("flush", performance.now()), 30000);
    return () => {
      controller.abort();
      clearInterval(timer);
      pause();
    };
  }, [path]);
  return null;
}
