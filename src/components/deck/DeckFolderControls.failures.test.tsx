/**
 * What the folder controls of My Decks answer when a change to a folder is
 * refused or lost by the network: a sentence, and the buttons back (I-01's
 * error state). MSW serves the folder routes; a test replaces the one it fails.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DeckFolderOption } from "@/lib/deck/deck-folder-client";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckFolderControls } from "./DeckFolderControls";

/** True when `first` comes before `second` in reading order. */
function precedes(first: Element, second: Element): boolean {
  return Boolean(
    first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING
  );
}

/** The folders the server holds. */
let stored: readonly DeckFolderOption[] = [];

const server = setupMsw(
  http.get("/api/deck-folders", () => HttpResponse.json({ folders: stored })),
  http.post("/api/deck-folders", () => {
    const folder = { id: "new", name: "Tribal" };
    stored = [...stored, folder];
    return HttpResponse.json(folder, { status: 201 });
  }),
  http.delete("/api/deck-folders/:id", ({ params }) => {
    stored = stored.filter((folder) => folder.id !== params.id);
    return new HttpResponse(null, { status: 204 });
  })
);

/** Answers a refusal, or loses the request when `status` is 0. */
function refuse(status: number) {
  return () =>
    status === 0
      ? HttpResponse.error()
      : HttpResponse.json({ error: "Refused" }, { status });
}

const DECKS = [
  { id: "deck-1", name: "Atraxa", folderId: "f1" },
  { id: "deck-2", name: "Krenko", folderId: null },
];

/** Opens the folder manager of a player who has the folder "Casual". */
async function openOrganizer(filterId = "all", locale: TestLocale = "en") {
  const user = userEvent.setup();
  const onFilterChange = vi.fn();
  const onMoved = vi.fn().mockResolvedValue(undefined);
  renderWithProviders(
    <DeckFolderControls
      decks={DECKS}
      filterId={filterId}
      onFilterChange={onFilterChange}
      onMoved={onMoved}
    />,
    { locale }
  );
  await screen.findByRole("button", { name: "Casual" });
  await user.click(
    screen.getByRole("button", {
      name: locale === "fr" ? "Organiser" : "Organize",
    })
  );
  return { user, onFilterChange, onMoved };
}

