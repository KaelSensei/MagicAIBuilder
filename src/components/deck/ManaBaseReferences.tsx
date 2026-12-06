"use client";
/**
 * The reference lines of the Mana base check (I-58 requirement 2.3), Karsten's cEDH caveat
 * (2.4), and the pieces the whole check is drawn with: a figure row and the link every figure
 * names its source with.
 *
 * Renders `buildManaBaseCheck`'s model (`lib/deck/mana-base-check.ts`); it computes nothing.
 *
 * @module components/deck/ManaBaseReferences
 */
import { useFormatter, useTranslations } from "next-intl";

import { OutboundLink } from "@/components/ui/OutboundLink";
import {
  MANA_BASE_SOURCE_URLS,
  type LandReference,
  type ManaBaseSource,
} from "@/lib/deck/mana-base-check";

/** The small print under a figure. */
export const NOTE_CLASS = "text-[10px] leading-snug text-[var(--text-secondary)]";

/** Lands and weights to two decimals at most, as Karsten publishes them. */
export const LANDS_FORMAT = { maximumFractionDigits: 2 } as const;

/**
 * A label and its figure, on one line.
 *
 * @param props.label - what the figure is
 * @param props.value - the figure, already formatted
 */
export function FigureRow({
  label,
  value,
}: {
  readonly label: string;
  readonly value: string;
}) {
  return (
    <div className="flex items-center justify-between py-1">
      <span className="text-xs text-[var(--text-secondary)]">{label}</span>
      <span className="text-xs font-medium text-[var(--text-primary)]">{value}</span>
    </div>
  );
}

/**
 * A link to the article a figure comes from. The article is on another site, so the link
 * opens outside an installed app's window (`OutboundLink`, I-40 requirement 2.3).
 *
 * @param props.source - which article
 */
export function SourceLink({ source }: { readonly source: ManaBaseSource }) {
  const t = useTranslations("deck.manaBaseCheck.sources");
  return (
    <OutboundLink
      href={MANA_BASE_SOURCE_URLS[source]}
      className={`${NOTE_CLASS} underline hover:text-[var(--accent-text)]`}
    >
      {t(source)}
    </OutboundLink>
  );
}

interface ReferenceRowProps {
  readonly label: string;
  readonly value: string;
  /** How the count is read, in words */
  readonly note: string;
  readonly source: ManaBaseSource;
  readonly differsFromFormula: boolean;
}

/** One reference line: its label and count, how it is read, its source, and any gap. */
function ReferenceRow(props: ReferenceRowProps) {
  const t = useTranslations("deck.manaBaseCheck.references");
  return (
    <li className="py-1">
      <FigureRow label={props.label} value={props.value} />
      <p className={NOTE_CLASS}>{props.note}</p>
      <SourceLink source={props.source} />
      {props.differsFromFormula && (
        <p className={`${NOTE_CLASS} text-amber-400`}>{t("differs")}</p>
      )}
    </li>
  );
}

type RuleOfThumb = Extract<LandReference, { source: "karsten-rule-of-thumb" }>;
type CommandZone = Extract<LandReference, { source: "command-zone-template" }>;

/** Karsten's rule of thumb [1]: a range, from the deck's rocks and cheap pieces. */
function RuleOfThumbLine({ reference }: { readonly reference: RuleOfThumb }) {
  const t = useTranslations("deck.manaBaseCheck.references");
  const format = useFormatter();
  const { lands, inputs } = reference;
  let value = t("unknown");
  if (lands.kind === "known") {
    value =
      lands.fewest === lands.most
        ? format.number(lands.fewest)
        : t("range", { fewest: lands.fewest, most: lands.most });
  }
  return (
    <ReferenceRow
      label={t("ruleOfThumb")}
      value={value}
      note={t("ruleOfThumbNote", {
        rocks: inputs.additionalManaRocks,
        cheap: inputs.cheapCantripsAndDorks,
      })}
      source="ruleOfThumb"
      differsFromFormula={reference.differsFromFormula}
    />
  );
}

/** The Command Zone's 38 [4]. */
function CommandZoneLine({ reference }: { readonly reference: CommandZone }) {
  const t = useTranslations("deck.manaBaseCheck.references");
  const format = useFormatter();
  return (
    <ReferenceRow
      label={t("commandZone")}
      value={format.number(reference.lands)}
      note={t("commandZoneNote")}
      source="commandZone"
      differsFromFormula={reference.differsFromFormula}
    />
  );
}

/** One reference line, by its source. */
function ReferenceLine({ reference }: { readonly reference: LandReference }) {
  switch (reference.source) {
    case "karsten-rule-of-thumb":
      return <RuleOfThumbLine reference={reference} />;
    case "command-zone-template":
      return <CommandZoneLine reference={reference} />;
  }
  const unknownSource: never = reference;
  return unknownSource;
}

/**
 * The reference lines beside the formula, and Karsten's cEDH caveat at Bracket 5.
 *
 * @param props.references - the lines, in the model's order
 * @param props.cedhCaveat - whether the deck targets Bracket 5
 */
export function ManaBaseReferences({
  references,
  cedhCaveat,
}: {
  readonly references: readonly LandReference[];
  readonly cedhCaveat: boolean;
}) {
  const t = useTranslations("deck.manaBaseCheck");
  return (
    <>
      <p className="mt-3 text-xs text-[var(--text-secondary)]">
        {t("references.title")}
      </p>
      <ul className="divide-y divide-[var(--border)]">
        {references.map((reference) => (
          <ReferenceLine key={reference.source} reference={reference} />
        ))}
      </ul>
      {cedhCaveat && (
        <p className={`mt-2 ${NOTE_CLASS} text-amber-400`}>
          {t("cedh")} <SourceLink source="ruleOfThumb" />
        </p>
      )}
    </>
  );
}
