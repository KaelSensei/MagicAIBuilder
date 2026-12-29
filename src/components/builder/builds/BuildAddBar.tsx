"use client";
/**
 * The bar over a build's cards: add a card, edit the list as text, compare, undo, and how many cards and differences it has.
 *
 * Deck building (ui), loaded with `BuildScreen`. Cards are searched with the same quick-add palette
 * as in the main build (Ctrl+K), in the build's own command zone's colours.
 *
 * @module builder/builds/BuildAddBar
 */
import { useEffect, useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Plus, Undo2 } from "lucide-react";
import { QuickAddPaletteHost } from "@/components/search/QuickAddPaletteHost";
import { Button } from "@/components/ui/Button";
import { fieldShellClassName } from "@/components/ui/Input";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import type { BuildAddress, OpenBuild } from "@/lib/deck/builds/build-editor";
import type { EditableBuild } from "@/lib/deck/builds/build-edit";
import { buildView, type BuildView } from "@/lib/deck/builds/build-view";
import {
  BUILD_ZONES,
  buildSearchScope,
  cardsInDeck,
} from "@/lib/deck/builds/build-totals";
import type { DeckZone } from "@/lib/deck/types";
import { BuildBulkEditButton } from "./BuildBulkEditSlot";
import { CompareBuildsButton } from "./CompareBuildsSlot";
import type { BuildEdits } from "./use-build-edits";

/** Props of {@link BuildAddBar}. */
export interface BuildAddBarProps {
  readonly address: BuildAddress;
  readonly build: OpenBuild;
  /** Its cards as they show, the edits on their way included. */
  readonly cards: EditableBuild;
  readonly view: BuildView;
  readonly edits: BuildEdits;
}

/** The bar. */
export function BuildAddBar({
  address,
  build,
  cards,
  view,
  edits,
}: BuildAddBarProps) {
  const t = useTranslations("builder.builds");
  const [isAdding, setIsAdding] = useState(false);
  const [zone, setZone] = useState<DeckZone>("main");
  const canUndo = build.undo.length > 0;
  useUndoShortcut(edits.undo);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => setIsAdding(true)}>
          <Plus className="h-4 w-4" aria-hidden />
          {t("screen.add")}
        </Button>
        <ZoneSelect zone={zone} onChange={setZone} />
        <BuildBulkEditButton
          address={address}
          name={build.build.name}
          cards={cards}
        />
        <CompareBuildsButton
          address={address}
          name={build.build.name}
          cards={cards}
        />
        <Button
          variant="ghost"
          // Not `disabled`: undoing the last edit would drop the focus of the button pressed.
          aria-disabled={!canUndo}
          onClick={edits.undo}
          className="aria-disabled:opacity-50"
        >
          <Undo2 className="h-4 w-4" aria-hidden />
          {t("screen.undo")}
        </Button>
      </div>
      <p className="text-xs text-[var(--text-secondary)]">
        {t("screen.cards", {
          count: cardsInDeck(view),
          main: cardsInDeck(buildView({ main: cards.main, changes: [] })),
        })}
        {" · "}
        {t("screen.differences", { count: view.differences })}
      </p>
      <QuickAddPaletteHost
        open={isAdding}
        onOpenChange={setIsAdding}
        scope={buildSearchScope(build.format, view)}
        onAdd={edits.add}
        zone={zone}
        addedNotice={(name, addedTo) =>
          t("screen.added", {
            name,
            build: build.build.name,
            zone: t(`zones.${addedTo}`),
          })
        }
      />
    </div>
  );
}

/** Where the cards added go. */
function ZoneSelect({
  zone,
  onChange,
}: {
  readonly zone: DeckZone;
  readonly onChange: (zone: DeckZone) => void;
}) {
  const t = useTranslations("builder.builds");
  const zoneId = useId();
  return (
    <>
      <label htmlFor={zoneId} className="text-xs text-[var(--text-secondary)]">
        {t("screen.addTo")}
      </label>
      <select
        id={zoneId}
        value={zone}
        onChange={(event) => {
          const chosen = BUILD_ZONES.find((id) => id === event.target.value);
          if (chosen) onChange(chosen);
        }}
        className={cn(fieldShellClassName, TOUCH_MIN_HEIGHT, "px-2 py-1.5")}
      >
        {BUILD_ZONES.map((id) => (
          <option key={id} value={id}>
            {t(`zones.${id}`)}
          </option>
        ))}
      </select>
    </>
  );
}

/** Ctrl+Z or ⌘Z takes the last edit back, except in a field, where it undoes the typing. */
function useUndoShortcut(undo: () => void): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const isUndo =
        (event.ctrlKey || event.metaKey) &&
        !event.shiftKey &&
        !event.altKey &&
        event.key.toLowerCase() === "z";
      const isTyping =
        event.target instanceof HTMLElement &&
        event.target.closest("input, textarea, select, [role=dialog]") !== null;
      if (!isUndo || isTyping) return;
      event.preventDefault();
      undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo]);
}
