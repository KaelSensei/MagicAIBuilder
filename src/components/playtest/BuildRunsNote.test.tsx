/** The builds the player recorded runs with, told beside the main build's record (I-55 7.6). */
import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { BuildRunsNote } from "./BuildRunsNote";

const server = setupMsw();
const answer = (builds?: readonly object[]) =>
  server.use(
    http.get("/api/decks/deck-1/playtest-sessions", () =>
      HttpResponse.json({ sessions: [], summary: { total: 0 }, builds })
    )
  );
const show = (locale: TestLocale = "en") =>
  renderWithProviders(
    <>
      <BuildRunsNote deckId="deck-1" />
      <p>Rendered</p>
    </>,
    { locale }
  );

const PLAYED = [
  { id: "b1", name: "Table B2", games: 2, isDeleted: false },
  { id: "b2", name: "Budget", games: 1, isDeleted: true },
];

describe("BuildRunsNote", () => {
  it.each([
    [
      "en",
      "Played as a build, not counted in the main build’s record",
      ["Table B22 games", "Budget (deleted)1 game"],
    ],
    [
      "fr",
      "Parties jouées avec une configuration, non comptées dans l’historique de la configuration principale",
      ["Table B22 parties", "Budget (supprimée)1 partie"],
    ],
  ] as const)(
    "names each build and its games (%s)",
    async (locale, title, rows) => {
      answer(PLAYED);
      show(locale);

      expect(await screen.findByRole("list", { name: title })).toBeVisible();
      expect(
        screen.getAllByRole("listitem").map(({ textContent }) => textContent)
      ).toEqual(rows);
    }
  );

  it.each([[[]], [undefined]])("shows nothing for %j", async (builds) => {
    answer(builds);
    show();

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByText("Rendered")).toBeVisible();
    expect(screen.queryByRole("list")).toBeNull();
  });
});
