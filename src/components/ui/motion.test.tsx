/**
 * What an animated element shows around the moment the animation library
 * arrives (I-71 slice 7): its content is never hidden while the library is on
 * its way, or when it does not come, and it animates once the library is here.
 *
 * The real library, not the settled one of `vitest.setup.ts`: these tests are
 * about the entries themselves.
 */
import { act, screen, waitFor } from "@testing-library/react";
import { AnimatePresence, domAnimation } from "framer-motion";
import { lazy, Suspense, useState } from "react";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import {
  hydrateWithIntl,
  renderToStringWithIntl,
} from "@/test/hydrate-with-intl";
import { renderWithIntl } from "@/test/render-with-intl";
import { motion, MotionFeatures } from "./motion";

vi.unmock(import("framer-motion"));

type LoadFeatures = Parameters<typeof MotionFeatures>[0]["load"];

const neverArrives: LoadFeatures = () => new Promise(() => undefined);
const arrives: LoadFeatures = () => Promise.resolve(domAnimation);

/** Long enough that no entry ends during a test that must see it running. */
const SLOW = { duration: 60 };

/** A panel that fades and slides in. */
function Panel({ duration = SLOW.duration }: { readonly duration?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 48 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration }}
    >
      Sol Ring
    </motion.div>
  );
}

/** A panel that a button opens and closes, under the library `load` brings. */
function Page({
  load,
  startsOpen = false,
  duration,
}: {
  readonly load: LoadFeatures;
  readonly startsOpen?: boolean;
  readonly duration?: number;
}) {
  const [isOpen, setIsOpen] = useState(startsOpen);
  return (
    <MotionFeatures load={load}>
      <button type="button" onClick={() => setIsOpen((open) => !open)}>
        Toggle
      </button>
      <AnimatePresence>
        {isOpen && <Panel duration={duration} />}
      </AnimatePresence>
    </MotionFeatures>
  );
}

const toggle = () => act(async () => screen.getByText("Toggle").click());

/** Renders the page and lets the library it asks for arrive. */
const renderPage = (page: React.ReactElement) =>
  act(async () => renderWithIntl(page));

describe("before the animation library is here", () => {
  it("shows an animated element's content in the server's HTML", () => {
    const html = renderToStringWithIntl(
      <Page load={neverArrives} startsOpen />
    );

    expect(html).toContain("Sol Ring");
    expect(html).not.toMatch(/opacity:0|translateX/);
  });

  it("shows a panel that opens, and takes it away when it closes", async () => {
    await renderPage(<Page load={neverArrives} />);

    await toggle();
    expect(screen.getByText("Sol Ring")).toBeVisible();

    await toggle();
    expect(screen.queryByText("Sol Ring")).not.toBeInTheDocument();
  });

  it("does the same for a player whose device never receives it", async () => {
    await renderPage(
      <Page load={() => Promise.reject(new Error("offline"))} />
    );

    await toggle();
    expect(screen.getByText("Sol Ring")).toBeVisible();

    await toggle();
    expect(screen.queryByText("Sol Ring")).not.toBeInTheDocument();
  });
});

describe("once the animation library is here", () => {
  it("leaves what the player already reads in place", async () => {
    await renderPage(<Page load={arrives} startsOpen />);

    expect(screen.getByText("Sol Ring")).toBeVisible();
  });

  it("plays the entry of a panel that opens", async () => {
    await renderPage(<Page load={arrives} />);

    await toggle();

    expect(screen.getByText("Sol Ring")).not.toBeVisible();
  });

  it("ends that entry with the panel in place", async () => {
    await renderPage(<Page load={arrives} duration={0.01} />);

    await toggle();

    await waitFor(() => {
      expect(screen.getByText("Sol Ring")).toHaveStyle({
        opacity: "1",
        transform: "none",
      });
    });
  });

  it("plays the exit of a panel that was there before it", async () => {
    await renderPage(<Page load={arrives} startsOpen />);

    await toggle();

    expect(screen.getByText("Sol Ring")).toBeInTheDocument();
  });

  // A part whose code comes late: its HTML is on screen while the library arrives.
  it("does not hide a part of the page that hydrates after it arrived", async () => {
    const page = (panel: React.ReactElement) => (
      <MotionFeatures load={arrives}>
        <Suspense>{panel}</Suspense>
      </MotionFeatures>
    );
    let codeArrives = (): void => undefined;
    const LatePanel = lazy(
      () =>
        new Promise<{ default: typeof Panel }>((resolve) => {
          codeArrives = () => void resolve({ default: Panel });
        })
    );

    const { mismatches, unmount } = await hydrateWithIntl(
      renderToStringWithIntl(page(<Panel />)),
      page(<LatePanel />)
    );
    onTestFinished(unmount);
    const served = screen.getByText("Sol Ring");
    await act(async () => codeArrives());

    expect(mismatches).toEqual([]);
    expect(screen.getByText("Sol Ring")).toBe(served);
    expect(served).toBeVisible();
  });
});
