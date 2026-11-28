import * as React from "react";

/**
 * Desktop = 768px and wider, Tailwind's `md`: the breakpoint where the bottom
 * tab bar becomes the top menu. Updates live as the window is resized.
 */
const QUERY = "(min-width: 768px)";

const mql = typeof window !== "undefined" && window.matchMedia ? window.matchMedia(QUERY) : null;

const subscribe = (onChange: () => void) => {
  mql?.addEventListener("change", onChange);
  return () => mql?.removeEventListener("change", onChange);
};
const getSnapshot = () => mql?.matches ?? false;

export function useIsDesktop() {
  return React.useSyncExternalStore(subscribe, getSnapshot, () => false);
}

/** Non-hook read for event handlers. */
export const readIsDesktop = getSnapshot;
