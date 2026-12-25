"use client";
/**
 * Asks the player to check a target bracket saved before the brackets of
 * 2026-12-14 (#2125, option a; `isOutdatedTarget` decides when it shows).
 *
 * Deck building (ui), inside `DeckDetailsPanel`, loaded on demand. The stored
 * target is never changed here. The answer is remembered in this browser only:
 * keeping the target, or picking another one, hides the notice for that deck.
 *
 * @module deck/OutdatedTargetNotice
 */
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { isOutdatedTarget } from "@/lib/deck/outdated-target";
import type { Deck } from "@/lib/deck/types";

interface OutdatedTargetNoticeProps {
  readonly deck: Pick<Deck, "id" | "createdAt" | "targetBracket">;
}

/** The notice for one deck, or nothing once the player has answered it. */
export function OutdatedTargetNotice({ deck }: OutdatedTargetNoticeProps) {
  const target = deck.targetBracket;
  const t = useTranslations("deck.bracket.targetOutdated");
  const key = `target-checked:${deck.id}`;
  const [seenTarget] = useState(target);
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem(key) !== null
  );
  const retargeted = target !== seenTarget;

  useEffect(() => {
    if (retargeted) localStorage.setItem(key, "1");
  }, [retargeted, key]);

  if (!isOutdatedTarget(deck.createdAt) || dismissed || retargeted) return null;
  return (
    <output className="mx-3 mt-2 flex items-start gap-1.5 rounded-md border border-[var(--tone-warning-border)] bg-[var(--tone-warning-fill)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]">
      <StatusIcon status="warn" className="mt-0.5" />
      <div className="space-y-1">
        <p>{t("message")}</p>
        <button
          type="button"
          onClick={() => {
            localStorage.setItem(key, "1");
            setDismissed(true);
          }}
          className="underline underline-offset-2"
        >
          {t("dismiss")}
        </button>
      </div>
    </output>
  );
}
