/**
 * The info button (I-64 requirements 4.1 and 4.2): what opens it, what closes
 * it, where the focus goes, and what it says while its panel cannot load.
 */
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { Modal } from "@/components/ui/Modal";
import definitions from "@/content/help-tips/en.json";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { logger } from "@/lib/logger";
import { renderWithIntl, type TestLocale } from "@/test/render-with-intl";
import { HELP_TIP_CODE, HelpTip, type HelpTipCode } from "./HelpTip";
import { HelpTipPanel } from "./HelpTipPanel";
import { StatTip } from "./StatTip";

beforeAll(async () => {
  await Promise.all([HELP_TIP_CODE.en.load(), HELP_TIP_CODE.fr.load()]);
});

/** The info button of the mana curve, between two other controls. */
function renderTip(locale: TestLocale = "en"): HTMLElement {
  renderWithIntl(
    <>
      <p>Some text</p>
      <StatTip
        stat="mana-curve"
        term={locale === "fr" ? "Courbe de mana" : "Mana Curve"}
      />
      <button type="button">Next control</button>
    </>,
    { locale }
  );
  return screen.getByRole("button", { name: /^(About|À propos de) / });
}

const panel = () => screen.queryByRole("note");

describe("opening an info button", () => {
  it.each(["{Enter}", " "])(
    "opens on the key %j and says so, with the panel right after the button",
    async (key) => {
      const user = userEvent.setup();
      const tip = renderTip();
      expect(tip).toHaveAttribute("aria-expanded", "false");

      await user.tab();
      await user.keyboard(key);

      expect(tip).toHaveAttribute("aria-expanded", "true");
      expect(screen.getByRole("note", { name: "Mana curve" })).toHaveAttribute(
        "id",
        tip.getAttribute("aria-controls")
      );
      await user.tab();
      expect(
        screen.getByRole("link", { name: /^See it in the glossary/ })
      ).toHaveFocus();
    }
  );

  it("stays closed under the pointer and on focus alone", async () => {
    const user = userEvent.setup();
    const tip = renderTip();

    await user.hover(tip);
    await user.tab();

    expect(tip).toHaveFocus();
    expect(panel()).not.toBeInTheDocument();
  });

  it("opens in French, and its link stays in French", async () => {
    await userEvent.click(renderTip("fr"));

    expect(
      screen.getByRole("note", { name: "Courbe de mana" })
    ).toHaveTextContent("Notre définition");
    expect(
      screen.getByRole("link", { name: /^Voir dans le glossaire/ })
    ).toHaveAttribute("href", "/fr/help/glossary#mana-curve");
  });
});

describe("closing an info button", () => {
  it("closes on a second press", async () => {
    const user = userEvent.setup();
    const tip = renderTip();

    await user.click(tip);
    await user.click(tip);

    expect(panel()).not.toBeInTheDocument();
    expect(tip).toHaveFocus();
  });

  it("gives the focus back from its link on Escape", async () => {
    const user = userEvent.setup();
    const tip = renderTip();
    await user.click(tip);
    await user.tab();

    await user.keyboard("{Escape}");

    expect(panel()).not.toBeInTheDocument();
    expect(tip).toHaveFocus();
  });

  it("gives the focus back after a press on plain text", async () => {
    const user = userEvent.setup();
    const tip = renderTip();
    await user.click(tip);

    await user.click(screen.getByText("Some text"));

    expect(panel()).not.toBeInTheDocument();
    expect(tip).toHaveFocus();
  });

  it("leaves the focus on the control the player pressed or tabbed to", async () => {
    const user = userEvent.setup();
    const tip = renderTip();
    const next = screen.getByRole("button", { name: "Next control" });

    await user.click(tip);
    await user.click(next);
    expect(panel()).not.toBeInTheDocument();
    expect(next).toHaveFocus();

    await user.click(tip);
    await user.tab();
    await user.tab();
    expect(panel()).not.toBeInTheDocument();
    expect(next).toHaveFocus();
  });

  it("stays open under a press inside its panel", async () => {
    await userEvent.click(renderTip());

    await userEvent.click(screen.getByText("Our definition"));

    expect(panel()).toBeInTheDocument();
  });

  it("closes once its button has scrolled out of the window", async () => {
    const tip = renderTip();
    await userEvent.click(tip);
    vi.spyOn(tip, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, -200, 24, 24)
    );

    fireEvent.scroll(window);

    await waitFor(() => expect(panel()).not.toBeInTheDocument());
  });

  it("keeps the dialog around it open on Escape", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithIntl(
      <Modal open onClose={onClose} title="Playtest">
        <StatTip stat="keep-advice" term="Keep or mulligan" />
      </Modal>
    );
    await user.click(
      screen.getByRole("button", { name: "About Keep or mulligan" })
    );

    await user.keyboard("{Escape}");
    expect(panel()).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe("an info button's panel that is not there yet", () => {
  it("says that it could not load, and opens on the next press once it can", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => {});
    const request = controlledImport<HelpTipCode>();
    const part = onDemandPart("HelpTipPanel", request.importCode);
    renderWithIntl(
      <HelpTip
        label="About it"
        explains={{ text: "A sentence." }}
        code={part}
      />
    );
    const tip = screen.getByRole("button", { name: "About it" });

    await userEvent.click(tip);
    expect(screen.getByRole("status")).toHaveTextContent("Loading…");
    await act(async () => request.calls[0].reject(aChunkLoadError()));
    expect(screen.getByRole("alert")).toHaveTextContent("This could not load.");

    await userEvent.click(tip);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await userEvent.click(tip);
    await act(async () =>
      request.calls[1].resolve({ HelpTipPanel, definitions })
    );
    expect(screen.getByRole("note")).toHaveTextContent("A sentence.");
  });
});
