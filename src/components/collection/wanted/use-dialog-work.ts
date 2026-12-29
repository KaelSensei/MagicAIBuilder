"use client";
/**
 * One piece of work at a time in a dialog that may close before the answer: a check, which closing
 * gives up, or a write, which goes on.
 *
 * Collection context (ui).
 *
 * @module components/collection/wanted/use-dialog-work
 */
import { useEffect, useRef, useState } from "react";

/** An answer, and whether the dialog it was asked in has closed since. */
export interface DialogAnswer<Answer> {
  readonly answer: Answer;
  readonly isClosed: boolean;
}

/** The work of a dialog. */
export interface DialogWork<Work extends string> {
  /** What is going on, or null. */
  readonly busy: Work | null;
  /** @returns the answer, or null when nothing was asked: other work is going on */
  readonly run: <Answer>(
    work: Work,
    ask: () => Promise<Answer>
  ) => Promise<DialogAnswer<Answer> | null>;
  /** Closes the dialog; work of the kind `givenUp` no longer holds the next one back. */
  readonly leave: (givenUp: Work) => void;
}

export function useDialogWork<Work extends string>(): DialogWork<Work> {
  const [busy, setBusy] = useState<Work | null>(null);
  /** The work going on: a new object each time, so that work given up does not end the next. */
  const current = useRef<{ readonly work: Work } | null>(null);
  /** Which opening of the dialog this is: an answer that comes after a close belongs to an earlier one. */
  const opening = useRef(0);

  // Leaving the page is a close as well.
  useEffect(
    () => () => {
      opening.current += 1;
    },
    []
  );

  const end = () => {
    current.current = null;
    setBusy(null);
  };

  return {
    busy,
    async run(work, ask) {
      if (current.current) return null;
      const mine = { work };
      const during = opening.current;
      current.current = mine;
      setBusy(work);
      const answer = await ask();
      if (current.current === mine) end();
      return { answer, isClosed: during !== opening.current };
    },
    leave(givenUp) {
      opening.current += 1;
      if (current.current?.work === givenUp) end();
    },
  };
}
