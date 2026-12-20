"use client";
/**
 * Lazy entry to the builder's playtest (I-71 slice 7).
 *
 * Playtest (ui). The builder page renders this slot instead of `PlaytestModal`, so the game
 * engine and its zones arrive in a chunk of their own instead of the page's first load
 * (`perf-budgets.json`). The chunk is loaded once the builder is idle; a press before then shows
 * the dialog's loading state, and a chunk that fails to load says so in the dialog, with Try
 * again (`OnDemandDialog`).
 *
 * @module playtest/PlaytestModalSlot
 */
import { useTranslations } from "next-intl";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { Deck } from "@/lib/deck/types";

/** The playtest's code, in a chunk of its own. */
export const playtestModalCode = onDemandPart("PlaytestModal", () =>
  import("./PlaytestModal").then((module) => module.PlaytestModal)
);

/** The deck to play, and whether the player has the playtest open. */
interface PlaytestModalSlotProps {
  readonly deck: Deck;
  readonly open: boolean;
  readonly onClose: () => void;
}

/**
 * The playtest of `deck`, loaded on demand. `PlaytestModal` itself is mounted only while the
 * playtest is open, so each one starts a new game.
 */
export function PlaytestModalSlot({
  deck,
  open,
  onClose,
}: PlaytestModalSlotProps) {
  const t = useTranslations("playtest");
  return (
    <OnDemandDialog
      part={playtestModalCode}
      open={open}
      title={t("title")}
      onClose={onClose}
    >
      {(PlaytestModal) =>
        open && <PlaytestModal deck={deck} onClose={onClose} />
      }
    </OnDemandDialog>
  );
}
