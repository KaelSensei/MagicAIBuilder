/**
 * The reproducibility line, in the player's language (I-02 slice 5).
 */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ReproductionStatement } from "@/lib/ai/reproduction-statement";
import { renderWithIntl } from "@/test/render-with-intl";
import { ReproductionLine } from "./ReproductionLine";

const SAMPLED: ReproductionStatement = {
  kind: "stated",
  provider: "Anthropic",
  model: "claude-haiku-4-5",
  sameBrief: "not-reproducible",
};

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
        "Anthropic, claude-haiku-4-5. Le même brief ne produirait pas le même plan."
      )
    ).toBeInTheDocument();
  });

  it("says a placeholder produces the same plan", () => {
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
