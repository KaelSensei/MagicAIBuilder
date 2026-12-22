/** Solitary tests of the scroll a script may ask for, by what the device says about motion. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { preferReducedMotion } from "@/test/reduced-motion";
import { comfortableScrollBehavior } from "./scroll-behavior";

describe("comfortableScrollBehavior", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("jumps on a device that asks for less motion", () => {
    preferReducedMotion();

    expect(comfortableScrollBehavior()).toBe("auto");
  });

  it("slides on a device that asks for nothing", () => {
    const askedFor: string[] = [];
    vi.stubGlobal("matchMedia", (query: string) => {
      askedFor.push(query);
      return { matches: false };
    });

    expect(comfortableScrollBehavior()).toBe("smooth");
    expect(askedFor).toEqual(["(prefers-reduced-motion: reduce)"]);
  });

  it("slides where the browser cannot answer a media query", () => {
    vi.stubGlobal("matchMedia", undefined);

    expect(comfortableScrollBehavior()).toBe("smooth");
  });
});
