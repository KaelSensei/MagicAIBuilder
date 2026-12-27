"use client";
/**
 * The rule in one sentence, and the Scryfall search that checks it (I-57
 * requirement 1.7).
 *
 * @module components/settings/printings/PrintingRuleSummary
 */
import { useFormatter, useTranslations } from "next-intl";
import { OutboundLink } from "@/components/ui/OutboundLink";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { scryfallRuleUrl } from "@/lib/printing/printing-preview";
import type {
  PrintingExclusion,
  PrintingOrder,
  PrintingRule,
} from "@/lib/printing/printing-rule";

/** Names groups of printings as a list that ends in "or". */
export function useGroupList() {
  const t = useTranslations("settings.printings.groups");
  const format = useFormatter();
  return (groups: Iterable<PrintingExclusion>) =>
    format.list(
      [...groups].map((group) => t(group)),
      { type: "disjunction" }
    );
}

function useOrderWords() {
  const t = useTranslations("settings.printings.says");
  return (order: PrintingOrder) =>
    order.kind === "frame"
      ? t(`frame.${order.frame}`)
      : t(`order.${order.kind}`);
}

export function PrintingRuleSummary({ rule }: { readonly rule: PrintingRule }) {
  const t = useTranslations("settings.printings");
  const groupList = useGroupList();
  const orderWords = useOrderWords();

  return (
    <div className="space-y-2">
      <output className="block space-y-1">
        <span className="block text-base text-[var(--text-primary)]">
          {t("says.sentence", {
            order: orderWords(rule.order),
            count: rule.exclusions.size,
            groups: groupList(rule.exclusions),
            ownedFirst: String(rule.ownedFirst),
          })}
        </span>
        {rule.exclusions.size > 0 && (
          <span className="block text-sm text-[var(--text-secondary)]">
            {t("says.fallback")}
          </span>
        )}
      </output>
      <OutboundLink
        href={scryfallRuleUrl(rule)}
        className={cn(
          "inline-flex items-center text-sm text-[var(--accent-text)] underline underline-offset-2",
          TOUCH_MIN_HEIGHT
        )}
      >
        {t("checkOnScryfall")}
      </OutboundLink>
    </div>
  );
}
