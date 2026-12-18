/**
 * Sends the AI deck build request (I-02): the one step of a build where a
 * failure means the server could not be reached.
 *
 * Moved out of `hooks/useAIDeckBuild.ts`, which outgrew the 300-line module
 * limit once the build verdict (slice 3) and the reproduction statement
 * (slice 5) both landed in it. The hook reads the answer's stream.
 *
 * @module ai/build-request
 */
import { DeckBuildUnreachableError } from "@/lib/ai/build-failure";

/**
 * Posts the build request.
 *
 * @param params - the player's answers, sent as the JSON body
 * @param signal - cancels the request
 * @returns the route's response, whatever its status
 * @throws DeckBuildUnreachableError when `fetch` rejected without an answer;
 *   the abort's own error when the build was cancelled, so it stays silent
 */
export async function postBuildRequest(
  params: object,
  signal: AbortSignal
): Promise<Response> {
  const body = JSON.stringify(params);
  try {
    return await fetch("/api/ai/build", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new DeckBuildUnreachableError(error);
  }
}
