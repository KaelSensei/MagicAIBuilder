/**
 * Who is offered the start panel, and what a dismissal or a replay changes:
 * the provider every `[locale]` page is wrapped in, with the real hook, the
 * real sign-in bootstrap and the real catalogs.
 *
 * Sociable: MSW answers the bootstrap and the onboarding route. A guest's
 * dismissal lives in the browser's `localStorage`, which jsdom provides. The
 * panel itself sits in the builder, whose own tests open it
 * (`app/[locale]/builder/[deckId]/page.start-panel.test.tsx`).
 *
 * Expected behaviour: I-39 functional requirements 1.1, 3.1 and 3.4
 * (docs/product/specs/i39-first-run-activation-and-measurement.md).
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { Session } from "next-auth";
import { SessionProvider } from "next-auth/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { InitProvider } from "@/components/providers/InitProvider";
import { ToastContainer } from "@/components/ui/Toast";
import { useToastStore } from "@/hooks/useToast";
import {
  blockBrowserStorage,
  restoreBrowserStorage,
} from "@/test/browser-storage";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { OnboardingProvider, useOnboardingContext } from "./OnboardingProvider";

const GUEST_FLAG = "mab-onboarding-done";

/** What a page reads of the onboarding, and the two calls it can make. */
function OnboardingProbe() {
  const { startPanelWanted, dismissStartPanel, resetOnboarding } =
    useOnboardingContext();
  return (
    <>
      <output aria-label="start panel">
        {startPanelWanted ? "wanted" : "not wanted"}
      </output>
      <button type="button" onClick={dismissStartPanel}>
        Dismiss
      </button>
      <button type="button" onClick={() => void resetOnboarding()}>
        Replay tutorial
      </button>
    </>
  );
}

/** Ignores the bootstrap's collection: these tests read the onboarding only. */
const ignoreBootstrap = (): void => undefined;

/** The providers of a page, around the probe. */
const page = (
  <InitProvider onInitialized={ignoreBootstrap}>
    <OnboardingProvider>
      <OnboardingProbe />
    </OnboardingProvider>
    <ToastContainer />
  </InitProvider>
);

function renderAs(session: Session | null, locale: TestLocale = "en") {
  return renderWithProviders(page, { session, locale });
}

/** As on the site: the page is there before `/api/auth/session` says who the visitor is. */
function renderBeforeTheSession() {
  return renderWithProviders(<SessionProvider>{page}</SessionProvider>);
}

const PLAYER: Session = {
  user: { id: "player-1", name: "Kael" },
  expires: "2099-01-01T00:00:00.000Z",
};

function startPanel(): HTMLElement {
  return screen.getByRole("status", { name: "start panel" });
}

/** The account the server holds, and the writes its onboarding route received. */
let account = { onboardingDone: false };
let writes: string[] = [];
let bootstraps = 0;

const server = setupMsw(
  http.get("/api/user/init", () => {
    bootstraps += 1;
    return HttpResponse.json({ ...account, collection: [] });
  }),
  http.post("/api/user/onboarding", () => {
    writes.push("done");
    account = { onboardingDone: true };
    return HttpResponse.json(account);
  }),
  http.delete("/api/user/onboarding", () => {
    writes.push("reset");
    account = { onboardingDone: false };
    return HttpResponse.json(account);
  }),
  http.get("/api/auth/session", () => HttpResponse.json(PLAYER))
);

beforeEach(() => {
  account = { onboardingDone: false };
  writes = [];
  bootstraps = 0;
  localStorage.clear();
  useToastStore.setState({ toasts: [] });
});

afterEach(() => {
  restoreBrowserStorage();
  localStorage.clear();
});

