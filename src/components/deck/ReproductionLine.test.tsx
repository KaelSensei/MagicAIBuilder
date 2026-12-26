/**
 * The reproducibility line, in the player's language (I-02 slice 5). A provider's brand and a
 * model's id are proper names; the placeholder's provider and model are words, so every locale's
 * catalogue carries them.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ReproductionStatement } from "@/lib/ai/reproduction-statement";
import { isRecord } from "@/lib/guards";
import { renderWithIntl } from "@/test/render-with-intl";
import { ReproductionLine } from "./ReproductionLine";

const SAMPLED: ReproductionStatement = {
  kind: "stated",
  provider: "Anthropic",
  model: "claude-haiku-4-5",
  sameBrief: "not-reproducible",
};

const MESSAGES_DIR = join(process.cwd(), "src", "messages");
/** Every locale with a catalogue, the dormant ones included: not only those `routing` serves. */
const LOCALES = readdirSync(MESSAGES_DIR);

/** The `deck.ai` messages of one locale's catalogue. */
function deckAiMessages(locale: string): unknown {
  const deck: unknown = JSON.parse(
    readFileSync(join(MESSAGES_DIR, locale, "deck.json"), "utf8")
  );
  return isRecord(deck) ? deck.ai : undefined;
}

describe("ReproductionLine", () => {
  it("names a sampled model and says the plan would not repeat, in English and French", () => {
    const statement = SAMPLED;
    const { unmount } = renderWithIntl(
      <ReproductionLine statement={statement} />
    );
    expect(
      screen.getByText(
        "Anthropic, claude-haiku-4-5. The same brief would not produce the same plan."
      )
    ).toBeInTheDocument();
    unmount();

    renderWithIntl(<ReproductionLine statement={statement} />, {
      locale: "fr",
    });
    expect(
      screen.getByText(
        "Anthropic, claude-haiku-4-5. Les mêmes consignes ne produiraient pas le même plan."
      )
    ).toBeInTheDocument();
  });

  it("shows a stated provider and model as the server names them, and that the same brief produces the same plan", () => {
    renderWithIntl(
      <ReproductionLine
        statement={{
          kind: "stated",
          provider: "MagicAIBuilder demo",
          model: "placeholder",
          sameBrief: "reproducible",
        }}
      />
    );
    expect(
      screen.getByText(
        "MagicAIBuilder demo, placeholder. The same brief produces the same plan."
      )
    ).toBeInTheDocument();
  });

  it("names the placeholder in the player's words, and says it produces the same plan, in English and French", () => {
    const { unmount } = renderWithIntl(
      <ReproductionLine statement={{ kind: "placeholder" }} />
    );
    expect(
      screen.getByText(
        "MagicAIBuilder demo, placeholder list. The same brief produces the same plan."
      )
    ).toBeInTheDocument();
    unmount();

    renderWithIntl(<ReproductionLine statement={{ kind: "placeholder" }} />, {
      locale: "fr",
    });
    expect(
      screen.getByText(
        "Démo MagicAIBuilder, liste d’exemple. Les mêmes consignes produisent le même plan."
      )
    ).toBeInTheDocument();
  });

  it.each(LOCALES)(
    "has the placeholder's provider and model words in the %s catalogue",
    (locale) => {
      const messages = deckAiMessages(locale);

      expect(messages).toEqual(
        expect.objectContaining({
          reproductionPlaceholderProvider: expect.any(String),
          reproductionPlaceholderModel: expect.any(String),
        })
      );
    }
  );

  it("does not say an unstated result would produce the same plan", () => {
    renderWithIntl(
      <ReproductionLine statement={{ kind: "unstated", missing: "model" }} />
    );
    expect(
      screen.getByText(
        "This result does not name its provider and model, so it does not say the same brief would produce the same plan."
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/produces the same plan/)
    ).not.toBeInTheDocument();
  });
});
