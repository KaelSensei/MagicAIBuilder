import React from "react";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { renderWithIntl } from "@/test/render-with-intl";
import type { PublicDeck } from "@/lib/deck/public-deck";
import { PublicDeckView } from "./PublicDeckView";

vi.mock(
  import("@/i18n/navigation"),
  () => import("@/test/i18n-navigation-stub")
);
vi.mock(import("@/components/community/DeckRatingPanel"), () => ({
  DeckRatingPanel: () => <></>,
}));
vi.mock(import("@/components/community/DeckCommentPanel"), () => ({
  DeckCommentPanel: () => <></>,
}));
vi.mock(import("@/components/community/SavePublicDeckButton"), () => ({
  SavePublicDeckButton: () => null,
}));
vi.mock(import("./PublicDeckActions"), () => ({
  PublicDeckActions: ({ exportAction }) => <>{exportAction}</>,
}));

const deck: PublicDeck = {
  id: "deck-1",
  name: "Test deck",
  description: null,
  format: "commander",
  targetBracket: 2,
  isAIGenerated: false,
  seekingFeedback: false,
  feedbackQuestion: null,
  forkedFromDeckId: null,
  forkedFromDeckName: null,
  forkedFromUserName: null,
  createdAt: "2026-03-03T09:00:00.000Z",
  updatedAt: "2026-11-19T12:00:00.000Z",
  isOwner: false,
  cards: [
    {
      id: "card-1",
      scryfallId: "scry-sol-ring",
      name: "Sol Ring",
      manaCost: "{1}",
      cmc: 1,
      colorIdentity: [],
      price: null,
      imageUri: "",
      artCropUri: "",
      category: "artifact",
      quantity: 1,
      isCommander: false,
      isPartner: false,
      isGameChanger: false,
      zone: "main",
    },
  ],
  user: null,
};

// The page remembers its reader's view in the browser, which every test here shares.
beforeEach(() => {
  localStorage.clear();
});

describe("PublicDeckView card count", () => {
  it("shows the singular French card count", () => {
    renderWithIntl(<PublicDeckView deck={deck} isSignedIn={false} />, {
      locale: "fr",
    });

    expect(screen.getByText("1 carte")).toBeInTheDocument();
  });

  it("counts card quantities in the French plural", () => {
    const twoCopies: PublicDeck = {
      ...deck,
      cards: deck.cards.map((card) => ({ ...card, quantity: 2 })),
    };
    renderWithIntl(<PublicDeckView deck={twoCopies} isSignedIn={false} />, {
      locale: "fr",
    });

    expect(screen.getByText("2 cartes")).toBeInTheDocument();
  });

  it("counts the main deck and the commander, never the sideboard or the maybeboard", () => {
    const [solRing] = deck.cards;
    const withBoards: PublicDeck = {
      ...deck,
      cards: [
        { ...solRing, id: "commander", isCommander: true },
        { ...solRing, id: "main", quantity: 99 },
        { ...solRing, id: "maybe", quantity: 5, zone: "maybeboard" },
        { ...solRing, id: "side", quantity: 3, zone: "sideboard" },
      ],
    };
    renderWithIntl(<PublicDeckView deck={withBoards} isSignedIn={false} />, {
      locale: "en",
    });

    expect(screen.getByText("100 cards")).toBeInTheDocument();
  });
});

// CR 702.139a: a companion starts the game outside the deck, so no category of
// the list holds it: beside the commander is the one place to read it.
describe("PublicDeckView companion", () => {
  it("shows the companion once, beside the commander", () => {
    const [solRing] = deck.cards;
    renderWithIntl(
      <PublicDeckView
        deck={{
          ...deck,
          cards: [
            {
              ...solRing,
              id: "companion",
              name: "Lurrus of the Dream-Den",
              category: "companion",
              imageUri: "https://cards.example/lurrus.jpg",
            },
            solRing,
            {
              ...solRing,
              id: "commander",
              name: "Tymna the Weaver",
              isCommander: true,
              imageUri: "https://cards.example/tymna.jpg",
            },
          ],
        }}
        isSignedIn={false}
      />
    );

    expect(
      screen
        .getAllByRole("img", { name: /Tymna|Lurrus/ })
        .map((image) => image.getAttribute("alt"))
    ).toEqual(["Tymna the Weaver", "Lurrus of the Dream-Den"]);
  });
});

