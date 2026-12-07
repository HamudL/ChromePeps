import { describe, it, expect, vi, afterEach } from "vitest";
import { act } from "react";
import { renderToString } from "react-dom/server";
import { hydrateRoot, createRoot, type Root } from "react-dom/client";
import { useHydrated } from "@/hooks/use-hydrated";
import { useMediaQuery } from "@/hooks/use-media-query";

/**
 * Die beiden Hooks ersetzen das Muster `setMounted(true)` im Effect.
 * Entscheidend ist: Server-HTML und erster Client-Render (Hydration)
 * stimmen überein, danach gilt der echte Client-Wert.
 */

function Probe() {
  const hydrated = useHydrated();
  const wide = useMediaQuery("(min-width: 768px)");
  return (
    <span>{`${hydrated ? "client" : "server"}|${wide ? "wide" : "narrow"}`}</span>
  );
}

type Listener = () => void;

function mockMatchMedia(initial: boolean) {
  let matches = initial;
  const listeners = new Set<Listener>();
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    get matches() {
      return matches;
    },
    media: query,
    addEventListener: (_: string, l: Listener) => listeners.add(l),
    removeEventListener: (_: string, l: Listener) => listeners.delete(l),
  })) as unknown as typeof window.matchMedia;
  return {
    set(next: boolean) {
      matches = next;
      listeners.forEach((l) => l());
    },
    listenerCount: () => listeners.size,
  };
}

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

describe("useHydrated / useMediaQuery", () => {
  it("Server-HTML nutzt die Server-Werte", () => {
    mockMatchMedia(true);
    expect(renderToString(<Probe />)).toContain("server|narrow");
  });

  it("hydratisiert ohne Mismatch und wechselt danach auf die Client-Werte", async () => {
    const media = mockMatchMedia(true);
    container = document.createElement("div");
    container.innerHTML = renderToString(<Probe />);
    document.body.appendChild(container);

    const recoverable = vi.fn();
    await act(async () => {
      root = hydrateRoot(container!, <Probe />, {
        onRecoverableError: recoverable,
      });
    });

    expect(recoverable).not.toHaveBeenCalled();
    expect(container.textContent).toBe("client|wide");

    // Live-Update aus matchMedia
    await act(async () => media.set(false));
    expect(container.textContent).toBe("client|narrow");
  });

  it("ist beim reinen Client-Mount sofort auf den Client-Werten", async () => {
    const media = mockMatchMedia(true);
    container = document.createElement("div");
    document.body.appendChild(container);
    await act(async () => {
      root = createRoot(container!);
      root.render(<Probe />);
    });
    expect(container.textContent).toBe("client|wide");
    expect(media.listenerCount()).toBe(1);

    act(() => root!.unmount());
    root = null;
    expect(media.listenerCount()).toBe(0);
  });
});
