/**
 * The empty states of the site (I-64 slice 8, requirement 5.1): each says what
 * its area is for, offers one action and has one link to the help. Those of the
 * first run (I-39) only had to gain the link.
 *
 * Each entry renders the real component, empty. `HelpLink.test.tsx` holds every
 * link to a page that exists. The empty states that need a whole proposal or a
 * whole page are pinned beside them: `DeckCompletion.test.tsx`,
 * `SubstituteDialog.test.tsx` and `PreconDeckView.test.tsx`.
 */
import type { ReactElement } from "react";
import { DndContext } from "@dnd-kit/core";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { MyReports } from "@/components/bug-report/MyReports";
import { AcquisitionPlanPanel } from "@/components/collection/AcquisitionPlanPanel";
import { EmptyCollection } from "@/components/collection/EmptyCollection";
import { CommanderDecksView } from "@/components/community/CommanderDecksView";
import { SavedDeckLibrary } from "@/components/community/SavedDeckLibrary";
import { CardPackagesContent } from "@/components/deck/CardPackagesContent";
import { EmptyLibraryPanel } from "@/components/deck/EmptyLibraryPanel";
import { MainZoneContent } from "@/components/deck/MainZoneContent";
import { OpeningSimulationVersion } from "@/components/deck/OpeningSimulationVersion";
import { PlaytestChanges } from "@/components/deck/PlaytestChanges";
import { RuleZeroSheetEditor } from "@/components/deck/RuleZeroSheetEditor";
import { SecondaryZoneContent } from "@/components/deck/SecondaryZoneContent";
import { SnapshotList } from "@/components/deck/SnapshotList";
import { TextView } from "@/components/deck/TextView";
import { StartPanel } from "@/components/onboarding/StartPanel";
import { PublicProfileView } from "@/components/profile/PublicProfileView";
import { ApiKeysPageClient } from "@/components/settings/ApiKeysPageClient";
import { PinnedPrintings } from "@/components/settings/printings/PinnedPrintings";
import { PlayerStatsSections } from "@/components/stats/PlayerStatsSections";
import {
  buildAllDecksReport,
  buildPlayerStatsReport,
} from "@/lib/deck/player-stats-report";
import { AppRouter } from "@/test/app-router";
import { aDeck } from "@/test/builders/deck";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";

const nothing = vi.fn();
const DECK = aDeck({ cards: [] });
const PLAYER = {
  user: { id: "ada" },
  expires: "2099-01-01T00:00:00.000Z",
} as const;

setupMsw(
  http.get("/api/collection/acquisition-plan", () =>
    HttpResponse.json({ deckCount: 0, decks: [], items: [] })
  ),
  http.get("/api/community/deck-folders", () =>
    HttpResponse.json({ folders: [], unfiled: [] })
  ),
  http.get("/api/community/card-packages", () => HttpResponse.json([])),
  http.get(`/api/decks/${DECK.id}/playtest-sessions`, () =>
    HttpResponse.json({ sessions: [] })
  ),
  http.get("/api/user/api-keys", () => HttpResponse.json({ keys: [] })),
  http.get("/api/user/help-panels", () =>
    HttpResponse.json({ dismissed: ["api-keys"] })
  ),
  http.get("/api/user/printing-pins", () => HttpResponse.json({ pins: [] }))
);

const profile = {
  id: "user-1",
  name: "Totoro",
  username: "totoro",
  image: null,
  createdAt: "2026-08-23T12:00:00Z",
  decks: [],
  followerCount: 0,
  followingCount: 0,
  isFollowing: false,
  isHidden: false,
  badges: [],
};

const zone = (name: "sideboard" | "maybeboard") => (
  <DndContext>
    <SecondaryZoneContent
      zone={name}
      format="commander"
      cards={[]}
      viewMode="list"
      gridCols={4}
      onRemoveCard={nothing}
      moveCardToZone={nothing}
    />
  </DndContext>
);

interface EmptyArea {
  readonly area: string;
  readonly shown: ReactElement;
  /** What the area is for, in the words on screen. */
  readonly says: RegExp;
  /** The control that fills the area, or leads to where it is filled. */
  readonly action?: {
    readonly role: "button" | "link" | "textbox";
    readonly name: string;
  };
  /** The help page its one link opens. */
  readonly help: string;
  /** Pressed first, for an area folded until then. */
  readonly press?: string;
}

