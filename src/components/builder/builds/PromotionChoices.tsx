"use client";
/**
 * The changes of a build the player ticks to give them to the main build (I-55 5.1).
 *
 * Deck building (ui), loaded with `PromoteDialog`.
 *
 * @module builder/builds/PromotionChoices
 */
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import {
  LocalizedDeckTextProvider,
  useLocalizedDeckLookup,
} from "@/components/card/LocalizedDeckTextContext";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import type {
  ChoiceFact,
  PromotionChoice,
} from "@/lib/deck/builds/promotion-choices";

/** Props of {@link PromotionChoices}. */
export interface PromotionChoicesProps {
  readonly choices: readonly PromotionChoice[];
  /** The keys of those ticked. */
  readonly chosen: ReadonlySet<string>;
  readonly onChange: (chosen: ReadonlySet<string>) => void;
}

/** One checkbox for each choice, and a button for all of them. */
export function PromotionChoices({
  choices,
  chosen,
  onChange,
}: PromotionChoicesProps) {
  const t = useTranslations("builder.builds.promote");
  const names = useMemo(
    () => [
      ...new Set(
        choices.flatMap(({ facts }) =>
          facts.flatMap((fact) =>
            (fact.target === "line"
              ? [fact.name]
              : [fact.main, fact.build]
            ).filter((name) => name !== null)
          )
        )
      ),
    ],
    [choices]
  );
  const isAll = choices.every(({ key }) => chosen.has(key));
  const toggle = (key: string) => {
    const next = new Set(chosen);
    if (!next.delete(key)) next.add(key);
    onChange(next);
  };
  return (
    <LocalizedDeckTextProvider names={names}>
      <fieldset className="space-y-1">
        <legend className="font-semibold">{t("choices")}</legend>
        <Button
          variant="ghost"
          onClick={() =>
            onChange(new Set(isAll ? [] : choices.map(({ key }) => key)))
          }
        >
          {t(isAll ? "none" : "all")}
        </Button>
        <ul>
          {choices.map(({ key, facts }) => (
            <li key={key} className="border-b border-[var(--line)]">
              <label
                className={cn(
                  "flex cursor-pointer items-center gap-3 py-1.5",
                  TOUCH_MIN_HEIGHT
                )}
              >
                <input
                  type="checkbox"
                  checked={chosen.has(key)}
                  onChange={() => toggle(key)}
                  className="h-4 w-4 shrink-0 accent-[var(--accent)]"
                />
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  {facts.map((fact) => (
                    <FactLine
                      key={
                        fact.target === "line"
                          ? `${fact.name}/${fact.zone}`
                          : fact.slot
                      }
                      fact={fact}
                    />
                  ))}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
    </LocalizedDeckTextProvider>
  );
}

/** What each build has at one place, in words. */
function FactLine({ fact }: { readonly fact: ChoiceFact }) {
  const t = useTranslations("builder.builds");
  const lookUp = useLocalizedDeckLookup();
  const nameOf = (name: string | null) =>
    name === null ? t("slots.empty") : (lookUp(name)?.name ?? name);
  const inWords = (): string => {
    if (fact.target === "commandSlot") {
      return t("promote.slot", {
        slot: t(`slots.${fact.slot}`),
        main: nameOf(fact.main),
        build: nameOf(fact.build),
      });
    }
    const place = { name: nameOf(fact.name), zone: t(`zones.${fact.zone}`) };
    if (fact.main === fact.build) return t("promote.otherPrinting", place);
    const { main, build } = fact;
    const line = t("promote.line", { ...place, main, build });
    return fact.isOtherPrinting ? t("promote.printingToo", { line }) : line;
  };
  return <span className="block">{inWords()}</span>;
}
