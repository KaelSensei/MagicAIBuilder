/**
 * The report form as a player uses it (I-52 requirements 2.3, 2.4, 3.2, 3.3).
 *
 * Sociable: the real form, texts and scrubbing; MSW stands at the network.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bugReportSchema } from "@/lib/bug-report/bug-report-schema";
import type { BugReport } from "@/lib/bug-report/bug-report";
import { REMOVED } from "@/lib/bug-report/scrub-free-text";
import { AppRouter } from "@/test/app-router";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { BugReportPanel } from "./BugReportPanel";

const ENDPOINT = "*/api/bug-reports";
const EVENT_ID = "0123456789abcdef0123456789abcdef";
const PLAYER = {
  user: { id: "ada", name: "Ada" },
  expires: "2099-01-01T00:00:00.000Z",
};

/** Every body the server received; each passes the server's own schema. */
let received: BugReport[] = [];

const server = setupMsw(
  // The articles beside the form have their own tests: here the help holds none.
  http.get("*/:locale/help/search-index.json", () =>
    HttpResponse.json({ articles: [], terms: [] })
  ),
  http.post(ENDPOINT, async ({ request }) => {
    const report = bugReportSchema.parse(await request.json());
    received.push(report);
    return HttpResponse.json({ reference: report.reference }, { status: 201 });
  })
);

/** Answers the next send with a refusal. */
function refuseOnce(status: number, headers: Record<string, string> = {}) {
  server.use(
    http.post(
      ENDPOINT,
      async ({ request }) => {
        received.push(bugReportSchema.parse(await request.json()));
        return HttpResponse.json({ error: "No" }, { status, headers });
      },
      { once: true }
    )
  );
}

function openForm({
  search = "",
  signedIn = false,
  locale = "en",
  build = "3041ae6",
  addressBar = `/report-problem${search}`,
}: {
  readonly search?: string;
  readonly signedIn?: boolean;
  readonly locale?: TestLocale;
  readonly build?: string;
  /** What the browser shows while the form first renders. */
  readonly addressBar?: string;
} = {}) {
  window.history.replaceState(null, "", addressBar);
  renderWithProviders(
    <AppRouter path="/report-problem" search={search}>
      <BugReportPanel build={build} />
    </AppRouter>,
    { session: signedIn ? PLAYER : null, locale }
  );
}

const description = () =>
  screen.getByRole("textbox", { name: "What went wrong?" });
const sendButton = () =>
  screen.getByRole("button", { name: "Send the report" });

/** The list of what will be sent, name by name. */
function listed(): Readonly<Record<string, string>> {
  const panel = screen.getByRole("region", { name: "What will be sent" });
  const names = within(panel).getAllByRole("term");
  const values = within(panel).getAllByRole("definition");
  return Object.fromEntries(
    names.map((name, index) => [
      name.textContent ?? "",
      values[index]?.textContent ?? "",
    ])
  );
}

/** How many values a report carries, its context's included. */
function valuesOf({ context, ...told }: BugReport): number {
  return [...Object.values(told), ...Object.values(context)].filter(
    (value) => value !== null
  ).length;
}

beforeEach(() => {
  received = [];
});

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

/** Writes a report and sends it. */
async function sendOne(): Promise<void> {
  const user = userEvent.setup();
  await user.type(description(), "The curve is empty");
  await user.click(sendButton());
  await screen.findByRole("heading", { name: "Report received" });
}

describe("after the report is received", () => {
  it("leads a signed-in player to their reports", async () => {
    openForm({ signedIn: true });

    await sendOne();

    expect(
      screen.getByRole("link", { name: "See my reports" })
    ).toHaveAttribute("href", "/settings/my-reports");
  });

  it("offers a guest no list: the report is anonymous", async () => {
    openForm();

    await sendOne();

    expect(screen.queryByRole("link", { name: "See my reports" })).toBeNull();
  });
});

