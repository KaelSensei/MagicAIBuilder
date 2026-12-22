"use client";
/**
 * The tab bar of the Game Changers and banlist page: one toggle per list, with
 * the list's card count once it has loaded, and links to the Comprehensive
 * Rules and to what each announcement changed.
 *
 * Rules reference context, `ui/`. Presentational: the page owns the active
 * list and what switching does to the pager. The two tabs are plain toggle
 * buttons, as RR-01 pins them; the WAI-ARIA tabs pattern (`tablist`, `tab`,
 * `aria-selected`, arrow keys) is a follow-up, since it changes what assistive
 * technology announces.
 *
 * @module rules-reference/ui/ReferenceListTabs
 */
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/components/ui/utils";
import type { ReferenceList } from "@/modules/rules-reference/client/useReferenceLists";
import {
  ACTIVE_TAB_CLASS,
  INACTIVE_TAB_CLASS,
  TAB_CLASS,
  TAB_LIST_CLASS,
} from "@/modules/rules-reference/ui/rules-tab-styles";

/** The active list, the selection callback and each list's count once known. */
export interface ReferenceListTabsProps {
  readonly activeList: ReferenceList;
  /** Called with the tab the visitor pressed, including the active one. */
  readonly onSelect: (list: ReferenceList) => void;
  /** The Game Changers count, or `undefined` while the list has not loaded. */
  readonly gameChangersCount?: number;
  /** The banlist count, or `undefined` while the list has not loaded. */
  readonly banlistCount?: number;
}

const TAB_COUNT_CLASS =
  "text-[0.8125rem] text-[var(--text-secondary)] tabular-nums";

/**
 * The Game Changers and banlist toggles and the links to the other two rules pages.
 *
 * A count shows beside a tab's label only once its list has loaded; a failed
 * or pending list shows the label alone.
 */
export function ReferenceListTabs({
  activeList,
  onSelect,
  gameChangersCount,
  banlistCount,
}: ReferenceListTabsProps) {
  const t = useTranslations("rules");

  function tabClass(list: ReferenceList): string {
    return cn(
      TAB_CLASS,
      activeList === list ? ACTIVE_TAB_CLASS : INACTIVE_TAB_CLASS
    );
  }

  return (
    <div className={TAB_LIST_CLASS}>
      <button
        type="button"
        onClick={() => onSelect("game-changers")}
        className={tabClass("game-changers")}
      >
        {t("tabs.gameChangers")}
        {gameChangersCount !== undefined && (
          <span className={TAB_COUNT_CLASS}>({gameChangersCount})</span>
        )}
      </button>
      <button
        type="button"
        onClick={() => onSelect("banlist")}
        className={tabClass("banlist")}
      >
        {t("tabs.banlist")}
        {banlistCount !== undefined && (
          <span className={TAB_COUNT_CLASS}>({banlistCount})</span>
        )}
      </button>
      <Link
        href="/rules/comprehensive"
        className={cn(TAB_CLASS, INACTIVE_TAB_CLASS)}
      >
        {t("comprehensive.tabLabel")}
      </Link>
      <Link href="/rules/changes" className={cn(TAB_CLASS, INACTIVE_TAB_CLASS)}>
        {t("changes.tabLabel")}
      </Link>
    </div>
  );
}
