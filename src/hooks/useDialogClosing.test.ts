/**
 * `useDialogClosing` on its own: the close a success schedules, and that it
 * schedules nothing once the dialog is gone. A save still running when the
 * dialog unmounts calls `closeSoon` afterwards; that late call must not leave
 * a timer behind to update a dialog the player has left.
 */
import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDialogClosing } from "./useDialogClosing";

/** How long the success stays on screen before the dialog closes itself. */
const CLOSE_AFTER_SUCCESS_MS = 1200;

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useDialogClosing", () => {
  it("closes the dialog 1.2 s after a success", () => {
    const setOpen = vi.fn();
    const reset = vi.fn();
    const { result } = renderHook(() => useDialogClosing(true, setOpen, reset));

    result.current.closeSoon();
    vi.advanceTimersByTime(CLOSE_AFTER_SUCCESS_MS - 1);
    expect(setOpen).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);

    expect(setOpen).toHaveBeenCalledWith(false);
  });

  it("schedules nothing when a success lands after the dialog has unmounted", () => {
    const setOpen = vi.fn();
    const reset = vi.fn();
    const { result, unmount } = renderHook(() =>
      useDialogClosing(true, setOpen, reset)
    );
    const { closeSoon } = result.current;
    unmount();

    closeSoon();

    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(CLOSE_AFTER_SUCCESS_MS * 2);
    expect(setOpen).not.toHaveBeenCalled();
    expect(reset).not.toHaveBeenCalled();
  });
});
