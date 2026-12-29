"use client";
/**
 * What a change of the main build does, before the player makes it: the main build itself, then
 * each build that follows it (I-55 5.2, 5.4).
 *
 * Deck building (ui), loaded with the dialogs that move the main build. Everything is computed
 * here from the lists on screen; nothing is sent but the reads behind the figures.
 *
 * @module builder/builds/MainMovePreview
 */
import { useMemo } from "react";
import { useFormatter, useTranslations } from "next-intl";
import {
  LocalizedDeckTextProvider,
  useLocalizedDeckLookup,
} from "@/components/card/LocalizedDeckTextContext";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { parseBracketLevel } from "@/lib/constants/brackets";
import {
  differenceBetween,
  differenceCount,
} from "@/lib/deck/builds/build-difference";
import type { AbsorbedChange, HeldChange } from "@/lib/deck/builds/build-view";
import {
  buildsAfterMain,
  type BuildAfterMain,
  type MainBeforeAndAfter,
} from "@/lib/deck/builds/builds-after-main";
import { isDeckFormat, type DeckFormat } from "@/lib/deck/formats";
import { targetMismatch } from "@/lib/deck/target-mismatch";
import { DifferenceGroups } from "./DifferenceGroups";
import { AboveTarget, EstimateWords, LegalityWords } from "./FigureWords";
import { useListFigures, type ListFigures } from "./use-list-figures";

/** Props of {@link MainMovePreview}; keep the same lists between renders. */
export interface MainMovePreviewProps extends MainBeforeAndAfter {
  /** The deck's stored format. */
  readonly format: string;
}

const NOTHING = [] as const;

/** One section for each list that changes, then the names of the builds that do not. */
export function MainMovePreview({
  format: stored,
  before,
  after,
  builds,
}: MainMovePreviewProps) {
  const t = useTranslations("builder.builds");
  const { list } = useFormatter();
  const mainName = t("main");
  const format = isDeckFormat(stored) ? stored : "commander";
  const followers = useMemo(
    () => buildsAfterMain({ before, after, builds }),
    [before, after, builds]
  );
  const sections = useMemo((): readonly BuildAfterMain[] => {
    const difference = differenceBetween(before, after);
    const main: BuildAfterMain = {
      id: "main",
      name: mainName,
      targetBracket: null,
      before,
      after,
      difference,
      held: NOTHING,
      absorbed: NOTHING,
      isChanged: true,
    };
    return [main, ...followers.filter(({ isChanged }) => isChanged)];
  }, [before, after, followers, mainName]);
  const lists = useMemo(
    () => sections.flatMap((section) => [section.before, section.after]),
    [sections]
  );
  const { figures } = useListFigures(lists, format);
  const same = followers.flatMap(({ name, isChanged }) =>
    isChanged ? [] : [name]
  );
  return (
    <div className="space-y-4">
      {sections.map((section, index) => (
        <ListSection
          key={section.id}
          list={section}
          format={format}
          before={figures[index * 2]}
          after={figures[index * 2 + 1]}
        />
      ))}
      {same.length > 0 && (
        <p>{t("after.same", { count: same.length, names: list(same) })}</p>
      )}
    </div>
  );
}

/** One list: its figures before and after, what waits for a review, and its cards. */
function ListSection({
  list: { name, targetBracket, difference, held, absorbed },
  format,
  before,
  after,
}: {
  readonly list: BuildAfterMain;
  readonly format: DeckFormat;
  readonly before: ListFigures;
  readonly after: ListFigures;
}) {
  const t = useTranslations("builder.builds.after");
  const count = differenceCount(difference);
  const mismatch =
    after.assessment &&
    targetMismatch(after.assessment.estimate, parseBracketLevel(targetBracket));
  return (
    <section className="space-y-2 border-t border-[var(--line)] pt-3">
      <h4 className="font-semibold [overflow-wrap:anywhere]">{name}</h4>
      <dl className="grid grid-cols-2 gap-3 text-xs">
        <Figures label={t("before")} figures={before} format={format} />
        <Figures label={t("after")} figures={after} format={format} />
      </dl>
      {mismatch && (
        <p className="text-xs">
          <AboveTarget {...mismatch} />
        </p>
      )}
      <NamedChanges kind="held" changes={held} />
      <NamedChanges kind="absorbed" changes={absorbed} />
      {count > 0 && (
        <details>
          <summary className={cn("cursor-pointer py-1", TOUCH_MIN_HEIGHT)}>
            {t("cards", { count })}
          </summary>
          <DifferenceGroups difference={difference} held={NOTHING} />
        </details>
      )}
    </section>
  );
}

/** The estimated bracket and the legality. Their room is held until they are known. */
function Figures({
  label,
  figures: { assessment, combos, legality },
  format,
}: {
  readonly label: string;
  readonly figures: ListFigures;
  readonly format: DeckFormat;
}) {
  return (
    <div className="min-h-24 min-w-0 sm:min-h-16">
      <dt className="font-medium">{label}</dt>
      {assessment && (
        <dd>
          <EstimateWords estimate={assessment.estimate} combos={combos} />
        </dd>
      )}
      <dd>
        <LegalityWords mark={legality} format={format} />
      </dd>
    </div>
  );
}

function NamedChanges({
  kind,
  changes,
}: {
  readonly kind: "held" | "absorbed";
  readonly changes: readonly (HeldChange | AbsorbedChange)[];
}) {
  const names = useMemo(
    () =>
      changes.flatMap((change) =>
        change.target === "line" ? [change.name] : []
      ),
    [changes]
  );
  if (changes.length === 0) return null;
  return (
    <LocalizedDeckTextProvider names={names}>
      <NamedChangesLine kind={kind} changes={changes} />
    </LocalizedDeckTextProvider>
  );
}

function NamedChangesLine({
  kind,
  changes,
}: Parameters<typeof NamedChanges>[0]) {
  const t = useTranslations("builder.builds");
  const { list } = useFormatter();
  const lookUp = useLocalizedDeckLookup();
  const names = changes.map((change) =>
    change.target === "line"
      ? (lookUp(change.name)?.name ?? change.name)
      : t(`slots.${change.slot}`)
  );
  return (
    <p>
      {t(`after.${kind}`, {
        count: changes.length,
        names: list([...new Set(names)]),
      })}
    </p>
  );
}
