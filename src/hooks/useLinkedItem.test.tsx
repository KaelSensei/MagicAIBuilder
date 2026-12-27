import { render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useLinkedItem } from "./useLinkedItem";

const scrolled = vi.fn<(id: string) => void>();

// jsdom has no layout, so it has no scrollIntoView.
Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
  configurable: true,
  value: function (this: HTMLElement) {
    scrolled(this.id);
  },
});

function Item({ anchor }: { readonly anchor: string }) {
  return <p {...useLinkedItem<HTMLParagraphElement>(anchor)}>{anchor}</p>;
}

afterEach(() => {
  scrolled.mockReset();
  window.location.hash = "";
});

it("brings the item the address names to the screen, and only that one", () => {
  window.location.hash = "#comment-2";

  render(
    <>
      <Item anchor="comment-1" />
      <Item anchor="comment-2" />
    </>
  );

  expect(scrolled.mock.calls).toEqual([["comment-2"]]);
});

it("moves nothing when the address names no item", () => {
  render(<Item anchor="comment-1" />);

  expect(scrolled).not.toHaveBeenCalled();
});
