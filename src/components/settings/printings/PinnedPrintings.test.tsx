/**
 * The pinned printings of Settings → Printings (I-57 slice 11, requirements 5.2 and 5.3).
 *
 * Sociable: the real panel and catalogs. MSW stands in for the two routes, with the answers their
 * own tests pin.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import type { ListedPin } from "@/lib/printing/printing-pin";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { PinnedPrintings } from "./PinnedPrintings";

const aPin = (cardName: string, facts: Partial<ListedPin> = {}): ListedPin => ({
  cardName,
  scryfallId: `${cardName} id`,
  setCode: "lea",
  setName: "Limited Edition Alpha",
  collectorNumber: "270",
  imageUri: "https://cards.scryfall.io/grid/front/sol.webp",
  state: "served",
  ...facts,
});
const LOST = aPin("Lost Card", { setName: "", imageUri: "", state: "gone" });

let pins: readonly ListedPin[];
let removed: string[];
const server = setupMsw(
  http.get("/api/user/printing-pins", () => HttpResponse.json({ pins })),
  http.delete("/api/user/printing-pins/:id", ({ params }) => {
    removed.push(String(params.id));
    return new HttpResponse(null, { status: 204 });
  })
);

beforeEach(() => {
  pins = [LOST, aPin("Sol Ring")];
  removed = [];
});

const show = (locale: TestLocale = "en") =>
  renderWithProviders(<PinnedPrintings />, { locale });
const rows = async () =>
  (await screen.findAllByRole("listitem")).map((row) => row.textContent);

describe("the pinned printings", () => {
  it("are listed by card, set and number, with the reason when one is no longer served", async () => {
    show();

    expect(await rows()).toEqual([
      "Lost CardLEA no. 270This printing is no longer available on paper, so the card gets the printing it would get without a pin.Unpin",
      "Sol RingLimited Edition Alpha (LEA) no. 270Unpin",
    ]);
    expect(
      screen.getByText("2 pinned printings, out of 300 at most.")
    ).toBeVisible();
    expect(screen.getByText(/changes no card already in a deck/)).toBeVisible();
  });

  it("read in French, with how to pin the first one", async () => {
    pins = [];
    show("fr");

    expect(
      await screen.findByText("Vous n’avez pas encore épinglé d’édition.")
    ).toBeVisible();
    expect(
      screen.getByText(/ouvrez un deck, choisissez « Changer d'édition »/)
    ).toBeVisible();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("leave the list by keyboard, and the focus goes to what happened", async () => {
    show();
    (await screen.findByRole("button", { name: "Unpin Sol Ring" })).focus();
    await userEvent.keyboard("{Enter}");

    const news = await screen.findByText(
      "Sol Ring is no longer pinned. The cards already in your decks do not change."
    );
    expect(news).toHaveFocus();
    expect(removed).toEqual(["Sol Ring id"]);
    expect(await rows()).toHaveLength(1);
    expect(
      screen.getByText("1 pinned printing, out of 300 at most.")
    ).toBeVisible();
  });

  it.each([
    [500, "The pin was not removed. Try again in a moment."],
    [401, "You are no longer signed in here. The pin was not removed."],
  ])("stay when the server answers %i, and say so", async (status, words) => {
    server.use(
      http.delete("/api/user/printing-pins/:id", () =>
        HttpResponse.json({}, { status })
      )
    );
    show();
    await userEvent.click(
      await screen.findByRole("button", { name: "Unpin Sol Ring" })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(words);
    expect(await rows()).toHaveLength(2);
  });

  it("can be asked for again when they did not load", async () => {
    server.use(
      http.get(
        "/api/user/printing-pins",
        () => new HttpResponse(null, { status: 500 }),
        { once: true }
      )
    );
    show();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your pinned printings could not be loaded."
    );
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() =>
      expect(
        within(screen.getByRole("list")).getAllByRole("listitem")
      ).toHaveLength(2)
    );
  });
});
