import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useCopyToClipboard } from "./useCopyToClipboard";

describe("useCopyToClipboard", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn(),
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("returns [false, copy] initially", () => {
    const { result } = renderHook(() => useCopyToClipboard());
    const [copied] = result.current;
    expect(copied).toBe(false);
  });

  it("sets copied to true after successful copy", async () => {
    vi.mocked(navigator.clipboard.writeText).mockResolvedValueOnce(undefined);
    const { result } = renderHook(() => useCopyToClipboard());

    await act(async () => {
      await result.current[1]("hello");
    });

    expect(result.current[0]).toBe(true);
  });

  it("calls navigator.clipboard.writeText with the correct text", async () => {
    vi.mocked(navigator.clipboard.writeText).mockResolvedValueOnce(undefined);
    const { result } = renderHook(() => useCopyToClipboard());

    await act(async () => {
      await result.current[1]("test text");
    });

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith("test text");
  });

  it("resets copied to false after 2 seconds", async () => {
    vi.mocked(navigator.clipboard.writeText).mockResolvedValueOnce(undefined);
    const { result } = renderHook(() => useCopyToClipboard());

    await act(async () => {
      await result.current[1]("hello");
    });
    expect(result.current[0]).toBe(true);

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(result.current[0]).toBe(false);
  });

  it("does not reset before 2 seconds", async () => {
    vi.mocked(navigator.clipboard.writeText).mockResolvedValueOnce(undefined);
    const { result } = renderHook(() => useCopyToClipboard());

    await act(async () => {
      await result.current[1]("hello");
    });

    act(() => {
      vi.advanceTimersByTime(1999);
    });

    expect(result.current[0]).toBe(true);
  });

  it("keeps the copied flag until 2s after the latest copy", async () => {
    vi.mocked(navigator.clipboard.writeText).mockResolvedValue(undefined);
    const { result } = renderHook(() => useCopyToClipboard());

    await act(async () => {
      await result.current[1]("first");
    });

    act(() => {
      vi.advanceTimersByTime(1500);
    });

    await act(async () => {
      await result.current[1]("second");
    });

    act(() => {
      vi.advanceTimersByTime(1500);
    });

    expect(result.current[0]).toBe(true);

    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(result.current[0]).toBe(false);
  });

  it("silently ignores clipboard errors", async () => {
    vi.mocked(navigator.clipboard.writeText).mockRejectedValueOnce(
      new Error("Not allowed")
    );
    const { result } = renderHook(() => useCopyToClipboard());

    await act(async () => {
      await result.current[1]("hello");
    });

    // copied stays false on error
    expect(result.current[0]).toBe(false);
  });

  it("answers whether the text reached the clipboard, so a caller can say it did not", async () => {
    vi.mocked(navigator.clipboard.writeText)
      .mockRejectedValueOnce(new Error("Not allowed"))
      .mockResolvedValueOnce(undefined);
    const { result } = renderHook(() => useCopyToClipboard());

    const answers = await act(async () => [
      await result.current[1]("refused"),
      await result.current[1]("copied"),
    ]);

    expect(answers).toEqual([false, true]);
  });

  it("stays refused from a refused copy until the next one that works", async () => {
    vi.mocked(navigator.clipboard.writeText)
      .mockRejectedValueOnce(new Error("Not allowed"))
      .mockResolvedValueOnce(undefined);
    const { result } = renderHook(() => useCopyToClipboard());
    expect(result.current[2]).toBe(false);

    await act(async () => {
      await result.current[1]("refused");
    });
    expect(result.current[2]).toBe(true);

    await act(async () => {
      await result.current[1]("copied");
    });
    expect(result.current[2]).toBe(false);
  });

  it("no longer says copied once a later copy is refused", async () => {
    vi.mocked(navigator.clipboard.writeText)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("Not allowed"));
    const { result } = renderHook(() => useCopyToClipboard());

    await act(async () => {
      await result.current[1]("copied");
      await result.current[1]("refused");
    });

    expect(result.current[0]).toBe(false);
    expect(result.current[2]).toBe(true);
  });
});
