import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatusIcon } from "./StatusIcon";

const STATUSES = ["ok", "info", "warn", "error"] as const;

/** What the icon draws, without its colour or its size. */
function shapeOf(status: (typeof STATUSES)[number]): string {
  const { container, unmount } = render(<StatusIcon status={status} />);
  const shape = container.querySelector("svg")?.innerHTML ?? "";
  unmount();
  return shape;
}

describe("StatusIcon", () => {
  it("draws a shape of its own for each status", () => {
    const shapes = STATUSES.map(shapeOf);

    expect(shapes).not.toContain("");
    expect(new Set(shapes).size).toBe(STATUSES.length);
  });

  it("stays silent: the words beside it say the status", () => {
    const { container } = render(<StatusIcon status="error" />);

    expect(container.querySelector("svg")).toHaveAttribute(
      "aria-hidden",
      "true"
    );
    expect(container).toHaveTextContent("");
  });
});
