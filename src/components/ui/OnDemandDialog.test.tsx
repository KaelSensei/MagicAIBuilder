/**
 * A dialog whose code loads on demand (I-71 slice 7), seen as a player sees
 * it: a button opens it, and its code is a dynamic `import()` the test lands
 * or fails by hand (`controlledImport`). The dialog it loads is the shared
 * `Modal`, so focus, Escape and focus return are Radix's own.
 */
import { useCallback, useRef, useState } from "react";
import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { logger } from "@/lib/logger";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { renderWithIntl, type TestLocale } from "@/test/render-with-intl";
import { Modal } from "./Modal";
import { OnDemandDialog } from "./OnDemandDialog";

/** What the loaded dialog takes, as the builder's dialogs do. */
interface AuditDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

/** The dialog whose code arrives on demand. */
function AuditDialog({ open, onClose }: AuditDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title="Deck audit">
      <p>The audit itself</p>
    </Modal>
  );
}

type AuditDialogCode = typeof AuditDialog;

/** A button that opens the on-demand dialog. */
function AuditPage({ part }: { readonly part: OnDemandPart<AuditDialogCode> }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Audit
      </button>
      <OnDemandDialog
        part={part}
        open={open}
        title="Deck audit"
        onClose={close}
      >
        {(Dialog) => <Dialog open={open} onClose={close} />}
      </OnDemandDialog>
    </>
  );
}

/** A page whose opener leaves once pressed, as My Decks' empty panel does on an import. */
function LeavingOpenerPage({
  part,
}: {
  readonly part: OnDemandPart<AuditDialogCode>;
}) {
  const [pressed, setPressed] = useState(false);
  const [open, setOpen] = useState(false);
  const fallback = useRef<HTMLButtonElement>(null);
  const focusFallback = useCallback(() => fallback.current, []);
  const close = () => setOpen(false);
  const press = () => {
    setPressed(true);
    setOpen(true);
  };
  return (
    <>
      <button type="button" ref={fallback}>
        Back
      </button>
      {!pressed && (
        <button type="button" onClick={press}>
          Audit
        </button>
      )}
      <OnDemandDialog
        part={part}
        open={open}
        title="Deck audit"
        onClose={close}
        returnFocusFallback={focusFallback}
      >
        {(Dialog) => <Dialog open={open} onClose={close} />}
      </OnDemandDialog>
    </>
  );
}

/** Renders the page with a dialog whose code waits for the test. */
function renderAuditPage(locale: TestLocale = "en") {
  const code = controlledImport<AuditDialogCode>();
  renderWithIntl(
    <AuditPage part={onDemandPart("AuditDialog", code.importCode)} />,
    {
      locale,
    }
  );
  return {
    user: userEvent.setup(),
    trigger: screen.getByRole("button", { name: "Audit" }),
    calls: code.calls,
  };
}

/** Stands in for the browser's idle callback; returns a way to report an idle moment. */
function stubIdleCallback(): () => void {
  const waiting: IdleRequestCallback[] = [];
  vi.stubGlobal("requestIdleCallback", (callback: IdleRequestCallback) => {
    waiting.push(callback);
    return waiting.length;
  });
  vi.stubGlobal("cancelIdleCallback", () => undefined);
  const deadline: IdleDeadline = { didTimeout: false, timeRemaining: () => 50 };
  return () => {
    for (const callback of waiting.splice(0)) callback(deadline);
  };
}

afterEach(() => {
  // Unmount first: the warm-up's cleanup cancels through the idle-callback stub.
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("OnDemandDialog", () => {
  it("is there under its own title while its code loads, says it is loading, and takes focus", async () => {
    const { user, trigger } = renderAuditPage();

    await user.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "Deck audit" });
    expect(within(dialog).getByRole("status")).toHaveTextContent("Loading…");
    await waitFor(() =>
      expect(dialog.contains(document.activeElement)).toBe(true)
    );
  });

  it("does not open by itself when its code lands after the player closed it with Escape", async () => {
    const { user, trigger, calls } = renderAuditPage();

    await user.click(trigger);
    await user.keyboard("{Escape}");
    await act(async () => calls[0].resolve(AuditDialog));

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("gives focus to the fallback when the player closes the loading state and the opener has left the page", async () => {
    const user = userEvent.setup();
    const code = controlledImport<AuditDialogCode>();
    renderWithIntl(
      <LeavingOpenerPage part={onDemandPart("AuditDialog", code.importCode)} />
    );

    await user.click(screen.getByRole("button", { name: "Audit" }));
    await user.keyboard("{Escape}");

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Back" })).toHaveFocus()
    );
  });

  it("loads its code once the browser is idle, before any press, so a press opens the dialog at once", async () => {
    const reportIdle = stubIdleCallback();
    const { user, trigger, calls } = renderAuditPage();
    expect(calls).toHaveLength(0);

    act(reportIdle);
    expect(calls).toHaveLength(1);
    await act(async () => calls[0].resolve(AuditDialog));
    await user.click(trigger);

    expect(
      within(screen.getByRole("dialog", { name: "Deck audit" })).getByText(
        "The audit itself"
      )
    ).toBeInTheDocument();
  });

  // Safari has no requestIdleCallback (nor has jsdom): the warm-up waits a second instead.
  it("loads its code a second after mounting where the browser has no idle callback", () => {
    vi.useFakeTimers();
    try {
      expect(window.requestIdleCallback).toBeUndefined();
      const { calls } = renderAuditPage();

      act(() => vi.advanceTimersByTime(999));
      expect(calls).toHaveLength(0);
      act(() => vi.advanceTimersByTime(1));
      expect(calls).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("opens the dialog its code gave once it lands, and Escape gives focus back to the button", async () => {
    const { user, trigger, calls } = renderAuditPage();

    await user.click(trigger);
    await act(async () => calls[0].resolve(AuditDialog));

    const dialog = screen.getByRole("dialog", { name: "Deck audit" });
    expect(within(dialog).getByText("The audit itself")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("says inside the dialog that its code could not load, and Try again loads it", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const { user, trigger, calls } = renderAuditPage();

    await user.click(trigger);
    await act(async () => calls[0].reject(aChunkLoadError()));

    const dialog = screen.getByRole("dialog", { name: "Deck audit" });
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "This could not load. Check your connection and try again, or reload the page."
    );
    await user.click(within(dialog).getByRole("button", { name: "Try again" }));
    await act(async () => calls[1].resolve(AuditDialog));

    expect(screen.getByText("The audit itself")).toBeInTheDocument();
  });

  it("says it in French to a French player", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const { user, trigger, calls } = renderAuditPage("fr");

    await user.click(trigger);
    await act(async () => calls[0].reject(aChunkLoadError()));

    const dialog = screen.getByRole("dialog", { name: "Deck audit" });
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "Le chargement a échoué. Vérifiez votre connexion et réessayez, ou rechargez la page."
    );
    expect(
      within(dialog).getByRole("button", { name: "Réessayer" })
    ).toBeInTheDocument();
  });
});
