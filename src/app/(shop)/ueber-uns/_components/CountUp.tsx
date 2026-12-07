"use client";

import { useEffect, useRef, useState } from "react";
import { useMediaQuery } from "@/hooks/use-media-query";

function formatNumber(v: number, decimals: number) {
  return v.toLocaleString("de-DE", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * Count-up-Zahl, die bei In-View hochzählt (ersetzt die frühere
 * [data-count]-querySelector-Logik aus interactions.tsx).
 *
 * - `value === null` → statischer Fallback-Text ("n. v."), kein Zählen
 *   (z. B. wenn die DB-Query für avgPurity/chargenCount fehlschlug).
 * - Respektiert `prefers-reduced-motion`: zeigt sofort den Endwert.
 * - Formatierung de-DE mit fester Nachkomma-Stellenzahl (tabular-nums via CSS).
 */
export function CountUp({
  value,
  decimals = 0,
  suffix,
  fallback = "n. v.",
  durationMs = 1600,
}: {
  value: number | null;
  decimals?: number;
  suffix?: string;
  fallback?: string;
  durationMs?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = useState("0");
  // Server und Hydration: `false` → "0" wie bisher im Server-HTML.
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");

  useEffect(() => {
    if (value === null || reduced) return;
    const node = ref.current;
    if (!node) return;

    const fmt = (v: number) => formatNumber(v, decimals);

    let raf = 0;
    let started = false;
    const run = () => {
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / durationMs);
        const eased = 1 - Math.pow(1 - t, 3);
        setDisplay(fmt(value * eased));
        if (t < 1) raf = requestAnimationFrame(tick);
        else setDisplay(fmt(value));
      };
      raf = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting && !started) {
            started = true;
            run();
            io.disconnect();
          }
        }
      },
      { threshold: 0.4 },
    );
    io.observe(node);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value, decimals, durationMs, reduced]);

  // Ohne Wert: Fallback-Text. Bei reduzierter Bewegung: sofort der Endwert.
  const shown =
    value === null
      ? fallback
      : reduced
        ? formatNumber(value, decimals)
        : display;

  return (
    <span ref={ref}>
      {shown}
      {suffix ? <small>{suffix}</small> : null}
    </span>
  );
}
