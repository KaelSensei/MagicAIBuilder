/**
 * The App Router's context for a component test that keeps the real next-intl
 * navigation: its links and router carry the locale prefix, and nothing
 * navigates.
 *
 * @module test/app-router
 */
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import type { ReactElement, ReactNode } from "react";
import { vi } from "vitest";

/**
 * @param props.push - receives each address the component asks to go to
 * @param props.refresh - called when the component asks for the page again
 * @param props.path - the page's address with its locale, for a component that
 *   reads it; the home page by default, as in `render.tsx`
 */
export function AppRouter({
  push = vi.fn(),
  refresh = vi.fn(),
  path = "/",
  children,
}: {
  readonly push?: (href: string) => void;
  readonly refresh?: () => void;
  readonly path?: string;
  readonly children: ReactNode;
}): ReactElement {
  const router = {
    bfcacheId: "test",
    back: vi.fn(),
    forward: vi.fn(),
    refresh,
    push,
    replace: vi.fn(),
    prefetch: vi.fn(),
  };
  return (
    <AppRouterContext.Provider value={router}>
      <PathnameContext.Provider value={path}>
        {children}
      </PathnameContext.Provider>
    </AppRouterContext.Provider>
  );
}
