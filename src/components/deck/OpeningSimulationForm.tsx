"use client";
/**
 * The opening simulation's form: how many players the games have, the keep rule they are played
 * by, the seed, and the button that runs them (I-21 requirements 1.3, 3.1 and 3.4). The field that
 * chooses a saved version is the panel's, placed among them.
 *
 * Deck analysis (ui). A format with one table or one keep rule shows no choice for it. The seed is
 * drawn when the form appears.
 * Not responsible for: what the choices change (`simulation-settings.ts`), or the run.
 *
 * @module components/deck/OpeningSimulationForm
 */
import { useId, useState, type ReactNode, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { cn } from "@/components/ui/utils";
import type { TableSize } from "@/lib/deck/cards-drawn";
import type { DeckFormat } from "@/lib/deck/formats";
import { offersMultiplayerChoice } from "@/lib/playtest/free-mulligan";
import {
  policiesFor,
  type KeepPolicy,
} from "@/lib/playtest/opening-simulation/keep-policy";
import {
  MAX_SEED,
  newSeed,
  parseSeed,
} from "@/lib/playtest/opening-simulation/seed";
import type { SimulationSettings } from "@/lib/playtest/opening-simulation/simulation-settings";
import { SIMULATION_FIELD_CLASS } from "./opening-simulation-styles";
import { usePolicyName } from "./use-policy-name";

const TEXT_CLASS = "text-xs leading-snug text-[var(--text-secondary)]";

/** The tables offered, the usual one of the formats that ask first. */
const TABLES: readonly TableSize[] = ["multiplayer", "two-player"];

interface OpeningSimulationFormProps {
  readonly format: DeckFormat;
  /** The bracket the deck aims for, whose keep rule is marked in the list */
  readonly targetBracket: number;
  readonly settings: SimulationSettings;
  readonly onChange: (settings: SimulationSettings) => void;
  /** False while what is to be simulated is not there yet, which `children` explains */
  readonly canRun: boolean;
  /** The field that chooses what the deck is compared with */
  readonly children: ReactNode;
  readonly onRun: (seed: number) => void;
}

/** The fields, then the button; Enter in the seed field runs too. */
export function OpeningSimulationForm({
  format,
  targetBracket,
  settings,
  onChange,
  canRun,
  children,
  onRun,
}: OpeningSimulationFormProps) {
  const t = useTranslations("deck.openingSimulation");
  const [seedText, setSeedText] = useState(() => String(newSeed()));
  const seed = parseSeed(seedText);

  const submit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (seed !== null && canRun) onRun(seed);
  };

  return (
    <form onSubmit={submit} className="space-y-2">
      {offersMultiplayerChoice(format) && (
        <SelectField
          label={t("table.label")}
          value={settings.table}
          values={TABLES}
          nameOf={(table) => t("table.name", { table })}
          onChange={(table) => onChange({ ...settings, table })}
        />
      )}
      <PolicyField
        policies={policiesFor(format)}
        policy={settings.policy}
        targetBracket={targetBracket}
        onChange={(policy) => onChange({ ...settings, policy })}
      />
      {children}
      <SeedField
        text={seedText}
        isInvalid={seed === null}
        onChange={setSeedText}
      />
      <Button
        type="submit"
        disabled={!canRun}
        className="w-full text-xs [@media(pointer:coarse)]:min-h-11"
      >
        {t("run")}
      </Button>
    </form>
  );
}

/** A labelled native select over a short list of values. */
function SelectField<Value extends string | number>({
  label,
  value,
  values,
  nameOf,
  onChange,
}: {
  readonly label: string;
  readonly value: Value;
  readonly values: readonly Value[];
  readonly nameOf: (value: Value) => ReactNode;
  readonly onChange: (value: Value) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-2">
      <label htmlFor={id} className={TEXT_CLASS}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => {
          const picked = values.find(
            (option) => String(option) === event.target.value
          );
          if (picked !== undefined) onChange(picked);
        }}
        className={cn(SIMULATION_FIELD_CLASS, "max-w-[70%] min-w-0")}
      >
        {values.map((option) => (
          <option key={option} value={option}>
            {nameOf(option)}
          </option>
        ))}
      </select>
    </div>
  );
}

/** The keep rule, or why there is only one. */
function PolicyField({
  policies,
  policy,
  targetBracket,
  onChange,
}: {
  readonly policies: readonly KeepPolicy[];
  readonly policy: KeepPolicy;
  readonly targetBracket: number;
  readonly onChange: (policy: KeepPolicy) => void;
}) {
  const t = useTranslations("deck.openingSimulation.policy");
  const nameOf = usePolicyName();
  if (policies.length === 1)
    return <p className={TEXT_CLASS}>{t("onlyOne")}</p>;
  return (
    <SelectField
      label={t("label")}
      value={policy}
      values={policies}
      nameOf={(option) =>
        option === targetBracket
          ? t("target", { policy: nameOf(option) })
          : nameOf(option)
      }
      onChange={onChange}
    />
  );
}

/** The seed and the button that draws another; what is wrong with it, if anything. */
function SeedField({
  text,
  isInvalid,
  onChange,
}: {
  readonly text: string;
  readonly isInvalid: boolean;
  readonly onChange: (text: string) => void;
}) {
  const t = useTranslations("deck.openingSimulation");
  const fieldId = useId();
  const hintId = useId();
  const errorId = useId();
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={fieldId} className={TEXT_CLASS}>
          {t("seed")}
        </label>
        <input
          id={fieldId}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={text}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={isInvalid}
          aria-describedby={isInvalid ? `${errorId} ${hintId}` : hintId}
          className={cn(SIMULATION_FIELD_CLASS, "w-28")}
        />
        <Button
          variant="secondary"
          className="px-2 py-1 text-xs [@media(pointer:coarse)]:min-h-11"
          onClick={() => onChange(String(newSeed()))}
        >
          {t("newSeed")}
        </Button>
      </div>
      {isInvalid && (
        <ErrorLine id={errorId}>{t("seedError", { max: MAX_SEED })}</ErrorLine>
      )}
      <p id={hintId} className={TEXT_CLASS}>
        {t("seedHint")}
      </p>
    </>
  );
}
