/**
 * What the export dialog's Copy buttons say, and for how long. The dialog's own
 * tests cover the share sheet and the words; the browser's clipboard is the
 * only double here.
 */
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useExportCopy } from "./useExportCopy";

const writeText = vi.fn<(text: string) => Promise<void>>();

beforeEach(() => {
  vi.useFakeTimers();
  writeText.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function renderExportCopy() {
  const { result } = renderHook(() => useExportCopy("Test Deck"));
  return {
    outcomeOf: (format: "moxfield" | "arena") =>
      result.current.outcomeOf(format),
    copy: (format: "moxfield" | "arena") =>
      act(() => result.current.copyTarget(format, "1 Sol Ring")),
  };
}

const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe("useExportCopy", () => {
  it("says a target is copied for two seconds, and nothing of the others", async () => {
    const { copy, outcomeOf } = renderExportCopy();

    await copy("moxfield");
    wait(1999);

    expect(outcomeOf("moxfield")).toBe("copied");
    expect(outcomeOf("arena")).toBeNull();

    wait(1);
    expect(outcomeOf("moxfield")).toBeNull();
  });

  it("gives a second target its own two seconds", async () => {
    const { copy, outcomeOf } = renderExportCopy();
    await copy("moxfield");
    wait(1500);

    await copy("arena");
    wait(1500);

    expect(outcomeOf("arena")).toBe("copied");
    expect(outcomeOf("moxfield")).toBeNull();
  });

  it("keeps a refusal on screen past the end of an earlier copy", async () => {
    const { copy, outcomeOf } = renderExportCopy();
    await copy("moxfield");
    writeText.mockRejectedValueOnce(
      new DOMException("denied", "NotAllowedError")
    );

    await copy("arena");
    wait(10_000);

    expect(outcomeOf("arena")).toBe("refused");
  });
});
