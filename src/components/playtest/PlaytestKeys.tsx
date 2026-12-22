"use client";
/**
 * The playtest's keyboard control: the "Keys" button, the cheat sheet it opens, and the
 * listener that turns the playtest's keys into moves.
 *
 * Context: playtest, the UI. `PlaytestModal` mounts it once in its header, so the keys work for
 * as long as the playtest is open, from the start screen on. Each key sends its command through
 * the selection's `dispatch`, as the group bar does. While the library search is open the modal pauses the
 * keys, so none plays a move behind it.
 *
 * @module components/playtest/PlaytestKeys
 */

import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import { Keyboard } from "lucide-react";
import { PlaytestKeysDialog } from "@/components/playtest/PlaytestKeysDialog";
import type { BattlefieldSelection } from "@/components/playtest/useBattlefieldSelection";
import { usePlaytestHotkeys } from "@/components/playtest/usePlaytestHotkeys";
interface PlaytestKeysProps {
  /** True while another dialog covers the game: no key then plays a move behind it. */
  readonly paused: boolean;
  /** The permanents a move key acts on together, and the `dispatch` that ends the selection. */
  readonly selection: Pick<BattlefieldSelection, "selectedIds" | "dispatch">;
}

/** The "Keys" button and cheat sheet, and the playtest's keyboard while it is mounted. */
export function PlaytestKeys({ paused, selection }: PlaytestKeysProps) {
  const t = useTranslations("playtest.hotkeys");
  const [open, setOpen] = useState(false);
  const showKeys = useCallback(() => setOpen(true), []);
  const closeKeys = useCallback(() => setOpen(false), []);

  usePlaytestHotkeys({
    onDispatch: selection.dispatch,
    onShowKeys: showKeys,
    selectedPermanentIds: selection.selectedIds,
    paused: paused || open,
  });

  return (
    <>
      <button
        type="button"
        onClick={showKeys}
        aria-haspopup="dialog"
        title={t("openHint")}
        className="flex shrink-0 items-center justify-center gap-1.5 rounded px-2 py-1 text-xs text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
      >
        <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
        {t("open")}
      </button>
      <PlaytestKeysDialog open={open} onClose={closeKeys} />
    </>
  );
}
