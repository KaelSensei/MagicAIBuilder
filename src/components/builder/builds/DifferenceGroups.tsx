"use client";
/**
 * The differences between two lists, grouped by what happens to the cards, each group with its
 * count; then the changes a build keeps aside (I-55 3.6).
 *
 * Deck building (ui), loaded with `CompareBuildsDialog`. Every difference is said in words: its
 * group, its zones and its copies, never by a colour.
 *
 * @module builder/builds/DifferenceGroups
 */
import { useMemo, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CardTooltip } from "@/components/card/CardTooltip";
import {
  LocalizedDeckTextProvider,
  useLocalizedDeckLookup,
  useLocalizedDeckName,
} from "@/components/card/LocalizedDeckTextContext";
import { StatusIcon } from "@/components/ui/StatusIcon";
import {
  DIFFERENCE_KINDS,
  isOtherPrinting,
  isSaidBySlot,
  type DifferenceRow,
  type ListDifference,
  type ListPlace,
  type SlotDifference,
} from "@/lib/deck/builds/build-difference";
import type { HeldChange } from "@/lib/deck/builds/build-view";
import { heldKey, useHeldText } from "./use-held-text";

/** The changes one list keeps aside. */
export interface HeldInList {
  readonly list: string;
  readonly changes: readonly HeldChange[];
}

/** Props of {@link DifferenceGroups}. */
export interface DifferenceGroupsProps {
  readonly difference: ListDifference;
  readonly held: readonly HeldInList[];
}

/** Nothing for a group without a card. */
export function DifferenceGroups({ difference, held }: DifferenceGroupsProps) {
  const t = useTranslations("builder.builds.compare");
  const { slots } = difference;
  const rows = useMemo(
    () => difference.rows.filter((row) => !isSaidBySlot(row)),
    [difference]
  );
  const names = useMemo(
    () => [
      ...new Set([
        ...slots.flatMap(({ before, after }) =>
          [before, after].filter((name) => name !== null)
        ),
        ...rows.map(({ name }) => name),
        ...held.flatMap(({ changes }) =>
          changes.flatMap((change) =>
            change.target === "line" ? [change.name] : []
          )
        ),
      ]),
    ],
    [slots, rows, held]
  );
  return (
    <LocalizedDeckTextProvider names={names}>
      <div className="space-y-4">
        {held.map(({ list, changes }) => (
          <HeldGroup key={list} list={list} changes={changes} />
        ))}
        {slots.length > 0 && (
          <Group title={t("groups.commandZone", { count: slots.length })}>
            {slots.map((slot) => (
              <SlotLine key={slot.slot} slot={slot} />
            ))}
          </Group>
        )}
        {DIFFERENCE_KINDS.map((kind) => {
          const inGroup = rows.filter((row) => row.kind === kind);
          return inGroup.length === 0 ? null : (
            <Group
              key={kind}
              title={t(`groups.${kind}`, { count: inGroup.length })}
              note={kind === "printing" ? t("printingNote") : undefined}
            >
              {inGroup.map((row) => (
                <CardLine key={`${row.name}/${row.from}/${row.to}`} row={row} />
              ))}
            </Group>
          );
        })}
      </div>
    </LocalizedDeckTextProvider>
  );
}

/** One group of lines under its title. */
export function Group({
  title,
  note,
  children,
}: {
  readonly title: string;
  readonly note?: string;
  readonly children: ReactNode;
}) {
  return (
    <section>
      <h3 className="font-semibold">{title}</h3>
      {note && <p className="text-xs text-[var(--text-secondary)]">{note}</p>}
      <ul className="mt-1">{children}</ul>
    </section>
  );
}

/** The look of a line of a group. */
export const LINE =
  "flex flex-wrap items-baseline justify-between gap-x-3 border-b border-[var(--line)] py-1.5 [overflow-wrap:anywhere]";

function CardLine({ row }: { readonly row: DifferenceRow }) {
  const name = useLocalizedDeckName(row.name);
  const { kind, quantity } = row;
  const card = row.after ?? row.before;
  const label = <span>{name}</span>;
  return (
    <li className={LINE}>
      <span className="min-w-0">
        {kind !== "quantity" && (
          <span className="tabular-nums">{quantity} </span>
        )}
        {card ? <CardTooltip card={card}>{label}</CardTooltip> : label}
      </span>
      <RowFacts row={row} />
    </li>
  );
}

/** What the group's title does not say: the copies, the zones, another printing. */
function RowFacts({ row }: { readonly row: DifferenceRow }) {
  const t = useTranslations("builder.builds.compare");
  const tCard = useTranslations("card");
  const place = usePlaceText();
  const { kind, before, after } = row;
  const isInOneList = kind === "out" || kind === "in";
  const facts = [
    kind === "quantity" && before && after
      ? t("copies", { before: before.quantity, after: after.quantity })
      : null,
    place(row),
    kind !== "printing" && isOtherPrinting(row) ? t("otherPrinting") : null,
    isInOneList && (after ?? before)?.isGameChanger
      ? tCard("gameChanger")
      : null,
  ].filter((fact) => fact !== null);
  return facts.length === 0 ? null : (
    <span className="text-xs text-[var(--text-secondary)]">
      {facts.join(" · ")}
    </span>
  );
}

/** @returns where a card is, null for the main deck: most cards are there */
function usePlaceText(): (row: DifferenceRow) => string | null {
  const t = useTranslations("builder.builds");
  const nameOf = (place: ListPlace): string =>
    place === "commander" || place === "partner" || place === "companion"
      ? t(`slots.${place}`)
      : t(`zones.${place}`);
  return ({ kind, from, to }) => {
    if (kind === "move" && from && to) {
      return t("compare.moved", { from: nameOf(from), to: nameOf(to) });
    }
    const place = to ?? from;
    return place && place !== "main" ? nameOf(place) : null;
  };
}

function SlotLine({
  slot: { slot, before, after },
}: {
  readonly slot: SlotDifference;
}) {
  const t = useTranslations("builder.builds");
  const lookUp = useLocalizedDeckLookup();
  const nameOf = (name: string | null) =>
    name === null ? t("slots.empty") : (lookUp(name)?.name ?? name);
  return (
    <li className={LINE}>
      {t("compare.slot", {
        slot: t(`slots.${slot}`),
        before: nameOf(before),
        after: nameOf(after),
      })}
    </li>
  );
}

/** The changes a list keeps aside, in words; nothing without one. */
export function HeldGroup({ list, changes }: HeldInList) {
  const t = useTranslations("builder.builds.compare");
  const { inWords } = useHeldText();
  if (changes.length === 0) return null;
  return (
    <section className="rounded-[var(--radius-control)] border border-[var(--tone-warning-border)] p-3">
      <h3 className="flex items-center gap-2 font-semibold">
        <StatusIcon status="warn" className="h-4 w-4" />
        {t("groups.held", { count: changes.length, name: list })}
      </h3>
      <p className="text-xs text-[var(--text-secondary)]">{t("heldNote")}</p>
      <ul className="mt-1 space-y-1">
        {changes.map((change) => (
          <li key={heldKey(change)} className="[overflow-wrap:anywhere]">
            {inWords(change)}
          </li>
        ))}
      </ul>
    </section>
  );
}
