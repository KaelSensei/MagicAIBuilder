"use client";
/**
 * The steps of filling the wanted list from the decks: which decks, what it would change, and what it
 * changed.
 *
 * Collection context (ui). Closing the dialog gives up a check; a confirmation goes on, and a toast
 * says what it came to.
 *
 * @module components/collection/wanted/fill/use-fill-from-decks
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useToastStore } from "@/hooks/useToast";
import type { WantedListWrites } from "@/hooks/useWantedList";
import type { PlanDeck } from "@/lib/collection/wanted/fill/plan-reader";
import {
  chosenLines,
  ticksOf,
  toggled,
  type TickedPreview,
} from "@/lib/collection/wanted/fill/ticked-lines";
import {
  fetchFillDecks,
  fillWanted,
  type FillAnswer,
} from "@/lib/collection/wanted/fill/wanted-fill-requests";
import type { FillPreview } from "@/lib/collection/wanted/fill/wanted-fill";
import {
  WantedListUnread,
  type WantedRefusal,
  type WantedRefused,
} from "@/lib/collection/wanted/wanted-list-requests";
import { useDialogWork } from "@/components/collection/wanted/use-dialog-work";
import { useFillWords, type Filled, type FillWords } from "./use-fill-words";

/** The decks as the first step has them. */
export type DecksRead =
  | { readonly kind: "loading" }
  | { readonly kind: "unread"; readonly why: WantedRefusal }
  | { readonly kind: "read"; readonly decks: readonly PlanDeck[] };

/** A preview under the player's eyes. */
export interface PreviewStep extends TickedPreview {
  readonly kind: "preview";
  /** The decks it was asked for, null for all of them. */
  readonly deckIds: readonly string[] | null;
  /** How many the player saw since the check. From the second on, one replaced another. */
  readonly nth: number;
}

/** What the dialog shows. */
export type FillStep =
  | { readonly kind: "decks"; readonly isBack: boolean }
  | PreviewStep
  | { readonly kind: "done"; readonly filled: Filled };

/** Why nothing was asked or saved. */
export type FillProblem = "noDeck" | "noLine" | { readonly why: WantedRefusal };

const START: FillStep = { kind: "decks", isBack: false };

/** The step, and what its buttons do. */
export interface FillFlow {
  readonly decks: DecksRead;
  readonly readDecks: () => void;
  /** Whether every deck counts, or only those of `picked`. */
  readonly isAll: boolean;
  readonly countAll: (isAll: boolean) => void;
  readonly picked: ReadonlySet<string>;
  readonly pick: (deckId: string) => void;
  readonly step: FillStep;
  readonly problem: FillProblem | null;
  readonly busy: "checking" | "saving" | null;
  readonly check: () => Promise<void>;
  /** Ticks a line of the preview, by its `lineKeyOf`, or takes its tick away. */
  readonly tick: (key: string) => void;
  readonly save: () => Promise<void>;
  readonly back: () => void;
  readonly leave: () => void;
}

/**
 * The player's decks, read each time the dialog opens.
 *
 * @param isOpen - its code loads with the page, and renders it closed: nothing is asked then
 */
function useFillDecks(isOpen: boolean) {
  const { data, error, refetch } = useQuery({
    queryKey: ["wanted-fill-decks"],
    queryFn: fetchFillDecks,
    enabled: isOpen,
    retry: false,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const read = (): DecksRead => {
    if (data) return { kind: "read", decks: data };
    if (error === null) return { kind: "loading" };
    const why = error instanceof WantedListUnread ? error.why : "failed";
    return { kind: "unread", why };
  };
  return { decks: read(), readDecks: () => void refetch() };
}

/**
 * Whether every deck counts or only some, and which.
 *
 * @param onChange - called on each change of the choice
 */
function useDeckPick(onChange: () => void) {
  const [isAll, setIsAll] = useState(true);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  return {
    isAll,
    countAll: (all: boolean) => {
      setIsAll(all);
      onChange();
    },
    picked,
    pick: (deckId: string) => {
      setPicked((ids) => toggled(ids, deckId));
      onChange();
    },
  };
}

/** The step the dialog is at, and why the last request of it came to nothing. */
function useFillSteps() {
  const [step, setStep] = useState<FillStep>(START);
  const [problem, setProblem] = useState<FillProblem | null>(null);
  const go = (next: FillStep) => {
    setProblem(null);
    setStep(next);
  };
  return {
    step,
    problem,
    setProblem,
    go,
    show: (
      preview: FillPreview,
      deckIds: PreviewStep["deckIds"],
      before: PreviewStep | null
    ) =>
      go({
        kind: "preview",
        preview,
        deckIds,
        ticked: ticksOf(preview, before),
        nth: (before?.nth ?? 0) + 1,
      }),
    tick: (key: string) => {
      setProblem(null);
      setStep((now) =>
        now.kind === "preview"
          ? { ...now, ticked: toggled(now.ticked, key) }
          : now
      );
    },
  };
}

/** Says in a toast what a confirmation came to, once its dialog is closed. */
function announce(answer: FillAnswer | WantedRefused, words: FillWords): void {
  const toast = useToastStore.getState().add;
  if (answer.kind === "filled") toast("success", words.done(answer));
  else if (answer.kind === "refused") {
    toast("error", words.refused(answer.why, "saving"));
  } else toast("error", words.changed);
}

/**
 * @param isOpen - whether the player has the dialog open
 * @param writeMany - runs a write of the whole list in its turn
 */
export function useFillFromDecks(
  isOpen: boolean,
  writeMany: WantedListWrites["many"]
): FillFlow {
  const words = useFillWords();
  const { decks, readDecks } = useFillDecks(isOpen);
  const { go, problem, setProblem, show, step, tick } = useFillSteps();
  const deckPick = useDeckPick(() => setProblem(null));
  const { isAll, picked } = deckPick;
  const { busy, leave, run } = useDialogWork<"checking" | "saving">();

  const refuse = (why: WantedRefusal) => {
    setProblem({ why });
    // A deck was deleted since: the choice must not offer it again.
    if (why === "notFound") readDecks();
  };

  const check = async () => {
    if (decks.kind !== "read") return;
    const ids = decks.decks.map(({ id }) => id).filter((id) => picked.has(id));
    if (!isAll && ids.length === 0) {
      setProblem("noDeck");
      return;
    }
    const deckIds = isAll ? null : ids;
    const checked = await run("checking", () => {
      setProblem(null);
      return fillWanted({ mode: "preview", deckIds });
    });
    if (checked === null || checked.isClosed) return;
    const { answer } = checked;
    if (answer.kind === "refused") refuse(answer.why);
    else if (answer.kind !== "filled") show(answer.preview, deckIds, null);
  };

  const save = async () => {
    if (step.kind !== "preview") return;
    const { deckIds } = step;
    const chosen = chosenLines(step);
    if (chosen.length === 0) {
      setProblem("noLine");
      return;
    }
    const saved = await run("saving", () => {
      setProblem(null);
      return writeMany(() => fillWanted({ mode: "apply", deckIds, chosen }));
    });
    if (saved === null) return;
    const { answer, isClosed } = saved;
    if (isClosed) announce(answer, words);
    else if (answer.kind === "refused") refuse(answer.why);
    else if (answer.kind === "filled") {
      go({ kind: "done", filled: answer });
    } else show(answer.preview, deckIds, step);
  };

  return {
    decks,
    readDecks,
    ...deckPick,
    step,
    problem,
    busy,
    check,
    tick,
    save,
    back: () => go({ kind: "decks", isBack: true }),
    leave: () => {
      leave("checking");
      go(START);
    },
  };
}
