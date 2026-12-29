/**
 * The browser's calls to the decision routes.
 *
 * Community context (client side). Apart from `community-client.ts`, which
 * every public deck page loads at once: only the moderators' page and the
 * author of a hidden item need these.
 *
 * @module community/moderation/decision-client
 */
import { jsonInit, send } from "@/lib/community/community-request";
import {
  isDecisionResponse,
  isDecisionStatementsResponse,
  isHiddenItemsResponse,
  type DecisionRequest,
  type DecisionResponse,
  type DecisionStatementsResponse,
  type HiddenItemsResponse,
} from "./decision-contract";

const DECISIONS_URL = "/api/moderation/decisions";

/**
 * Hides or restores an item.
 *
 * @throws CommunityApiError 403 for anyone but a moderator, and on the
 *   moderator's own content; 404 for an item that is gone
 */
export function sendDecision(
  decision: DecisionRequest
): Promise<DecisionResponse> {
  return send({
    operation: "sendDecision",
    url: DECISIONS_URL,
    init: jsonInit("POST", decision),
    guard: isDecisionResponse,
  });
}

/**
 * Reads the items hidden now.
 *
 * @throws CommunityApiError 403 for anyone but a moderator
 */
export function fetchHiddenItems(): Promise<HiddenItemsResponse> {
  return send({
    operation: "fetchHiddenItems",
    url: DECISIONS_URL,
    guard: isHiddenItemsResponse,
  });
}

/**
 * Reads the decisions about the player's own content.
 *
 * @throws CommunityApiError 401 signed out
 */
export function fetchOwnStatements(): Promise<DecisionStatementsResponse> {
  return send({
    operation: "fetchOwnStatements",
    url: "/api/user/moderation-decisions",
    guard: isDecisionStatementsResponse,
  });
}
