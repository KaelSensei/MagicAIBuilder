"use client";
/**
 * The labelled native controls of a wanted card's form: a choice among words, a number of copies and
 * a yes or no.
 *
 * Collection context (ui).
 *
 * @module components/collection/wanted/form-fields
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { fieldShellClassName } from "@/components/ui/Input";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { MAX_WANTED_QUANTITY } from "@/lib/collection/wanted/wanted-item";

/** The small label above a field. */
export const FIELD_LABEL =
  "block text-xs font-medium text-[var(--text-secondary)]";
const FIELD = cn(
  fieldShellClassName,
  TOUCH_MIN_HEIGHT,
  "w-full min-w-0 px-2 py-1.5"
);

interface WordSelectProps<Word extends string> {
  readonly label: string;
  readonly value: Word;
  readonly words: readonly Word[];
  readonly textOf: (word: Word) => string;
  readonly onChange: (word: Word) => void;
}

/** One choice among the words of a field. */
export function WordSelect<Word extends string>({
  label,
  value,
  words,
  textOf,
  onChange,
}: WordSelectProps<Word>) {
  const id = useId();
  return (
    <div className="min-w-0 space-y-1">
      <label htmlFor={id} className={FIELD_LABEL}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => {
          const chosen = words.find((word) => word === event.target.value);
          if (chosen) onChange(chosen);
        }}
        className={FIELD}
      >
        {words.map((word) => (
          <option key={word} value={word}>
            {textOf(word)}
          </option>
        ))}
      </select>
    </div>
  );
}

/** A yes or no, the whole line of which is pressed. */
export function CheckBox({
  label,
  checked,
  describedBy,
  onChange,
}: {
  readonly label: string;
  readonly checked: boolean;
  readonly describedBy: string;
  readonly onChange: (checked: boolean) => void;
}) {
  return (
    <label className={cn("flex items-center gap-2 text-sm", TOUCH_MIN_HEIGHT)}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        aria-describedby={describedBy}
        className="h-4 w-4 shrink-0 accent-[var(--accent)]"
      />
      {label}
    </label>
  );
}

/** The number of copies, kept as typed: the form says when it is no number it takes. */
export function QuantityField({
  value,
  isRefused,
  onChange,
}: {
  readonly value: string;
  readonly isRefused: boolean;
  readonly onChange: (value: string) => void;
}) {
  const t = useTranslations("collection.wanted.form");
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="min-w-0 space-y-1">
      <label htmlFor={id} className={FIELD_LABEL}>
        {t("quantity")}
      </label>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={value}
        aria-invalid={isRefused}
        aria-describedby={isRefused ? errorId : undefined}
        onChange={(event) => onChange(event.target.value)}
        className={FIELD}
      />
      {isRefused && (
        <ErrorLine id={errorId}>
          {t("quantityInvalid", { max: MAX_WANTED_QUANTITY })}
        </ErrorLine>
      )}
    </div>
  );
}
