import { screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import Loading from "./loading";

it.each([
  ["en", "Loading deck..."],
  ["fr", "Chargement du deck..."],
] as const)(
  "announces under %s that the table view of a shared deck is loading",
  (locale, announcement) => {
    renderWithIntl(<Loading />, { locale });

    expect(screen.getByRole("status")).toHaveTextContent(announcement);
    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
  }
);
