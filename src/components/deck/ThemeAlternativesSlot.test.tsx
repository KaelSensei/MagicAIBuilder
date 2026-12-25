/**
 * The on-theme alternatives' code, loaded on demand (I-102 slice 4, I-71 slice 7): a loading line
 * while it is on its way, and a failure said in place, with Try again. The journey itself is in
 * `ThemePanel.alternatives.test.tsx`.
 */
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { logger } from "@/lib/logger";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { ThemeAlternatives } from "./ThemeAlternatives";
import { ThemeAlternativesSlot } from "./ThemeAlternativesSlot";

afterEach(() => {
  vi.restoreAllMocks();
});

it("says that the code is loading, then that it failed, and loads it again on Try again", async () => {
  vi.spyOn(logger, "error").mockImplementation(() => {});
  const chunk = controlledImport<typeof ThemeAlternatives>();
  const user = userEvent.setup();
  renderWithProviders(
    <ThemeAlternativesSlot
      code={onDemandPart("ThemeAlternatives", chunk.importCode)}
      cardName="Arcane Signet"
      category="ramp"
      theme={{
        handles: [{ kind: "creatureType", value: "Dragon" }],
        match: "any",
        countBasics: false,
      }}
      deck={aDeck()}
      onChangeHandles={() => {}}
    />
  );
  expect(chunk.calls).toHaveLength(0);

  await user.click(screen.getByRole("button", { name: /alternatives/ }));
  expect(screen.getByRole("status")).toHaveTextContent("Loading…");

  await act(async () => chunk.calls[0]?.reject(aChunkLoadError()));
  expect(screen.getByRole("alert")).toHaveTextContent("This could not load.");

  await user.click(screen.getByRole("button", { name: "Try again" }));
  await act(async () => chunk.calls[1]?.resolve(ThemeAlternatives));
  expect(
    screen.getByRole("button", { name: "Run this query" })
  ).toBeInTheDocument();
});
