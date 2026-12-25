import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { PlaytestSession } from "@/lib/playtest/analytics";
import { renderWithIntl } from "@/test/render-with-intl";
import { PlaytestComparisonPanel } from "./PlaytestComparisonPanel";

function session(
  id: string,
  snapshotId: string,
  result: PlaytestSession["result"],
  turns: number,
  mulliganCount: number
): PlaytestSession {
  return {
    id,
    deckId: "deck-1",
    userId: "user-1",
    snapshotId,
    result,
    turns,
    mulliganCount,
    createdAt: new Date(`2026-09-${id.padStart(2, "0")}T12:00:00.000Z`),
  };
}

function renderPanel(sessions: readonly PlaytestSession[]) {
  return renderWithIntl(<PlaytestComparisonPanel sessions={sessions} />);
}

describe("PlaytestComparisonPanel", () => {
  it("stays hidden until two snapshot cohorts exist", () => {
    const { container } = renderPanel([
      session("1", "snapshot-a", "win", 7, 0),
    ]);
    expect(container.firstChild).toBeNull();
  });

  it("agrees the noun with the rounded gap it prints", () => {
    const sixTurnWins = Array.from({ length: 24 }, (_, index) =>
      session(String(index + 1), "snapshot-a", "win", 6, 0)
    );
    renderPanel([
      ...sixTurnWins,
      session("25", "snapshot-a", "win", 7, 0),
      session("26", "snapshot-b", "win", 5, 0),
    ]);

    // 6.04 turns against 5.
    fireEvent.change(screen.getByLabelText("Before version"), {
      target: { value: "snapshot-a" },
    });
    fireEvent.change(screen.getByLabelText("After version"), {
      target: { value: "snapshot-b" },
    });

    expect(screen.getByText("1 turn faster")).toBeDefined();
  });

  it("compares two selected snapshot cohorts", () => {
    renderPanel([
      session("1", "snapshot-a", "win", 8, 1),
      session("2", "snapshot-a", "loss", 6, 1),
      session("3", "snapshot-b", "win", 6, 0),
      session("4", "snapshot-b", "win", 4, 0),
    ]);

    fireEvent.change(screen.getByLabelText("Before version"), {
      target: { value: "snapshot-a" },
    });
    fireEvent.change(screen.getByLabelText("After version"), {
      target: { value: "snapshot-b" },
    });

    expect(screen.getByText("+50 pts")).toBeDefined();
    expect(screen.getByText("3 turns faster")).toBeDefined();
    expect(screen.getByText("1 fewer mulligan")).toBeDefined();
    expect(screen.getByText("2 runs before · 2 runs after")).toBeDefined();
    expect(screen.getByText(/early signal/i)).toBeDefined();
    expect(screen.getByText(/self-reported playtest evidence/i)).toBeDefined();
  });

  it("describes regressions without negative faster or fewer labels", () => {
    renderPanel([
      session("1", "snapshot-a", "win", 4, 0),
      session("2", "snapshot-b", "win", 7, 2),
    ]);

    fireEvent.change(screen.getByLabelText("Before version"), {
      target: { value: "snapshot-a" },
    });
    fireEvent.change(screen.getByLabelText("After version"), {
      target: { value: "snapshot-b" },
    });

    expect(screen.getByText("3 turns slower")).toBeDefined();
    expect(screen.getByText("2 more mulligans")).toBeDefined();
    expect(screen.queryByText(/-3 turns faster/i)).toBeNull();
  });

  it("asks for distinct versions instead of comparing a cohort with itself", () => {
    renderPanel([
      session("1", "snapshot-a", "win", 8, 0),
      session("2", "snapshot-b", "loss", 6, 1),
    ]);

    fireEvent.change(screen.getByLabelText("Before version"), {
      target: { value: "snapshot-a" },
    });
    fireEvent.change(screen.getByLabelText("After version"), {
      target: { value: "snapshot-a" },
    });

    expect(screen.getByText("Choose two different versions.")).toBeDefined();
  });
});
