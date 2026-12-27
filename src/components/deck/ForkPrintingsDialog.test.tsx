/**
 * Copying a public deck, for a player with a printing rule and for one without (I-57 slice 8,
 * requirements 3.3 and 3.5, D-46).
 *
 * Sociable, from the button of the public deck page. MSW plays the server, and only Next's own
 * navigation is replaced.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PublicDeckActions } from "@/components/profile/PublicDeckActions";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  usePathname: () => "/deck/source",
  useRouter: () => ({
    bfcacheId: "test",
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    push,
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

let preference: () => Response;
let answers: Response[] = [];
let sent: unknown[] = [];
setupMsw(
  http.get("*/api/user/printing-preference", () => preference()),
  http.post("*/api/decks/source/fork", async ({ request }) => {
    sent.push(await request.json());
    await delay(20);
    return answers.shift();
  })
);

const COPY = { id: "copy-1", cards: [] };
const RULED_COPY = {
  ...COPY,
  printings: {
    bySource: [
      { source: "owned", copies: 2, names: ["Sol Ring", "Island"] },
      { source: "rule", copies: 97, names: ["Arcane Signet"] },
      { source: "source", copies: 1, names: ["Odd Card"] },
    ],
    undecided: [{ name: "Odd Card", why: "none" }],
  },
};

beforeEach(() => {
  push.mockReset();
  sent = [];
  answers = [HttpResponse.json(COPY, { status: 201 })];
  preference = () => HttpResponse.json({ isSaved: true });
});

/** Shows the page and presses its copy button. */
async function pressFork(locale: TestLocale = "en") {
  const user = userEvent.setup();
  renderWithProviders(
    <PublicDeckActions deckId="source" deckName="Original" isSignedIn />,
    { locale }
  );
  await user.click(
    screen.getByRole("button", {
      name: locale === "fr" ? "Dupliquer le deck" : "Fork deck",
    })
  );
  return user;
}
const theDialog = async (name = "Copy this deck") =>
  within(await screen.findByRole("dialog", { name }));

describe("a player without a printing rule", () => {
  it.each([
    ["who saved none", () => HttpResponse.json({ isSaved: false })],
    ["whose rule cannot be read", () => HttpResponse.error()],
  ])("%s gets the copy at once, without a question", async (_, answer) => {
    preference = answer;

    await pressFork();

    await waitFor(() => expect(push).toHaveBeenCalledWith("/builder/copy-1"));
    expect(sent).toEqual([{ printings: "source" }]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("a player with a printing rule", () => {
  it("keeps the deck's printings unless they say otherwise, and the copy opens at once", async () => {
    const user = await pressFork();
    const dialog = await theDialog();
    expect(
      dialog.getByRole("radio", { name: "Keep this deck’s printings" })
    ).toBeChecked();
    expect(
      dialog.getByRole("link", { name: "See my printing rule" })
    ).toHaveAttribute("href", "/settings/printings");

    await user.click(dialog.getByRole("button", { name: "Copy the deck" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/builder/copy-1"));
    expect(sent).toEqual([{ printings: "source" }]);
  });

  it("reads how their rule chose before the copy opens", async () => {
    answers = [HttpResponse.json(RULED_COPY, { status: 201 })];
    const user = await pressFork();
    const dialog = await theDialog();

    await user.click(
      dialog.getByRole("radio", { name: "Use my printing rule" })
    );
    await user.dblClick(dialog.getByRole("button", { name: "Copy the deck" }));

    expect(
      await dialog.findByText("97 cards: chosen by your printing rule.")
    ).toBeVisible();
    expect(sent).toEqual([{ printings: "rule" }]);
    expect(dialog.getByText("2 cards: a printing you own.")).toBeVisible();
    expect(
      dialog.getByText("1 card: the printing of the deck you copied.")
    ).toBeVisible();
    expect(dialog.getByText(/no paper printing.*: Odd Card\./)).toBeVisible();
    expect(push).not.toHaveBeenCalled();
    const open = dialog.getByRole("button", { name: "Open my copy" });
    expect(open).toHaveFocus();

    await user.click(open);
    expect(push).toHaveBeenCalledWith("/builder/copy-1");
  });

  it("opens the copy when the summary is closed", async () => {
    answers = [HttpResponse.json(RULED_COPY, { status: 201 })];
    const user = await pressFork();
    const dialog = await theDialog();
    await user.click(
      dialog.getByRole("radio", { name: "Use my printing rule" })
    );
    await user.click(dialog.getByRole("button", { name: "Copy the deck" }));
    await dialog.findByRole("button", { name: "Open my copy" });

    await user.keyboard("{Escape}");

    expect(push).toHaveBeenCalledWith("/builder/copy-1");
  });

  it.each([
    [424, /Rien n’a été copié.*gardez les éditions de ce deck/],
    [429, /beaucoup de demandes.*rien n’a été copié/],
  ])(
    "is told in French that nothing was copied after a %i, and can go on with the deck's printings",
    async (status, words) => {
      answers = [
        new HttpResponse(null, { status }),
        HttpResponse.json(COPY, { status: 201 }),
      ];
      const user = await pressFork("fr");
      const dialog = await theDialog("Copier ce deck");
      const copy = dialog.getByRole("button", { name: "Copier le deck" });

      await user.click(
        dialog.getByRole("radio", { name: "Suivre ma règle d’édition" })
      );
      await user.click(copy);
      expect(await dialog.findByRole("alert")).toHaveTextContent(words);

      await user.click(
        dialog.getByRole("radio", { name: "Garder les éditions de ce deck" })
      );
      await user.click(copy);

      await waitFor(() =>
        expect(push).toHaveBeenCalledWith("/fr/builder/copy-1")
      );
      expect(sent).toEqual([{ printings: "rule" }, { printings: "source" }]);
    }
  );

  it("reads why a deck that is no longer public is not copied", async () => {
    answers = [new HttpResponse(null, { status: 404 })];
    const user = await pressFork();
    const dialog = await theDialog();

    await user.click(dialog.getByRole("button", { name: "Copy the deck" }));

    expect(await dialog.findByRole("alert")).toHaveTextContent(
      "This deck is not public"
    );
  });

  it("copies nothing when they close the dialog, and is back on the button", async () => {
    const user = await pressFork();
    await theDialog();

    await user.keyboard("{Escape}");

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    expect(screen.getByRole("button", { name: "Fork deck" })).toHaveFocus();
    expect(sent).toEqual([]);
  });
});
