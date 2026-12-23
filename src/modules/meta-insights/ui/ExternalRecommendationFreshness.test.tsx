import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithIntl, type TestLocale } from "@/test/render-with-intl";
import { ExternalRecommendationFreshness } from "./ExternalRecommendationFreshness";

/** The three stamps of an analysis of 2 November 2026, 10:30 UTC. */
function renderFreshness(sampleSize: number, locale?: TestLocale): void {
  renderWithIntl(
    <ExternalRecommendationFreshness
      source="OpenAI"
      observedAt={new Date("2026-11-02T10:30:00.000Z")}
      sampleSize={sampleSize}
    />,
    { locale }
  );
}

describe("ExternalRecommendationFreshness", () => {
  it("discloses the source, exact observation time and analyzed deck snapshot", () => {
    renderFreshness(93);

    expect(screen.getByText("Source: OpenAI")).toBeInTheDocument();
    expect(
      screen.getByText("Observed: Nov 2, 2026, 10:30 AM")
    ).toBeInTheDocument();
    expect(screen.getByText("Deck snapshot: 93 cards")).toBeInTheDocument();
  });

  it("speaks French, the date and time included", () => {
    renderFreshness(93, "fr");

    expect(
      screen.getByLabelText("Fraîcheur de la recommandation")
    ).toBeInTheDocument();
    expect(screen.getByText("Source : OpenAI")).toBeInTheDocument();
    expect(
      screen.getByText("Observé : 2 nov. 2026, 10:30")
    ).toBeInTheDocument();
    expect(screen.getByText("Deck analysé : 93 cartes")).toBeInTheDocument();
  });

  it("counts one card in the singular", () => {
    renderFreshness(1);

    expect(screen.getByText("Deck snapshot: 1 card")).toBeInTheDocument();
  });
});
