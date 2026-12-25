/**
 * Rules reference context: the server entry point (ADR 0002).
 *
 * This context does two things on the server. It reads the bundled
 * Comprehensive Rules file, once per process: the comprehensive rules page
 * calls `loadComprehensiveRules` and hands the parsed document to the view. It
 * reads the Game Changers their page is served with
 * (`loadServedGameChangers`), so their images load with the page. Each loader is `server-only`, and so is this file: a client import of
 * it fails the build. There is no use case yet; the page is the adapter.
 *
 * @module rules-reference/server
 */
import "server-only";

export { loadComprehensiveRules } from "@/modules/rules-reference/infrastructure/rules-file";
export { loadServedGameChangers } from "@/modules/rules-reference/infrastructure/served-game-changers";
