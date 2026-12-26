/**
 * The App Router's context for a component test that keeps the real next-intl
 * navigation: its links and router carry the locale prefix, and nothing
 * navigates.
 *
 * @module test/app-router
 */
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import type { ReactElement, ReactNode } from "react";
import { vi } from "vitest";

/**
 * @param props.push - receives each address the component asks to go to
 */
export function AppRouter({
  push = vi.fn(),
  children,
}: {
  readonly push?: (href: string) => void;
  readonly children: ReactNode;
}): ReactElement {
  const router = {
    bfcacheId: "test",
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    push,
    replace: vi.fn(),
    prefetch: vi.fn(),
  };
  return (
    <AppRouterContext.Provider value={router}>
      {children}
    </AppRouterContext.Provider>
  );
}
