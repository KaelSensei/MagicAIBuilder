/**
 * The phone's More sheet (I-37 requirement 11.2): every action of the deck in
 * one list, opened from the toolbar.
 *
 * Sociable: the real toolbar, sheet, comparison panel and deck store; MSW
 * answers the two decks a comparison reads.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { BuilderPhoneControls } from "./BuilderPhoneControls";
import { builderMoreSheetCode } from "./BuilderMoreSheetSlot";

const onPlaytest = vi.fn();
const onExport = vi.fn();
const onShare = vi.fn();

function Controls({ deckId }: { readonly deckId: string }) {
  const [stats, setStats] = useState(false);
  const statsRef = useRef<HTMLElement>(null);
  return (
    <>
      <section
        ref={statsRef}
        aria-label="Statistics"
        tabIndex={-1}
        hidden={!stats}
      />
      <BuilderPhoneControls
        deckId={deckId}
        activePanel={stats ? "stats" : "deck"}
        onShowPanel={(panel) => setStats(panel === "stats")}
        statsPanelRef={statsRef}
        onQuickAdd={vi.fn()}
        onLayout={vi.fn()}
        layoutButtonRef={{ current: null }}
        onPlaytest={onPlaytest}
        onExport={onExport}
        onShare={deckId === GUEST_DECK_ID ? undefined : onShare}
      >
        <button type="button">Bulk Edit</button>
      </BuilderPhoneControls>
    </>
  );
}

async function openMore(deckId = "one", locale: TestLocale = "en") {
  renderWithProviders(<Controls deckId={deckId} />, { locale });
  await userEvent.click(
    screen.getByRole("button", { name: locale === "fr" ? "Plus" : "More" })
  );
  return within(await screen.findByRole("dialog"));
}

const rows = (sheet: Awaited<ReturnType<typeof openMore>>) =>
  sheet
    .getAllByRole("button")
    .map((row) => row.textContent)
    .filter((name) => name !== "");

// The chunk is there, as once the page is idle.
beforeAll(() => builderMoreSheetCode.load());

beforeEach(() => {
  vi.clearAllMocks();
  useDeckStore.setState(
    {
      ...useDeckStore.getInitialState(),
      decks: {
        one: aDeck({ id: "one", name: "One" }),
        two: aDeck({ id: "two", name: "Two" }),
      },
    },
    true
  );
});

describe("the phone's More sheet", () => {
  it("lists the deck's actions, then the ones the page hands over", async () => {
    const sheet = await openMore();

    expect(rows(sheet)).toEqual([
      "Statistics",
      "Playtest",
      "Share",
      "Compare",
      "Export",
      "Bulk Edit",
    ]);
  });

  it("speaks French", async () => {
    const sheet = await openMore("one", "fr");

    expect(rows(sheet).slice(0, 5)).toEqual([
      "Statistiques",
      "Tester",
      "Partager",
      "Comparer",
      "Exporter",
    ]);
  });

  it("offers a guest neither a share link nor a comparison", async () => {
    const sheet = await openMore(GUEST_DECK_ID);

    expect(rows(sheet)).toEqual([
      "Statistics",
      "Playtest",
      "Export",
      "Bulk Edit",
    ]);
  });

  it("offers no comparison to a player with one deck", async () => {
    useDeckStore.setState({ decks: { one: aDeck({ id: "one" }) } });

    expect(rows(await openMore())).not.toContain("Compare");
  });

  it("closes, shows the statistics and gives them the focus", async () => {
    const sheet = await openMore();

    await userEvent.click(sheet.getByRole("button", { name: "Statistics" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    // Radix hands the focus back after a timeout: it must stay in the panel.
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(screen.getByRole("region", { name: "Statistics" })).toHaveFocus();
    expect(screen.getByRole("button", { name: "Deck" })).toBeInTheDocument();
  });

  it.each([
    ["Playtest", onPlaytest],
    ["Share", onShare],
    ["Export", onExport],
  ])(
    "closes before %s acts, with the focus on More for the way back",
    async (name, act) => {
      let focusedThen: Element | null = null;
      let sheetThen: Element | null = null;
      act.mockImplementation(() => {
        focusedThen = document.activeElement;
        sheetThen = screen.queryByRole("dialog");
      });
      const sheet = await openMore();

      await userEvent.click(sheet.getByRole("button", { name }));

      expect(act).toHaveBeenCalledTimes(1);
      expect(sheetThen).toBeNull();
      expect(focusedThen).toBe(screen.getByRole("button", { name: "More" }));
    }
  );

  it("compares the open deck with another, in the same sheet", async () => {
    const sheet = await openMore("two");

    await userEvent.click(sheet.getByRole("button", { name: "Compare" }));

    expect(screen.getByRole("dialog", { name: "Compare" })).toBeInTheDocument();
    expect(sheet.getByLabelText("First deck")).toHaveValue("two");
    expect(sheet.getByLabelText("Second deck")).toHaveValue("one");
  });

  it("gives the focus back to More on Escape", async () => {
    await openMore();

    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "More" })).toHaveFocus()
    );
  });
});
