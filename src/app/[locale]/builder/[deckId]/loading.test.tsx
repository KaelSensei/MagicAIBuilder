import { screen } from "@testing-library/react";
import { act } from "react";
import { expect, it } from "vitest";
import { useBuilderPanelsPreferencesStore } from "@/lib/ui/builder-panels-preferences";
import { renderWithIntl } from "@/test/render-with-intl";
import Loading from "./loading";

it("announces a localized editor loading state while the builder route is transitioning", () => {
  renderWithIntl(<Loading />, { locale: "en" });

  expect(screen.getByRole("status")).toHaveTextContent("Loading deck…");
  expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
});

// I-117 requirement 3.4: nothing moves on a tablet when the deck arrives.
it("draws the deck and the panel the player keeps beside it on a tablet", () => {
  const { container } = renderWithIntl(<Loading />, { locale: "en" });
  const hidden = () =>
    [...container.querySelectorAll("[data-panel]")]
      .filter((panel) => panel.classList.contains("md:max-lg:hidden"))
      .map((panel) => panel.getAttribute("data-panel"));
  expect(hidden()).toEqual(["stats"]);

  act(() => useBuilderPanelsPreferencesStore.getState().showBeside("stats"));

  expect(hidden()).toEqual(["search"]);
});
