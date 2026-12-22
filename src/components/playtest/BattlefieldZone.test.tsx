import { describe, it, expect, vi } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { renderWithIntl } from "@/test/render-with-intl";
import { BattlefieldZone } from "./BattlefieldZone";
import type { BattlefieldCard } from "@/lib/playtest/engine";

function makePermanent(id: string, name = "Creature", tapped = false): BattlefieldCard {
  return {
    id, name, manaCost: "", cmc: 1, typeLine: "Creature",
    oracleText: "", colorIdentity: [], isGameChanger: false,
    isBanned: false, price: null, imageUri: "", artCropUri: "",
    category: "creature", quantity: 1, zone: "main", scryfallId: id,
    tapped, counters: 0,
  };
}

describe("BattlefieldZone", () => {
  const defaultProps = {
    battlefield: [makePermanent("p1", "Rhystic Study"), makePermanent("p2", "Sol Ring")],
    // Not selecting: `BattlefieldSelection.test.tsx` covers the selection.
    selection: {
      isSelecting: false,
      selectedIds: [],
      start: vi.fn(),
      stop: vi.fn(),
      toggle: vi.fn(),
      selectAll: vi.fn(),
      dispatch: vi.fn(),
    },
    onTap: vi.fn(),
    onAddCounter: vi.fn(),
    onCreateCopy: vi.fn(),
    requiredTokens: [{ name: "Soldier", power: "1/1", colors: ["white"], count: 2, kind: "token" as const }],
    onCreateToken: vi.fn(),
    onRemove: vi.fn(),
  };

  it("renders all permanents on the battlefield", () => {
    renderWithIntl(<BattlefieldZone {...defaultProps} />);
    expect(screen.getByText("Rhystic Study")).toBeDefined();
    expect(screen.getByText("Sol Ring")).toBeDefined();
  });

  it("shows tap button for each permanent", () => {
    renderWithIntl(<BattlefieldZone {...defaultProps} />);
    const tapButtons = screen.getAllByRole("button", { name: /tap/i });
    expect(tapButtons.length).toBeGreaterThanOrEqual(1);
  });

  it("calls onTap with card id when Tap is clicked", () => {
    const onTap = vi.fn();
    renderWithIntl(<BattlefieldZone {...defaultProps} onTap={onTap} />);
    const tapButtons = screen.getAllByRole("button", { name: /tap/i });
    fireEvent.click(tapButtons[0]);
    expect(onTap).toHaveBeenCalledWith("p1");
  });

  it("shows tapped state visually (aria or data attribute)", () => {
    const tapped = [makePermanent("p1", "Tapped Card", true)];
    renderWithIntl(<BattlefieldZone {...defaultProps} battlefield={tapped} />);
    const card = screen.getByTestId("battlefield-card-p1");
    expect(card.getAttribute("data-tapped")).toBe("true");
  });

  it("shows counter value for each permanent", () => {
    const withCounters = [{ ...makePermanent("p1"), counters: 3 }];
    renderWithIntl(<BattlefieldZone {...defaultProps} battlefield={withCounters} />);
    expect(screen.getByText(/3/)).toBeDefined();
  });

  it("calls onAddCounter with +1 when + counter is clicked", () => {
    const onAddCounter = vi.fn();
    renderWithIntl(<BattlefieldZone {...defaultProps} onAddCounter={onAddCounter} />);
    const addBtn = screen.getAllByRole("button", { name: /\+1/i })[0];
    fireEvent.click(addBtn);
    expect(onAddCounter).toHaveBeenCalledWith("p1", 1);
  });

  it("calls onRemove when Remove is clicked", () => {
    const onRemove = vi.fn();
    renderWithIntl(<BattlefieldZone {...defaultProps} onRemove={onRemove} />);
    const removeBtn = screen.getAllByRole("button", { name: /remove/i })[0];
    fireEvent.click(removeBtn);
    expect(onRemove).toHaveBeenCalledWith("p1");
  });

  it("calls onCreateCopy when Copy is clicked", () => {
    const onCreateCopy = vi.fn();
    renderWithIntl(<BattlefieldZone {...defaultProps} onCreateCopy={onCreateCopy} />);
    fireEvent.click(screen.getAllByRole("button", { name: /copy/i })[0]);
    expect(onCreateCopy).toHaveBeenCalledWith("p1");
  });

  // I-04 accessibility (AC-04-07, AC-04-08; WCAG 2.2 SC 2.4.6 and 2.5.3):
  // every permanent's controls were named "Tap", "+1", "-1 counter", "Copy"
  // and "Remove", the same on every card, and "-1 counter" was English in
  // every language. Each name now says its card and keeps the button's
  // visible text, so a speech user can still say it.
  it("names each permanent's controls after its card", () => {
    renderWithIntl(<BattlefieldZone {...defaultProps} />);

    for (const name of [
      "Tap Sol Ring",
      "+1 counter on Sol Ring",
      "-1 counter on Sol Ring",
      "Copy Sol Ring",
      "Remove Sol Ring",
      "Tap Rhystic Study",
    ]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
  });

  it("names a tapped permanent's Untap button after its card", () => {
    renderWithIntl(
      <BattlefieldZone
        {...defaultProps}
        battlefield={[makePermanent("p1", "Sol Ring", true)]}
      />
    );

    expect(
      screen.getByRole("button", { name: "Untap Sol Ring" })
    ).toHaveTextContent("Untap");
  });

  it("names a permanent's controls in the player's language", () => {
    renderWithIntl(
      <BattlefieldZone
        {...defaultProps}
        battlefield={[makePermanent("p1", "Sol Ring")]}
      />,
      { locale: "fr" }
    );

    for (const name of [
      "Engager Sol Ring",
      "+1 marqueur sur Sol Ring",
      "-1 marqueur sur Sol Ring",
      "Copier Sol Ring",
      "Retirer Sol Ring",
    ]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
  });

  it("shows empty state when battlefield is empty", () => {
    renderWithIntl(<BattlefieldZone {...defaultProps} battlefield={[]} />);
    expect(screen.getByText(/no permanents/i)).toBeDefined();
  });

  it("adds a required token even when the battlefield is empty", () => {
    const onCreateToken = vi.fn();
    renderWithIntl(
      <BattlefieldZone
        {...defaultProps}
        battlefield={[]}
        onCreateToken={onCreateToken}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /add token/i }));
    expect(onCreateToken).toHaveBeenCalledWith(defaultProps.requiredTokens[0]);
  });
});
