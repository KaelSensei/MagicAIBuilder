"use client";
/**
 * The "Copy link" button of a deck's reading page: copies the page's own
 * address, and knows when the browser refused the clipboard, so the page can
 * tell the reader to take the address bar instead (I-08).
 *
 * @module hooks/usePageLinkCopy
 */
import { useState } from "react";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";

/** What became of the last press, and the button's action. */
export interface PageLinkCopy {
  /** True for two seconds after a copy. */
  readonly copied: boolean;
  /** True from a refused copy until the next one that works. */
  readonly refused: boolean;
  /** Copies the address, or records the refusal. Never rejects. */
  readonly copyLink: () => Promise<void>;
}

/** Copies the address of the page the reader is on. */
export function usePageLinkCopy(): PageLinkCopy {
  const [copied, copy] = useCopyToClipboard();
  const [refused, setRefused] = useState(false);

  const copyLink = async (): Promise<void> => {
    setRefused(!(await copy(globalThis.location.href)));
  };

  return { copied, refused, copyLink };
}
