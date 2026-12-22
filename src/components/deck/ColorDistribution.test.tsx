import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import { ColorDistribution } from "./ColorDistribution";

/** The stacked bar's segments, found by the colour and count in their title. */
function segment(container: HTMLElement, title: string): HTMLElement {
  const found = container.querySelector<HTMLElement>(`[title="${title}"]`);
  if (found === null) throw new Error(`No segment titled ${title}`);
  return found;
}

describe("ColorDistribution", () => {
  it("edges white and black with the control boundary, which melt into one theme each", () => {
    const { container } = renderWithIntl(
      <ColorDistribution distribution={{ W: 9, U: 12, B: 15 }} />,
      { locale: "en" }
    );

    expect(segment(container, "W: 9").style.boxShadow).toBe(
      "inset 0 0 0 1px var(--border)"
    );
    expect(segment(container, "B: 15").style.boxShadow).toBe(
      "inset 0 0 0 1px var(--border)"
    );
    expect(segment(container, "U: 12").style.boxShadow).toBe("");
  });
});
