/**
 * What `GET /api/decks/rules-changes` answers, shared by the route and the deck list's notice
 * (I-48 slice 5).
 *
 * @module deck/rules-changes-answer
 */

/** The newest Commander announcement this build knows, and the caller's decks it touched. */
export interface RulesChangesAnswer {
  /** The announcement's day, `YYYY-MM-DD`. */
  readonly announcedOn: string;
  readonly deckCount: number;
}
