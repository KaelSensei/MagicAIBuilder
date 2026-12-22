"use client";
// Shared clipboard hook — copied state resets after 2 s
import { useCallback, useEffect, useRef, useState } from "react";

/** How long the "copied" flag stays on after a successful write. */
const COPY_RESET_MS = 2000;

/**
 * Copies text and reports whether the latest copy is still fresh.
 *
 * A second copy replaces the first timer. The flag stays true until two
 * seconds after the latest success, and a failed write leaves it unchanged.
 *
 * @returns a tuple of the copied flag and the copy function, which answers
 *   whether the text reached the clipboard and never rejects
 */
export function useCopyToClipboard(): [
  boolean,
  (text: string) => Promise<boolean>,
] {
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearResetTimer = useCallback(() => {
    if (resetTimer.current === null) return;
    clearTimeout(resetTimer.current);
    resetTimer.current = null;
  }, []);

  useEffect(() => clearResetTimer, [clearResetTimer]);

  const copy = useCallback(
    async (text: string): Promise<boolean> => {
      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        clearResetTimer();
        resetTimer.current = setTimeout(() => {
          resetTimer.current = null;
          setCopied(false);
        }, COPY_RESET_MS);
        return true;
      } catch {
        // Permission refused, or no clipboard API: the caller decides what to say.
        return false;
      }
    },
    [clearResetTimer]
  );

  return [copied, copy];
}
