"use client";
/**
 * One line of the preview: the card and its printing, the copies, the decks that miss it, what the
 * player owns and what they chose in a deck, with the box that keeps the line or leaves it out.
 *
 * Collection context (ui).
 *
 * @module components/collection/wanted/fill/FillLineItem
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import { BuildReasons } from "@/components/collection/BuildReasons";
import { useWantedWords } from "@/components/collection/wanted/use-wanted-words";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import type { PlanNeed } from "@/lib/collection/wanted/fill/plan-wishes";
import type { FillLine } from "@/lib/collection/wanted/fill/wanted-fill";
import { MAX_WANTED_QUANTITY } from "@/lib/collection/wanted/wanted-item";

/** The copies of a line, and what it does to them. */
function useCopiesWords(): (line: FillLine) => string {
  const t = useTranslations("collection.wanted");
  return ({ choice, onList }) => {
    switch (choice.kind) {
      case "add":
        return t("copies", { count: choice.quantity });
      case "recount":
        return t("fill.fromTo", { from: onList ?? 0, to: choice.quantity });
      case "remove":
        return t("fill.nowOnList", { count: onList ?? 0 });
      default: {
        const unhandled: never = choice;
        return unhandled;
      }
    }
  };
}

/** Why the card is missing: the decks, the copies owned and the choices saved in a deck. */
function Reasons({ need }: { readonly need: PlanNeed }) {
  const t = useTranslations("collection.wanted.fill");
  const usage = useTranslations("collection.usage");
  return (
    <>
      <span className="block">
        {t("neededBy")}{" "}
        {need.decks.map(({ builds = [], id, name, quantity }, nth) => (
          <span key={id} className="[overflow-wrap:anywhere]">
            {nth > 0 && " · "}
            {name} ({usage("copies", { count: quantity })}
            <BuildReasons builds={[...builds]} />)
          </span>
        ))}
      </span>
      <span className="block">{t("owned", { count: need.owned })}</span>
      {need.deferred.map(({ id, mode, name, quantity }) => (
        <span key={`${id} ${mode}`} className="block [overflow-wrap:anywhere]">
          {t(mode === "proxy_now" ? "proxyNow" : "buyLater", {
            deck: name,
            count: quantity,
          })}
        </span>
      ))}
    </>
  );
}

interface FillLineItemProps {
  readonly line: FillLine;
  readonly isTicked: boolean;
  readonly onTick: () => void;
}

export function FillLineItem({ line, isTicked, onTick }: FillLineItemProps) {
  const t = useTranslations("collection.wanted.fill");
  const words = useWantedWords();
  const copies = useCopiesWords();
  const id = useId();
  const { choice, need, printing } = line;
  const isRemoval = choice.kind === "remove";

  return (
    <li className="min-w-0">
      <label
        className={cn(
          "flex items-center gap-2 font-medium text-[var(--text-primary)]",
          TOUCH_MIN_HEIGHT
        )}
      >
        <input
          type="checkbox"
          checked={isTicked}
          onChange={onTick}
          aria-describedby={id}
          className="h-4 w-4 shrink-0 accent-[var(--accent)]"
        />
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {printing.cardName}
        </span>
      </label>
      <div id={id} className="space-y-0.5 pl-6">
        <span className="block text-[var(--text-primary)]">{copies(line)}</span>
        <span className="block">{words.strictness("exact", printing)}</span>
        {isRemoval && (
          <span className="block">
            {t(need === null ? "notMissed" : "proxiedSince")}
          </span>
        )}
        {need && <Reasons need={need} />}
        {!isRemoval && need?.isProxied && (
          <span className="block">{t("allProxied")}</span>
        )}
        {!isRemoval && need?.isCut && (
          <span className="block text-[var(--text-primary)]">
            {t("cut", { max: MAX_WANTED_QUANTITY })}
          </span>
        )}
      </div>
    </li>
  );
}
