/**
 * What is on screen can be read in the tick that renders it: `vitest.setup.ts`
 * swaps in `settled-motion.ts`, so framer-motion draws an element where its
 * entry ends instead of fading it in from opacity 0.
 *
 * No animation frame ever comes in this file. It stands in for the loaded
 * machine on which a test read a dialog before its first frame, so a dialog
 * that still needed one frame to show would fail here on every run.
 */
import { screen } from "@testing-library/react";
import { domAnimation, LazyMotion, m } from "framer-motion";
import { describe, expect, it, vi } from "vitest";
import { PlaytestDialog } from "@/components/playtest/PlaytestDialog";
import { Modal, ModalTitle } from "@/components/ui/Modal";
import { renderWithIntl } from "@/test/render-with-intl";

// framer-motion takes hold of the browser's frame clock when it loads, before any test runs.
vi.hoisted(() => {
  vi.stubGlobal("requestAnimationFrame", () => 0);
});

const ignore = () => undefined;

describe("an element that fades in", () => {
  it("shows a dialog's content in the tick that opens it", () => {
    renderWithIntl(
      <Modal open onClose={ignore} title="Delete deck">
        <p>This cannot be undone.</p>
      </Modal>
    );

    expect(screen.getByText("This cannot be undone.")).toBeVisible();
  });

  it("shows the playtest in the tick that opens it", () => {
    renderWithIntl(
      <PlaytestDialog onClose={ignore} onEscape={() => false}>
        <ModalTitle>Playtest</ModalTitle>
      </PlaytestDialog>
    );

    expect(screen.getByRole("heading", { name: "Playtest" })).toBeVisible();
  });

  it("shows a list whose rows take their entry from the list's variants", () => {
    const row = { hidden: { opacity: 0 }, show: { opacity: 1 } };
    renderWithIntl(
      <m.ul variants={{}} initial="hidden" animate="show">
        <m.li variants={row}>Sol Ring</m.li>
      </m.ul>
    );

    expect(screen.getByText("Sol Ring")).toBeVisible();
  });
});

describe("the motion a test must still see", () => {
  // The library's own element, with its features: the app's `motion` hides nothing without them.
  it("keeps an element hidden when its entry never brings it to full opacity", () => {
    renderWithIntl(
      <LazyMotion features={domAnimation}>
        <m.p initial={{ opacity: 0, x: 48 }} animate={{ x: 0 }}>
          Sol Ring
        </m.p>
      </LazyMotion>
    );

    expect(screen.getByText("Sol Ring")).not.toBeVisible();
  });

  it("leaves a change after the entry to the frame clock", () => {
    const card = (opacity: number) => (
      <LazyMotion features={domAnimation}>
        <m.p initial={{ opacity: 0 }} animate={{ opacity }}>
          Sol Ring
        </m.p>
      </LazyMotion>
    );
    const { rerender } = renderWithIntl(card(1));

    rerender(card(0));

    expect(screen.getByText("Sol Ring")).toBeVisible();
  });
});
