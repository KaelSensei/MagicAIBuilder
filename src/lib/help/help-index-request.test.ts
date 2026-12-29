/** Fetching the help search's index from the browser (I-64 slices 9 and 10). */
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { SEARCH_INDEX } from "@/content/help/testing/search-index";
import { setupMsw } from "@/test/msw";
import { fetchHelpIndex } from "./help-index-request";

const ADDRESS = "*/fr/help/search-index.json";
const server = setupMsw(
  http.get(ADDRESS, () => HttpResponse.json(SEARCH_INDEX.fr))
);

describe("the index the browser searches", () => {
  it("is the one of the page's language", async () => {
    expect(await fetchHelpIndex("fr")).toEqual(SEARCH_INDEX.fr);
  });

  it.each([
    ["the site does not answer it", () => HttpResponse.error()],
    ["it is not there", () => HttpResponse.json({}, { status: 404 })],
    [
      "another version of the site wrote it",
      () => HttpResponse.json({ articles: [{}], terms: [] }),
    ],
  ])("is refused when %s", async (_why, answer) => {
    server.use(http.get(ADDRESS, answer));

    await expect(fetchHelpIndex("fr")).rejects.toThrow();
  });
});
