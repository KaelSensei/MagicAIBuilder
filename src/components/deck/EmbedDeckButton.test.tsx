/**
 * A player takes the code of a public deck from its page and sees what it
 * shows (I-36 requirement 2.1).
 *
 * Sociable: the real dialog, snippet and catalogs. The clipboard is the
 * browser's own function, replaced; jsdom loads no frame.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { EmbedDeckButton } from "./EmbedDeckButton";

const writeText = vi.fn();
/** What `GET /api/decks/[id]` says of the owner's deck. */
let ownDeck = { name: "Superfriends", isPublic: true };
setupMsw(http.get("/api/decks/deck-1", () => HttpResponse.json(ownDeck)));

beforeEach(() => {
  writeText.mockReset();
  writeText.mockResolvedValue(undefined);
});

/** Opens the dialog as a player does, and returns it once its code has arrived. */
async function openDialog(
  {
    locale,
    deckName = "Superfriends",
    isOwner = false,
  }: { locale?: TestLocale; deckName?: string; isOwner?: boolean } = {},
  names = { button: "Embed", dialog: "Embed this deck" }
) {
  const user = userEvent.setup();
  // After `setup`, which puts a clipboard of its own in place.
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
  renderWithProviders(
    <EmbedDeckButton
      deckId="deck-1"
      deckName={deckName}
      isOwner={isOwner}
      className=""
    />,
    { locale }
  );
  await user.click(screen.getByRole("button", { name: names.button }));
  const dialog = await screen.findByRole("dialog", { name: names.dialog });
  return { user, dialog };
}

describe("EmbedDeckButton", () => {
  it("shows the code and a preview of the same address, in the reader's own theme", async () => {
    const { dialog } = await openDialog();

    const code = within(dialog).getByRole("textbox", { name: "Code to paste" });
    expect(code).toHaveValue(
      `<iframe src="${window.location.origin}/embed/deck/deck-1?theme=auto&amp;lang=en" title="Superfriends, a Magic deck on MagicAIBuilder" width="100%" height="480" style="border:0" loading="lazy" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"></iframe>`
    );
    const preview = within(dialog).getByTitle("Preview");
    expect(preview).toHaveAttribute(
      "src",
      "/embed/deck/deck-1?theme=auto&lang=en"
    );
    expect(preview).toHaveAttribute(
      "sandbox",
      "allow-scripts allow-popups allow-popups-to-escape-sandbox"
    );
  });

  it("changes the code and the preview with the theme", async () => {
    const { user, dialog } = await openDialog();
    const themes = within(dialog).getByRole("group", { name: "Theme" });
    expect(
      within(themes).getByRole("button", { name: "Reader’s own" })
    ).toHaveAttribute("aria-pressed", "true");

    await user.click(within(themes).getByRole("button", { name: "Light" }));

    const code = within(dialog).getByRole<HTMLTextAreaElement>("textbox");
    expect(code.value).toContain("?theme=light&amp;lang=en");
    expect(within(dialog).getByTitle("Preview")).toHaveAttribute(
      "src",
      "/embed/deck/deck-1?theme=light&lang=en"
    );
  });

  it("copies the code shown and says so aloud", async () => {
    const { user, dialog } = await openDialog();
    const status = within(dialog).getByRole("status");
    expect(status).toBeEmptyDOMElement();

    await user.click(within(dialog).getByRole("button", { name: "Dark" }));
    await user.click(
      within(dialog).getByRole("button", { name: "Copy the code" })
    );

    await waitFor(() => expect(status).toHaveTextContent("Code copied"));
    const code = within(dialog).getByRole<HTMLTextAreaElement>("textbox");
    expect(code.value).toContain("theme=dark");
    expect(writeText).toHaveBeenCalledExactlyOnceWith(code.value);
  });

  it("says when the browser refuses the clipboard, and leaves the code to select", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    const { user, dialog } = await openDialog();

    await user.click(
      within(dialog).getByRole("button", { name: "Copy the code" })
    );

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Could not copy. Select the text and copy it yourself."
    );
    expect(within(dialog).getByRole("status")).toBeEmptyDOMElement();
  });

  it("speaks French, and gives code whose list is in French", async () => {
    const { dialog } = await openDialog(
      { locale: "fr", deckName: `L'Ur-Dragon "v2"` },
      { button: "Intégrer", dialog: "Intégrer ce deck" }
    );

    const code = within(dialog).getByRole<HTMLTextAreaElement>("textbox", {
      name: "Code à coller",
    });
    expect(code.value).toContain("&amp;lang=fr");
    expect(code.value).toContain(
      'title="L&#39;Ur-Dragon &quot;v2&quot;, un deck Magic sur MagicAIBuilder"'
    );
  });

  it("tells the owner of a private deck, whose page only they can open, to make it public first", async () => {
    ownDeck = { name: "Superfriends", isPublic: false };
    const { dialog } = await openDialog({ isOwner: true });

    expect(
      await within(dialog).findByText(/This deck is private/)
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("gives the owner of a public deck its code", async () => {
    ownDeck = { name: "Superfriends", isPublic: true };
    const { dialog } = await openDialog({ isOwner: true });

    expect(
      await within(dialog).findByRole("textbox", { name: "Code to paste" })
    ).toBeInTheDocument();
  });

  it("closes on Escape and gives the focus back to its button", async () => {
    const { user } = await openDialog();

    await user.keyboard("{Escape}");

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    expect(screen.getByRole("button", { name: "Embed" })).toHaveFocus();
  });
});
