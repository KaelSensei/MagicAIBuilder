/**
 * Renders a part of quick add as the builder page mounts it: inside the app's
 * providers, a session and Next's app router.
 *
 * Test support of the card search components. The router is Next's own context
 * with spies, so `@/i18n/navigation` stays the real module and a test reads
 * the localized path the player is sent to.
 *
 * @module search/testing/render-in-builder
 */
import type { ReactElement } from "react";
import type { Session } from "next-auth";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { vi } from "vitest";
import { renderWithProviders, type TestLocale } from "@/test/render";

/** A signed-in player. */
export const SIGNED_IN: Session = {
  user: { id: "player-1", name: "Player", email: "player@example.com" },
  expires: "2099-01-01T00:00:00.000Z",
};

/**
 * Mounts `ui` the way the builder does.
 *
 * @param ui - the element under test
 * @param options - the locale, English unless given, and the session, a guest
 *   unless given
 * @returns the spy that receives each path the player is sent to
 */
export function renderInBuilder(
  ui: ReactElement,
  options: {
    readonly locale?: TestLocale;
    readonly session?: Session | null;
  } = {}
) {
  const push = vi.fn();
  const router = {
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    push,
    replace: vi.fn(),
    prefetch: vi.fn(),
  };
  renderWithProviders(
    <AppRouterContext.Provider value={router}>{ui}</AppRouterContext.Provider>,
    { locale: options.locale, session: options.session ?? null }
  );
  return push;
}
