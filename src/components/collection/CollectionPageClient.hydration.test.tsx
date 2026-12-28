/**
 * The collection page before its code runs, on a slow connection.
 *
 * The server knows nothing of the collection. It used to send the page of an
 * empty one, with Add Card and the import ready to press; until the hydration
 * no handler answered them, and a press was lost (caught once by
 * `e2e/collection.authed.spec.ts`).
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { SessionProvider } from "next-auth/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useCollectionStore } from "@/lib/collection/store";
import {
  hydrateWithIntl,
  renderToStringWithIntl,
} from "@/test/hydrate-with-intl";
import { setupMsw } from "@/test/msw";
import { noPanelDismissed } from "@/test/no-panel-dismissed";
import { aTestQueryClient } from "@/test/render";
import { CollectionPageClient } from "./CollectionPageClient";

vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  usePathname: () => "/en/collection",
}));

setupMsw(
  noPanelDismissed,
  http.get("/api/collection", () => HttpResponse.json([]))
);

function page() {
  return (
    <SessionProvider
      session={{ user: { id: "player" }, expires: "2099-01-01T00:00:00.000Z" }}
    >
      <QueryClientProvider client={aTestQueryClient()}>
        <CollectionPageClient />
      </QueryClientProvider>
    </SessionProvider>
  );
}

beforeEach(() => {
  useCollectionStore.setState(useCollectionStore.getInitialState(), true);
});

describe("the collection page before hydration", () => {
  it("says it is loading and offers nothing to press", () => {
    const sent = document.createElement("div");
    sent.innerHTML = renderToStringWithIntl(page());

    expect(within(sent).queryAllByRole("button")).toEqual([]);
    expect(sent).toHaveTextContent("Loading collection…");
  });

  it("answers the first press on Add Card once it shows", async () => {
    const ui = page();
    const hydrated = await hydrateWithIntl(renderToStringWithIntl(ui), ui);

    fireEvent.click(await screen.findByRole("button", { name: "Add Card" }));

    expect(
      await screen.findByRole("dialog", { name: "Add to Collection" })
    ).toBeInTheDocument();
    expect(hydrated.mismatches).toEqual([]);
    hydrated.unmount();
  });
});
