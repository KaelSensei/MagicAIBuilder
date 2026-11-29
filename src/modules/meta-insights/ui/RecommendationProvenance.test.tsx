import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithIntl, type TestLocale } from "@/test/render-with-intl";
import { RecommendationProvenance } from "./RecommendationProvenance";

function renderProvenance(
  kind: "popular" | "synergy" | "tournament" | "ai",
  locale: TestLocale = "en"
) {
  renderWithIntl(<RecommendationProvenance kind={kind} />, { locale });
}

describe("RecommendationProvenance", () => {
  it.each([
    ["popular", "popular recommendations"],
    ["synergy", "high-synergy recommendations"],
    ["tournament", "tournament observations"],
    ["ai", "AI suggestions"],
  ] as const)("identifies %s recommendations as %s", (kind, label) => {
    renderProvenance(kind);

    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.getByLabelText(`Recommendation provenance: ${label}`)).toBeInTheDocument();
  });

  it("names the badge for a screen reader in the player's language, not in fixed English", () => {
    renderProvenance("popular", "fr");

    expect(
      screen.getByLabelText("Provenance de la recommandation : recommandations populaires")
    ).toBeInTheDocument();
  });
});
