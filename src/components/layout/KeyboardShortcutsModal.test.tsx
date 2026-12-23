import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render-with-intl";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { useShortcutPreferencesStore } from "@/lib/ui/shortcut-preferences";
import { useUIStore } from "@/lib/ui/store";
import { KeyboardShortcutsModal } from "./KeyboardShortcutsModal";
import { KeyboardShortcutsTrigger } from "./KeyboardShortcutsTrigger";

/** The deck builder's shortcut wiring: the global hook, a visible trigger and the help. */
function BuilderShortcuts() {
  useKeyboardShortcuts({ searchResults: [], onAddCard: () => undefined });
  return (
    <>
      <KeyboardShortcutsTrigger />
      <KeyboardShortcutsModal />
    </>
  );
}

/** Move the focus back to the page, as clicking an empty area would. */
function focusPage() {
  if (document.activeElement instanceof HTMLElement)
    document.activeElement.blur();
}

beforeEach(() => {
  useShortcutPreferencesStore.getState().setSingleKeyShortcutsEnabled(true);
  useUIStore.getState().setShowKeyboardModal(false);
});

afterEach(() => {
  localStorage.clear();
});

describe("KeyboardShortcutsModal", () => {
  it("turns single-key shortcuts off from the list and back on from the trigger", async () => {
    const user = userEvent.setup();
    renderWithIntl(<BuilderShortcuts />);

    await user.keyboard("?");
    const toggle = screen.getByRole("switch", { name: "Single-key shortcuts" });
    expect(toggle).toBeChecked();

    await user.click(toggle);
    expect(toggle).not.toBeChecked();
    expect(
      useShortcutPreferencesStore.getState().singleKeyShortcutsEnabled
    ).toBe(false);

    act(() => useUIStore.getState().setShowKeyboardModal(false));
    focusPage();
    await user.keyboard("?");
    expect(useUIStore.getState().showKeyboardModal).toBe(false);

    await user.click(screen.getByRole("button", { name: "Shortcuts" }));
    expect(useUIStore.getState().showKeyboardModal).toBe(true);
    await user.click(
      screen.getByRole("switch", { name: "Single-key shortcuts" })
    );
    expect(
      useShortcutPreferencesStore.getState().singleKeyShortcutsEnabled
    ).toBe(true);
  });

  it("lists Ctrl+K and ⌘K as the quick-add shortcut", () => {
    renderWithIntl(<KeyboardShortcutsModal />);
    act(() => useUIStore.getState().setShowKeyboardModal(true));

    const row = screen.getByText("Open quick add").parentElement;
    expect(row).toHaveTextContent(/⌘K\s*\/\s*Ctrl\+K/);
  });

  it.each([
    ["en", "Select every card of the main deck (focus in the deck)"],
    ["fr", "Sélectionner toutes les cartes du deck principal (focus dans le deck)"],
  ] as const)("lists ⌘A and Ctrl+A for the deck's cards (%s)", (locale, label) => {
    renderWithIntl(<KeyboardShortcutsModal />, { locale });
    act(() => useUIStore.getState().setShowKeyboardModal(true));

    const row = screen.getByText(label).parentElement;
    expect(row).toHaveTextContent(/⌘A\s*\/\s*Ctrl\+A/);
  });

  it("explains in French what the switch turns off", async () => {
    renderWithIntl(<KeyboardShortcutsModal />, { locale: "fr" });
    act(() => useUIStore.getState().setShowKeyboardModal(true));

    const toggle = screen.getByRole("switch", {
      name: "Raccourcis à une touche",
    });
    expect(toggle).toHaveAccessibleDescription(/sans Ctrl ni ⌘/);
  });

  it("ends the list with a line saying the playtest has its own keys, shown by ? or its Keys button", () => {
    renderWithIntl(<KeyboardShortcutsModal />);
    act(() => useUIStore.getState().setShowKeyboardModal(true));

    const pointer = screen.getByText(
      "The playtest has its own keys: press ? or its Keys button there to list them."
    );
    const lastEntry = screen.getByText("Open quick add");
    expect(
      lastEntry.compareDocumentPosition(pointer) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(pointer.querySelector("kbd")).toBeNull();
  });

  it("points to the playtest's keys in French", () => {
    renderWithIntl(<KeyboardShortcutsModal />, { locale: "fr" });
    act(() => useUIStore.getState().setShowKeyboardModal(true));

    expect(
      screen.getByText(
        "Le test de jeu a ses propres touches : appuyez sur ? ou sur son bouton Touches pour les afficher."
      )
    ).toBeInTheDocument();
  });

  it("gives its close button at least a 24 px target (WCAG 2.2 SC 2.5.8)", () => {
    renderWithIntl(<KeyboardShortcutsModal />);
    act(() => useUIStore.getState().setShowKeyboardModal(true));

    expect(screen.getByRole("button", { name: "Close" })).toHaveClass(
      "min-h-6",
      "min-w-6"
    );
  });
});