beforeEach(() => {
  stored = [{ id: "f1", name: "Casual" }];
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("creating a folder", () => {
  it("lost by the network says so, keeps the name typed, and works at the second press", async () => {
    server.use(http.post("/api/deck-folders", refuse(0), { once: true }));
    const { user } = await openOrganizer();
    await user.type(
      screen.getByRole("textbox", { name: "New folder name" }),
      "Tribal"
    );
    const create = screen.getByRole("button", { name: "Create" });

    await user.click(create);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The folder was not created. Try again."
    );
    expect(
      screen.getByRole("textbox", { name: "New folder name" })
    ).toHaveValue("Tribal");
    await waitFor(() => expect(create).toBeEnabled());

    await user.click(create);

    expect(
      await screen.findByRole("button", { name: "Tribal" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each([
    ["en", 409, "You already have a folder with this name."],
    ["fr", 409, "Vous avez déjà un dossier de ce nom."],
    [
      "en",
      401,
      "Your session has ended. Sign in again to organize your decks.",
    ],
    ["en", 500, "The folder was not created. Try again."],
    ["fr", 500, "Le dossier n’a pas été créé. Réessayez."],
  ] as const)(
    "refused in %s with %i reads '%s'",
    async (locale, status, text) => {
      server.use(http.post("/api/deck-folders", refuse(status)));
      const { user } = await openOrganizer("all", locale);
      await user.type(screen.getAllByRole("textbox")[0], "Casual");

      await user.click(
        screen.getByRole("button", {
          name: locale === "fr" ? "Créer" : "Create",
        })
      );

      expect(await screen.findByRole("alert")).toHaveTextContent(text);
    }
  );
});

describe("the place of an answer", () => {
  it("is under the folder's own controls, above the move form, where a phone still shows it", async () => {
    server.use(http.post("/api/deck-folders", refuse(409)));
    const { user } = await openOrganizer();
    await user.type(screen.getAllByRole("textbox")[0], "Casual");
    const create = screen.getByRole("button", { name: "Create" });

    await user.click(create);

    const alert = await screen.findByRole("alert");
    expect(precedes(create, alert)).toBe(true);
    expect(precedes(alert, screen.getByRole("listbox"))).toBe(true);
  });

  it("is under the move form after a move", async () => {
    server.use(http.patch("/api/decks/folders", refuse(500)));
    const { user } = await openOrganizer();
    await user.selectOptions(screen.getByRole("listbox"), ["deck-1"]);
    const move = screen.getByRole("button", { name: "Move 1 selected" });

    await user.click(move);

    expect(precedes(move, await screen.findByRole("alert"))).toBe(true);
  });
});

describe("renaming a folder", () => {
  /** Chooses "Casual" and renames it "Tribal". */
  async function rename() {
    vi.spyOn(window, "prompt").mockReturnValue("Tribal");
    const { user } = await openOrganizer();
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Folder to manage" }),
      "f1"
    );
    const button = screen.getByRole("button", { name: "Rename folder" });
    await user.click(button);
    return button;
  }

  it.each([
    [0, "The folder was not renamed. Try again."],
    [409, "You already have a folder with this name."],
  ])(
    "refused with %i says why and gives the button back",
    async (status, text) => {
      server.use(http.patch("/api/deck-folders/:id", refuse(status)));

      const button = await rename();

      expect(await screen.findByRole("alert")).toHaveTextContent(text);
      await waitFor(() => expect(button).toBeEnabled());
    }
  );

  it("deleted in another tab says it is gone, and takes it off the row", async () => {
    server.use(
      http.patch("/api/deck-folders/:id", () => {
        stored = [];
        return HttpResponse.json(
          { error: "Folder not found" },
          { status: 404 }
        );
      })
    );

    await rename();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This folder no longer exists."
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Casual" })
      ).not.toBeInTheDocument()
    );
  });
});

describe("deleting a folder", () => {
  /** Chooses "Casual", on screen, and deletes it. */
  async function remove() {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const controls = await openOrganizer("f1");
    await controls.user.selectOptions(
      screen.getByRole("combobox", { name: "Folder to manage" }),
      "f1"
    );
    await controls.user.click(
      screen.getByRole("button", { name: "Delete folder" })
    );
    return controls;
  }

  it("shows every deck and reads them again, since its own are unfiled now", async () => {
    const { onFilterChange, onMoved } = await remove();

    await waitFor(() => expect(onMoved).toHaveBeenCalledTimes(1));
    expect(onFilterChange).toHaveBeenCalledWith("all");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("already deleted in another tab counts as done", async () => {
    stored = [{ id: "f1", name: "Casual" }];
    server.use(http.delete("/api/deck-folders/:id", refuse(404)));

    const { onMoved } = await remove();

    await waitFor(() => expect(onMoved).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each([0, 500])(
    "refused with %i says so, and leaves the folder and its decks on screen",
    async (status) => {
      server.use(http.delete("/api/deck-folders/:id", refuse(status)));

      const { onFilterChange, onMoved } = await remove();

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "The folder was not deleted. Try again."
      );
      await waitFor(() =>
        expect(
          screen.getByRole("button", { name: "Delete folder" })
        ).toBeEnabled()
      );
      expect(
        screen.getByRole("button", { name: "Casual" })
      ).toBeInTheDocument();
      expect(onFilterChange).not.toHaveBeenCalled();
      expect(onMoved).not.toHaveBeenCalled();
    }
  );
});

describe("moving decks into a folder", () => {
  /** Selects both decks and moves them to "Casual". */
  async function moveBoth(locale: TestLocale = "en") {
    const { user, onMoved } = await openOrganizer("all", locale);
    const decks = screen.getByRole("listbox");
    await user.selectOptions(decks, ["deck-1", "deck-2"]);
    await user.click(
      screen.getByRole("button", {
        name: locale === "fr" ? "Déplacer la sélection (2)" : "Move 2 selected",
      })
    );
    return { decks, onMoved };
  }

  it.each([
    ["en", "2 decks were not moved. They are still selected: try again."],
    [
      "fr",
      "2 decks n’ont pas été déplacés. Ils restent sélectionnés : réessayez.",
    ],
  ] as const)(
    "lost by the network says in %s how many did not move and keeps them selected",
    async (locale, text) => {
      server.use(http.patch("/api/decks/folders", refuse(0)));

      const { decks, onMoved } = await moveBoth(locale);

      expect(await screen.findByRole("alert")).toHaveTextContent(text);
      expect(decks).toHaveValue(["deck-1", "deck-2"]);
      await waitFor(() =>
        expect(within(document.body).getByRole("alert")).toBeVisible()
      );
      expect(onMoved).not.toHaveBeenCalled();
    }
  );
});

describe("the list of folders", () => {
  it.each([0, 500])(
    "that cannot be read (%i) says so and is read at the next press",
    async (status) => {
      server.use(http.get("/api/deck-folders", refuse(status), { once: true }));
      const user = userEvent.setup();
      renderWithProviders(
        <DeckFolderControls
          decks={DECKS}
          filterId="all"
          onFilterChange={vi.fn()}
          onMoved={vi.fn()}
        />
      );

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Your folders could not be loaded."
      );
      await user.click(screen.getByRole("button", { name: "Try again" }));

      expect(
        await screen.findByRole("button", { name: "Casual" })
      ).toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    }
  );

  // I-117 requirement 6.1.
  it("is a row of tabs at least 44 px each way under a finger", async () => {
    await openOrganizer();

    for (const name of ["All decks", "Unfiled", "Casual"])
      expect(screen.getByRole("button", { name })).toHaveClass(
        "[@media(pointer:coarse)]:h-11",
        "[@media(pointer:coarse)]:min-w-11"
      );
  });
});