describe("the report form", () => {
  it("sends a visitor's report and shows its reference", async () => {
    openForm({ search: "?page=%2Fshare%2F%5Btoken%5D" });

    await userEvent.type(description(), "The curve is empty.");
    await userEvent.click(sendButton());

    const title = await screen.findByRole("heading", {
      name: "Report received",
    });
    expect(title).toHaveFocus();
    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({
      kind: "bug",
      description: "The curve is empty.",
      expected: null,
      deckId: null,
      context: { page: "/share/[token]", signedIn: false, build: "3041ae6" },
    });
    expect(
      screen.getByText(`Its reference is ${received[0]?.reference}.`)
    ).toBeVisible();
  });

  it("lists exactly what it sends, value by value", async () => {
    openForm({
      search: `?page=%2Fdeck%2F%5Bid%5D&deck=deck-1&error=2338841203&event=${EVENT_ID}`,
      signedIn: true,
    });
    await userEvent.click(screen.getByRole("radio", { name: /Wrong card/ }));
    await userEvent.type(description(), "I am ana@example.org");
    await userEvent.type(
      screen.getByRole("textbox", { name: /What did you expect/ }),
      "A price"
    );
    await userEvent.click(screen.getByRole("checkbox"));

    const list = listed();
    await userEvent.click(sendButton());
    await screen.findByRole("heading", { name: "Report received" });

    const [report] = received;
    if (!report) throw new Error("no report was sent");
    expect(list).toMatchObject({
      About: "Wrong card or rules data",
      "Your text": report.description,
      Expected: "A price",
      Page: "/deck/[id]",
      "Deck number": "deck-1",
      "Error reference": "2338841203",
      "Error record": EVENT_ID,
      Account: "Linked to your account",
      Language: "English",
      "Site version": "3041ae6",
      Reference: report.reference,
    });
    expect(report.description).toBe(`I am ${REMOVED}`);
    expect(Object.keys(list)).toHaveLength(valuesOf(report));
  });

  it("names the deck only once the player ticks the box", async () => {
    openForm({ search: "?page=%2Fdeck%2F%5Bid%5D&deck=deck-1" });

    expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect(listed()).not.toHaveProperty("Deck number");
    await userEvent.type(description(), "It stops.");
    await userEvent.click(sendButton());
    await screen.findByRole("heading", { name: "Report received" });

    expect(received[0]?.deckId).toBeNull();
  });

  it("sends the help article the player came from, and says so first", async () => {
    openForm({ search: "?page=%2Fhelp%2F%5Bslug%5D&article=share-a-deck" });
    expect(listed()).toMatchObject({ "Help article": "share-a-deck" });

    await userEvent.type(description(), "It says too little.");
    await userEvent.click(sendButton());
    await screen.findByRole("heading", { name: "Report received" });

    expect(received[0]?.helpArticle).toBe("share-a-deck");
  });

  it("offers no deck on a page that shows none", () => {
    openForm({ search: "?page=%2Fcollection" });

    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("drops the page and the codes from the address bar", () => {
    openForm({ search: "?page=%2Fcollection&error=2338841203" });

    expect(window.location.search).toBe("");
    expect(listed()).toMatchObject({ "Error reference": "2338841203" });
  });

  it("asks for a few words before it sends anything", async () => {
    openForm();

    await userEvent.click(sendButton());

    expect(description()).toHaveFocus();
    expect(description()).toBeInvalid();
    expect(description()).toHaveAccessibleDescription(
      /Write a few words here first\./
    );
    expect(received).toEqual([]);
  });

  it.each([
    ["the database is down", 500, {}, /Your text is still here: try again in/],
    ["too many came", 429, { "Retry-After": "610" }, /in 11 minutes\./],
    ["the deck is private", 422, {}, /This deck cannot be attached/],
  ])(
    "says so and keeps the text when %s",
    async (_why, status, headers, words) => {
      refuseOnce(status, headers);
      openForm();
      await userEvent.type(description(), "The curve is empty.");

      await userEvent.click(sendButton());

      expect(await screen.findByRole("alert")).toHaveTextContent(words);
      expect(description()).toHaveValue("The curve is empty.");
    }
  );

  it("sends the same report again under the same reference, and a changed one under another", async () => {
    openForm();
    await userEvent.type(description(), "It stops.");
    refuseOnce(500);
    await userEvent.click(sendButton());
    await screen.findByRole("alert");
    refuseOnce(500);
    await userEvent.click(sendButton());
    await waitFor(() => expect(received).toHaveLength(2));
    await screen.findByRole("alert");
    await userEvent.type(description(), " Again.");
    await userEvent.click(sendButton());
    await screen.findByRole("heading", { name: "Report received" });

    const [first, repeated, changed] = received.map((one) => one.reference);
    expect(repeated).toBe(first);
    expect(changed).not.toBe(first);
  });

  it("starts another report empty", async () => {
    openForm();
    await userEvent.type(description(), "It stops.");
    await userEvent.click(sendButton());

    await userEvent.click(
      await screen.findByRole("button", { name: "Report another problem" })
    );

    expect(description()).toHaveValue("");
  });

  it("says in the player's language that the site's version is not known", () => {
    openForm({ locale: "fr", build: "unknown" });

    expect(
      screen.getAllByRole("definition").map(({ textContent }) => textContent)
    ).toContain("Non reconnu");
    expect(screen.queryByText("unknown")).not.toBeInTheDocument();
  });

  it("is in French on the French page", () => {
    openForm({ locale: "fr" });

    expect(
      screen.getByRole("textbox", { name: /Que s’est-il passé/ })
    ).toBeVisible();
    expect(
      screen.getByRole("region", { name: "Ce qui sera envoyé" })
    ).toHaveTextContent("le rapport est anonyme");
  });
});

it("knows the page the player came from by a link, before the browser shows the form's address", () => {
  // Next.js renders the page it goes to first, and changes the address bar after.
  openForm({
    search: "?page=%2Fhelp%2F%5Bslug%5D&article=share-a-deck",
    addressBar: "/help/share-a-deck",
  });

  expect(listed()).toMatchObject({ "Help article": "share-a-deck" });
});
