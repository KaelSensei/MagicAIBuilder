import { beforeEach, describe, expect, it } from "vitest";
import {
  BUILDER_PANELS_STORAGE_KEY,
  readBuilderPanels,
  useBuilderPanelsPreferencesStore,
} from "./builder-panels-preferences";

beforeEach(() => {
  useBuilderPanelsPreferencesStore.setState(
    useBuilderPanelsPreferencesStore.getInitialState(),
    true
  );
  localStorage.clear();
});

describe("the panel beside the deck on a tablet (I-117 requirement 3.4)", () => {
  it("is the search until the player chooses", () => {
    expect(useBuilderPanelsPreferencesStore.getState().beside).toBe("search");
  });

  it("comes back on the next visit", async () => {
    useBuilderPanelsPreferencesStore.getState().showBeside("stats");
    const stored = localStorage.getItem(BUILDER_PANELS_STORAGE_KEY);
    useBuilderPanelsPreferencesStore.setState({ beside: "search" });
    localStorage.setItem(BUILDER_PANELS_STORAGE_KEY, stored ?? "null");

    await useBuilderPanelsPreferencesStore.persist.rehydrate();

    expect(useBuilderPanelsPreferencesStore.getState().beside).toBe("stats");
  });
});

describe("the card panel (I-37 requirement 6.1)", () => {
  it("is closed until the player opens it, and comes back open on the next visit", async () => {
    const isOpen = () =>
      useBuilderPanelsPreferencesStore.getState().isCardPanelOpen;
    expect(isOpen()).toBe(false);

    useBuilderPanelsPreferencesStore.getState().toggleCardPanel();
    const stored = localStorage.getItem(BUILDER_PANELS_STORAGE_KEY);
    useBuilderPanelsPreferencesStore.getState().toggleCardPanel();
    expect(isOpen()).toBe(false);
    localStorage.setItem(BUILDER_PANELS_STORAGE_KEY, stored ?? "null");

    await useBuilderPanelsPreferencesStore.persist.rehydrate();

    expect(isOpen()).toBe(true);
  });
});

describe("readBuilderPanels", () => {
  it.each([
    ["nothing", undefined],
    ["null", null],
    ["text", "stats"],
    ["the deck, which is always there", { beside: "deck" }],
    ["a card panel that is not open or closed", { isCardPanelOpen: "yes" }],
  ])("answers the search and no card panel on %s", (_label, persisted) => {
    expect(readBuilderPanels(persisted)).toEqual({
      beside: "search",
      isCardPanelOpen: false,
    });
  });
});
