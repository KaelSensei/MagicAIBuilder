/**
 * The links from an empty state or a "What's this" panel into the help centre
 * (I-64 slice 8): every target exists and carries the title of the page it
 * opens, in each language. A `HelpLink` names one of these targets or does not
 * compile, so an article renamed or removed fails here.
 */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GLOSSARY_TERMS } from "@/content/glossary/terms";
import { helpArticle } from "@/content/help/articles";
import { SUPPORTED_LOCALES, type SupportedLocale } from "@/i18n/routing";
import { GLOSSARY_PATH } from "@/lib/glossary/term";
import { helpSlugOf } from "@/lib/help/help-paths";
import enHelp from "@/messages/en/help.json";
import frHelp from "@/messages/fr/help.json";
import { renderWithIntl } from "@/test/render";
import { HelpLink } from "./HelpLink";

const TITLES: Readonly<
  Record<SupportedLocale, Readonly<Record<string, string>>>
> = { en: enHelp.link.to, fr: frHelp.link.to };

/**
 * What the page at `/help/<target>` may be called: the title of the article, or
 * the name of the word and its other names; nothing when there is no such page.
 */
function namesAt(target: string, locale: SupportedLocale): readonly string[] {
  const [page = "", anchor] = target.split("#");
  if (anchor === undefined) {
    const slug = helpSlugOf(page);
    const title = slug && helpArticle(slug).texts[locale]?.title;
    return title ? [title] : [];
  }
  if (`/help/${page}` !== GLOSSARY_PATH) return [];
  return GLOSSARY_TERMS.filter(({ id }) => id === anchor).flatMap((term) => [
    term.name[locale],
    ...term.aliases[locale],
  ]);
}

describe("a link into the help centre", () => {
  it.each(SUPPORTED_LOCALES)(
    "leads to a page that exists and bears its title: %s",
    (locale) => {
      const links = Object.entries(TITLES[locale]);
      const astray = links.filter(
        ([target, title]) =>
          !namesAt(target, locale)
            .map((name) => name.toLowerCase())
            .includes(title.toLowerCase())
      );

      expect(links).not.toEqual([]);
      expect(astray).toEqual([]);
    }
  );

  it("opens a new tab, says so, and keeps the page's language", () => {
    renderWithIntl(<HelpLink to="glossary#snapshot" />, { locale: "fr" });

    const link = screen.getByRole("link", {
      name: /^Aide\s: Version du deck \(s’ouvre dans un nouvel onglet\)$/,
    });
    expect(link).toHaveAttribute("href", "/fr/help/glossary#snapshot");
    expect(link).toHaveAttribute("target", "_blank");
  });
});
