"use client";
/**
 * The cards of a swap kit or a sheet on screen, group by group, and the button that prints them.
 *
 * Deck building (ui), loaded with `SwapKitDialog`.
 *
 * @module builder/builds/SwapGroups
 */
import { Printer } from "lucide-react";
import { CardTooltip } from "@/components/card/CardTooltip";
import { Button } from "@/components/ui/Button";
import { Group, LINE } from "./DifferenceGroups";
import type { SwapWordsGroup, SwapWordsLine } from "./use-swap-words";

/** One group after the other. */
export function SwapGroups({
  groups,
}: {
  readonly groups: readonly SwapWordsGroup[];
}) {
  return groups.map(({ title, lines }) => (
    <Group key={title} title={title}>
      {lines.map((line) => (
        <SwapLineItem key={line.key} line={line} />
      ))}
    </Group>
  ));
}

/** One card, its copies and what else to know. */
export function SwapLineItem({
  line: { card, quantity, name, note },
}: {
  readonly line: SwapWordsLine;
}) {
  const label = <span>{name}</span>;
  return (
    <li className={LINE}>
      <span className="min-w-0">
        <span className="tabular-nums">{quantity} </span>
        {card ? <CardTooltip card={card}>{label}</CardTooltip> : label}
      </span>
      {note && (
        <span className="text-xs text-[var(--text-secondary)]">{note}</span>
      )}
    </li>
  );
}

/** The button; off when there is nothing to print. */
export function PrintButton({
  label,
  isEmpty,
  onPrint,
}: {
  readonly label: string;
  readonly isEmpty: boolean;
  readonly onPrint: () => void;
}) {
  return (
    <Button
      variant="secondary"
      // Not `disabled`: a button that turns off must not drop the focus it has.
      aria-disabled={isEmpty}
      className="w-full aria-disabled:opacity-50"
      onClick={() => {
        if (!isEmpty) onPrint();
      }}
    >
      <Printer className="h-4 w-4 shrink-0" aria-hidden />
      {label}
    </Button>
  );
}
