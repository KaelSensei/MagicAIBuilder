"use client";
/**
 * The clipboard behind every Copy button: writes the text, and answers whether
 * it was copied or the browser refused, so that the button can say either.
 *
 * @module hooks/useCopyToClipboard
 */
import { useCallback, useEffect, useRef, useState } from "react";

/** How long the "copied" flag stays on after a successful write. */
const COPY_RESET_MS = 2000;

/**
 * Copies text and reports what became of the latest copy.
 *
 * `copied` stays true until two seconds after the latest success; a second
 * copy replaces the first timer. `refused` is true from a copy the browser
 * refused (permission denied, or no clipboard API) until the next one that
 * works, and the caller must show it: see `CopyRefusedNotice`. The two are
 * never true together.
 *
 * @returns the copied flag, the copy function, which answers whether the text
 *   reached the clipboard and never rejects, and the refused flag
 */
export function useCopyToClipboard(): [
  copied: boolean,
  copy: (text: string) => Promise<boolean>,
  refused: boolean,
] {
  const [copied, setCopied] = useState(false);
  const [refused, setRefused] = useState(false);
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
        setRefused(false);
        clearResetTimer();
        resetTimer.current = setTimeout(() => {
          resetTimer.current = null;
          setCopied(false);
        }, COPY_RESET_MS);
        return true;
      } catch {
        clearResetTimer();
        setCopied(false);
        setRefused(true);
        return false;
      }
    },
    [clearResetTimer]
  );

  return [copied, copy, refused];
}
