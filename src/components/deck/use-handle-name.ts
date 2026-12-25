"use client";
/**
 * A theme handle as the player named it: "Creature type: Dragon".
 *
 * Deck analysis (ui), I-102. The Theme panel's lists and its on-theme
 * alternatives name a handle the same way.
 *
 * @module components/deck/use-handle-name
 */
import { useTranslations } from "next-intl";
import type { ThemeHandle } from "@/lib/deck/theme-match";

/** Returns the function that names a handle in the player's language. */
export function useHandleName(): (handle: ThemeHandle) => string {
  const t = useTranslations("builder.theme");
  return (handle) => {
    const values = { kind: t(`kinds.${handle.kind}`), value: handle.value };
    return handle.kind === "firstLetter" && handle.ignoreLeadingThe
      ? t("handleIgnoringThe", values)
      : t("handle", values);
  };
}
