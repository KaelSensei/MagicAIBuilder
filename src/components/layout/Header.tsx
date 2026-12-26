"use client";

/**
 * The app shell's top bar: brand, primary navigation, theme, language, account
 * and the deck actions.
 *
 * Shell (`components/layout`), rendered by every page. It holds no deck logic:
 * "New Deck" and "Import" come from `HeaderDeckActionsSlot`, loaded lazily so
 * public pages do not ship the deck store in their first bundle. The header
 * only owns the UI state those actions share between the desktop bar and the
 * mobile menu, unless the page holds it (`SharedHeaderDeckActions`).
 *
 * The full bar shows from Tailwind's `lg` (1,024 px), with the menu button
 * below it. On one line it needs 1,033 px in English and 1,130 px in French;
 * from 1,024 px it fits with a few labels wrapping (measured 2026-12-04, as on
 * `origin/dev` at that width). The link to the precons joins it from `xl`
 * (1,280 px) only: My Decks and the menu lead there on narrower screens. The
 * way to report a problem is an icon in the full bar (I-52 requirement 2.1);
 * between `lg` and `xl` it takes the room of the wordmark, beside the brand
 * mark that stays (not measured again). With `viewport-fit=cover`, an iPhone in
 * landscape lays the page out 844 px wide with only 750 px between its side
 * insets, so an `md` switch clipped "Sign In" and the language switch there
 * (I-40 slice 2). The menu carries the language switch for every width below.
 *
 * @module layout/Header
 */

