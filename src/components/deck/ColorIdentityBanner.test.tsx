import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import { renderWithIntl } from "@/test/render-with-intl";
import { ColorIdentityBanner } from "./ColorIdentityBanner";

describe("ColorIdentityBanner", () => {
  it("renders one mana symbol per identity color", () => {
    renderWithIntl(
      <ColorIdentityBanner
        name="Tatyova"
        colorIdentity={["G", "U"]}
        onRemove={vi.fn()}
        label="CMD"
      />
    );

    expect(screen.getByRole("img", { name: "Green mana symbol" })).toBeDefined();
    expect(screen.getByRole("img", { name: "Blue mana symbol" })).toBeDefined();
  });

  it("falls back to a colorless identity banner", () => {
    renderWithIntl(
      <ColorIdentityBanner
        name="Kozilek"
        colorIdentity={[]}
        onRemove={vi.fn()}
      />
    );

    expect(screen.getByRole("img", { name: "Colorless mana symbol" })).toBeDefined();
  });

  it("calls onRemove when the banner close button is clicked", () => {
    const onRemove = vi.fn();
    renderWithIntl(
      <ColorIdentityBanner
        name="Atraxa"
        colorIdentity={["W", "U", "B", "G"]}
        onRemove={onRemove}
        label="CMD"
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Remove Atraxa" }));
    expect(onRemove).toHaveBeenCalledOnce();
  });

  it("reveals the remove control when keyboard focus reaches it", () => {
    renderWithIntl(<ColorIdentityBanner name="Atraxa" colorIdentity={["W"]} onRemove={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Remove Atraxa" })).toHaveClass("focus-visible:opacity-100");
  });

  // I-04 accessibility bundle 5: a touch screen has no hover, so a control
  // revealed on hover alone never appears there (WCAG 2.2 SC 2.5.8 and 2.4.7).
  it("keeps the remove control visible on touch screens", () => {
    renderWithIntl(<ColorIdentityBanner name="Atraxa" colorIdentity={["W"]} onRemove={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Remove Atraxa" }))
      .toHaveClass("[@media(hover:none)]:opacity-100");
  });

  // WCAG 2.2 SC 2.5.8: 24 px at least, and the 32 px of the command zone's
  // touch targets on a screen without hover. The button was 20 px.
  it("gives the remove control a target of at least 24 px", () => {
    renderWithIntl(<ColorIdentityBanner name="Atraxa" colorIdentity={["W"]} onRemove={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Remove Atraxa" })).toHaveClass(
      "h-6",
      "w-6",
      "[@media(hover:none)]:h-8",
      "[@media(hover:none)]:w-8"
    );
  });

  // I-37 and I-117: the banner gives its height to the cards, on every screen.
  it("is one 44 px line, and a thumb's target on a phone, the remove control included", () => {
    renderWithIntl(<ColorIdentityBanner name="Atraxa" colorIdentity={["W"]} onRemove={vi.fn()} />);

    expect(screen.getByRole("group", { name: "Atraxa" })).toHaveClass("h-11");
    expect(screen.getByRole("button", { name: "Remove Atraxa" })).toHaveClass(
      "max-sm:h-11",
      "max-sm:w-11"
    );
  });

  /**
   * `getDisplayColorIdentity` normalises before rendering, and none of that was
   * covered — the identity arrives from deck data and from imports, so it is
   * not guaranteed to be clean uppercase symbols.
   */
  describe("normalising the identity", () => {
    it("accepts lowercase symbols, which imports can produce", () => {
      renderWithIntl(
        <ColorIdentityBanner name="Tatyova" colorIdentity={["g", "u"]} onRemove={vi.fn()} />
      );

      expect(screen.getByRole("img", { name: "Green mana symbol" })).toBeDefined();
      expect(screen.getByRole("img", { name: "Blue mana symbol" })).toBeDefined();
    });

    it("draws one pip per colour when the identity repeats one", () => {
      renderWithIntl(
        <ColorIdentityBanner name="Krenko" colorIdentity={["R", "R", "r"]} onRemove={vi.fn()} />
      );

      expect(screen.getAllByRole("img", { name: "Red mana symbol" })).toHaveLength(1);
    });

    it("ignores symbols that are not mana colours instead of rendering a broken pip", () => {
      renderWithIntl(
        <ColorIdentityBanner name="Odd" colorIdentity={["G", "X", "5", ""]} onRemove={vi.fn()} />
      );

      expect(screen.getByRole("img", { name: "Green mana symbol" })).toBeDefined();
      expect(screen.getAllByRole("img")).toHaveLength(1);
    });

    it("falls back to colourless when every symbol is unusable", () => {
      renderWithIntl(
        <ColorIdentityBanner name="Odd" colorIdentity={["X", "?"]} onRemove={vi.fn()} />
      );

      expect(screen.getByRole("img", { name: "Colorless mana symbol" })).toBeDefined();
    });

    // WUBRG, the order a player reads a colour identity in, as on the deck's tile.
    it("draws the pips in WUBRG order, whatever order the card row stores", () => {
      renderWithIntl(
        <ColorIdentityBanner name="Atraxa" colorIdentity={["G", "W", "U"]} onRemove={vi.fn()} />
      );

      const names = screen.getAllByRole("img").map((img) => img.getAttribute("alt"));
      expect(names).toEqual([
        "White mana symbol",
        "Blue mana symbol",
        "Green mana symbol",
      ]);
    });
  });

  // Without a name the banner is an anonymous box: assistive technology
  // announces its pips and the remove button with no card to attach them to,
  // and the E2E specs had to find it by its height class (audit TT-11).
  it("is a group named after its card", () => {
    renderWithIntl(
      <ColorIdentityBanner name="Atraxa" colorIdentity={["W"]} onRemove={vi.fn()} label="CMD" />
    );

    const banner = screen.getByRole("group", { name: "Atraxa" });
    expect(within(banner).getByRole("button", { name: "Remove Atraxa" })).toBeDefined();
  });

  it("renders without a label when none is given", () => {
    renderWithIntl(
      <ColorIdentityBanner name="Kozilek" colorIdentity={["C"]} onRemove={vi.fn()} />
    );

    expect(screen.getByRole("button", { name: "Remove Kozilek" })).toBeDefined();
  });
});
