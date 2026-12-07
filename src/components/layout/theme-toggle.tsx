"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

// Quelle der Wahrheit ist die `.dark`-Klasse am <html>. Beobachtet
// per MutationObserver, damit der Button auch Änderungen von außen
// mitbekommt. Server und Hydration: `false` (neutral, Mond-Icon).
function subscribeToThemeClass(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
}

function isDarkClassSet() {
  return document.documentElement.classList.contains("dark");
}

/**
 * Leichtgewichtiger Dark-Mode-Toggle (bewusst KEIN next-themes — spart die
 * Dependency und einen Client-Provider um den ganzen Baum).
 *
 * Setzt/entfernt die `.dark`-Klasse am <html> und persistiert die Wahl in
 * localStorage. Das Inline-Head-Script in layout.tsx setzt `.dark` bereits
 * VOR First Paint (kein FOUC); dieser Toggle hält nur den Client-State synchron.
 * Default ist Light — Dark wird bewusst aktiviert (kein system-default).
 */
export function ThemeToggle() {
  const dark = useSyncExternalStore(
    subscribeToThemeClass,
    isDarkClassSet,
    () => false,
  );

  function toggle() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {
      /* localStorage evtl. blockiert — Toggle wirkt dann nur für die Session */
    }
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggle}
      aria-label={
        dark ? "Helles Design aktivieren" : "Dunkles Design aktivieren"
      }
    >
      {/* Vor der Hydration neutral (Mond) — vermeidet Hydration-Mismatch */}
      {dark ? (
        <Sun className="h-5 w-5" />
      ) : (
        <Moon className="h-5 w-5" />
      )}
    </Button>
  );
}
