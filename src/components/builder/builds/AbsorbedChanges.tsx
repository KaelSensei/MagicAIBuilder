"use client";
/**
 * The changes the main build has made too: no longer differences, named once before they go
 * (I-55 4.2).
 *
 * Deck building (ui), loaded with `BuildScreen`. Nothing to choose: the build holds the same cards
 * with or without them.
 *
 * @module builder/builds/AbsorbedChanges
 */
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useLocalizedDeckLookup } from "@/components/card/LocalizedDeckTextContext";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import type { OpenBuild } from "@/lib/deck/builds/build-editor";
import { buildView, type AbsorbedChange } from "@/lib/deck/builds/build-view";
import { FOCUS_PLACE } from "./use-focus-in-place";

/** Nothing while every change still sets the two apart. */
export function AbsorbedChanges({
  build: { main, saved },
}: {
  readonly build: Pick<OpenBuild, "main" | "saved">;
}) {
  const t = useTranslations("builder.builds");
  const lookUp = useLocalizedDeckLookup();
  // As stored: the build on screen, edits included, has dropped them already.
  const { absorbed } = useMemo(
    () => buildView({ main, changes: saved }),
    [main, saved]
  );
  const shownName = (name: string) => lookUp(name)?.name ?? name;
  const inWords = (change: AbsorbedChange): string =>
    change.target === "line"
      ? t("absorbed.line", {
          name: shownName(change.name),
          zone: t(`zones.${change.zone}`),
          count: change.quantity,
        })
      : t("absorbed.slot", {
          slot: t(`slots.${change.slot}`),
          name:
            change.name === null ? t("slots.empty") : shownName(change.name),
        });
  if (absorbed.length === 0) return null;
  return (
    <section>
      <details>
        <summary
          className={cn("cursor-pointer py-1 font-semibold", TOUCH_MIN_HEIGHT)}
          {...FOCUS_PLACE}
        >
          {t("absorbed.title", { count: absorbed.length })}
        </summary>
        <p className="mb-1 text-xs text-[var(--text-secondary)]">
          {t("absorbed.explanation")}
        </p>
        <ul>
          {absorbed.map((change) => (
            <li
              key={
                change.target === "line"
                  ? `${change.zone}/${change.name}`
                  : change.slot
              }
              className="border-b border-[var(--line)] py-1 [overflow-wrap:anywhere]"
            >
              {inWords(change)}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
