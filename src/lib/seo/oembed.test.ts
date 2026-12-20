// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { oembedLink, parseOembedUrl } from "./oembed";

const HOST = "site.example";
const SITE = `https://${HOST}`;

/** A profile's address with `userinfo` in front of the host. */
function asUser(userinfo: string): string {
  return `https://${userinfo}@${HOST}/u/kael`;
}

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_BASE_URL", SITE));
afterEach(() => vi.unstubAllEnvs());

describe("oembedLink", () => {
  it.each([
    ["/fr/deck/deck-1", { kind: "deck", locale: "fr", id: "deck-1" }],
    ["/u/kael", { kind: "profile", locale: "en", username: "kael" }],
  ])("asks for %s in JSON, at an address the endpoint reads", (path, page) => {
    const href = oembedLink(path)["application/json+oembed"];
    const { pathname, searchParams } = new URL(href, SITE);

    expect(pathname).toBe("/oembed");
    expect([...searchParams.keys()]).toEqual(["url", "format"]);
    expect(searchParams.get("format")).toBe("json");
    expect(parseOembedUrl(searchParams.get("url"))).toEqual(page);
  });
});

describe("parseOembedUrl", () => {
  it.each([
    ["a deck", "/deck/deck-1", "en"],
    ["a deck under the default locale's prefix", "/en/deck/deck-1", "en"],
    ["a deck in French", "/fr/deck/deck-1", "fr"],
    ["a deck with a trailing slash", "/fr/deck/deck-1/", "fr"],
    ["a deck with a query string", "/deck/deck-1?via=discord&x=/u/kael", "en"],
    ["a deck with a fragment", "/deck/deck-1#comments", "en"],
  ])("reads the address of %s", (_case, path, locale) => {
    expect(parseOembedUrl(`${SITE}${path}`)).toEqual({
      kind: "deck",
      locale,
      id: "deck-1",
    });
  });

  it.each([
    ["a profile", "/u/Kael_S-1", "en"],
    ["a profile in French", "/fr/u/Kael_S-1", "fr"],
    ["a profile with a trailing slash", "/u/Kael_S-1/", "en"],
    ["a profile with a query string", "/fr/u/Kael_S-1?via=discord", "fr"],
  ])("reads the address of %s", (_case, path, locale) => {
    expect(parseOembedUrl(`${SITE}${path}`)).toEqual({
      kind: "profile",
      locale,
      username: "Kael_S-1",
    });
  });

  it.each([
    ["another origin", "https://other.example/deck/deck-1"],
    ["this site over another scheme", `ftp://${HOST}/deck/deck-1`],
    ["this site on another port", `${SITE}:8443/deck/deck-1`],
    ["a name that only starts like this site's", `${SITE}.evil.example/u/kael`],
    ["credentials before this site's name", asUser("kael:kael")],
    ["a user name before this site's name", asUser("kael")],
    ["a password alone before this site's name", asUser(":kael")],
    ["a share link", `${SITE}/share/share-token`],
    ["a share link in French", `${SITE}/fr/share/share-token`],
    ["a builder link", `${SITE}/builder/deck-1`],
    ["the deck list", `${SITE}/decks`],
    ["a page below a deck", `${SITE}/deck/deck-1/comments`],
    ["a page below a profile", `${SITE}/u/kael/decks`],
    ["a deck with no id", `${SITE}/deck/`],
    ["an id no deck can have", `${SITE}/deck/${"x".repeat(51)}`],
    ["an id with an escaped slash", `${SITE}/deck/a%2Fb`],
    ["a username no account can carry", `${SITE}/u/bad%20name`],
    ["a language the site does not serve", `${SITE}/de/deck/deck-1`],
    ["the home page", `${SITE}/`],
    ["a path without an origin", "/deck/deck-1"],
    ["an email address", `mailto:kael@${HOST}`],
    ["nonsense", "not a url"],
    ["an empty address", ""],
    ["no address", null],
  ])("reads nothing from %s", (_case, address) => {
    expect(parseOembedUrl(address)).toBeNull();
  });

  it("reads an address of 2,048 characters, and nothing from a longer one", () => {
    const deck = `${SITE}/deck/deck-1?x=`;
    const longest = deck.padEnd(2_048, "x");

    expect(parseOembedUrl(longest)).toMatchObject({ id: "deck-1" });
    expect(parseOembedUrl(`${longest}x`)).toBeNull();
  });
});
