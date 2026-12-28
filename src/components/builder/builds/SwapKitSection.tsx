"use client";
/**
 * The builds to play, the cards to carry for them, and a swap sheet for each (I-55 7.4, 8.3).
 *
 * Deck building (ui), loaded with `SwapKitDialog`.
 *
 * @module builder/builds/SwapKitSection
 */
import { useId, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { swapKit } from "@/lib/deck/builds/swap-kit";
import { swapKitCsv, swapKitText } from "@/lib/deck/builds/swap-kit-text";
import { swapSheet, type SwapSheet } from "@/lib/deck/builds/swap-sheet";
import { HeldGroup } from "./DifferenceGroups";
import { PrintButton, SwapGroups, SwapLineItem } from "./SwapGroups";
import { SwapListActions } from "./SwapListActions";
import { TextAndCsvActions } from "./TextAndCsvActions";
import { useHeldNotes, usePrintSwapPaper } from "./use-print-swap-paper";
import type { SwapList } from "./use-swap-lists";
import { useSwapWords } from "./use-swap-words";

/** Props of the two parts of the dialog. */
export interface SwapSectionProps {
  readonly deckName: string;
  readonly main: SwapList;
  /** The builds to swap to: none is assembled separately. */
  readonly builds: readonly SwapList[];
}

/** The choice, then the kit and the sheets of the builds chosen; every build is, at first. */
export function SwapKitSection({ deckName, main, builds }: SwapSectionProps) {
  const t = useTranslations("builder.builds.swap");
  const [leftOut, setLeftOut] = useState<ReadonlySet<string>>(new Set());
  const chosen = useMemo(
    () => builds.filter(({ id }) => !leftOut.has(id)),
    [builds, leftOut]
  );
  const toggle = (id: string) =>
    setLeftOut((before) => {
      const after = new Set(before);
      if (!after.delete(id)) after.add(id);
      return after;
    });
  return (
    <>
      <fieldset>
        <legend className="font-semibold">{t("choose")}</legend>
        {builds.map(({ id, name }) => (
          <label
            key={id}
            className={cn("flex items-center gap-2 py-1", TOUCH_MIN_HEIGHT)}
          >
            <input
              type="checkbox"
              checked={!leftOut.has(id)}
              onChange={() => toggle(id)}
              className="h-4 w-4 shrink-0 accent-[var(--accent)]"
            />
            <span className="min-w-0 [overflow-wrap:anywhere]">{name}</span>
          </label>
        ))}
      </fieldset>
      {chosen.length === 0 ? (
        <output className="block">{t("noneChosen")}</output>
      ) : (
        <ChosenKit deckName={deckName} main={main} builds={chosen} />
      )}
    </>
  );
}

function ChosenKit({ deckName, main, builds }: SwapSectionProps) {
  const t = useTranslations("builder.builds.swap");
  const titleId = useId();
  const words = useSwapWords();
  const heldNotes = useHeldNotes();
  const print = usePrintSwapPaper(deckName);
  const kit = useMemo(() => swapKit(main.cards, builds), [main, builds]);
  const sheets = useMemo(
    () =>
      builds.map((build) => ({
        build,
        sheet: swapSheet(main.cards, build.cards),
      })),
    [main, builds]
  );
  const group = words.kitGroup(kit);
  const differing = sheets.filter(({ sheet }) => sheet.lines.length > 0);
  const printAll = () => {
    const names = words.listed(builds.map(({ name }) => name));
    const nothing = kit.length === 0 ? [t("nothingToCarry")] : [];
    print([
      {
        title: t("kitOf", { names }),
        notes: [...nothing, ...heldNotes(builds)],
        groups: [group],
      },
      ...differing.map(({ build, sheet }) => {
        const way = { from: main.name, to: build.name };
        return {
          title: t("way", way),
          notes: heldNotes([build]),
          groups: words.sheetGroups(sheet.lines, way),
        };
      }),
    ]);
  };
  return (
    <>
      {builds.map(({ id, name, held }) => (
        <HeldGroup key={id} list={name} changes={held} />
      ))}
      <section aria-labelledby={titleId} className="space-y-2">
        <h3 id={titleId} className="font-semibold">
          {group.title}
        </h3>
        <p className="text-xs text-[var(--text-secondary)]">
          {t(kit.length === 0 ? "nothingToCarry" : "kitHint")}
        </p>
        <ul>
          {group.lines.map((line) => (
            <SwapLineItem key={line.key} line={line} />
          ))}
        </ul>
        <TextAndCsvActions
          text={swapKitText(kit)}
          csv={kit.length === 0 ? null : swapKitCsv(kit)}
          copyLabel={t("copyKit")}
          fileName={t("kitFile", { deck: deckName })}
        />
        <PrintButton
          label={t("printKit")}
          isEmpty={differing.length === 0}
          onPrint={printAll}
        />
      </section>
      <SwapSheets main={main} sheets={sheets} />
    </>
  );
}

function SwapSheets({
  main,
  sheets,
}: {
  readonly main: SwapList;
  readonly sheets: readonly {
    readonly build: SwapList;
    readonly sheet: SwapSheet;
  }[];
}) {
  const t = useTranslations("builder.builds.swap");
  const titleId = useId();
  const { sheetSummary } = useSwapWords();
  return (
    <section aria-labelledby={titleId} className="space-y-2">
      <h3 id={titleId} className="font-semibold">
        {t("sheets")}
      </h3>
      <p className="text-xs text-[var(--text-secondary)]">{t("sheetsHint")}</p>
      {sheets.map(({ build, sheet }) => {
        const title = (
          <>
            <span className="font-medium [overflow-wrap:anywhere]">
              {build.name}
            </span>{" "}
            <span className="text-xs text-[var(--text-secondary)]">
              {sheetSummary(sheet.lines)}
            </span>
          </>
        );
        return sheet.lines.length === 0 ? (
          <p key={build.id} className={cn("py-2", TOUCH_MIN_HEIGHT)}>
            {title}
          </p>
        ) : (
          <details key={build.id}>
            <summary className={cn("cursor-pointer py-2", TOUCH_MIN_HEIGHT)}>
              {title}
            </summary>
            <SheetView from={main} to={build} sheet={sheet} />
          </details>
        );
      })}
    </section>
  );
}

/** What to take out, move and put in, with the ways to take the list along. */
export function SheetView({
  from,
  to,
  sheet,
}: {
  readonly from: SwapList;
  readonly to: SwapList;
  readonly sheet: SwapSheet;
}) {
  const t = useTranslations("builder.builds.swap");
  const { sheetGroups } = useSwapWords();
  const way = { from: from.name, to: to.name };
  return (
    <section aria-label={t("way", way)} className="space-y-3">
      <SwapGroups groups={sheetGroups(sheet.lines, way)} />
      <SwapListActions
        difference={sheet.difference}
        fileName={`${way.from} - ${way.to}`}
      />
    </section>
  );
}
