/** The link to the report form: it names the page by template, never by address. */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppRouter } from "@/test/app-router";
import { renderWithIntl } from "@/test/render-with-intl";
import { ReportProblemLine } from "./ReportProblemLine";

describe("the link to the report form", () => {
  it.each([
    [
      "en",
      "/share/a1b2c3",
      "Report a problem",
      "/report-problem?page=%2Fshare%2F%5Btoken%5D",
    ],
    [
      "fr",
      "/fr/collection",
      "Signaler un problème",
      "/fr/report-problem?page=%2Fcollection",
    ],
  ] as const)(
    "says in %s which page %s is, by its template",
    (locale, path, name, href) => {
      renderWithIntl(
        <AppRouter path={path}>
          <ReportProblemLine />
        </AppRouter>,
        { locale }
      );

      expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
    }
  );

  it("is 44 px high under a thumb", () => {
    renderWithIntl(<ReportProblemLine />);

    expect(screen.getByRole("link")).toHaveClass(
      "[@media(pointer:coarse)]:min-h-11"
    );
  });
});
