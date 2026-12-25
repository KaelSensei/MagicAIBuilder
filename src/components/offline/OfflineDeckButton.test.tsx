/**
 * The button that opens the offline dialog, whose window and code load on the
 * first press (I-19 requirement 1.1, I-71 slice 7).
 *
 * The real button and catalogs; the dialog's chunk is one the test settles by
 * hand, holding a stand-in, since `OfflineDeckDialog.test.tsx` tests the dialog.
 */
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { logger } from "@/lib/logger";
import { renderWithIntl } from "@/test/render-with-intl";
import { OfflineDeckButton } from "./OfflineDeckButton";
import type { OfflineDeckDialogProps } from "./OfflineDeckDialog";

function StandIn({ deck }: OfflineDeckDialogProps) {
  return <dialog open aria-label={deck.name} />;
}

function renderButton() {
  const chunk = controlledImport<typeof StandIn>();
  renderWithIntl(
    <OfflineDeckButton
      deck={{ id: "deck-1", name: "Goblin Night" }}
      code={onDemandPart("OfflineDeckDialog", chunk.importCode)}
    />,
    { locale: "en" }
  );
  const button = screen.getByRole("button", { name: "Save for offline" });
  return { user: userEvent.setup(), chunk, button };
}

afterEach(() => {
  vi.restoreAllMocks();
});

it("says it is loading after the press, then opens the dialog", async () => {
  const { user, chunk, button } = renderButton();
  expect(button).toHaveAttribute("aria-busy", "false");

  await user.click(button);
  expect(button).toHaveAttribute("aria-busy", "true");
  expect(screen.getByText("Loading…")).toHaveRole("status");

  await act(async () => chunk.calls.at(-1)?.resolve(StandIn));
  expect(screen.getByRole("dialog", { name: "Goblin Night" })).toBeVisible();
  expect(button).toHaveAttribute("aria-busy", "false");
});

it("says that the dialog did not load, and loads it again on the next press", async () => {
  vi.spyOn(logger, "error").mockImplementation(() => undefined);
  const { user, chunk, button } = renderButton();

  await user.click(button);
  await act(async () => chunk.calls.at(-1)?.reject(aChunkLoadError()));
  expect(await screen.findByRole("alert")).toBeVisible();

  await user.click(button);
  await act(async () => chunk.calls.at(-1)?.resolve(StandIn));
  await waitFor(() => expect(screen.getByRole("dialog")).toBeVisible());
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
