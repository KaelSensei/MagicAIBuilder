/**
 * The grid card's controls under a finger (I-06, I-117 requirement 6.1): they
 * showed on hover only, which a phone does not have. jsdom applies no media
 * query, so this holds the classes; `e2e/phone/collection-grid.authed.spec.ts`
 * measures the controls on a phone.
 */
import { screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { aCollectionCard } from "@/test/builders/collection";
import { renderWithProviders } from "@/test/render";
import { CollectionGridCard } from "./CollectionGridCard";

function showCard() {
  renderWithProviders(
    <CollectionGridCard
      card={aCollectionCard({ name: "Opt" })}
      orderedBy="name"
      onRemove={vi.fn()}
      onQuantityChange={vi.fn()}
      onOpenPrintings={vi.fn()}
    />
  );
}

// The grid holds one button per card, and "Art" alone named them all; what it
// does was in a hover title (I-64 requirement 4.5).
it("names the art button by what it does and its card, as the list does", () => {
  showCard();

  const art = screen.getByRole("button", { name: "Change art for Opt" });

  expect(art).toHaveTextContent("Art");
});

it("shows its controls under the image on a touch screen, 44 px each, and on hover elsewhere", () => {
  showCard();

  const controls = screen.getByRole("group", { name: "Actions for Opt" });
  expect(controls).toContainElement(
    screen.getByRole("button", { name: "Remove Opt from collection" })
  );
  expect(controls).toHaveClass(
    "opacity-0",
    "group-hover/card:opacity-100",
    "focus-within:opacity-100",
    "[@media(pointer:coarse)]:static",
    "[@media(pointer:coarse)]:opacity-100",
    "[@media(pointer:coarse)]:[&_:is(button,input)]:min-h-11",
    "[@media(pointer:coarse)]:[&_:is(button,input)]:min-w-11"
  );
});
