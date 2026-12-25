/**
 * When the page is on screen, as its streamed parts arrive (I-71 slice 7).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { whenPageIsShown } from "./when-page-is-shown";

/** Puts one streamed part on its way; returns what shows it. */
function partOnItsWay(id: string): () => void {
  const place = document.createElement("template");
  place.id = `B:${id}`;
  document.body.append(place);
  return () => place.remove();
}

/** Lets the document's observers run. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("whenPageIsShown", () => {
  afterEach(() => document.body.replaceChildren());

  it("runs at once on a page with no part on its way", () => {
    const run = vi.fn();

    whenPageIsShown(run);

    expect(run).toHaveBeenCalledOnce();
  });

  it("does not wait for a template of the page's own", () => {
    document.body.append(document.createElement("template"));
    const run = vi.fn();

    whenPageIsShown(run);

    expect(run).toHaveBeenCalledOnce();
  });

  it("waits for the last part, then runs once", async () => {
    const showFirst = partOnItsWay("0");
    const showSecond = partOnItsWay("1");
    const run = vi.fn();
    whenPageIsShown(run);

    showFirst();
    await settle();
    expect(run).not.toHaveBeenCalled();

    showSecond();
    await settle();
    document.body.append(document.createElement("p"));
    await settle();
    expect(run).toHaveBeenCalledOnce();
  });

  it("does not run once cancelled", async () => {
    const show = partOnItsWay("0");
    const run = vi.fn();
    const cancel = whenPageIsShown(run);

    cancel();
    show();
    await settle();

    expect(run).not.toHaveBeenCalled();
  });
});
