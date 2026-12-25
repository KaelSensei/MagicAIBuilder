import { beforeEach, describe, expect, it } from "vitest";
import {
  BUILDER_PANELS_STORAGE_KEY,
  readBesidePanel,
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

describe("readBesidePanel", () => {
  it.each([
    ["nothing", undefined],
    ["null", null],
    ["text", "stats"],
    ["the deck, which is always there", { beside: "deck" }],
  ])("answers the search on %s", (_label, persisted) => {
    expect(readBesidePanel(persisted)).toBe("search");
  });
});
