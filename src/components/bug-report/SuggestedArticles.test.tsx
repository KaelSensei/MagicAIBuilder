/**
 * Help articles beside the problem report (I-64 requirement 7.2): they follow
 * what the player types, and nothing typed leaves the browser for it.
 *
 * Sociable: the real form, texts, articles and matching; MSW stands at the
 * network and records every request.
 */
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SEARCH_INDEX } from "@/content/help/testing/search-index";
import type { SupportedLocale } from "@/i18n/routing";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import type { HelpSearchIndex } from "@/lib/help/search";
import { logger } from "@/lib/logger";
import { AppRouter } from "@/test/app-router";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { BugReportPanel } from "./BugReportPanel";
import { SuggestedArticles } from "./SuggestedArticles";

/** Every request the page sent: its address and its body. */
let sent: string[] = [];

setupMsw(
  http.get("*/:locale/help/search-index.json", ({ request, params }) => {
    sent.push(new URL(request.url).pathname);
    return HttpResponse.json(
      SEARCH_INDEX[params.locale === "fr" ? "fr" : "en"]
    );
  }),
  http.post("*/api/bug-reports", async ({ request }) => {
    sent.push(await request.text());
    return HttpResponse.json({ reference: "K7QF2-9XMPT" }, { status: 201 });
  })
);

beforeEach(() => {
  sent = [];
});

afterEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

function openForm(locale: SupportedLocale = "en"): void {
  renderWithProviders(
    <AppRouter path="/report-problem">
      <BugReportPanel build="3041ae6" />
    </AppRouter>,
    { session: null, locale }
  );
}

const description = () => screen.getAllByRole("textbox")[0];
const articles = (name = "These articles may help") =>
  screen.queryByRole("region", { name });

describe("the articles beside the report form", () => {
  it("wait for the player's first words, then follow them", async () => {
    const user = userEvent.setup();
    openForm();
    expect(articles()).toBeNull();
    expect(sent).toEqual([]);

    await user.type(description(), "I import my deck from Moxfield");

    const region = await screen.findByRole("region", {
      name: "These articles may help",
    });
    const [first, ...others] = within(region).getAllByRole("link");
    expect(first).toHaveAccessibleName(/^Import a deck/);
    // The text being written stays in its own tab.
    expect(first).toHaveAttribute("target", "_blank");
    expect(first).toHaveAttribute("href", "/help/import-a-deck");
    expect(others.length).toBeLessThanOrEqual(2);

    await user.clear(description());
    await waitFor(() => expect(articles()).toBeNull());
  });

  it("say how many there are to a screen reader, in a region it already knows", async () => {
    openForm();
    const said = () =>
      [...document.querySelectorAll("[aria-live=polite]")].map(
        ({ textContent }) => textContent
      );
    expect(said()).toEqual([""]);

    await userEvent.type(description(), "password");

    await waitFor(() => expect(said()).toEqual(["1 help article may answer"]));
  });

  it("are in French on the French page", async () => {
    openForm("fr");

    await userEvent.type(description(), "mot de passe");

    const region = await screen.findByRole("region", {
      name: "Ces articles peuvent vous aider",
    });
    expect(
      within(region).getByRole("link", { name: /^Votre compte/ })
    ).toHaveAttribute("href", "/fr/help/your-account");
  });

  it("cost no press: one still sends the report, and only it carries the words", async () => {
    openForm();
    await userEvent.type(description(), "My password is refused");
    await screen.findByRole("region", { name: "These articles may help" });

    await userEvent.click(
      screen.getByRole("button", { name: "Send the report" })
    );
    await screen.findByRole("heading", { name: "Report received" });

    expect(sent.filter((one) => /password/i.test(one))).toHaveLength(1);
    expect(sent.at(-1)).toContain('"description":"My password is refused"');
  });
});

describe("the articles, while their index is not there", () => {
  function renderWaiting() {
    const { importCode, calls } = controlledImport<HelpSearchIndex>();
    renderWithProviders(
      <SuggestedArticles
        description="password"
        index={onDemandPart("HelpIndex", importCode)}
      />,
      { session: null }
    );
    return calls;
  }

  it("show nothing, then come with it", async () => {
    const calls = renderWaiting();
    expect(articles()).toBeNull();

    await act(async () => calls[0].resolve(SEARCH_INDEX.en));

    expect(articles()).toBeVisible();
  });

  it("stay away when it fails: the player came to write", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const calls = renderWaiting();

    await act(async () => calls[0].reject(aChunkLoadError()));

    expect(articles()).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
