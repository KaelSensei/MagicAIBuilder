/**
 * The app's own question before a change: what every caller of `ConfirmDialog`
 * relies on, whatever it asks. The callers' own tests cover their wording and
 * their requests.
 */
import { useRef, useState } from "react";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import { ConfirmDialog } from "./ConfirmDialog";

interface QuestionPageProps {
  readonly onConfirm?: () => void;
  readonly busy?: boolean;
  /** What the confirmed change does to the button that asked for it. */
  readonly openerAfter?: "stays" | "leaves" | "waits";
  readonly withField?: boolean;
}

/** A folder and its Delete button, the question it opens, and the list around them. */
function QuestionPage({
  onConfirm = vi.fn(),
  busy = false,
  openerAfter = "stays",
  withField = false,
}: QuestionPageProps) {
  const [open, setOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  return (
    <div ref={list} tabIndex={-1} data-testid="list">
      {confirmed && openerAfter === "leaves" ? null : (
        <button
          type="button"
          disabled={confirmed && openerAfter === "waits"}
          onClick={() => setOpen(true)}
        >
          Delete folder
        </button>
      )}
      <ConfirmDialog
        open={open}
        title="Delete Casual?"
        confirmLabel="Delete"
        busy={busy}
        onConfirm={() => {
          onConfirm();
          setConfirmed(true);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
        returnFocusFallback={() => list.current}
      >
        {withField ? (
          <input aria-label="Folder name" />
        ) : (
          <p>Its decks are kept.</p>
        )}
      </ConfirmDialog>
    </div>
  );
}

async function ask(props: QuestionPageProps = {}) {
  const user = userEvent.setup();
  renderWithIntl(<QuestionPage {...props} />);
  await user.click(screen.getByRole("button", { name: "Delete folder" }));
  const dialog = screen.getByRole("dialog", { name: "Delete Casual?" });
  return { user, dialog };
}

describe("ConfirmDialog", () => {
  it("opens on Cancel, the safe choice, which changes nothing and gives focus back", async () => {
    const onConfirm = vi.fn();
    const { user, dialog } = await ask({ onConfirm });
    const cancel = within(dialog).getByRole("button", { name: "Cancel" });
    expect(cancel).toHaveFocus();

    await user.click(cancel);

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Delete folder" })
      ).toHaveFocus()
    );
  });

  it("opens on its field when it has one, where Enter confirms", async () => {
    const onConfirm = vi.fn();
    const { user, dialog } = await ask({ onConfirm, withField: true });
    expect(
      within(dialog).getByRole("textbox", { name: "Folder name" })
    ).toHaveFocus();

    await user.keyboard("Tribal{Enter}");

    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("stays, and confirms nothing twice, while the change is on its way", async () => {
    const onConfirm = vi.fn();
    const { user, dialog } = await ask({ onConfirm, busy: true });

    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    await user.keyboard("{Escape}");

    expect(onConfirm).not.toHaveBeenCalled();
    expect(dialog).toBeInTheDocument();
  });

  it("does not confirm again on Enter in its field while the change is on its way", async () => {
    const onConfirm = vi.fn();
    const { user } = await ask({ onConfirm, busy: true, withField: true });

    await user.keyboard("{Enter}");

    expect(onConfirm).not.toHaveBeenCalled();
  });

  // A browser takes focus away from a button that becomes `disabled`, and a
  // refusal then leaves the keyboard nowhere. jsdom keeps the focus, so the
  // test pins the attribute.
  it("keeps its confirming button focusable while the change is on its way", async () => {
    const { dialog } = await ask({ busy: true });

    const confirm = within(dialog).getByRole("button", { name: "Delete" });
    expect(confirm).not.toHaveAttribute("disabled");
    expect(confirm).toHaveAttribute("aria-disabled", "true");
  });

  it.each(["leaves", "waits"] as const)(
    "gives focus to the list when the button that asked %s after the change",
    async (openerAfter) => {
      const { user, dialog } = await ask({ openerAfter });

      await user.click(within(dialog).getByRole("button", { name: "Delete" }));

      await waitFor(() => expect(screen.getByTestId("list")).toHaveFocus());
    }
  );

  // I-117 requirements 5.1 and 6.1. jsdom applies no media query, so the test
  // pins the classes that carry the layout.
  it("is a bottom sheet on a phone, with buttons 44 px high under a finger", async () => {
    const { dialog } = await ask();

    expect(dialog).toHaveClass(
      "max-sm:self-end",
      "max-sm:mx-0",
      "max-sm:max-w-none",
      "w-full"
    );
    for (const button of within(dialog).getAllByRole("button"))
      expect(button).toHaveClass("[@media(pointer:coarse)]:min-h-11");
  });
});
