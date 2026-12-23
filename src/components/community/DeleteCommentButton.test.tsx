/**
 * The Delete button of a comment while its question's code is on its way, and
 * when that code cannot load. The question itself, answered against the route,
 * is in `DeckCommentPanel.test.tsx`.
 */
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { logger } from "@/lib/logger";
import { renderWithIntl } from "@/test/render";
import { DeleteCommentButton } from "./DeleteCommentButton";
import { DeleteCommentDialog } from "./DeleteCommentDialog";

function renderButton() {
  const code = controlledImport<typeof DeleteCommentDialog>();
  const onDelete = vi.fn(async () => null);
  renderWithIntl(
    <DeleteCommentButton
      comment={{ body: "Nice curve!", replies: [] }}
      disabled={false}
      onDelete={onDelete}
      returnFocusFallback={() => null}
      code={onDemandPart("DeleteCommentDialog", code.importCode)}
    />
  );
  return {
    code,
    onDelete,
    user: userEvent.setup(),
    button: screen.getByRole("button", { name: "Delete" }),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the Delete button of a comment", () => {
  it("says it is loading, then asks and deletes nothing by itself", async () => {
    const { code, onDelete, user, button } = renderButton();

    await user.click(button);
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Loading…");
    await act(async () => code.calls[0].resolve(DeleteCommentDialog));

    expect(
      screen.getByRole("dialog", { name: "Delete this comment?" })
    ).toBeVisible();
    expect(onDelete).not.toHaveBeenCalled();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(button).toHaveFocus());
  });

  it("says the question could not load, and tries again at the next press", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const { code, user, button } = renderButton();

    await user.click(button);
    await act(async () => code.calls[0].reject(aChunkLoadError()));
    expect(screen.getByRole("alert")).toHaveTextContent("This could not load.");
    expect(button).toHaveAttribute("aria-busy", "false");

    await user.click(button);
    await act(async () => code.calls[1].resolve(DeleteCommentDialog));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("dialog")).toBeVisible();
  });

  it("does not open the question by itself when its code arrives before a press", async () => {
    const { code } = renderButton();

    await waitFor(() => expect(code.calls).toHaveLength(1), { timeout: 3000 });
    await act(async () => code.calls[0].resolve(DeleteCommentDialog));

    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
