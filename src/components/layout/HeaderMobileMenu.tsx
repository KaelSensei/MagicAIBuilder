"use client";

/**
 * The header's navigation below the full bar's width: the same links, deck
 * actions, language switch and account menu as the full bar, stacked under it.
 *
 * Shell (`components/layout`). The deck actions come from
 * `HeaderDeckActionsSlot`, as in `Header`, and share the header's UI state so
 * an import started here, which closes the menu, opens the one dialog the
 * desktop instance hosts.
 *
 * @module layout/HeaderMobileMenu
 */

import type { Dispatch, Ref, SetStateAction } from "react";
import { useTranslations } from "next-intl";
import { UserMenu } from "@/components/auth/UserMenu";
import { ReportProblemLink } from "@/components/bug-report/ReportProblemLink";
import type { HeaderDeckActionsUiState } from "@/components/layout/header-deck-actions-state";
import { HeaderDeckActionsSlot } from "@/components/layout/HeaderDeckActionsSlot";
import { LocaleSwitcher } from "@/components/layout/LocaleSwitcher";
import {
  ariaCurrentPage,
  CURRENT_PAGE_LINK_CLASS,
  currentNavDestination,
} from "@/components/layout/primary-nav";
import { Link, usePathname } from "@/i18n/navigation";

const MENU_LINK_CLASS = `rounded-[var(--lumen-radius-md)] px-3 py-2.5 text-base text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)] ${CURRENT_PAGE_LINK_CLASS}`;

interface HeaderMobileMenuProps {
  /** The menu's id, which the toggle's `aria-controls` names. */
  readonly id: string;
  /** The menu's navigation, where the open menu keeps focus (I-117 2.2). */
  readonly ref: Ref<HTMLElement>;
  readonly open: boolean;
  /** The deck open in the builder. Import then fills it instead of a new deck. */
  readonly deckId?: string;
  /** Shared with the desktop bar; see `header-deck-actions-state`. */
  readonly deckActions: HeaderDeckActionsUiState;
  readonly onDeckActionsChange: Dispatch<
    SetStateAction<HeaderDeckActionsUiState>
  >;
  readonly onClose: () => void;
}

/**
 * Full-width navigation shown under the header on small screens.
 *
 * Every link and action closes the menu as it runs. The link to the page the
 * player is on is marked as in the desktop bar (`primary-nav`).
 *
 * @returns the menu, or nothing while it is closed
 */
export function HeaderMobileMenu({
  id,
  ref,
  open,
  deckId,
  deckActions,
  onDeckActionsChange,
  onClose,
}: HeaderMobileMenuProps) {
  const t = useTranslations("common");
  const problemReport = useTranslations("problemReport");
  const current = currentNavDestination(usePathname());

  if (!open) return null;

  return (
    <div className="absolute top-full right-0 left-0 z-50 border-b border-[var(--line)] bg-[var(--surface)] shadow-[var(--lumen-shadow-md)] lg:hidden">
      <nav
        id={id}
        ref={ref}
        aria-label={t("nav.myDecks")}
        className="flex flex-col gap-1 p-4"
      >
        <Link
          href="/decks"
          aria-current={ariaCurrentPage(current, "decks")}
          onClick={onClose}
          className={MENU_LINK_CLASS}
        >
          {t("nav.myDecks")}
        </Link>
        <Link
          href="/collection"
          aria-current={ariaCurrentPage(current, "collection")}
          onClick={onClose}
          className={MENU_LINK_CLASS}
        >
          {t("nav.collection")}
        </Link>
        <Link
          href="/precons"
          aria-current={ariaCurrentPage(current, "precons")}
          onClick={onClose}
          className={MENU_LINK_CLASS}
        >
          {t("nav.precons")}
        </Link>
        <Link
          href="/rules/game-changers"
          aria-current={ariaCurrentPage(current, "rules")}
          onClick={onClose}
          className={MENU_LINK_CLASS}
        >
          {t("nav.rules")}
        </Link>
        <hr className="my-2 border-[var(--line)]" />
        <HeaderDeckActionsSlot
          deckId={deckId}
          layout="mobile"
          uiState={deckActions}
          onUiStateChange={onDeckActionsChange}
          onAction={onClose}
        />
        {/* The switch sits at the row's right end: its list opens aligned to
            its right edge, 160 px wide, and would leave the screen at the left. */}
        <div className="flex items-center justify-between gap-2 pt-2">
          <UserMenu />
          <LocaleSwitcher />
        </div>
        {/* Below the account: above it, the link would push the end of the
            account's list off a 640 px screen. */}
        <ReportProblemLink onClick={onClose} className={MENU_LINK_CLASS}>
          {problemReport("title")}
        </ReportProblemLink>
      </nav>
    </div>
  );
}
