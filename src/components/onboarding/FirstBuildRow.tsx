"use client";
/**
 * One line of the first deck checklist: what it asks for, whether it is done, in words, and the
 * tool that completes it (I-39 functional requirement 5.1).
 *
 * Identity (`components/onboarding`), in the checklist's own chunk.
 *
 * @module onboarding/FirstBuildRow
 */
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Circle, CircleCheck } from "lucide-react";
import { useDeckSizeStateLabel } from "@/components/deck/DeckCardCount";
import { focusRingClassName } from "@/components/ui/focus";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";
import type { FirstBuildItem } from "@/lib/onboarding/first-build";

/** The builder's tools the lines open. */
export interface FirstBuildTools {
  /** Opens the card search, on commanders or on every card. */
  readonly onSearch: (pick: "commander" | null) => void;
  /** Opens the playtest, which deals a hand. */
  readonly onDrawHand: () => void;
}

interface FirstBuildRowProps {
  readonly item: FirstBuildItem;
  readonly tools: FirstBuildTools;
  /** A signed-in player saves a guest deck from My Decks, not by signing in again. */
  readonly isSignedIn: boolean;
}

/** One line of the checklist. */
export function FirstBuildRow({ item, ...tool }: FirstBuildRowProps) {
  const Icon = item.done ? CircleCheck : Circle;
  return (
    <li className="flex min-h-8 items-center gap-2">
      <Icon
        aria-hidden="true"
        className={cn(
          "h-4 w-4 shrink-0",
          item.done ? "text-[var(--tone-success)]" : "text-[var(--text-secondary)]"
        )}
      />
      <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
        <span className="text-[0.8125rem] text-[var(--text-primary)]">
          <ItemName item={item} />
        </span>{" "}
        <span className="text-xs text-[var(--text-secondary)]">
          <ItemStatus item={item} />
        </span>
      </div>
      <ItemTool item={item} {...tool} />
    </li>
  );
}

function ItemName({ item }: { readonly item: FirstBuildItem }) {
  const t = useTranslations("onboarding.firstBuild.items");
  if (item.id !== "cards") return t(item.id);
  const { minimum, maximum } = item.rule;
  // CR 903.5e: a rulebreaker commander lifts the maximum, so its minimum reads "or more" too.
  return t("cards", {
    size: minimum,
    bound: maximum === null ? "minimum" : "exact",
  });
}

/** "Done", or what is missing. */
function ItemStatus({ item }: { readonly item: FirstBuildItem }) {
  const t = useTranslations("onboarding.firstBuild");
  if (item.done) return t("status.done");
  switch (item.id) {
    case "commander":
    case "hand":
      return t("status.todo");
    case "cards":
      return <CardsMissing item={item} />;
    case "legality":
      if (item.state === "checking") return t("status.checking");
      if (item.state === "unchecked") return t("status.unchecked");
      return <ToDo detail={t("details.problems")} />;
    case "saved":
      if (item.state === "saving") return t("status.saving");
      return <ToDo detail={t("details.browser")} />;
    default: {
      const unreachable: never = item;
      return unreachable;
    }
  }
}

/** "To do: 58 cards short", in the words of the deck's counters. */
function CardsMissing({
  item,
}: {
  readonly item: Extract<FirstBuildItem, { readonly id: "cards" }>;
}) {
  return (
    <ToDo detail={useDeckSizeStateLabel(item.size, item.count, item.rule)} />
  );
}

function ToDo({ detail }: { readonly detail: string }) {
  const t = useTranslations("onboarding.firstBuild.status");
  const tCommon = useTranslations("common");
  return tCommon("labelValue", { label: t("todo"), value: detail });
}

const TOOL_CLASS = cn(
  "inline-flex min-h-6 shrink-0 items-center text-xs font-medium text-[var(--text-primary)] underline underline-offset-2",
  TOUCH_MIN_HEIGHT,
  focusRingClassName
);

/**
 * What completes the item, or nothing: the deck's warnings name their cards, and a deck with too
 * many cards is cut in its own list. A hand can always be drawn again, so that button stays and the
 * focus comes back to it when the playtest closes.
 */
function ItemTool({ item, tools, isSignedIn }: FirstBuildRowProps) {
  const t = useTranslations("onboarding.firstBuild.actions");
  switch (item.id) {
    case "commander":
      if (item.done) return null;
      return (
        <ToolButton onClick={() => tools.onSearch("commander")}>
          {t("commander")}
        </ToolButton>
      );
    case "cards":
      if (item.size !== "short") return null;
      return (
        <ToolButton onClick={() => tools.onSearch(null)}>
          {t("cards")}
        </ToolButton>
      );
    case "legality":
      return null;
    case "hand":
      return <ToolButton onClick={tools.onDrawHand}>{t("hand")}</ToolButton>;
    case "saved":
      if (item.state !== "browser") return null;
      // Both ways end on My Decks, which offers to keep the guest deck.
      return (
        <Link
          href={isSignedIn ? "/decks" : "/auth/signin"}
          className={TOOL_CLASS}
        >
          {t(isSignedIn ? "myDecks" : "signIn")}
        </Link>
      );
    default: {
      const unreachable: never = item;
      return unreachable;
    }
  }
}

function ToolButton({
  onClick,
  children,
}: {
  readonly onClick: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button type="button" onClick={onClick} className={TOOL_CLASS}>
      {children}
    </button>
  );
}