// I-117 requirement 6.1: 44 px under a finger.
describe("PublicDeckView quiet links", () => {
  it("are at least 44 px high under a finger", () => {
    renderWithIntl(
      <PublicDeckView deck={{ ...deck, isOwner: true }} isSignedIn />
    );

    for (const link of [
      screen.getByRole("link", { name: "Edit" }),
      screen.getByRole("button", { name: "Copy link" }),
    ])
      expect(link).toHaveClass("[@media(pointer:coarse)]:min-h-11");
    // Its label alone is narrower than 44 px.
    expect(screen.getByRole("link", { name: "Edit" })).toHaveClass(
      "[@media(pointer:coarse)]:min-w-11"
    );
  });
});

describe("PublicDeckView images", () => {
  // Decks saved before Scryfall's 2026-10-14 WebP change store its JPEG URLs.
  it("draws cards stored with Scryfall's JPEG from the WebP grid", async () => {
    const stored = (id: string) =>
      `https://cards.scryfall.io/normal/front/${id[0]}/${id[1]}/${id}.jpg?1599707796`;
    const withCommander: PublicDeck = {
      ...deck,
      cards: [
        {
          ...deck.cards[0],
          id: "card-cmd",
          name: "Atraxa",
          isCommander: true,
          imageUri: stored("d0d33d52-3d28-4635-b985-51e126289259"),
        },
        {
          ...deck.cards[0],
          imageUri: stored("fc817e07-c1f3-469f-9cf7-0945dea7400f"),
        },
      ],
    };

    const { container } = renderWithIntl(
      <PublicDeckView deck={withCommander} isSignedIn={false} />,
      { locale: "en" }
    );

    expect(screen.getByRole("img", { name: "Atraxa" })).toHaveAttribute(
      "src",
      "https://cards.scryfall.io/grid/front/d/0/d0d33d52-3d28-4635-b985-51e126289259.webp?1599707796"
    );
    await userEvent.click(screen.getByRole("button", { name: "Card view" }));

    expect(screen.getByRole("img", { name: "Sol Ring" })).toHaveAttribute(
      "src",
      "https://cards.scryfall.io/grid/front/f/c/fc817e07-c1f3-469f-9cf7-0945dea7400f.webp?1599707796"
    );
    expect(container.innerHTML).not.toContain("cards.scryfall.io/normal/");
  });
});

// The bracket pill, the AI badge and the author fallback were English literals.
describe("PublicDeckView header in French", () => {
  it("labels the bracket, the AI badge and an anonymous author", () => {
    renderWithIntl(
      <PublicDeckView
        deck={{ ...deck, isAIGenerated: true }}
        isSignedIn={false}
      />,
      { locale: "fr" }
    );

    expect(screen.getByText("Bracket 2")).toBeInTheDocument();
    expect(screen.getByText("Généré par IA")).toBeInTheDocument();
    expect(screen.getByText("Anonyme")).toBeInTheDocument();
  });
});

// WCAG 2.2 SC 1.3.1 and 4.1.2 (I-04 accessibility bundle 4): the owner writes
// the focused-feedback question in a text box, and a placeholder is no name.
describe("PublicDeckView focused feedback request", () => {
  const ownDeck: PublicDeck = { ...deck, isOwner: true };

  it("names the owner's question field for a screen reader and keeps the prompt as its placeholder", () => {
    renderWithIntl(<PublicDeckView deck={ownDeck} isSignedIn />);

    expect(
      screen.getByRole("textbox", { name: "Your question for other players" })
    ).toHaveAttribute(
      "placeholder",
      "What would you like other players to help with?"
    );
  });

  it("names the owner's question field in French", () => {
    renderWithIntl(<PublicDeckView deck={ownDeck} isSignedIn />, {
      locale: "fr",
    });

    expect(
      screen.getByRole("textbox", { name: "Votre question aux autres joueurs" })
    ).toBeInTheDocument();
  });
});

describe("PublicDeckView offline copy (I-19)", () => {
  const offer = () =>
    screen.queryByRole("button", { name: "Save for offline" });

  it("is offered to the owner", () => {
    renderWithIntl(
      <PublicDeckView deck={{ ...deck, isOwner: true }} isSignedIn />
    );

    expect(offer()).toBeInTheDocument();
  });

  it("is not offered to anyone else", () => {
    renderWithIntl(<PublicDeckView deck={deck} isSignedIn />);

    expect(offer()).toBeNull();
  });
});

