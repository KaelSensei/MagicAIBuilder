/**
 * A collection request the server refused, with the status it answered.
 *
 * Collection context, client. One status tells the player something they can
 * act on: 401 (`requireAuth`), the session has ended, so signing in again helps
 * and trying again does not.
 *
 * @module collection/request-refusal
 */

/** What the collection client throws when the server's answer is not a success. */
export class CollectionRefusal extends Error {
  /**
   * @param request - what was asked, for the log: "Collection add"
   * @param status - the HTTP status answered
   */
  constructor(
    request: string,
    readonly status: number
  ) {
    super(`${request} failed (${status})`);
    this.name = "CollectionRefusal";
  }
}

/** @returns whether `error`, thrown by a collection request, says that the session has ended */
export function isSessionEnded(error: unknown): boolean {
  return error instanceof CollectionRefusal && error.status === 401;
}
