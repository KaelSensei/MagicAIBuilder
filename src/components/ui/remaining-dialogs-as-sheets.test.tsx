/**
 * The dialogs outside the deck tools on a phone: a sheet anchored to the
 * bottom edge (I-117 requirement 5.1), the centred box from `sm` up (5.2).
 * Also the accessible name of the shopping list and proxy export close
 * buttons, which had an icon and nothing else.
 *
 * jsdom applies no media query, so these tests pin the classes that carry the
 * layout, as `src/components/deck/dialogs-as-sheets.test.tsx` does for the
 * deck dialogs. Escape still closes each dialog.
 *
 * Sociable: the real dialogs inside the shared providers; the network is a
 * `fetch` that never answers, so no dialog leaves its loading state.
 */
import { cleanup, fireEvent, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PrintingSelectorModal } from "@/components/card/PrintingSelectorModal";
import { PrintingDeckUsage } from "@/components/collection/PrintingDeckUsage";
import { ProxyExportModal } from "@/components/deck/ProxyExportModal";
import { ShoppingListModal } from "@/components/deck/ShoppingListModal";
import { KeyboardShortcutsModal } from "@/components/layout/KeyboardShortcutsModal";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";
import { useUIStore } from "@/lib/ui/store";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { renderWithProviders } from "@/test/render";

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
  /** The `sm:` classes that keep today's desktop size. */
  readonly desktopSize: readonly string[];
  readonly render: (onClose: () => void) => ReactElement;
  readonly open?: () => void;
  /** How the test knows Escape closed it, when no `onClose` is passed. */
  readonly isClosed?: () => boolean;
}

const CASES: readonly DialogCase[] = [
  {
    name: "onboarding",
    desktopSize: ["sm:w-[480px]", "sm:max-w-[92vw]"],
    render: (onClose) => (
      <OnboardingWizard onComplete={vi.fn()} onSkip={onClose} />
    ),
  },
  {
    name: "keyboard shortcuts",
    desktopSize: ["sm:w-[460px]", "sm:max-w-[90vw]"],
    render: () => {
      useUIStore.setState({ showKeyboardModal: true });
      return <KeyboardShortcutsModal />;
    },
    isClosed: () => !useUIStore.getState().showKeyboardModal,
  },
  {
    name: "printing selector",
    desktopSize: ["max-w-5xl", "sm:max-h-[90vh]"],
    render: (onClose) => (
      <PrintingSelectorModal
        card={aScryfallCard({ name: "Sol Ring" })}
        onSelect={vi.fn()}
        onClose={onClose}
      />
    ),
  },
  {
    name: "printing deck usage",
    desktopSize: ["sm:w-[min(28rem,calc(100vw-2rem))]", "sm:max-h-[80vh]"],
    render: () => <PrintingDeckUsage scryfallId="sol-ring" cardName="Sol Ring" />,
    open: () => fireEvent.click(screen.getByRole("button")),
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
  useUIStore.setState({ showKeyboardModal: false });
});

describe.each(CASES)("the $name dialog", (dialogCase) => {
  it("is a full-width sheet from the bottom edge on a phone", () => {
    const dialog = openCase(dialogCase, vi.fn());

    for (const cls of PHONE_SHEET) expect(dialog).toHaveClass(cls);
    expect(dialog).not.toHaveClass("max-h-[90vh]");
  });

  it("keeps its centred box and size from sm up", () => {
    const dialog = openCase(dialogCase, vi.fn());

    for (const cls of DESKTOP_CENTRED) expect(dialog).toHaveClass(cls);
    for (const cls of dialogCase.desktopSize) expect(dialog).toHaveClass(cls);
  });

  it("still closes on Escape", () => {
    const onClose = vi.fn();
    const dialog = openCase(dialogCase, onClose);

    fireEvent.keyDown(dialog, { key: "Escape" });

    if (dialogCase.isClosed) {
      expect(dialogCase.isClosed()).toBe(true);
    } else if (dialogCase.open) {
      expect(screen.queryByRole("dialog")).toBeNull();
    } else {
      expect(onClose).toHaveBeenCalled();
    }
  });
});

describe("the onboarding dialog's skip button", () => {
  it("gives a 44 px target on a coarse pointer", () => {
    openCase(CASES[0], vi.fn());

    expect(
      screen.getByRole("button", { name: "Skip tutorial" })
    ).toHaveClass(
      "[@media(pointer:coarse)]:min-h-11",
      "[@media(pointer:coarse)]:min-w-11"
    );
  });
});

const CLOSE_NAMES = [
  { locale: "en", name: "Close" },
  { locale: "fr", name: "Fermer" },
] as const;

describe.each(CLOSE_NAMES)("in $locale, the close button", ({ locale, name }) => {
  it("of the shopping list is found by its name", () => {
    renderWithProviders(
      <ShoppingListModal
        deck={DECK}
        ownedQuantities={{}}
        ownerId="owner"
        onClose={vi.fn()}
      />,
      { locale }
    );

    expect(screen.getByRole("button", { name })).toBeInTheDocument();
  });

  it("of the proxy export is found by its name", () => {
    renderWithProviders(<ProxyExportModal deck={DECK} onClose={vi.fn()} />, {
      locale,
    });

    expect(screen.getByRole("button", { name })).toBeInTheDocument();
  });
});
