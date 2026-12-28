import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import { PublicDeckComparison } from "./PublicDeckComparison";

const cardsByDeck = {
  "deck-a": [
    {
      name: "Sol Ring",
      quantity: 1,
      cmc: 1,
      price: 2,
      colorIdentity: [],
      category: "ramp",
    },
  ],
  "deck-b": [
    {
      name: "Rhystic Study",
      quantity: 1,
      cmc: 3,
      price: 40,
      colorIdentity: ["U"],
      category: "draw",
    },
  ],
};

afterEach(() => vi.unstubAllGlobals());

describe("PublicDeckComparison", () => {
  it("compares two decks through the public deck endpoint", async () => {
    const fetchMock = vi.fn((url: string) => {
      const id = url.endsWith("deck-a") ? "deck-a" : "deck-b";
      return Promise.resolve({
        ok: true,
        json: async () => ({ cards: cardsByDeck[id] }),
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    renderWithIntl(
      <PublicDeckComparison
        decks={[
          { id: "deck-a", name: "Ramp" },
          { id: "deck-b", name: "Value" },
        ]}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Compare decks" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock).toHaveBeenCalledWith("/api/deck/deck-a");
    expect(fetchMock).toHaveBeenCalledWith("/api/deck/deck-b");
    expect(await screen.findByText("Role differences")).toBeDefined();
  });

  it("compares on a build its owner shows, once the deck was read (I-55 9.6)", async () => {
    const fetchMock = vi.fn((url: string) => {
      const isBuild = url.includes("?build=table-b2");
      const isFirst = url.startsWith("/api/deck/deck-a");
      return Promise.resolve({
        ok: true,
        json: async () => ({
          cards: cardsByDeck[isFirst === isBuild ? "deck-b" : "deck-a"],
          ...(isFirst && { builds: [{ slug: "table-b2", name: "Table B2" }] }),
        }),
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    renderWithIntl(
      <PublicDeckComparison
        decks={[
          { id: "deck-a", name: "Ramp" },
          { id: "deck-b", name: "Value" },
        ]}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Compare decks" }));

    // Only the first deck shows a build.
    const picker = await screen.findByRole("option", { name: "Table B2" });
    expect(screen.getAllByRole("combobox")).toHaveLength(3);
    fireEvent.change(picker.closest("select") ?? picker, {
      target: { value: "table-b2" },
    });
    expect(screen.queryByText("Role differences")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Compare decks" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/deck/deck-a?build=table-b2")
    );

    // The same deck twice is a comparison only of two of its builds.
    const [, second] = screen.getAllByRole("combobox");
    fireEvent.change(second, { target: { value: "deck-a" } });
    expect(screen.getByRole("button", { name: "Compare decks" })).toBeEnabled();
  });

  it("goes back to the main builds when the build is not shown any more", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => ({
        ok: !url.includes("?build="),
        json: async () => ({
          cards: cardsByDeck["deck-a"],
          builds: [{ slug: "table-b2", name: "Table B2" }],
        }),
      }))
    );
    renderWithIntl(
      <PublicDeckComparison
        decks={[
          { id: "deck-a", name: "Ramp" },
          { id: "deck-b", name: "Value" },
        ]}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Compare decks" }));
    const [option] = await screen.findAllByRole("option", { name: "Table B2" });
    fireEvent.change(option.closest("select") ?? option, {
      target: { value: "table-b2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Compare decks" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The decks could not be compared. Try again."
    );
    expect(screen.queryByRole("option", { name: "Table B2" })).toBeNull();
  });

  it("stays hidden when fewer than two public decks are available", () => {
    const { container } = renderWithIntl(
      <PublicDeckComparison decks={[{ id: "deck-a", name: "Only deck" }]} />
    );
    expect(container).toBeEmptyDOMElement();
  });
});
