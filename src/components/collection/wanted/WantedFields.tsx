"use client";
/**
 * The fields of a wanted card: how many copies, which ones would do, how much it is wanted, and the
 * two choices kept for later.
 *
 * Collection context (ui). Every field is a native control with its label, so it works by keyboard,
 * by touch and with a screen reader as the browser's own.
 *
 * @module components/collection/wanted/WantedFields
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import type {
  FormPrinting,
  WantedFormValues,
} from "@/lib/collection/wanted/wanted-form";
import {
  MIN_CONDITIONS,
  PRIORITIES,
  STRICTNESSES,
  WANTED_FINISHES,
  WANTED_LANGUAGES,
} from "@/lib/collection/wanted/wanted-item";
import {
  CheckBox,
  FIELD_LABEL,
  QuantityField,
  WordSelect,
} from "./form-fields";
import { useWantedWords } from "./use-wanted-words";

interface WantedFieldsProps {
  readonly values: WantedFormValues;
  /** The printing chosen, which the choice of versions names. */
  readonly printing: FormPrinting;
  readonly isQuantityRefused: boolean;
  readonly onChange: (changed: Partial<WantedFormValues>) => void;
}

/** All the fields, one column on a phone and two from there up. */
export function WantedFields({
  values,
  printing,
  isQuantityRefused,
  onChange,
}: WantedFieldsProps) {
  const t = useTranslations("collection.wanted");
  const words = useWantedWords();
  const noteId = useId();
  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <QuantityField
          value={values.quantity}
          isRefused={isQuantityRefused}
          onChange={(quantity) => onChange({ quantity })}
        />
        <WordSelect
          label={t("form.priority")}
          value={values.priority}
          words={PRIORITIES}
          textOf={(word) => t(`priority.${word}`)}
          onChange={(priority) => onChange({ priority })}
        />
        <div className="min-w-0 sm:col-span-2">
          <WordSelect
            label={t("form.strictness")}
            value={values.strictness}
            words={STRICTNESSES}
            textOf={(word) => words.strictness(word, printing)}
            onChange={(strictness) => onChange({ strictness })}
          />
        </div>
        <WordSelect
          label={t("form.finish")}
          value={values.finish}
          words={WANTED_FINISHES}
          textOf={(word) => t(`finish.${word}`)}
          onChange={(finish) => onChange({ finish })}
        />
        <WordSelect
          label={t("form.language")}
          value={values.language}
          words={WANTED_LANGUAGES}
          textOf={(word) => t(`language.${word}`)}
          onChange={(language) => onChange({ language })}
        />
        <div className="min-w-0 sm:col-span-2">
          <WordSelect
            label={t("form.minCondition")}
            value={values.minCondition}
            words={MIN_CONDITIONS}
            textOf={(word) => t(`minCondition.${word}`)}
            onChange={(minCondition) => onChange({ minCondition })}
          />
        </div>
      </div>
      <fieldset className="space-y-1">
        <legend className={FIELD_LABEL}>{t("form.switches")}</legend>
        <CheckBox
          label={t("gifts.yes")}
          checked={values.forGifts}
          describedBy={noteId}
          onChange={(forGifts) => onChange({ forGifts })}
        />
        <CheckBox
          label={t("trades.yes")}
          checked={values.forTrade}
          describedBy={noteId}
          onChange={(forTrade) => onChange({ forTrade })}
        />
        <p id={noteId} className="text-xs text-[var(--text-secondary)]">
          {t("form.switchesNote")}
        </p>
      </fieldset>
    </>
  );
}
