/**
 * Where the onboarding dialog opens: the provider every `[locale]` page is
 * wrapped in, with the real hook, the real dialog and the real catalogs.
 *
 * Sociable: only the page's address (`next/navigation`) is replaced, because
 * Next's app router does not run in jsdom. A guest's progress lives in the
 * browser's `localStorage`, which jsdom provides.
 *
 * Expected behaviour: I-39 functional requirement 1.1
 * (docs/product/specs/i39-first-run-activation-and-measurement.md).
 */
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { ToastContainer } from "@/components/ui/Toast";
import { useToastStore } from "@/hooks/useToast";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { logger } from "@/lib/logger";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { OnboardingProvider, useOnboardingContext } from "./OnboardingProvider";
import { OnboardingWizard } from "./OnboardingWizard";
import { onboardingWizardCode } from "./OnboardingWizardSlot";

const { currentPage } = vi.hoisted(() => ({
  currentPage: { pathname: "/" },
}));

vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  usePathname: () => currentPage.pathname,
}));

/** The dialog's accessible name: the title of its first step. */
const ONBOARDING_DIALOG = { name: "Welcome to MagicAIBuilder" };

/**
 * Any page, wrapped in the provider as `[locale]/providers.tsx` wraps it. A new
 * element on every call: React skips re-rendering an element it already has,
 * and a navigation re-renders the provider.
 */
function aPage() {
  return (
    <OnboardingProvider>
      <p>Page content</p>
    </OnboardingProvider>
  );
}

/** A visitor who never finished nor skipped the onboarding, on `pathname`. */
function renderFirstVisitOn(pathname: string) {
  currentPage.pathname = pathname;
  return renderWithProviders(aPage(), { session: null });
}

/** The user menu's "Replay tutorial" entry, reduced to the call it makes. */
function ReplayTutorialButton() {
  const { resetOnboarding } = useOnboardingContext();
  return (
    <button type="button" onClick={() => void resetOnboarding()}>
      Replay tutorial
    </button>
  );
}

/** The session of a player who finished the onboarding long ago. */
const SIGNED_IN_PLAYER = {
  user: { id: "player-1", name: "Kael" },
  expires: "2099-01-01T00:00:00.000Z",
};

/** A signed-in player who finished the onboarding long ago, on `pathname`. */
function renderSignedInPlayerOn(pathname: string) {
  currentPage.pathname = pathname;
  return renderWithProviders(
    <OnboardingProvider>
      <ReplayTutorialButton />
    </OnboardingProvider>,
    { session: SIGNED_IN_PLAYER }
  );
}

// The dialog's code loads on demand (I-71 slice 7). Loaded here once, so that
// each test below sees the dialog as soon as it is wanted.
beforeAll(() => onboardingWizardCode.load());

describe("OnboardingProvider", () => {
  let resetRequests = 0;
  setupMsw(
    http.delete("/api/user/onboarding", () => {
      resetRequests += 1;
      return HttpResponse.json({ onboardingDone: false });
    })
  );

  beforeEach(() => {
    resetRequests = 0;
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("does not open the onboarding dialog for a first-time visitor on the landing page", () => {
    renderFirstVisitOn("/");

    expect(screen.getByText("Page content")).toBeInTheDocument();
    expect(
      screen.queryByRole("dialog", ONBOARDING_DIALOG)
    ).not.toBeInTheDocument();
  });

  it("still opens the onboarding dialog for a first-time visitor in the guest builder", () => {
    renderFirstVisitOn("/builder/guest");

    expect(screen.getByRole("dialog", ONBOARDING_DIALOG)).toBeVisible();
  });

  it("keeps the onboarding for the guest builder when a first-time visitor moves there from the landing page", () => {
    const view = renderFirstVisitOn("/");
    expect(
      screen.queryByRole("dialog", ONBOARDING_DIALOG)
    ).not.toBeInTheDocument();

    currentPage.pathname = "/builder/guest";
    view.rerender(aPage());

    expect(screen.getByRole("dialog", ONBOARDING_DIALOG)).toBeVisible();
  });

  it("opens the onboarding dialog on a public page when a signed-in player asks to replay it", async () => {
    renderSignedInPlayerOn("/deck/deck-1");
    expect(
      screen.queryByRole("dialog", ONBOARDING_DIALOG)
    ).not.toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: "Replay tutorial" })
    );

    expect(
      await screen.findByRole("dialog", ONBOARDING_DIALOG)
    ).toBeVisible();
    expect(resetRequests).toBe(1);
  });
});

