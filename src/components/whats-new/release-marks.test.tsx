/**
 * What the release notes say of the reader's own visits (I-52 slice 7): on the
 * page, and beside its link at the foot of the deck library.
 *
 * Sociable: the real page view, footer, requests and catalogs, over HTTP
 * answers in memory. What the server answers, and that it never goes back, is
 * pinned by `whats-new-seen-handlers.test.ts`.
 */
import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { Session } from "next-auth";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Footer } from "@/components/layout/Footer";
import type { LocalizedRelease } from "@/lib/whats-new/release-note";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { ReleaseNotesView } from "./ReleaseNotesView";

const ROUTE = "/api/user/whats-new-seen";

const RELEASES: readonly LocalizedRelease[] = [
  {
    version: "0.3.0",
    releasedOn: "2026-12-26",
    notes: [{ kind: "new", text: "Third" }],
  },
  {
    version: "0.2.0",
    releasedOn: "2026-12-12",
    notes: [{ kind: "new", text: "Second" }],
  },
  {
    version: "0.1.0",
    releasedOn: "2026-03-20",
    notes: [{ kind: "new", text: "First" }],
  },
];

const ADA: Session = {
  user: { id: "ada", name: "Ada" },
  expires: "2099-01-01T00:00:00.000Z",
};

/** What the server holds as new for the player. */
let newVersions: readonly string[];
/** What was asked of the server, in order. */
let asked: unknown[];

const server = setupMsw(
  http.get(ROUTE, () => {
    asked.push("GET");
    return HttpResponse.json({ newVersions });
  }),
  http.post(ROUTE, async ({ request }) => {
    asked.push(await request.json());
    newVersions = [];
    return new HttpResponse(null, { status: 204 });
  })
);

beforeEach(() => {
  newVersions = ["0.3.0", "0.2.0"];
  asked = [];
});

afterEach(() => {
  vi.useRealTimers();
});

function openPage(session: Session | null, locale: TestLocale = "en") {
  return renderWithProviders(
    <ReleaseNotesView releases={RELEASES} feedHref="/feed" />,
    { session, locale }
  );
}

/** The versions that carry a mark, with its words. */
function marks(): readonly string[] {
  return screen.getAllByRole("region").flatMap((region) => {
    const mark = within(region).queryByText(
      /^(New for you|Nouveau pour vous|Recent|Récent)$/
    );
    return mark === null
      ? []
      : [`${region.getAttribute("id")}: ${mark.textContent}`];
  });
}

describe("the release notes of a signed-in player", () => {
  it.each([
    ["en", "New for you"],
    ["fr", "Nouveau pour vous"],
  ] as const)(
    "say in words which versions are new for them: %s",
    async (locale, words) => {
      openPage(ADA, locale);

      await waitFor(() =>
        expect(marks()).toEqual([`v0.3.0: ${words}`, `v0.2.0: ${words}`])
      );
    }
  );

  it("tell the server the newest version shown, once the marks are there, and keep them", async () => {
    openPage(ADA);

    await waitFor(() => expect(asked).toEqual(["GET", { version: "0.3.0" }]));
    expect(marks()).toHaveLength(2);
  });

  it("have no mark on the next visit", async () => {
    const { unmount, queryClient } = openPage(ADA);
    await waitFor(() => expect(asked).toHaveLength(2));
    unmount();
    // The answer of a visit is dropped just after the page is left.
    await waitFor(() =>
      expect(queryClient.getQueryCache().getAll()).toEqual([])
    );

    renderWithProviders(
      <ReleaseNotesView releases={RELEASES} feedHref="/feed" />,
      { session: ADA, queryClient }
    );

    await waitFor(() => expect(asked).toHaveLength(4));
    expect(marks()).toEqual([]);
  });

  it("ignore a version that this page, open since before, does not have", async () => {
    newVersions = ["0.4.0"];
    openPage(ADA);

    await waitFor(() => expect(asked).toEqual(["GET", { version: "0.3.0" }]));
    expect(marks()).toEqual([]);
  });

  it("read as they do for everybody when the server fails, and nothing counts as seen", async () => {
    server.use(
      http.get(ROUTE, () => {
        asked.push("GET failed");
        return new HttpResponse(null, { status: 500 });
      })
    );
    const { queryClient } = openPage(ADA);

    await waitFor(() => expect(asked).toEqual(["GET failed"]));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(marks()).toEqual([]);
    expect(screen.getAllByRole("region")).toHaveLength(3);
    expect(asked).toEqual(["GET failed"]);
  });
});

describe("the release notes of a guest", () => {
  it.each([
    ["en", "Recent"],
    ["fr", "Récent"],
  ] as const)(
    "call recent what came out in the last 14 days, and ask the server nothing: %s",
    async (locale, words) => {
      vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-27") });
      openPage(null, locale);

      await waitFor(() => expect(marks()).toEqual([`v0.3.0: ${words}`]));
      expect(asked).toEqual([]);
    }
  );
});

describe("the link to the release notes, below the decks", () => {
  it("says that there is something new, in words too, and counts nothing as seen", async () => {
    renderWithProviders(<Footer />, { session: ADA });

    expect(
      await screen.findByRole("link", {
        name: "What’s new (something new for you)",
      })
    ).toHaveAttribute("href", "/whats-new");
    expect(asked).toEqual(["GET"]);
  });

  it("says nothing once the player has been to the page", async () => {
    const { unmount, queryClient } = renderWithProviders(<Footer />, {
      session: ADA,
    });
    await screen.findByRole("link", { name: /something new/ });
    unmount();
    const page = renderWithProviders(
      <ReleaseNotesView releases={RELEASES} feedHref="/feed" />,
      { session: ADA, queryClient }
    );
    await waitFor(() => expect(asked).toHaveLength(3));
    page.unmount();

    renderWithProviders(<Footer />, { session: ADA, queryClient });

    await waitFor(() => expect(asked).toHaveLength(4));
    expect(screen.getByRole("link", { name: "What’s new" })).toBeVisible();
  });

  it("asks nothing for a guest", async () => {
    const { queryClient } = renderWithProviders(<Footer />, { session: null });

    expect(screen.getByRole("link", { name: "What’s new" })).toBeVisible();
    expect(queryClient.isFetching()).toBe(0);
    expect(asked).toEqual([]);
  });
});
