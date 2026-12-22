/**
 * The tabs of the two rules pages rendered on the server: the Comprehensive
 * Rules and what changed in Commander. The Game Changers page draws the same
 * row in `ReferenceListTabs`, which also switches its own lists.
 *
 * Rules reference context, `ui/`. No `"use client"` and no translator: the
 * Comprehensive Rules page translates on the server with `getTranslations`, the
 * changes page with `useTranslations`, and each passes its labels in.
 *
 * @module rules-reference/ui/RulesPageTabs
 */
import { Link } from "@/i18n/navigation";
import { cn } from "@/components/ui/utils";
import {
  ACTIVE_TAB_CLASS,
  INACTIVE_TAB_CLASS,
  TAB_CLASS,
  TAB_LIST_CLASS,
} from "./rules-tab-styles";

/** A rules page this row can mark as the open one. */
export type RulesPage = "comprehensive" | "changes";

/** The name of each tab, in the reader's language. */
export interface RulesPageTabLabels {
  readonly gameChangers: string;
  readonly comprehensive: string;
  readonly changes: string;
}

const TABS = [
  {
    page: "game-changers",
    href: "/rules/game-changers",
    label: "gameChangers",
  },
  {
    page: "comprehensive",
    href: "/rules/comprehensive",
    label: "comprehensive",
  },
  { page: "changes", href: "/rules/changes", label: "changes" },
] as const;

/**
 * The row of rules pages, the open one marked by `aria-current` and its bar.
 *
 * @param props.current - the page this row is on; it is not a link
 * @param props.labels - the name of each tab
 */
export function RulesPageTabs({
  current,
  labels,
}: {
  readonly current: RulesPage;
  readonly labels: RulesPageTabLabels;
}) {
  return (
    <div className={TAB_LIST_CLASS}>
      {TABS.map((tab) =>
        tab.page === current ? (
          <span
            key={tab.page}
            aria-current="page"
            className={cn(TAB_CLASS, ACTIVE_TAB_CLASS)}
          >
            {labels[tab.label]}
          </span>
        ) : (
          <Link
            key={tab.page}
            href={tab.href}
            className={cn(TAB_CLASS, INACTIVE_TAB_CLASS)}
          >
            {labels[tab.label]}
          </Link>
        )
      )}
    </div>
  );
}
