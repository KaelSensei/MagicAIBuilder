"use client";
/**
 * What a new build starts from: the main build, another deck of the player or a pasted list, each
 * with its field.
 *
 * Deck building (ui), loaded with `BuildsDialog`.
 *
 * @module builder/builds/BuildSourceFields
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import { textAreaShellClassName } from "@/components/ui/Input";
import type { OtherDeckSummary } from "@/hooks/useOtherDecks";
import { MAX_PASTED_LIST_LENGTH } from "@/lib/deck/builds/build-limits";
import { FIELD_LABEL } from "./field-label";
import { SourceDeckField, type DeckOfTheBuild } from "./SourceDeckField";

const SOURCES = [
  { kind: "main", label: "fromMain" },
  { kind: "deck", label: "fromDeck" },
  { kind: "list", label: "fromList" },
] as const;

/** What the player may start a build from here. */
export type SourceKind = (typeof SOURCES)[number]["kind"];

/** Props of {@link BuildSourceFields}. */
export interface BuildSourceFieldsProps {
  readonly deck: DeckOfTheBuild;
  readonly from: SourceKind;
  readonly onFrom: (source: SourceKind) => void;
  readonly sourceDeck: OtherDeckSummary | null;
  readonly onSourceDeck: (deck: OtherDeckSummary | null) => void;
  readonly text: string;
  readonly onText: (text: string) => void;
}

/** The choice, with the field of the source chosen. */
export function BuildSourceFields({
  deck,
  from,
  onFrom,
  sourceDeck,
  onSourceDeck,
  text,
  onText,
}: BuildSourceFieldsProps) {
  const t = useTranslations("builder.builds.create");
  const id = useId();
  return (
    <>
      <fieldset>
        <legend className={FIELD_LABEL}>{t("source")}</legend>
        {SOURCES.map(({ kind, label }) => (
          <label
            key={kind}
            className="flex min-h-9 cursor-pointer items-center gap-2 [@media(pointer:coarse)]:min-h-11"
          >
            <input
              type="radio"
              name={`${id}-source`}
              checked={from === kind}
              onChange={() => onFrom(kind)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            {t(label)}
          </label>
        ))}
      </fieldset>
      {from === "deck" && (
        <SourceDeckField
          deck={deck}
          chosen={sourceDeck}
          onChoose={onSourceDeck}
        />
      )}
      {from === "list" && (
        <div className="space-y-1">
          <label htmlFor={`${id}-list`} className={FIELD_LABEL}>
            {t("list")}
          </label>
          <textarea
            id={`${id}-list`}
            value={text}
            rows={8}
            maxLength={MAX_PASTED_LIST_LENGTH}
            onChange={(event) => onText(event.target.value)}
            aria-describedby={`${id}-hint`}
            className={textAreaShellClassName}
          />
          <p id={`${id}-hint`} className="text-xs text-[var(--text-secondary)]">
            {t("listHint")}
          </p>
        </div>
      )}
    </>
  );
}