/**
 * The dialog's code is a dynamic `import()` the test lands or fails by hand
 * (`controlledImport`); the dialog it lands is the real one (I-71 slice 7).
 */
describe("the onboarding dialog's code, loaded on demand", () => {
  setupMsw(
    http.delete("/api/user/onboarding", () =>
      HttpResponse.json({ onboardingDone: false })
    )
  );

  beforeEach(() => {
    localStorage.clear();
    useToastStore.setState({ toasts: [] });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  /** A first-time visitor in the guest builder, with code that waits for the test. */
  function renderFirstVisitWithPendingCode() {
    const code = controlledImport<typeof OnboardingWizard>();
    currentPage.pathname = "/builder/guest";
    renderWithProviders(
      <>
        <OnboardingProvider
          wizardCode={onDemandPart("OnboardingWizard", code.importCode)}
        >
          <p>Page content</p>
        </OnboardingProvider>
        <ToastContainer />
      </>,
      { session: null }
    );
    return code.calls;
  }

  /** A signed-in player on a public deck, with code that waits for the test. */
  function renderPlayerWithPendingCode() {
    const code = controlledImport<typeof OnboardingWizard>();
    currentPage.pathname = "/deck/deck-1";
    renderWithProviders(
      <>
        <OnboardingProvider
          wizardCode={onDemandPart("OnboardingWizard", code.importCode)}
        >
          <ReplayTutorialButton />
        </OnboardingProvider>
        <ToastContainer />
      </>,
      { session: SIGNED_IN_PLAYER }
    );
    return code.calls;
  }

  it("leaves the page to a first-time visitor until it arrives, then opens the dialog", async () => {
    const calls = renderFirstVisitWithPendingCode();

    expect(screen.getByText("Page content")).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await act(async () => calls[0].resolve(OnboardingWizard));

    expect(screen.getByRole("dialog", ONBOARDING_DIALOG)).toBeVisible();
  });

  // The visitor did not ask for the dialog, so there is nothing to tell them;
  // the next page load offers it again.
  it("says nothing to a first-time visitor when it could not load, and does not count the onboarding as done", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const calls = renderFirstVisitWithPendingCode();

    await act(async () => calls[0].reject(aChunkLoadError()));

    expect(screen.getByText("Page content")).toBeVisible();
    expect(useToastStore.getState().toasts).toEqual([]);
    expect(localStorage.getItem("mab-onboarding-done")).toBeNull();
  });

  it("tells a player who asked for a replay that it could not load, and loads it again on the next press", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const user = userEvent.setup();
    const calls = renderPlayerWithPendingCode();
    const replay = screen.getByRole("button", { name: "Replay tutorial" });

    await user.click(replay);
    await waitFor(() => expect(calls).toHaveLength(1));
    await act(async () => calls[0].reject(aChunkLoadError()));

    expect(
      await screen.findByText(
        "This could not load. Check your connection and try again, or reload the page."
      )
    ).toBeInTheDocument();
    await user.click(replay);
    await waitFor(() => expect(calls).toHaveLength(2));
    await act(async () => calls[1].resolve(OnboardingWizard));

    expect(screen.getByRole("dialog", ONBOARDING_DIALOG)).toBeVisible();
  });
});
