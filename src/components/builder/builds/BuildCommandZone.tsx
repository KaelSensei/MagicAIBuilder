"use client";
/**
 * The commanders and the companion of a build: whether each slot follows the main build, and the
 * presses that empty one or let it follow again (I-55 1.2).
 *
 * Deck building (ui), loaded with `BuildScreen`. A card takes a slot from its line's menu
 * (`BuildLineMenu`), or in Bulk Edit.
 *
 * @module builder/builds/BuildCommandZone
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useLocalizedDeckLookup } from "@/components/card/LocalizedDeckTextContext";
import { Button } from "@/components/ui/Button";
import type { EditableBuild } from "@/lib/deck/builds/build-edit";
import { emptiedSlot, followedSlot } from "@/lib/deck/builds/build-moves";
import type { BuildView, BuildViewSlot } from "@/lib/deck/builds/build-view";
import { getFormatConfig, type DeckFormat } from "@/lib/deck/formats";
import { BuildPrintingSelector } from "./BuildPrintingSelector";
import type { BuildEdits } from "./use-build-edits";
import { FOCUS_PLACE } from "./use-focus-in-place";

/** Props of {@link BuildCommandZone}. */
export interface BuildCommandZoneProps {
  readonly cards: EditableBuild;
  readonly format: DeckFormat;
  readonly view: BuildView;
  readonly edits: BuildEdits;
}

/** Nothing for a deck without a command zone. */
export function BuildCommandZone({
  cards,
  format,
  view,
  edits,
}: BuildCommandZoneProps) {
  const t = useTranslations("builder.builds.slots");
  const { hasCommander } = getFormatConfig(format);
  if (view.slots.length === 0 && !hasCommander) return null;
  const heldSlots = new Set(
    view.held.flatMap((held) =>
      held.target === "commandSlot" ? held.slot : []
    )
  );
  return (
    <section>
      <h2 className="mb-1 font-semibold" tabIndex={-1} {...FOCUS_PLACE}>
        {t("title")}
      </h2>
      <dl className="space-y-1">
        {view.slots.map((held) => (
          <Slot
            key={held.slot}
            held={held}
            // A slot to check is decided in its own section, as a line is.
            isHeld={heldSlots.has(held.slot)}
            onEmpty={() => edits.make(emptiedSlot(view, held.slot))}
            onFollow={() => edits.make(followedSlot(cards, view, held.slot))}
            edits={edits}
          />
        ))}
      </dl>
      {hasCommander && (
        <p className="mt-1 text-xs text-[var(--text-secondary)]">{t("hint")}</p>
      )}
    </section>
  );
}

function Slot({
  held: { slot, name, card, isChanged, mainName },
  isHeld,
  onEmpty,
  onFollow,
  edits,
}: {
  readonly held: BuildViewSlot;
  readonly isHeld: boolean;
  readonly onEmpty: () => void;
  readonly onFollow: () => void;
  readonly edits: BuildEdits;
}) {
  const t = useTranslations("builder.builds.slots");
  const lookUp = useLocalizedDeckLookup();
  const [isChoosingPrinting, setIsChoosingPrinting] = useState(false);
  const shown = (held: string | null) =>
    held === null ? t("empty") : (lookUp(held)?.name ?? held);
  const press = (label: string, named: string, onClick: () => void) => (
    <Button
      variant="ghost"
      className="px-2 py-1 text-xs"
      aria-label={named}
      onClick={onClick}
    >
      {label}
    </Button>
  );
  return (
    <div className="flex flex-wrap items-center gap-x-2">
      <dt className="text-[var(--text-secondary)]">{t(slot)}</dt>
      <dd className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
        <span className="[overflow-wrap:anywhere]">{shown(name)}</span>
        <span
          className={
            isChanged
              ? "text-xs text-[var(--accent-text)]"
              : "text-xs text-[var(--text-secondary)]"
          }
        >
          {isChanged ? t("changed", { name: shown(mainName) }) : t("follows")}
        </span>
        {!isHeld && (
          <span className="flex flex-wrap">
            {isChanged &&
              card &&
              press(
                t("changePrinting"),
                t("changePrintingNamed", { name: shown(name) }),
                () => setIsChoosingPrinting(true)
              )}
            {name !== null &&
              press(t("clear"), t("clearNamed", { slot: t(slot) }), onEmpty)}
            {isChanged &&
              press(t("follow"), t("followNamed", { slot: t(slot) }), onFollow)}
          </span>
        )}
      </dd>
      {isChoosingPrinting && card && (
        <BuildPrintingSelector
          card={card}
          onChange={(changed) =>
            edits.make({ kind: "setSlot", slot, card: changed })
          }
          onClose={() => setIsChoosingPrinting(false)}
        />
      )}
    </div>
  );
}