import { useCallback, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { Bug, Menu, X } from "lucide-react";
import {
  TOUCH_BRAND_LINK,
  TOUCH_MIN_HEIGHT,
  TOUCH_MIN_WIDTH,
} from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { UserMenu } from "@/components/auth/UserMenu";
import { ReportProblemLink } from "@/components/bug-report/ReportProblemLink";
import { BrandMark } from "@/components/layout/BrandMark";
import {
  IDLE_HEADER_DECK_ACTIONS,
  type SharedHeaderDeckActions,
} from "@/components/layout/header-deck-actions-state";
import { HeaderDeckActionsSlot } from "@/components/layout/HeaderDeckActionsSlot";
import { HeaderMobileMenu } from "@/components/layout/HeaderMobileMenu";
import { LocaleSwitcher } from "@/components/layout/LocaleSwitcher";
import { useMobileMenuDismissal } from "@/components/layout/use-mobile-menu-dismissal";
import {
  ariaCurrentPage,
  CURRENT_PAGE_LINK_CLASS,
  currentNavDestination,
} from "@/components/layout/primary-nav";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

interface HeaderProps {
  /** The deck open in the builder. Import then fills it instead of a new deck. */
  readonly deckId?: string;
  /**
   * The deck actions' state, when the page holds it so its own controls can
   * start the header's actions; left out, the header keeps its own.
   */
  readonly deckActions?: SharedHeaderDeckActions;
}

const NAV_LINK_CLASS = `inline-flex items-center rounded-[var(--lumen-radius-sm)] px-2.5 py-2 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] ${CURRENT_PAGE_LINK_CLASS}`;

/**
 * The primary navigation on wide screens; `HeaderMobileMenu` holds the same
 * links on small ones. The link to the page the player is on carries
 * `aria-current="page"` and the mark of `CURRENT_PAGE_LINK_CLASS`.
 */
function HeaderNav() {
  const t = useTranslations("common");
  const current = currentNavDestination(usePathname());

  return (
    <nav
      aria-label={t("nav.myDecks")}
      className="ml-2 hidden items-center gap-1 lg:flex"
    >
      <Link
        href="/decks"
        aria-current={ariaCurrentPage(current, "decks")}
        className={NAV_LINK_CLASS}
      >
        {t("nav.myDecks")}
      </Link>
      <Link
        href="/collection"
        aria-current={ariaCurrentPage(current, "collection")}
        className={NAV_LINK_CLASS}
      >
        {t("nav.collection")}
      </Link>
      <Link
        href="/precons"
        aria-current={ariaCurrentPage(current, "precons")}
        className={cn(NAV_LINK_CLASS, "hidden xl:inline-flex")}
      >
        {t("nav.precons")}
      </Link>
      <Link
        href="/rules/game-changers"
        aria-current={ariaCurrentPage(current, "rules")}
        className={NAV_LINK_CLASS}
      >
        {t("nav.rules")}
      </Link>
    </nav>
  );
}

/**
 * The top bar of every page.
 *
 * On wide screens the deck actions, the language switch and the account menu
 * sit in the bar; on small screens a toggle opens `HeaderMobileMenu`, which
 * holds the same links and actions.
 *
 * With the cover viewport the bar pads by the top safe-area inset and keeps
 * its 4rem of content below it (I-40 requirement 2.1). It is in the flow, so
 * the body's padding already keeps it clear of the side insets. Its home link
 * is the way back from the deck library and the collection (requirement 2.2),
 * so it is named in the player's language even where the wordmark is hidden.
 */
export function Header({
  deckId,
  deckActions: sharedDeckActions,
}: HeaderProps = {}) {
  const t = useTranslations("common");
  const [menuOpen, setMenuOpen] = useState(false);
  const [ownDeckActions, setOwnDeckActions] = useState(
    IDLE_HEADER_DECK_ACTIONS
  );
  const { state: deckActions, onChange: setDeckActions } =
    sharedDeckActions ?? { state: ownDeckActions, onChange: setOwnDeckActions };

  const handleCloseMenu = useCallback(() => {
    setMenuOpen(false);
  }, []);
  const menuId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  useMobileMenuDismissal({
    open: menuOpen,
    toggleRef,
    menuRef,
    onClose: handleCloseMenu,
  });

  return (
    <header className="relative z-40 flex safe-h-16 shrink-0 items-center gap-3 border-b border-[var(--line)] bg-[var(--background)] safe-pt-0 px-4 md:gap-6 md:px-6">
      <Link
        href="/"
        aria-label={t("nav.home")}
        className={cn(
          "flex items-center gap-2.5 rounded-[var(--lumen-radius-md)] text-[var(--text-primary)]",
          TOUCH_BRAND_LINK
        )}
      >
        <BrandMark className="h-6 w-6" />
        <span className="hidden text-[0.9375rem] font-semibold tracking-tight sm:inline lg:hidden xl:inline">
          {t("appName")}
        </span>
      </Link>

      <HeaderNav />

      <div className="ml-auto flex items-center gap-2">
        <ThemeToggle />
        <div className="hidden items-center gap-2 lg:flex">
          <HeaderDeckActionsSlot
            deckId={deckId}
            layout="desktop"
            uiState={deckActions}
            onUiStateChange={setDeckActions}
          />
          <ReportProblemIcon />
          <LocaleSwitcher />
          <UserMenu />
        </div>
        <button
          ref={toggleRef}
          type="button"
          aria-expanded={menuOpen}
          aria-controls={menuId}
          onClick={() => setMenuOpen((open) => !open)}
          className={cn(
            "inline-flex items-center justify-center rounded-[var(--radius-control)] p-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] lg:hidden",
            TOUCH_MIN_HEIGHT,
            TOUCH_MIN_WIDTH
          )}
          aria-label={t("menu.open")}
        >
          {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      <HeaderMobileMenu
        id={menuId}
        ref={menuRef}
        open={menuOpen}
        deckId={deckId}
        deckActions={deckActions}
        onDeckActionsChange={setDeckActions}
        onClose={handleCloseMenu}
      />
    </header>
  );
}

/** The full bar's way to the report form: an icon, named for assistive tech and on hover. */
function ReportProblemIcon() {
  const name = useTranslations("problemReport")("title");
  return (
    <ReportProblemLink
      aria-label={name}
      title={name}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-[var(--radius-control)] p-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]",
        TOUCH_MIN_HEIGHT,
        TOUCH_MIN_WIDTH
      )}
    >
      <Bug className="h-4 w-4" aria-hidden="true" />
    </ReportProblemLink>
  );
}
