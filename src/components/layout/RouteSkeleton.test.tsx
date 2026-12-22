/**
 * The skeletons of the library and the editor keep the shape of the page they
 * stand for, so nothing moves when it loads. The announcement of each is in
 * its route's own `loading.test.tsx`.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  EditorRouteSkeleton,
  LibraryCardSkeleton,
  LibraryRouteSkeleton,
} from "./RouteSkeleton";

describe("LibraryCardSkeleton", () => {
  it("draws the art first, at the ratio of a Scryfall art crop, outside any box", () => {
    render(<LibraryCardSkeleton />);

    const card = screen.getByTestId("library-card-skeleton");

    expect(card.firstElementChild).toHaveClass("aspect-[11/8]");
    expect(card.className).not.toMatch(/border|shadow|bg-/);
  });

  it("stays still for a player who asks for less motion", () => {
    render(<LibraryCardSkeleton />);

    const card = screen.getByTestId("library-card-skeleton");

    expect(card).toHaveClass("motion-safe:animate-pulse");
    expect(card).not.toHaveClass("animate-pulse");
  });
});

describe("LibraryRouteSkeleton", () => {
  it("is as wide as the library, with its cards on the library's grid", () => {
    render(<LibraryRouteSkeleton label="Loading decks" />);

    const [firstCard] = screen.getAllByTestId("library-card-skeleton");

    expect(screen.getByRole("main")).toHaveClass("max-w-7xl");
    expect(firstCard?.parentElement).toHaveClass("xl:grid-cols-4");
  });
});

describe("EditorRouteSkeleton", () => {
  it("fills the window edge to edge, as the editor does, with no page padding", () => {
    render(<EditorRouteSkeleton label="Loading deck" />);

    const main = screen.getByRole("main");

    expect(main).toHaveClass("h-screen", "overflow-hidden");
    expect(main.className).not.toMatch(/(^|\s)(sm:)?p-/);
  });

  it("parts its panels with hairlines instead of boxes", () => {
    const { container } = render(<EditorRouteSkeleton label="Loading deck" />);

    const boxes = [...container.querySelectorAll("[class]")].filter((element) =>
      /(^|\s)border(\s|$)/.test(element.getAttribute("class") ?? "")
    );

    expect(boxes).toEqual([]);
    expect(
      container.querySelectorAll('[class*="border-[var(--line)]"]')
    ).toHaveLength(4);
  });
});
