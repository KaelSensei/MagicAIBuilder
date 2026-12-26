/**
 * The reproducibility line under the suggestions (I-02 slice 5, requirement 3.1): it names the
 * call once the request has finished, and never says a result names no provider while the model
 * call is still running.
 */
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { AISuggestionResult } from "@/hooks/useAISuggestions";
import { modelCallIdentity } from "@/lib/ai/reproduction-statement";
import type { TestLocale } from "@/test/intl-catalogs";
import { renderWithProviders } from "@/test/render";
import { AISuggestionsPanel } from "./AISuggestionsPanel";

const UNSTATED =
  "This result does not name its provider and model, so it does not say the same brief would produce the same plan.";

/** A result as the stream builds it: the analysis arrived, the done event not yet. */
const STREAMING: AISuggestionResult = {
  suggestions: [],
  removals: [],
  analysis: "Talrand wants a dense stream of instants.",
  provider: "anthropic",
  reproduction: null,
};

function renderPanel(
  result: AISuggestionResult,
  {
    isLoading,
    locale = "en",
  }: { readonly isLoading: boolean; readonly locale?: TestLocale }
) {
  return renderWithProviders(
    <AISuggestionsPanel
      result={result}
      isLoading={isLoading}
      error={null}
      onAnalyze={vi.fn()}
      onAddCard={vi.fn()}
      onRemoveCard={vi.fn()}
    />,
    { locale }
  );
}

describe("AISuggestionsPanel reproducibility line", () => {
  it("does not say the result names no provider and model while the model call runs", () => {
    renderPanel(STREAMING, { isLoading: true });

    expect(
      screen.getByText("Talrand wants a dense stream of instants.")
    ).toBeInTheDocument();
    expect(screen.queryByText(UNSTATED)).toBeNull();
  });

  it("says so once the request has finished without naming them", () => {
    renderPanel(STREAMING, { isLoading: false });

    expect(screen.getByText(UNSTATED)).toBeInTheDocument();
  });

  it("names the provider and model once the request has finished with them", () => {
    renderPanel(
      {
        ...STREAMING,
        reproduction: {
          provider: "Anthropic",
          model: "claude-haiku-4-5",
          sampled: true,
        },
      },
      { isLoading: false }
    );

    expect(
      screen.getByText(
        "Anthropic, claude-haiku-4-5. The same brief would not produce the same plan."
      )
    ).toBeInTheDocument();
  });

  it("names the built-in suggestions' provider and model in French, never in the server's English", () => {
    renderPanel(
      {
        ...STREAMING,
        provider: "mock",
        reproduction: modelCallIdentity("mock", "placeholder"),
      },
      { isLoading: false, locale: "fr" }
    );

    expect(
      screen.getByText(
        "Démo MagicAIBuilder, liste d’exemple. Les mêmes consignes produisent le même plan."
      )
    ).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/MagicAIBuilder demo/);
  });
});
