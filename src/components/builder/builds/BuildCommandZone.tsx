"use client";
/**
 * The commanders and the companion of a build, with what sets them apart from the main build.
 *
 * Deck building (ui), loaded with `BuildScreen`. They are shown, not edited: a pasted list sets
 * them.
 *
 * @module builder/builds/BuildCommandZone
 */
import { useTranslations } from "next-intl";
import { useLocalizedDeckLookup } from "@/components/card/LocalizedDeckTextContext";
import type { BuildViewSlot } from "@/lib/deck/builds/build-view";

/** Nothing for a deck without a command zone. */
export function BuildCommandZone({
  slots,
}: {
  readonly slots: readonly BuildViewSlot[];
}) {
  const t = useTranslations("builder.builds.slots");
  const lookUp = useLocalizedDeckLookup();
  const shown = (name: string | null) =>
    name === null ? t("empty") : (lookUp(name)?.name ?? name);
  if (slots.length === 0) return null;
  return (
    <section>
      <h2 className="mb-1 font-semibold">{t("title")}</h2>
      <dl className="space-y-1">
        {slots.map(({ slot, name, isChanged, mainName }) => (
          <div key={slot} className="flex flex-wrap gap-x-2">
            <dt className="text-[var(--text-secondary)]">{t(slot)}</dt>
            <dd className="min-w-0 [overflow-wrap:anywhere]">
              {shown(name)}
              {isChanged && (
                <span className="ml-2 text-xs text-[var(--accent-text)]">
                  {t("changed", { name: shown(mainName) })}
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
