import { describe, expect, it, beforeEach } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { OutdatedTargetNotice } from "./OutdatedTargetNotice";

function renderNotice(target: 3 | 4 = 4, createdAt = "2026-11-01") {
  const notice = (value: 3 | 4) => (
    <OutdatedTargetNotice
      deck={{
        id: "d1",
        createdAt: new Date(createdAt),
        targetBracket: value,
      }}
    />
  );
  const view = renderWithProviders(notice(target));
  return {
    ...view,
    retarget: (value: 3 | 4) => view.rerender(notice(value)),
  };
}

const message = () => screen.queryByText(/brackets changed/i);

describe("OutdatedTargetNotice", () => {
  beforeEach(() => localStorage.clear());

  it("asks the player to check the target", () => {
    renderNotice();
    expect(message()).not.toBeNull();
  });

  it("says nothing on a deck made under the current brackets", () => {
    renderNotice(4, "2026-12-15");
    expect(message()).toBeNull();
  });

  it("stays dismissed for that deck once the player keeps the target", () => {
    const first = renderNotice();
    fireEvent.click(screen.getByRole("button", { name: "Keep this target" }));
    expect(message()).toBeNull();
    first.unmount();
    renderNotice();
    expect(message()).toBeNull();
  });

  it("goes away once the player picks another target", () => {
    const view = renderNotice(4);
    view.retarget(3);
    expect(message()).toBeNull();
  });

  it("reads as a warning by its icon, not only by its tint", () => {
    renderNotice();

    expect(
      screen.getByRole("status").querySelector("[data-status='warn']")
    ).toBeInTheDocument();
  });
});
