/**
 * The "Username" section of Settings → Account: until 2026-12-26 no screen let
 * a player choose the username their public page needs, only
 * `PATCH /api/user/username` did.
 *
 * Sociable: the real section and the real catalogs. MSW stands in for the
 * route, with the answers `src/app/api/user/username/route.ts` gives.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { UsernameSection } from "./UsernameSection";

const ENDPOINT = "/api/user/username";

/** What the player sent, in order. */
let sent: unknown[] = [];

// The route stores and answers the lowercase form.
const server = setupMsw(
  http.patch(ENDPOINT, async ({ request }) => {
    sent.push(await request.json());
    return HttpResponse.json({ id: "player-1", username: "kael_33" });
  })
);

beforeEach(() => {
  sent = [];
});

function show(initialUsername: string | null, locale: TestLocale = "fr") {
  renderWithProviders(<UsernameSection initialUsername={initialUsername} />, {
    locale,
  });
}

const field = () =>
  screen.getByRole("textbox", { name: "Votre nom d’utilisateur" });

async function save(username: string) {
  await userEvent.clear(field());
  if (username !== "") await userEvent.type(field(), username);
  await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
}

describe("UsernameSection", () => {
  it.each([
    [
      "fr",
      "840",
      "Trop de tentatives. Réessayez dans 14 minutes. Votre nom d’utilisateur n’a pas changé.",
    ],
    [
      "fr",
      null,
      "Trop de tentatives. Réessayez plus tard. Votre nom d’utilisateur n’a pas changé.",
    ],
    [
      "en",
      "20",
      "Too many attempts. Try again in 1 minute. Your username has not changed.",
    ],
  ] as const)(
    "says when to try again after too many changes (%s, %s seconds)",
    async (locale, retryAfter, message) => {
      server.use(
        http.patch(ENDPOINT, () =>
          HttpResponse.json(
            { error: "Too many username changes" },
            {
              status: 429,
              headers: retryAfter === null ? {} : { "Retry-After": retryAfter },
            }
          )
        )
      );
      show("kael", locale);

      await userEvent.type(screen.getByRole("textbox"), "33{Enter}");

      expect(await screen.findByRole("alert")).toHaveTextContent(message);
      expect(screen.getByRole("textbox")).toHaveValue("kael33");
    }
  );

  it("lets a player without a username choose one, then links to their page", async () => {
    show(null);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();

    await save("  Kael_33 ");

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Votre nom d’utilisateur est kael_33."
    );
    expect(sent).toEqual([{ username: "Kael_33" }]);
    expect(field()).toHaveValue("kael_33");
    expect(
      screen.getByRole("link", { name: "Voir ma page publique" })
    ).toHaveAttribute("href", "/fr/u/kael_33");
  });

  it("shows the current username, and warns that a change moves the page", () => {
    show("ada");

    expect(field()).toHaveValue("ada");
    expect(
      screen.getByText(
        /les liens vers votre ancienne page ne fonctionneront plus/
      )
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Voir ma page publique" })
    ).toHaveAttribute("href", "/fr/u/ada");
  });

  it.each([
    ["ab", "Il faut de 3 à 30 caractères."],
    ["a".repeat(31), "Il faut de 3 à 30 caractères."],
    [
      "José!",
      "Seulement des lettres sans accent, des chiffres, des tirets et des tirets bas.",
    ],
  ])("refuses %s on the spot, and says why", async (username, reason) => {
    show(null);

    await save(username);

    expect(screen.getByRole("alert")).toHaveTextContent(reason);
    expect(field()).toBeInvalid();
    expect(field()).toHaveAccessibleDescription(
      expect.stringContaining(reason)
    );
    expect(field()).toHaveFocus();
    expect(sent).toEqual([]);
  });

  it.each([
    [
      409,
      "Un autre joueur a déjà ce nom d’utilisateur. Choisissez-en un autre.",
    ],
    [
      400,
      "Ce nom d’utilisateur n’est pas accepté. Vérifiez les règles ci-dessous.",
    ],
    [401, "Vous n’êtes plus connecté. Reconnectez-vous, puis réessayez."],
    [
      500,
      "Votre nom d’utilisateur n’a pas pu être enregistré. Réessayez dans un instant.",
    ],
  ])(
    "keeps what was typed after a %i, and says why",
    async (status, reason) => {
      server.use(
        http.patch(ENDPOINT, () =>
          HttpResponse.json({ error: "No" }, { status })
        )
      );
      show("ada");

      await save("grace");

      expect(await screen.findByRole("alert")).toHaveTextContent(reason);
      expect(field()).toHaveValue("grace");
      expect(
        screen.getByRole("link", { name: "Voir ma page publique" })
      ).toHaveAttribute("href", "/fr/u/ada");
    }
  );

  it("says so when the network drops, and saves on the next try", async () => {
    server.use(
      http.patch(ENDPOINT, () => HttpResponse.error(), { once: true })
    );
    show(null, "en");
    const name = screen.getByRole("textbox", { name: "Your username" });
    await userEvent.type(name, "kael_33");
    const button = screen.getByRole("button", { name: "Save" });

    await userEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your username could not be saved. Try again in a moment."
    );
    await userEvent.click(button);

    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Your username is kael_33."
      )
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
