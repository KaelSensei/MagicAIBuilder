import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render-with-intl";
import type { DeckCard } from "@/lib/deck/types";
import { CardListItem } from "./CardListItem";

vi.mock(import("./CardTooltip"), () => ({
  CardTooltip: ({ children }: { readonly children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

const solRing: DeckCard = {
  id: "sol-ring",
  name: "Sol Ring",
  manaCost: "{1}",
  cmc: 1,
  typeLine: "Artifact",
  oracleText: "{T}: Add {C}{C}.",
  colorIdentity: [],
  isGameChanger: false,
  isBanned: false,
  price: 1.5,
  imageUri: "",
  artCropUri: "",
  category: "ramp",
  quantity: 1,
  zone: "main",
};

describe("CardListItem role explanation", () => {
  it("reveals the card's locally assigned deck role", async () => {
    renderWithIntl(<CardListItem card={solRing} />);

    fireEvent.click(
      screen.getByRole("button", { name: "Why Sol Ring is in the deck" })
    );

    expect(await screen.findByRole("note")).toHaveTextContent(
      "Its assigned role in this deck is Ramp."
    );
  });

  // I-04 accessibility (AC-04-07, AC-04-08; WCAG 2.2 SC 2.4.6): every row's
  // button was named "Why this card is in the deck", so a screen reader
  // listing the deck's buttons read the same name once per card, with no way
  // to tell which card each one explains. The row's other buttons name their
  // card ("Copies of Sol Ring").
  it("names its explanation button after the row's card", () => {
    renderWithIntl(<CardListItem card={solRing} />);

    expect(
      screen.getByRole("button", { name: "Why Sol Ring is in the deck" })
    ).toBeInTheDocument();
  });

  it("names its explanation button in the player's language", () => {
    renderWithIntl(<CardListItem card={solRing} />, { locale: "fr" });

    expect(
      screen.getByRole("button", { name: "Pourquoi Sol Ring est dans le deck" })
    ).toBeInTheDocument();
  });

  // I-04 accessibility bundle 5 (WCAG 2.2 SC 2.5.8): the button was 20 px on
  // every screen, beside row buttons of 24 px, and 32 px on a touch screen.
  it("sizes its explanation button as the row's other buttons: 24 px, and 32 px on a touch screen", () => {
    renderWithIntl(<CardListItem card={solRing} />);

    expect(
      screen.getByRole("button", { name: "Why Sol Ring is in the deck" })
    ).toHaveClass(
      "h-6",
      "w-6",
      "[@media(hover:none)]:h-8",
      "[@media(hover:none)]:w-8"
    );
  });

  it("keeps its explanation button visible at rest, without the row's hover reveal", () => {
    renderWithIntl(<CardListItem card={solRing} />);

    expect(
      screen.getByRole("button", { name: "Why Sol Ring is in the deck" })
    ).not.toHaveClass("opacity-0");
  });

  it("labels its Scryfall price as USD for a French player", () => {
    renderWithIntl(<CardListItem card={solRing} />, { locale: "fr" });

    expect(screen.getByText(/1,50\s*USD/)).toBeInTheDocument();
  });

  it("keeps the double-faced card turn-over action visible on keyboard focus", () => {
    renderWithIntl(
      <CardListItem
        card={{
          ...solRing,
          cardFaces: [
            {
              name: "Front Face",
              manaCost: "{1}",
              typeLine: "Artifact",
              oracleText: "",
              imageUri: "",
              artCropUri: "",
            },
            {
              name: "Back Face",
              manaCost: "{2}",
              typeLine: "Artifact",
              oracleText: "",
              imageUri: "",
              artCropUri: "",
            },
          ],
        }}
      />
    );

    expect(screen.getByRole("button", { name: /back face/i })).toHaveClass(
      "focus-visible:opacity-100"
    );
  });
});

describe("closing the explanation of a row (I-64 requirement 4.1)", () => {
  async function openRole() {
    const user = userEvent.setup();
    renderWithIntl(
      <>
        <CardListItem card={solRing} />
        <p>Elsewhere</p>
      </>
    );
    const why = screen.getByRole("button", {
      name: "Why Sol Ring is in the deck",
    });
    await user.click(why);
    await screen.findByRole("note");
    return { user, why };
  }

  it("closes on Escape, with the focus back on its button", async () => {
    const { user, why } = await openRole();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    expect(why).toHaveFocus();
    expect(why).toHaveAttribute("aria-expanded", "false");
  });

  it("closes on a press elsewhere, with the focus back on its button", async () => {
    const { user, why } = await openRole();

    await user.click(screen.getByText("Elsewhere"));

    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    await waitFor(() => expect(why).toHaveFocus());
  });
});
