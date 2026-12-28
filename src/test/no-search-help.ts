/**
 * The help search's index for a builder whose search finds no help (I-64
 * slice 10).
 *
 * Part of the shared test kit. The builder asks for the index once the player
 * is in its search field, so a page test that types there and is not about help
 * registers this handler.
 *
 * @module test/no-search-help
 */
import { http, HttpResponse, type HttpHandler } from "msw";
import type { HelpSearchIndex } from "@/lib/help/search";

const NO_HELP: HelpSearchIndex = { articles: [], terms: [] };

/** Answers `GET /{locale}/help/search-index.json` with an empty help centre. */
export const noSearchHelp: HttpHandler = http.get(
  "/:locale/help/search-index.json",
  () => HttpResponse.json(NO_HELP)
);