const AREAS: readonly EmptyArea[] = [
  // I-39's first run: the link only.
  {
    area: "an empty deck's start panel",
    shown: (
      <StartPanel
        leadsWithCommander
        onSearch={nothing}
        onImport={nothing}
        onSampleOpened={nothing}
        onDismiss={nothing}
      />
    ),
    says: /./,
    help: "getting-started",
  },
  {
    area: "an empty deck as pictures",
    shown: (
      <MainZoneContent
        deck={DECK}
        mainCards={[]}
        viewMode="grid"
        gridCols={4}
        cardGroups={[]}
        violationCardIds={new Set()}
        onRemoveCard={nothing}
        clearCommander={nothing}
        setPartner={nothing}
        clearCompanion={nothing}
        picking={{ isOn: false, ids: new Set(), toggle: nothing }}
      />
    ),
    says: /No cards yet/,
    help: "getting-started",
  },
  {
    area: "an empty deck as text",
    shown: <TextView deck={DECK} cardGroups={[]} />,
    says: /No cards yet/,
    help: "getting-started",
  },
  {
    area: "the deck library",
    shown: (
      <EmptyLibraryPanel
        onCreate={nothing}
        isCreating={false}
        onImport={nothing}
        onOpenWizard={nothing}
      />
    ),
    says: /./,
    action: { role: "button", name: "Create Deck" },
    help: "getting-started",
  },
  // The other areas.
  {
    area: "the collection",
    shown: <EmptyCollection onAddCards={nothing} onImportFile={nothing} />,
    says: /your decks will show which ones you have/,
    action: { role: "button", name: "Add cards" },
    help: "cards-you-own",
  },
  {
    area: "the acquisition plan",
    shown: <AcquisitionPlanPanel />,
    press: "Acquisition plan",
    says: /lists the cards your decks need/,
    action: { role: "link", name: "Open My Decks" },
    help: "cards-you-own",
  },
  {
    area: "the saved public decks",
    shown: <SavedDeckLibrary />,
    says: /Keep here the decks of other players/,
    action: { role: "button", name: "Create folder" },
    help: "share-a-deck",
  },
  {
    area: "one's own public profile",
    shown: <PublicProfileView profile={profile} viewer="owner" />,
    says: /The decks you make public show here/,
    action: { role: "link", name: "Open My Decks" },
    help: "share-a-deck",
  },
  {
    area: "another player's public profile",
    shown: <PublicProfileView profile={profile} viewer="visitor" />,
    says: /The decks this player makes public show here/,
    action: { role: "link", name: "See the official precons" },
    help: "share-a-deck",
  },
  {
    area: "the public decks of a commander, signed in",
    shown: <CommanderDecksView commanderName="Atraxa" decks={[]} canVote />,
    says: /When a player makes one public, it shows here/,
    action: { role: "link", name: "Open My Decks" },
    help: "share-a-deck",
  },
  {
    area: "the public decks of a commander, signed out",
    shown: (
      <CommanderDecksView commanderName="Atraxa" decks={[]} canVote={false} />
    ),
    says: /When a player makes one public, it shows here/,
    action: { role: "link", name: "Start a guest deck" },
    help: "share-a-deck",
  },
  {
    area: "the snapshots of a deck",
    shown: (
      <SnapshotList
        view="empty"
        snapshots={[]}
        loadError={null}
        currentCardCount={0}
        onRetry={nothing}
        onSave={nothing}
        onDelete={nothing}
        onRestore={nothing}
        onPlay={nothing}
      />
    ),
    says: /A snapshot keeps the deck as it is today/,
    action: { role: "button", name: "Save snapshot" },
    help: "glossary#snapshot",
  },
  {
    area: "the public card packages",
    shown: <CardPackagesContent deckId="deck-1" cards={[]} />,
    says: /Players share groups of cards here/,
    action: { role: "button", name: "Make one from this deck" },
    help: "glossary#package",
  },
  {
    area: "the player's own card packages",
    shown: <CardPackagesContent deckId="deck-1" cards={[]} />,
    press: "My packages",
    says: /A package is a group of cards you keep/,
    action: { role: "button", name: "Make one from this deck" },
    help: "glossary#package",
  },
  {
    area: "the sideboard",
    shown: zone("sideboard"),
    says: /The sideboard keeps cards beside the main deck\. Drop cards here/,
    help: "getting-started",
  },
  {
    area: "Considering",
    shown: zone("maybeboard"),
    says: /cards you are still thinking about.* Drop cards here/,
    help: "glossary#considering",
  },
  {
    area: "the Rule 0 sheet",
    shown: (
      <RuleZeroSheetEditor
        initial={{
          speed: "core",
          winConditions: [],
          combos: { present: false, note: "" },
          extraTurns: { present: false, note: "" },
          resourceDenial: { present: false, note: "" },
          proxyCount: 0,
          houseRules: "",
        }}
        deck={aDeck()}
        empty
        saving={false}
        problem={null}
        saved={false}
        onSave={nothing}
      />
    ),
    says: /Record what you want the table to know/,
    action: { role: "textbox", name: "House rules" },
    help: "brackets-and-game-changers",
  },
  {
    area: "the changes since the last playtest",
    shown: (
      <PlaytestChanges
        deckId={DECK.id}
        currentDeck={DECK}
        savedListsRevision={0}
      />
    ),
    says: /Playtest it and record the result/,
    help: "getting-started",
  },
  {
    area: "the versions to compare opening hands with",
    shown: (
      <OpeningSimulationVersion
        versions={{ kind: "list", versions: [] }}
        chosen={null}
        chosenId={null}
        onChoose={nothing}
      />
    ),
    says: /Press Save in History/,
    help: "glossary#snapshot",
  },
  {
    area: "the statistics of a player's decks",
    shown: (
      <PlayerStatsSections
        report={buildAllDecksReport({ years: [2026], decks: [], rows: [] })}
      />
    ),
    says: /This page sums up your decks/,
    action: { role: "link", name: "Open My Decks" },
    help: "getting-started",
  },
  {
    area: "one year's statistics of a player without a deck",
    shown: (
      <PlayerStatsSections
        report={buildPlayerStatsReport({
          year: 2026,
          years: [2026],
          decks: [],
          rows: [],
        })}
      />
    ),
    says: /This page sums up your decks/,
    action: { role: "link", name: "Open My Decks" },
    help: "getting-started",
  },
  {
    area: "the player's problem reports",
    // The button that sends one is the page's, above the list.
    shown: <MyReports reports={[]} limit={50} />,
    says: /its progress and our answer show here/,
    help: "troubleshooting",
  },
  {
    area: "the API keys",
    shown: <ApiKeysPageClient dismissedPanels={["api-keys"]} />,
    says: /A key lets a program read your decks or your collection/,
    action: { role: "button", name: "Create key" },
    help: "your-account",
  },
  {
    area: "the pinned printings",
    shown: <PinnedPrintings />,
    says: /You have not pinned a printing yet/,
    help: "choose-a-printing",
  },
];

describe("an empty state", () => {
  it.each(AREAS)(
    "$area: says what it is for, offers one action and links to the help",
    async ({ shown, press, says, action, help }) => {
      // The first run's sample decks ask for the app's router.
      renderWithProviders(<AppRouter>{shown}</AppRouter>, { session: PLAYER });
      if (press !== undefined) {
        await userEvent.click(screen.getByRole("button", { name: press }));
      }

      // Strict: a second help link in the same empty state fails here.
      expect(
        await screen.findByRole("link", { name: /^Help: / })
      ).toHaveAttribute("href", `/help/${help}`);
      expect(document.body).toHaveTextContent(says);
      if (action !== undefined) {
        expect(
          screen.getByRole(action.role, { name: action.name })
        ).toBeVisible();
      }
    }
  );

  it("opens the package form from the public library", async () => {
    renderWithProviders(<CardPackagesContent deckId="deck-1" cards={[]} />);

    await userEvent.click(
      await screen.findByRole("button", { name: "Make one from this deck" })
    );

    expect(screen.getByRole("textbox", { name: "Package name" })).toBeVisible();
  });
});
