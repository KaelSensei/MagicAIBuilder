/** The page of the report form: its words in each language, and out of search engines. */
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppRouter } from "@/test/app-router";
import { renderWithProviders } from "@/test/render";
import { getTranslations } from "@/test/server-intl";

const { mockGetTranslations } = vi.hoisted(() => ({
  mockGetTranslations: vi.fn(),
}));

vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
  setRequestLocale: () => undefined,
}));

import ReportProblemPage, { generateMetadata } from "./page";

mockGetTranslations.mockImplementation(getTranslations);

const paramsOf = (locale: string) => ({ params: Promise.resolve({ locale }) });

describe("/report-problem", () => {
  it.each([
    ["en", "Report a problem"],
    ["fr", "Signaler un problème"],
  ] as const)("opens the form in %s", async (locale, title) => {
    renderWithProviders(
      <AppRouter path="/report-problem">
        {await ReportProblemPage(paramsOf(locale))}
      </AppRouter>,
      { session: null, locale }
    );

    expect(
      screen.getByRole("heading", { level: 1, name: title })
    ).toBeVisible();
    expect(screen.getAllByRole("textbox")).toHaveLength(2);
  });

  it("asks search engines not to list it", async () => {
    expect(await generateMetadata(paramsOf("fr"))).toMatchObject({
      title: "Signaler un problème",
      robots: { index: false },
    });
  });
});
