"use client";
/**
 * What to swap to go straight from one build of a deck to another (I-55 7.5).
 *
 * Deck building (ui), loaded with `SwapKitDialog`.
 *
 * @module builder/builds/SwitchListSection
 */
import { useId, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { swapSheet } from "@/lib/deck/builds/swap-sheet";
import { ListSelect } from "./ListSelect";
import { PrintButton } from "./SwapGroups";
import { SheetView, type SwapSectionProps } from "./SwapKitSection";
import { useHeldNotes, usePrintSwapPaper } from "./use-print-swap-paper";
import { MAIN_LIST, type SwapList } from "./use-swap-lists";
import { useSwapWords } from "./use-swap-words";

/** The two lists to choose, and what sets them apart. */
export function SwitchListSection({
  deckName,
  main,
  builds,
  shownSlug,
}: SwapSectionProps & {
  /** The build on screen, null for the main build. */
  readonly shownSlug: string | null;
}) {
  const t = useTranslations("builder.builds");
  const titleId = useId();
  const [fromId, setFromId] = useState(MAIN_LIST);
  const [toId, setToId] = useState(
    () => (builds.find(({ slug }) => slug === shownSlug) ?? builds[0])?.id ?? ""
  );
  const lists = [main, ...builds];
  const from = lists.find(({ id }) => id === fromId);
  const to = lists.find(({ id }) => id === toId);
  const sheet = useMemo(
    () => (from && to ? swapSheet(from.cards, to.cards) : null),
    [from, to]
  );
  const words = useSwapWords();
  const heldNotes = useHeldNotes();
  const print = usePrintSwapPaper(deckName);
  const answer = () => {
    if (!sheet) return t("swap.gone");
    if (fromId === toId) return t("swap.sameList");
    return sheet.lines.length === 0 ? t("swap.noSwap") : null;
  };
  const text = answer();
  return (
    <section aria-labelledby={titleId} className="space-y-3">
      <div>
        <h3 id={titleId} className="font-semibold">
          {t("swap.switch")}
        </h3>
        <p className="text-xs text-[var(--text-secondary)]">
          {t("swap.switchHint")}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <ListChoice
          label={t("compare.from")}
          value={fromId}
          onChange={setFromId}
          lists={lists}
        />
        <ListChoice
          label={t("compare.to")}
          value={toId}
          onChange={setToId}
          lists={lists}
        />
      </div>
      <output className="block">{text}</output>
      {from && to && <HeldNotes lists={from === to ? [from] : [from, to]} />}
      {text === null && from && to && sheet && (
        <SheetView from={from} to={to} sheet={sheet} />
      )}
      <PrintButton
        label={t("swap.printSwitch")}
        isEmpty={text !== null}
        onPrint={() => {
          if (!from || !to || !sheet) return;
          const way = { from: from.name, to: to.name };
          print([
            {
              title: t("swap.way", way),
              notes: heldNotes([from, to]),
              groups: words.sheetGroups(sheet.lines, way),
            },
          ]);
        }}
      />
    </section>
  );
}

/** One end of the way; a build that is gone leaves the field to choose again. */
function ListChoice({
  lists,
  value,
  ...field
}: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (id: string) => void;
  readonly lists: readonly SwapList[];
}) {
  const t = useTranslations("builder.builds.swap");
  const isGone = !lists.some(({ id }) => id === value);
  return (
    <ListSelect {...field} value={isGone ? "" : value}>
      {isGone && <option value="">{t("choice")}</option>}
      {lists.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </ListSelect>
  );
}

/** Says of each list that keeps changes aside that the main build's cards stand in for them. */
function HeldNotes({ lists }: { readonly lists: readonly SwapList[] }) {
  const heldNotes = useHeldNotes();
  return heldNotes(lists).map((note) => (
    <p key={note} className="text-xs text-[var(--text-secondary)]">
      {note}
    </p>
  ));
}
