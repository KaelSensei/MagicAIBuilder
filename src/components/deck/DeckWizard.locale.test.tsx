import { fireEvent, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { DeckWizard } from "./DeckWizard";

function renderFrenchWizard() {
  renderWithProviders(
    <DeckWizard open onClose={vi.fn()} onComplete={vi.fn()} />,
    { locale: "fr" }
  );
}

async function openColorStep() {
  fireEvent.click(
    screen.getByRole("button", { name: "Budget Aucune carte à plus de 50 $" })
  );
  fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
  return screen.findByRole("button", { name: "Bleu" });
}

async function openStrategyStep() {
  fireEvent.click(await openColorStep());
  fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
  return screen.findByRole("button", { name: /Contrôle Contrer et contrôler/ });
}

it("shows translated budget choices in the French deck wizard", () => {
  renderFrenchWizard();
  expect(
    screen.getByRole("button", { name: "Modéré Aucune carte à plus de 200 $" })
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", {
      name: "Sans limite Aucun prix maximal par carte",
    })
  ).toBeInTheDocument();
});

it("names color choices in French for assistive technology", async () => {
  renderFrenchWizard();
  expect(await openColorStep()).toBeInTheDocument();
});

it("shows translated strategy choices in the French deck wizard", async () => {
  renderFrenchWizard();
  expect(await openStrategyStep()).toBeInTheDocument();
});

it("shows the translated bracket description in the French deck wizard", async () => {
  renderFrenchWizard();
  fireEvent.click(await openStrategyStep());
  fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
  expect(
    await screen.findByRole("button", {
      name: /Affrontement \(bracket 3\) Plus de perturbation/,
    })
  ).toBeInTheDocument();
});