describe("a guest", () => {
  it("is offered the start panel on a first visit, and no dialog opens", () => {
    renderAs(null);

    expect(startPanel()).toHaveTextContent(/^wanted$/);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("is not offered it again once dismissed, on this visit and the next", async () => {
    const user = userEvent.setup();
    const visit = renderAs(null);

    await user.click(screen.getByRole("button", { name: "Dismiss" }));

    expect(startPanel()).toHaveTextContent("not wanted");
    visit.unmount();
    renderAs(null);
    expect(startPanel()).toHaveTextContent("not wanted");
  });

  it("can still dismiss it when the browser blocks its storage", async () => {
    blockBrowserStorage();
    const user = userEvent.setup();
    renderAs(null);
    expect(startPanel()).toHaveTextContent(/^wanted$/);

    await user.click(screen.getByRole("button", { name: "Dismiss" }));

    expect(startPanel()).toHaveTextContent("not wanted");
  });
});

describe("a signed-in player", () => {
  it("is offered the start panel while the account never dismissed it", async () => {
    renderAs(PLAYER);

    // Not offered before the account has answered: it would show and then go.
    expect(startPanel()).toHaveTextContent("not wanted");
    await waitFor(() => expect(startPanel()).toHaveTextContent(/^wanted$/));
    expect(writes).toEqual([]);
  });

  it("is not offered it once the account dismissed it", async () => {
    account = { onboardingDone: true };
    renderAs(PLAYER);

    await waitFor(() => expect(bootstraps).toBe(1));

    expect(startPanel()).toHaveTextContent("not wanted");
  });

  it("saves the dismissal on the account", async () => {
    const user = userEvent.setup();
    renderAs(PLAYER);
    await waitFor(() => expect(startPanel()).toHaveTextContent(/^wanted$/));

    await user.click(screen.getByRole("button", { name: "Dismiss" }));

    expect(startPanel()).toHaveTextContent("not wanted");
    await waitFor(() => expect(writes).toEqual(["done"]));
    expect(localStorage.getItem(GUEST_FLAG)).toBeNull();
  });

  it("saves the dismissal on the account when the page came before the session", async () => {
    const user = userEvent.setup();
    renderBeforeTheSession();
    await waitFor(() => expect(startPanel()).toHaveTextContent(/^wanted$/));

    await user.click(screen.getByRole("button", { name: "Dismiss" }));

    await waitFor(() => expect(writes).toEqual(["done"]));
    expect(localStorage.getItem(GUEST_FLAG)).toBeNull();
  });
});

describe("a guest's dismissal, at sign-up (3.4)", () => {
  it("carries to the account, once, and the panel stays away", async () => {
    localStorage.setItem(GUEST_FLAG, "true");
    renderAs(PLAYER);

    await waitFor(() => expect(writes).toEqual(["done"]));

    expect(startPanel()).toHaveTextContent("not wanted");
    // Moved, not copied: another account signing in here starts afresh.
    await waitFor(() => expect(localStorage.getItem(GUEST_FLAG)).toBeNull());
  });

  it.each([
    {
      failure: "the server fails",
      answer: () => HttpResponse.json({ error: "Failed" }, { status: 500 }),
    },
    { failure: "the network drops", answer: () => HttpResponse.error() },
  ])(
    "is kept in the browser when $failure, so the next page load tries again",
    async ({ answer }) => {
      let refusals = 0;
      server.use(
        http.post("/api/user/onboarding", () => {
          refusals += 1;
          return answer();
        })
      );
      localStorage.setItem(GUEST_FLAG, "true");
      renderAs(PLAYER);

      await waitFor(() => expect(refusals).toBe(1));

      expect(startPanel()).toHaveTextContent("not wanted");
      expect(localStorage.getItem(GUEST_FLAG)).toBe("true");
    }
  );
});

describe("Replay tutorial", () => {
  it("resets the account when the page came before the session", async () => {
    account = { onboardingDone: true };
    const user = userEvent.setup();
    renderBeforeTheSession();
    await waitFor(() => expect(bootstraps).toBe(1));

    await user.click(screen.getByRole("button", { name: "Replay tutorial" }));

    await waitFor(() => expect(writes).toEqual(["reset"]));
  });

  it("offers the panel again without a dialog, and says where it is", async () => {
    account = { onboardingDone: true };
    const user = userEvent.setup();
    renderAs(PLAYER);
    await waitFor(() => expect(bootstraps).toBe(1));

    await user.click(screen.getByRole("button", { name: "Replay tutorial" }));

    expect(startPanel()).toHaveTextContent(/^wanted$/);
    expect(
      await screen.findByText(
        "The start panel is back. It shows in the builder on a deck with no cards."
      )
    ).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(writes).toEqual(["reset"]));
  });

  it("says so in French", async () => {
    account = { onboardingDone: true };
    const user = userEvent.setup();
    renderAs(PLAYER, "fr");
    await waitFor(() => expect(bootstraps).toBe(1));

    await user.click(screen.getByRole("button", { name: "Replay tutorial" }));

    expect(
      await screen.findByText(
        "Le panneau de départ est de retour. Il s’affiche dans l’éditeur, sur un deck sans carte."
      )
    ).toBeInTheDocument();
  });

  // A flag a guest left in this browser would otherwise dismiss the panel
  // again on the next page load.
  it("forgets a dismissal left in this browser", async () => {
    account = { onboardingDone: true };
    localStorage.setItem(GUEST_FLAG, "true");
    const user = userEvent.setup();
    const visit = renderAs(PLAYER);
    await waitFor(() => expect(bootstraps).toBe(1));

    await user.click(screen.getByRole("button", { name: "Replay tutorial" }));
    await waitFor(() => expect(writes).toEqual(["reset"]));
    visit.unmount();
    renderAs(PLAYER);

    await waitFor(() => expect(startPanel()).toHaveTextContent(/^wanted$/));
    expect(writes).toEqual(["reset"]);
  });
});
