/**
 * I-40 slice 3: the install help page explains, in the reader's language, how
 * to install the app on each platform, and never prompts.
 *
 * Requirement 2.5 of `docs/product/specs/i40-installable-app-and-card-scanning.md`:
 * text steps per platform, English and French, no automatic banner, no prompt
 * and no hint that comes back after it is dismissed.
 */
import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl, type TestLocale } from "@/test/render-with-intl";
import { InstallHelpView } from "./InstallHelpView";

/**
 * The browser's answer to a media query, for a page that runs in an
 * installed app window (`standalone`) or in a browser tab.
 */
function displayModeIs(mode: "standalone" | "browser") {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query === "(display-mode: standalone)" && mode === "standalone",
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
  );
}

/** The numbered steps of one platform's section, as a screen reader lists them. */
function stepsUnder(sectionName: string): readonly string[] {
  const section = screen.getByRole("region", { name: sectionName });
  return within(within(section).getByRole("list"))
    .getAllByRole("listitem")
    .map((step) => step.textContent ?? "");
}

function renderHelp(locale: TestLocale = "en") {
  return renderWithIntl(<InstallHelpView />, { locale });
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("the install help page, in English", () => {
  it("explains installing on iPhone and iPad with Safari, in Safari's own words", () => {
    renderHelp();

    expect(
      screen.getByRole("heading", { level: 1, name: "Install MagicAIBuilder" })
    ).toBeInTheDocument();
    expect(stepsUnder("iPhone and iPad, with Safari")).toEqual([
      "Open MagicAIBuilder in Safari.",
      "On iPhone, tap the “Page Menu” button first, unless your tabs layout is “Bottom” or “Top”. Then tap “Share”. On iPad, also tap “View More” after “Share”.",
      "Tap “Add to Home Screen”. If it is not in the list, scroll to the bottom, tap “Edit Actions” and add it.",
      "Turn on “Open as Web App”, then tap “Add”.",
    ]);
  });

  it("explains installing on Android with Chrome, in Chrome's own words", () => {
    renderHelp();

    expect(stepsUnder("Android, with Chrome")).toEqual([
      "Open MagicAIBuilder in Chrome.",
      "To the right of the address bar, tap “More”, then “Install and create shortcut”.",
      "Tap “Install”, then follow the on-screen instructions.",
    ]);
  });

  it("explains installing on a computer with Chrome and with Edge", () => {
    renderHelp();

    expect(stepsUnder("Computer, with Chrome")).toEqual([
      "Open MagicAIBuilder in Chrome.",
      "Select “Install” in the address bar. If it is not there, select “More” at the top right, then “Cast, save, and share”, then “Install page as app”.",
      "Follow the on-screen instructions.",
    ]);
    expect(stepsUnder("Computer, with Edge")).toEqual([
      "Open MagicAIBuilder in Edge.",
      "Select the “App available” icon in the address bar.",
      "Select “Install”.",
    ]);
  });

  it("says what to do when the browser offers no install, and that installing is optional", () => {
    renderHelp();

    const noInstall = screen.getByRole("region", {
      name: "When your browser offers no install",
    });
    expect(
      within(noInstall).getByText(
        "If your browser shows none of these steps, it may not install sites. Open MagicAIBuilder in one of the browsers above to install it."
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Installing is optional: every feature also works in a browser tab."
      )
    ).toBeInTheDocument();
  });
});

describe("the install help page, in French", () => {
  it("explains each platform from the French catalogue, in each browser's French words", () => {
    renderHelp("fr");

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Installer MagicAIBuilder",
      })
    ).toBeInTheDocument();
    expect(stepsUnder("iPhone et iPad, avec Safari")).toEqual([
      "Ouvrez MagicAIBuilder dans Safari.",
      "Sur l’iPhone, touchez d’abord le bouton « Menu de la page », sauf si vos onglets sont disposés « En bas » ou « En haut ». Touchez ensuite « Partager ». Sur l’iPad, touchez aussi « En voir plus » après « Partager ».",
      "Touchez « Sur l’écran d’accueil ». Si cette option n’apparaît pas, faites défiler la liste jusqu’en bas, touchez « Modifier les actions » et ajoutez-la.",
      "Activez « Ouvrir comme app web », puis touchez « Ajouter ».",
    ]);
    expect(stepsUnder("Android, avec Chrome")).toEqual([
      "Ouvrez MagicAIBuilder dans Chrome.",
      "À droite de la barre d’adresse, appuyez sur « Plus », puis sur « Installer et créer un raccourci ».",
      "Appuyez sur « Installer », puis suivez les instructions à l’écran.",
    ]);
    expect(stepsUnder("Ordinateur, avec Chrome")).toEqual([
      "Ouvrez MagicAIBuilder dans Chrome.",
      "Sélectionnez « Installer » dans la barre d’adresse. S’il n’y est pas, sélectionnez « Plus » en haut à droite, puis « Caster, enregistrer et partager », puis « Installer la page en tant qu’appli ».",
      "Suivez les instructions à l’écran.",
    ]);
    expect(stepsUnder("Ordinateur, avec Edge")).toEqual([
      "Ouvrez MagicAIBuilder dans Edge.",
      "Sélectionnez l’icône « Application disponible » dans la barre d’adresse.",
      "Sélectionnez « Installer ».",
    ]);
    expect(
      screen.getByRole("region", {
        name: "Si votre navigateur ne propose pas d’installation",
      })
    ).toBeInTheDocument();
  });
});

describe("the install help page never prompts", () => {
  it("offers no button and stores nothing in the browser, so no prompt or dismissed hint can exist", () => {
    displayModeIs("browser");
    renderHelp();

    expect(screen.queryAllByRole("button")).toEqual([]);
    expect(window.localStorage).toHaveLength(0);
    expect(window.sessionStorage).toHaveLength(0);
  });

  it("says nothing about the installed app in a browser tab", () => {
    displayModeIs("browser");
    renderHelp();

    expect(
      screen.queryByText("You are already using the installed app.")
    ).not.toBeInTheDocument();
  });

  it("tells a player in the installed app window that it is installed already", () => {
    displayModeIs("standalone");
    renderHelp("fr");

    expect(
      screen.getByText("Vous utilisez déjà l’application installée.")
    ).toBeInTheDocument();
  });

  it("still renders where the browser cannot answer a media query", () => {
    renderHelp();

    expect(
      screen.queryByText("You are already using the installed app.")
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Android, with Chrome" })
    ).toBeInTheDocument();
  });
});
