/**
 * The deck dialogs on a phone: a sheet anchored to the bottom edge (I-117
 * requirement 5.1), the centred box from `sm` up (5.2).
 *
 * jsdom applies no media query, so these tests pin the classes that carry the
 * layout: the phone sheet classes, the `sm:` classes that restore today's
 * centred box, a box that scrolls and a footer that sticks to its bottom at
 * every width, and a close button big enough for a thumb. Escape still closes
 * each dialog. `e2e/first-visit-builder.spec.ts` measures the same in a
 * browser, in windows 600 and 800 px high.
 *
 * Sociable: the real dialogs inside the shared providers; the network is a
 * `fetch` that never answers, so no dialog leaves its loading state.
 */
import { cleanup, fireEvent, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { BulkEditOpener } from "./testing/bulk-edit-opener";
import { ImportDialog } from "./ImportDialog";
import { ProxyExportModal } from "./ProxyExportModal";
import { ShoppingListModal } from "./ShoppingListModal";

const DECK = aDeck({
  cards: [
    aDeckCard({ id: "sol-ring-row", name: "Sol Ring", category: "ramp" }),
  ],
});

/** The classes that make a dialog a bottom sheet below `sm`. */
const PHONE_SHEET = ["inset-x-0", "bottom-0", "w-full", "max-h-dvh"];
/** The classes that put it back in the middle of the screen from `sm` up. */
const DESKTOP_CENTRED = [
  "sm:left-1/2",
  "sm:top-1/2",
  "sm:-translate-x-1/2",
  "sm:-translate-y-1/2",
];

interface DialogCase {
  readonly name: string;
  readonly desktopWidth: string;
  readonly render: (onClose: () => void) => ReactElement;
  readonly open?: () => void;
}

const CASES: readonly DialogCase[] = [
  {
    name: "import",
    desktopWidth: "sm:w-[480px]",
    render: (onClose) => (
      <ImportDialog open onOpenChange={(open) => !open && onClose()} />
    ),
  },
  {
    name: "bulk edit",
    desktopWidth: "sm:w-[580px]",
    render: () => (
      <BulkEditOpener deck={DECK} />
    ),
    open: () =>
      fireEvent.click(screen.getByRole("button", { name: "Open bulk edit" })),
  },
  {
    name: "shopping list",
    desktopWidth: "sm:w-[520px]",
    render: (onClose) => (
      <ShoppingListModal
        deck={DECK}
        ownedQuantities={{}}
        ownerId="owner"
        onClose={onClose}
      />
    ),
  },
  {
    name: "proxy export",
    desktopWidth: "sm:w-[460px]",
    render: (onClose) => <ProxyExportModal deck={DECK} onClose={onClose} />,
  },
];

function openCase(dialogCase: DialogCase, onClose: () => void): HTMLElement {
  renderWithProviders(dialogCase.render(onClose));
  dialogCase.open?.();
  return screen.getByRole("dialog");
}

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise<Response>(() => {}))
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe.each(CASES)("the $name dialog", (dialogCase) => {
  it("is a full-width sheet from the bottom edge on a phone", () => {
    const dialog = openCase(dialogCase, vi.fn());

    for (const cls of PHONE_SHEET) expect(dialog).toHaveClass(cls);
    expect(dialog).not.toHaveClass("max-h-[90vh]");
  });

  it("keeps its centred box and width from sm up", () => {
    const dialog = openCase(dialogCase, vi.fn());

    for (const cls of DESKTOP_CENTRED) expect(dialog).toHaveClass(cls);
    expect(dialog).toHaveClass(dialogCase.desktopWidth);
  });

  // A window can be lower than the dialog at any width: a long import could not be confirmed
  // with the mouse at 1280x800 (first-visit report of 2026-12-26, defect 1).
  it("never grows past the window, and scrolls from sm up too", () => {
    const dialog = openCase(dialogCase, vi.fn());

    expect(dialog.className).toMatch(/(^| )sm:max-h-\S+/);
    expect(dialog).toHaveClass("overflow-y-auto");
    expect(dialog).not.toHaveClass("overflow-hidden");
  });

  it("keeps its actions in a footer stuck to the bottom at every width, above the safe area", () => {
    const dialog = openCase(dialogCase, vi.fn());

    const footer = dialog.querySelector(".sticky");
    expect(footer).not.toBeNull();
    // It sticks inside the dialog's padding, so a padded dialog lowers it by as much: the body
    // showed again under the buttons.
    const isPadded = dialog.classList.contains("p-6");
    expect(footer).toHaveClass(isPadded ? "-bottom-6" : "bottom-0");
    expect(footer).toHaveClass(
      isPadded ? "max-sm:safe-pb-6" : "max-sm:safe-pb-4"
    );
    expect(footer).not.toHaveClass("sm:static");
    expect(footer?.querySelector("button")).not.toBeNull();
  });

  it("gives its close button a 44 px target on a coarse pointer", () => {
    const dialog = openCase(dialogCase, vi.fn());

    // The close button is the first control of every dialog's header.
    const close = dialog.querySelector("button");
    expect(close).toHaveClass(
      "[@media(pointer:coarse)]:min-h-11",
      "[@media(pointer:coarse)]:min-w-11"
    );
  });

  it("still closes on Escape", () => {
    const onClose = vi.fn();
    const dialog = openCase(dialogCase, onClose);

    fireEvent.keyDown(dialog, { key: "Escape" });

    if (dialogCase.open) {
      expect(screen.queryByRole("dialog")).toBeNull();
    } else {
      expect(onClose).toHaveBeenCalled();
    }
  });
});
