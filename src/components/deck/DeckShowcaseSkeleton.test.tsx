/**
 * The public deck page and its loading state have the same shape, so nothing
 * moves when the deck arrives. What each route announces is in its own
 * `loading.test.tsx`.
 *
 * Sociable: the loading state beside the real frame it stands for.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PublicPageLoading } from "@/components/profile/PublicPageLoading";
import { renderWithIntl } from "@/test/render-with-intl";
import { DeckShowcase } from "./DeckShowcase";
import type { ReadOnlyCard } from "./ReadOnlyCardGroups";

const THRASIOS: ReadOnlyCard = {
  id: "row-1",
  name: "Thrasios, Triton Hero",
  category: "commander",
  quantity: 1,
  zone: "main",
  manaCost: "{G}{U}",
  imageUri: "https://cards.scryfall.io/grid/front/thrasios.webp",
  isGameChanger: false,
  isCommander: false,
  isPartner: false,
};

/** Every element under `root`, with the classes that place it. */
function classesIn(root: HTMLElement): readonly string[] {
  return [...root.querySelectorAll("[class]")].map(
    (element) => element.getAttribute("class") ?? ""
  );
}

describe("The loading state of a deck someone else reads", () => {
  it("has the columns of the page: the commander's place, the title, the list", () => {
    const page = renderWithIntl(
      <DeckShowcase
        deck={{ name: "Thrasios Tymna", format: "commander" }}
        commandZone={[THRASIOS]}
        cards={[{ ...THRASIOS, id: "row-2", category: "artifact" }]}
        header={<h1>Thrasios</h1>}
        actions={null}
      />
    );
    const [frame] = classesIn(page.container);
    const list = classesIn(page.container).find((name) =>
      name.includes("columns-")
    );
    page.unmount();

    const loading = render(
      <PublicPageLoading label="Loading deck" variant="deck" />
    );

    expect(frame).toContain("grid-cols-");
    expect(list).toBeDefined();
    expect(classesIn(loading.container)).toEqual(
      expect.arrayContaining([frame, list])
    );
  });

  it("keeps a whole card's ratio in the commander's place", () => {
    render(<PublicPageLoading label="Loading deck" variant="deck" />);

    expect(screen.getByTestId("card-place")).toHaveClass("aspect-[488/680]");
  });

  it("draws no box: the list stands on hairlines", () => {
    const { container } = render(
      <PublicPageLoading label="Loading deck" variant="deck" />
    );

    expect(
      classesIn(container).filter((name) => /(^|\s)border(\s|$)/.test(name))
    ).toEqual([]);
  });
});
