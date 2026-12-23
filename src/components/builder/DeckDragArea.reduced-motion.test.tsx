/**
 * The label that follows a dragged search result, for a player whose device
 * asks for less motion (I-24 bundle 6, WCAG 2.3.3). dnd-kit slides it back to
 * its place with `Element.animate`, which no stylesheet rule reaches.
 *
 * Alone in its file: framer-motion reads the preference once per file.
 */
import { useDroppable } from "@dnd-kit/core";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { DraggableCard } from "@/components/card/DraggableCard";
import { zoneTabId } from "@/lib/deck/drop-targets";
import { aScryfallCard } from "@/test/builders/scryfall";
import { preferReducedMotion } from "@/test/reduced-motion";
import { renderWithIntl } from "@/test/render-with-intl";
import { DeckDragArea } from "./DeckDragArea";

const animate = vi.fn(() => ({ onfinish: null }));

beforeEach(() => {
  // jsdom has no Web Animations.
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value: animate,
  });
});

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, "animate");
});

function Zone() {
  const { setNodeRef } = useDroppable({
    id: zoneTabId("main"),
    data: { place: "Main" },
  });
  return <div ref={setNodeRef} />;
}

/**
 * Moves the dragged label away from its card, as the pointer does: jsdom lays
 * nothing out and computes no matrix, and dnd-kit slides only what has moved.
 */
function moveTheLabel(): void {
  const computed = window.getComputedStyle.bind(window);
  const styles = vi
    .spyOn(window, "getComputedStyle")
    .mockImplementation((element, pseudo) =>
      element instanceof HTMLElement && element.style.position === "fixed"
        ? Object.assign(document.createElement("i").style, {
            transform: "matrix(1, 0, 0, 1, 30, 40)",
          })
        : computed(element, pseudo)
    );
  const boxes = vi
    .spyOn(Element.prototype, "getBoundingClientRect")
    .mockImplementation(function measure(this: Element) {
      return this.closest('[style*="position: fixed"]')
        ? new DOMRect(30, 40, 100, 20)
        : new DOMRect(0, 0, 100, 20);
    });
  onTestFinished(() => {
    styles.mockRestore();
    boxes.mockRestore();
  });
}

it("leaves at once when it is dropped, without a slide", async () => {
  preferReducedMotion();
  moveTheLabel();
  renderWithIntl(
    <DeckDragArea activeZone="main" onDragEnd={() => {}}>
      <DraggableCard card={aScryfallCard({ name: "Sol Ring" })}>
        a search result
      </DraggableCard>
      <Zone />
    </DeckDragArea>
  );
  act(() => screen.getByRole("button", { name: "Sol Ring" }).focus());
  await userEvent.keyboard("[Space]");
  expect(await screen.findByText("Sol Ring")).toBeInTheDocument();

  await userEvent.keyboard("[Space]");

  expect(
    await screen.findByText("Sol Ring goes back to its place.")
  ).toBeInTheDocument();
  expect(screen.queryByText("Sol Ring")).toBeNull();
  expect(animate).not.toHaveBeenCalled();
});
