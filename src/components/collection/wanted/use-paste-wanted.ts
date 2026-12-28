"use client";
/**
 * The steps of pasting a list: the text, what it would change, and what it changed.
 *
 * Collection context (ui). The text stays until its cards are on the list: no refusal and no closing
 * loses it. Closing the dialog gives up a check; an addition goes on, and a toast says what it came
 * to.
 *
 * @module components/collection/wanted/use-paste-wanted
 */
import { useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { useToastStore } from "@/hooks/useToast";
import type { WantedListWrites } from "@/hooks/useWantedList";
import { cardsToPaste } from "@/lib/collection/wanted/paste-lookup";
import type { LeftOutLine } from "@/lib/collection/wanted/pasted-list";
import {
  weighPaste,
  type PasteProblem,
  type WeighedPaste,
} from "@/lib/collection/wanted/weigh-paste";
import { toScryfallLang } from "@/lib/scryfall/localized";
import { usePasteWords } from "./use-paste-words";

/** What the dialog shows. */
export type PasteStep =
  | {
      readonly kind: "text";
      /** The player came back to it from the preview, whose button they pressed has left. */
      readonly isBack: boolean;
    }
  | ({ readonly kind: "preview" } & Omit<WeighedPaste, "kind">)
  | {
      readonly kind: "done";
      readonly added: number;
      readonly listed: number;
      readonly leftOut: readonly LeftOutLine[];
    };

const START: PasteStep = { kind: "text", isBack: false };

/** The step, and what its buttons do. */
export interface PasteFlow {
  readonly text: string;
  readonly write: (text: string) => void;
  readonly step: PasteStep;
  readonly problem: PasteProblem | null;
  readonly busy: "checking" | "adding" | null;
  readonly check: () => Promise<void>;
  readonly add: () => Promise<void>;
  /** Back to the text; from the end, to an empty one. */
  readonly back: () => void;
  readonly leave: () => void;
}

/** @param onPaste - adds the cards to the list */
export function usePasteWanted(onPaste: WantedListWrites["paste"]): PasteFlow {
  const lang = toScryfallLang(useLocale());
  const words = usePasteWords();
  const [text, setText] = useState("");
  const [step, setStep] = useState<PasteStep>(START);
  const [problem, setProblem] = useState<PasteProblem | null>(null);
  const [busy, setBusy] = useState<PasteFlow["busy"]>(null);
  const isBusy = useRef(false);
  /** Which opening of the dialog this is: an answer that comes after a close belongs to an earlier one. */
  const opening = useRef(0);

  // Leaving the page is a close as well.
  useEffect(
    () => () => {
      opening.current += 1;
    },
    []
  );

  const start = (work: "checking" | "adding") => {
    isBusy.current = true;
    setProblem(null);
    setBusy(work);
  };
  const end = () => {
    isBusy.current = false;
    setBusy(null);
  };

  const check = async () => {
    if (isBusy.current) return;
    const during = opening.current;
    start("checking");
    const outcome = await weighPaste(text, lang);
    if (during !== opening.current) return;
    end();
    if (outcome.kind === "weighed") {
      setStep({ ...outcome, kind: "preview" });
    } else setProblem(outcome);
  };

  const add = async () => {
    if (isBusy.current || step.kind !== "preview") return;
    const during = opening.current;
    const { reading } = step;
    start("adding");
    const outcome = await onPaste(cardsToPaste(reading));
    end();
    const isClosed = during !== opening.current;
    const toast = useToastStore.getState().add;
    if (outcome.kind === "refused") {
      if (isClosed) toast("error", words.refused(outcome.why, "adding"));
      else setProblem(outcome);
      return;
    }
    const [added, listed] = [outcome.added.length, outcome.listed.length];
    // What was typed since, in a dialog closed and opened again, is another list.
    setText((typed) => (typed === text ? "" : typed));
    if (isClosed) toast("success", words.done(added, listed));
    else setStep({ kind: "done", added, listed, leftOut: reading.leftOut });
  };

  return {
    text,
    write: (typed) => {
      setText(typed);
      setProblem(null);
    },
    step,
    problem,
    busy,
    check,
    add,
    back: () => {
      setProblem(null);
      setStep({ kind: "text", isBack: true });
    },
    leave: () => {
      opening.current += 1;
      if (busy === "checking") end();
      setProblem(null);
      setStep(START);
    },
  };
}
