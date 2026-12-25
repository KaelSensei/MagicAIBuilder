/** The texts the offline page ships (I-19 slice 3). */
import { expect, it } from "vitest";
import { offlineMessagesOf } from "./offline-messages";

it("keeps the texts the page shows and leaves the rest of the catalogue out", () => {
  const shipped = offlineMessagesOf({
    offline: { action: "Save" },
    common: { actions: { close: "Close" }, errors: { any: "Error" } },
    dialogs: { cancel: "Cancel", rename: "Rename" },
    deck: {
      share: { cardCountLabel: "cards", title: "Share" },
      stats: { tokenKind: "token", lands: "Lands" },
    },
    landing: { hero: "Build" },
  });

  expect(shipped).toEqual({
    offline: { action: "Save" },
    common: { actions: { close: "Close" } },
    dialogs: { cancel: "Cancel" },
    deck: {
      share: { cardCountLabel: "cards" },
      stats: { tokenKind: "token" },
    },
  });
});
