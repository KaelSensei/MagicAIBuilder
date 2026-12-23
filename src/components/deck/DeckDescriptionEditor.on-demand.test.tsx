/**
 * The primer editor loads on demand (I-71 slice 7): what a press shows before
 * its code arrives, and that leaving that state saves nothing, although a
 * press outside the loaded editor saves.
 *
 * The store is the real one; no request leaves the test. The editor's code is
 * its real dynamic `import()`, asked for by the press below.
 */
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { DeckDescriptionEditor } from "./DeckDescriptionEditor";

it("shows a loading dialog first, saves nothing when the player leaves it, then opens with focus on the text", async () => {
  const fetchSpy = vi.spyOn(globalThis, "fetch");
  const user = userEvent.setup();
  renderWithProviders(<DeckDescriptionEditor deckId="deck-1" description="" />);
  const edit = screen.getByRole("button", { name: "Edit description" });
  edit.focus();

  fireEvent.click(edit);
  expect(
    screen.getByRole("dialog", { name: "Edit description" })
  ).toContainElement(screen.getByRole("status"));
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(fetchSpy).not.toHaveBeenCalled();
  await waitFor(() => expect(edit).toHaveFocus());

  fireEvent.click(edit);
  const source = await screen.findByRole("textbox", { name: /markdown/i });
  await waitFor(() => expect(source).toHaveFocus());
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  await waitFor(() => expect(edit).toHaveFocus());
  expect(fetchSpy).not.toHaveBeenCalled();
});
