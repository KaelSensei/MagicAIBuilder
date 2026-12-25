import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  COMMANDER_ANNOUNCEMENTS,
  currentCommanderRules,
} from "@/modules/format-rules";
import { renderWithProviders } from "@/test/render";
import { CommanderListCheck } from "./CommanderListCheck";

function check(list: string) {
  renderWithProviders(
    <CommanderListCheck
      rules={currentCommanderRules()}
      announcements={COMMANDER_ANNOUNCEMENTS}
    />
  );
  fireEvent.change(screen.getByLabelText("Is your deck affected?"), {
    target: { value: list },
  });
  fireEvent.click(screen.getByRole("button", { name: "Check this list" }));
}

describe("CommanderListCheck (I-48 slice 4)", () => {
  it("names the banned cards, the Game Changers and the announcements that touched the list", () => {
    check(
      "Commander\n1 Talrand, Sky Summoner\n\nDeck\n1 Mana Crypt\n1 Farewell\n30 Island"
    );
    const result = screen.getByRole("status");

    expect(result).toHaveTextContent("4 different cards read.");
    expect(result).toHaveTextContent("Banned: Mana Crypt");
    expect(result).toHaveTextContent("Game Changers (1): Farewell");
    expect(result).toHaveTextContent(
      "February 9, 2026. New Game Changers (1): Farewell"
    );
  });

  it("keeps card names that hold a comma apart", () => {
    check("1 Emrakul, the Aeons Torn\n1 Golos, Tireless Pilgrim");

    expect(screen.getByRole("status")).toHaveTextContent(
      "Banned: Emrakul, the Aeons Torn · Golos, Tireless Pilgrim"
    );
  });

  it("says when no announcement touched the list", () => {
    check("1 Sol Ring");

    expect(screen.getByRole("status")).toHaveTextContent(
      "No card of this list is banned by name or a Game Changer, and no announcement since February 11, 2025 changed one."
    );
  });

  it("leaves the cards under consideration out", () => {
    check("Deck\n1 Sol Ring\n\nConsidering\n1 Mana Crypt");

    expect(screen.getByRole("status")).not.toHaveTextContent("Mana Crypt");
  });

  it("asks for a list when none was pasted", () => {
    check("   ");

    expect(screen.getByRole("status")).toHaveTextContent(
      "Paste a decklist first."
    );
  });

  it("drops the answer as soon as the list changes", () => {
    check("1 Mana Crypt");
    fireEvent.change(screen.getByLabelText("Is your deck affected?"), {
      target: { value: "1 Sol Ring" },
    });

    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("gives its button 44 px on touch (I-117 6.1)", () => {
    check("1 Sol Ring");

    expect(screen.getByRole("button", { name: "Check this list" })).toHaveClass(
      "[@media(pointer:coarse)]:min-h-11"
    );
  });
});
