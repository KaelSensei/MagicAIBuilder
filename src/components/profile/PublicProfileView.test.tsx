import { describe, expect, it, vi } from "vitest";
import React from "react";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithIntl } from "@/test/render-with-intl";

vi.mock(
  import("@/i18n/navigation"),
  () => import("@/test/i18n-navigation-stub")
);

import { PublicProfileView } from "./PublicProfileView";

function makeProfile() {
  return {
    id: "user-1",
    name: "Totoro",
    username: "totoro",
    image: null,
    createdAt: "2026-08-23T12:00:00Z",
    decks: [],
    followerCount: 0,
    followingCount: 0,
    isFollowing: false,
    isHidden: false,
    badges: [],
  };
}

describe("PublicProfileView — member-since date", () => {
  it("renders the month in English under the en locale", () => {
    renderWithIntl(
      <PublicProfileView profile={makeProfile()} viewer="visitor" />,
      {
        locale: "en",
      }
    );

    expect(screen.getByText(/August 2026/)).toBeInTheDocument();
  });

  // The date was formatted with a hardcoded toLocaleDateString("en-US"), so a
  // French visitor read "August 2026" on an otherwise French page.
  it("renders the month in French under the fr locale", () => {
    renderWithIntl(
      <PublicProfileView profile={makeProfile()} viewer="visitor" />,
      {
        locale: "fr",
      }
    );

    expect(screen.getByText(/août 2026/)).toBeInTheDocument();
  });
});

describe("PublicProfileView avatar", () => {
  it("shows an accessible neutral fallback when the avatar image fails", () => {
    renderWithIntl(
      <PublicProfileView
        profile={{
          ...makeProfile(),
          image: "https://example.test/broken-avatar.png",
        }}
        viewer="visitor"
      />,
      { locale: "en" }
    );

    const avatar = screen.getByRole("img", { name: "Totoro" });
    fireEvent.error(avatar);

    // The fallback is a bundled silhouette, not a retry of the broken URL.
    expect(screen.getByRole("img", { name: "Totoro" })).toHaveAttribute(
      "src",
      "/images/avatar-placeholder.svg"
    );
  });
});

describe("PublicProfileView deck art", () => {
  // Scryfall retires the art_crop JPEG on 2027-01-01; decks saved before then
  // still store it.
  it("shows a stored JPEG art crop from Scryfall's WebP art", () => {
    const deck = {
      id: "deck-1",
      name: "Superfriends",
      description: null,
      format: "commander",
      targetBracket: 3,
      commanderId: null,
      isAIGenerated: false,
      createdAt: "2026-08-23T12:00:00Z",
      updatedAt: "2026-08-23T12:00:00Z",
      cards: [
        {
          name: "Atraxa",
          imageUri: "",
          artCropUri:
            "https://cards.scryfall.io/art_crop/front/d/0/d0d33d52-3d28-4635-b985-51e126289259.jpg?1599707796",
        },
      ],
    };

    renderWithIntl(
      <PublicProfileView
        profile={{ ...makeProfile(), decks: [deck] }}
        viewer="visitor"
      />,
      { locale: "en" }
    );

    expect(screen.getByRole("img", { name: "Atraxa" })).toHaveAttribute(
      "src",
      "https://cards.scryfall.io/art/front/d/0/d0d33d52-3d28-4635-b985-51e126289259.webp?1599707796"
    );
  });
});

describe("PublicProfileView deck art, as the page opens", () => {
  it("loads the first row's art at once, the two decks a phone shows first, and the others as the visitor reaches them", () => {
    const decks = Array.from({ length: 6 }, (_, index) => ({
      id: `deck-${index}`,
      name: `Deck ${index}`,
      description: null,
      format: "commander",
      targetBracket: 3,
      commanderId: null,
      isAIGenerated: false,
      createdAt: "2026-08-23T12:00:00Z",
      updatedAt: "2026-08-23T12:00:00Z",
      cards: [
        {
          name: "Atraxa",
          imageUri: "",
          artCropUri: `https://cards.scryfall.io/art/front/d/0/${index}.webp`,
        },
      ],
    }));
    renderWithIntl(
      <PublicProfileView
        profile={{ ...makeProfile(), decks }}
        viewer="visitor"
      />
    );

    const art = screen.getAllByRole("img", { name: "Atraxa" });
    expect(
      art.map((image) => [
        image.getAttribute("loading"),
        image.getAttribute("fetchpriority"),
      ])
    ).toEqual([
      ["eager", "high"],
      ["eager", "high"],
      ["eager", null],
      ["eager", null],
      ["lazy", null],
      ["lazy", null],
    ]);
  });
});

// The deck tile badge was the English literal "✦ AI" under every locale.
describe("PublicProfileView AI badge", () => {
  it("marks an AI-generated deck in French", () => {
    const aiDeck = {
      id: "deck-1",
      name: "Robot deck",
      description: null,
      format: "commander",
      targetBracket: 2,
      commanderId: null,
      isAIGenerated: true,
      createdAt: "2026-08-23T12:00:00Z",
      updatedAt: "2026-08-23T12:00:00Z",
      cards: [],
    };
    renderWithIntl(
      <PublicProfileView
        profile={{ ...makeProfile(), decks: [aiDeck] }}
        viewer="visitor"
      />,
      { locale: "fr" }
    );

    expect(screen.getByText("IA")).toBeInTheDocument();
  });
});

// Brackets are Commander's (https://magic.wizards.com/en/formats/commander, read 2026-12-23).
describe("PublicProfileView bracket tag", () => {
  it("stands on the Commander deck only", () => {
    const decks = ["commander", "modern", "duel"].map((format) => ({
      id: format,
      name: `A ${format} deck`,
      description: null,
      format,
      targetBracket: 3,
      commanderId: null,
      isAIGenerated: false,
      createdAt: "2026-08-23T12:00:00Z",
      updatedAt: "2026-08-23T12:00:00Z",
      cards: [],
    }));
    renderWithIntl(
      <PublicProfileView
        profile={{ ...makeProfile(), decks }}
        viewer="visitor"
      />
    );

    expect(screen.getAllByText("B3")).toHaveLength(1);
    expect(
      screen.getByRole("link", { name: /A commander deck/ })
    ).toHaveTextContent("B3");
    expect(screen.getByRole("link", { name: /A duel deck/ })).toHaveTextContent(
      "Duel Commander"
    );
  });
});
