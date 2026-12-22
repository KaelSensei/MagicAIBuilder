/**
 * The link past the header, first on every page of the app (I-24 bundle 6,
 * WCAG 2.4.1, technique G1,
 * https://www.w3.org/WAI/WCAG22/Techniques/general/G1, read 2026-12-22).
 *
 * Shell (`components/layout`), mounted once by the locale layout and rendered
 * on the server, so it works before any script runs.
 *
 * @module layout/SkipLink
 */
import { useTranslations } from "next-intl";

/**
 * A link to the page's `<main id="main-content">`, out of sight until the
 * keyboard reaches it. `SkipLink.test.ts` finds a `<main>` without that id.
 *
 * The `<main>` takes no `tabIndex`: following the link already moves the point
 * Tab goes on from. A focusable `<main>` would also take the focus on any
 * click inside it, and the arrow keys would then stop scrolling the builder's
 * panel the player clicked in.
 */
export function SkipLink() {
  const t = useTranslations("common");
  return (
    <a
      href="#main-content"
      className="fixed top-3 safe-left-3 z-50 rounded-[var(--radius-control)] bg-[var(--accent)] px-4 py-3 text-sm font-medium text-[var(--on-accent)] shadow-[var(--lumen-shadow-md)] not-focus:sr-only"
    >
      {t("nav.skipToContent")}
    </a>
  );
}
