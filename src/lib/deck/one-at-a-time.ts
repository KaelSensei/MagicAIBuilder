/**
 * Runs tasks in turn: a task asked for while another runs starts once that one has settled.
 *
 * Deck building, pure. The deck store undoes changes through it: the undo of a removal gives the
 * card a new row, whose id the next undo needs before it can name the card.
 *
 * @module deck/one-at-a-time
 */

/** Runs a task, now or after the ones asked for before it. */
export type RunInTurn = (task: () => Promise<void>) => Promise<void>;

/**
 * Creates a runner with its own line of tasks.
 *
 * @returns the runner. A task that has nothing to wait for starts at once, in the same tick, and a
 *   task that fails rejects for its own caller only: the next one still runs
 */
export function oneAtATime(): RunInTurn {
  let running: Promise<void> | null = null;
  return (task) => {
    const turn = running ? running.then(task) : task();
    const settled = turn
      .catch(() => undefined)
      .then(() => {
        if (running === settled) running = null;
      });
    running = settled;
    return turn;
  };
}