describe("PublicDeckView link copy (I-08)", () => {
  it("tells a French visitor to take the address bar when the browser refuses the clipboard", async () => {
    const user = userEvent.setup();
    renderWithIntl(<PublicDeckView deck={deck} isSignedIn={false} />, {
      locale: "fr",
    });
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(
      new DOMException("Write permission denied.", "NotAllowedError")
    );

    await user.click(screen.getByRole("button", { name: "Copier le lien" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Impossible de copier le lien. Copiez-le depuis la barre d’adresse."
    );
  });
});

describe("PublicDeckView export (I-50 requirement 5.2)", () => {
  it("copies the public list, with every client on offer, for a visitor without an account", async () => {
    const user = userEvent.setup();
    renderWithProviders(<PublicDeckView deck={deck} isSignedIn={false} />, {
      session: null,
    });

    await user.click(screen.getByRole("button", { name: "Export" }));
    await act(() => vi.dynamicImportSettled());
    await user.click(
      await screen.findByRole("button", { name: "Copy for Moxfield" })
    );

    expect(await navigator.clipboard.readText()).toBe("// Deck\n1 Sol Ring");
    expect(
      screen.getByRole("button", { name: "Copy for MTGO" })
    ).toBeInTheDocument();
  });

  it("offers the deck's public description for the Cockatrice file", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <PublicDeckView
        deck={{ ...deck, description: "How it plays" }}
        isSignedIn={false}
      />,
      { session: null }
    );

    await user.click(screen.getByRole("button", { name: "Export" }));
    await act(() => vi.dynamicImportSettled());

    expect(
      await screen.findByRole("checkbox", {
        name: "Include the deck description in the Cockatrice file",
      })
    ).not.toBeChecked();
  });
});

// I-92: a visitor sees how current a public list is, from the stored dates only.
describe("PublicDeckView dates", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-21T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows a public deck updated on 2026-11-19 as 'Updated 2 days ago' in a time element dated 2026-11-19", () => {
    renderWithIntl(
      <PublicDeckView
        deck={{ ...deck, updatedAt: "2026-11-19T12:00:00.000Z" }}
        isSignedIn={false}
      />
    );

    const updated = screen.getByText("2 days ago");
    expect(updated.tagName).toBe("TIME");
    expect(updated).toHaveAttribute("datetime", "2026-11-19T12:00:00.000Z");
    expect(updated.parentElement).toHaveTextContent("Updated 2 days ago");
  });
});

// The stored key of Duel Commander is "duel", a word that names no format to a reader.
it.each([
  ["duel", "Duel Commander"],
  // A format this build does not know keeps its stored text rather than another format's name.
  ["canlander", "canlander"],
])("names the format of a %s deck: %s", (format, name) => {
  renderWithIntl(
    <PublicDeckView deck={{ ...deck, format }} isSignedIn={false} />
  );

  expect(screen.getByText(name)).toBeInTheDocument();
});

// Brackets are Commander's (https://magic.wizards.com/en/formats/commander, read 2026-12-23).
describe("PublicDeckView bracket tag", () => {
  it.each([
    ["commander", 1],
    ["modern", 0],
  ])("is shown on a %s deck %i time(s)", (format, times) => {
    renderWithIntl(
      <PublicDeckView deck={{ ...deck, format }} isSignedIn={false} />
    );

    expect(screen.queryAllByText(/^Bracket 2$/)).toHaveLength(times);
  });
});

// The Game Changers list belongs to the brackets, so its mark follows them.
describe("PublicDeckView Game Changer mark", () => {
  it.each([
    ["commander", 1],
    ["modern", 0],
    ["brawl", 0],
    ["oathbreaker", 0],
  ])("is on the card of a %s deck %i time(s)", (format, times) => {
    const cards = deck.cards.map((card) => ({ ...card, isGameChanger: true }));
    renderWithIntl(
      <PublicDeckView deck={{ ...deck, format, cards }} isSignedIn={false} />
    );

    expect(screen.queryAllByText("Game Changer")).toHaveLength(times);
    expect(screen.queryAllByText(/^GC: Game Changer/)).toHaveLength(times);
  });
});

// I-38 requirement 2.1: anyone but its owner can report a public deck.
describe("PublicDeckView report", () => {
  it.each([
    ["offers it to a reader", false, 1],
    ["hides it from the owner", true, 0],
  ])("%s", (_case, isOwner, buttons) => {
    renderWithIntl(<PublicDeckView deck={{ ...deck, isOwner }} isSignedIn />);

    expect(
      screen.queryAllByRole("button", { name: "Report deck" })
    ).toHaveLength(buttons);
  });
});

// I-38 requirement 3.3.
it("tells the owner of a hidden deck, beside its actions", async () => {
  renderWithProviders(
    <PublicDeckView
      deck={{ ...deck, isOwner: true, isHidden: true }}
      isSignedIn
    />
  );

  expect(
    await screen.findByText("A moderator hid this deck. Only you can see it.")
  ).toBeInTheDocument();
});
