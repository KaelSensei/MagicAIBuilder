import { afterEach, describe, expect, it, vi } from "vitest";
import { setScreenWidth } from "@/test/screen-width";
import { keepPanelScroll } from "./keep-panel-scroll";

/** A panel's list inside the panels' container; jsdom lays nothing out, so its heights are set. */
function aScrollingList() {
  const panels = document.createElement("div");
  const list = document.createElement("div");
  panels.append(list);
  document.body.append(panels);
  let height = 500;
  let contentHeight = 2500;
  Object.defineProperty(list, "clientHeight", { get: () => height });
  Object.defineProperty(list, "scrollHeight", { get: () => contentHeight });
  return {
    panels,
    list,
    scrollTo(top: number) {
      list.scrollTop = top;
      list.dispatchEvent(new Event("scroll"));
    },
    /** What WebKit does to a panel with `display: none`. */
    hide() {
      height = 0;
      list.scrollTop = 0;
      list.dispatchEvent(new Event("scroll"));
    },
    show() {
      height = 500;
    },
    /** The rows of a touch tablet are taller than those of a wide screen. */
    growRows() {
      contentHeight = 4500;
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe("the scroll of a panel a narrower window hides (I-117 requirement 3.4)", () => {
  it.each([
    ["a tablet turned", 1024, 768],
    ["a window narrowed to a phone's width", 768, 390],
  ])("comes back with the panel: %s", (_label, wide, narrow) => {
    setScreenWidth(wide);
    const { panels, list, scrollTo, hide, show } = aScrollingList();
    keepPanelScroll(panels);
    scrollTo(300);

    hide();
    setScreenWidth(narrow);
    show();
    setScreenWidth(wide);

    expect(list.scrollTop).toBe(300);
  });

  it("stays at the same cards when the rows change height", () => {
    setScreenWidth(1024);
    const { panels, list, scrollTo, growRows } = aScrollingList();
    keepPanelScroll(panels);
    scrollTo(1000);

    growRows();
    setScreenWidth(768);

    // Halfway down before, halfway down after.
    expect(list.scrollTop).toBe(2000);
  });

  // Both browsers send the scroll event of a list they lay out again before
  // the media query's change event.
  it("is not mistaken for where the browser puts a list it shows again", () => {
    setScreenWidth(768);
    const layoutWidth = vi.spyOn(
      document.documentElement,
      "clientWidth",
      "get"
    );
    layoutWidth.mockReturnValue(768);
    const { panels, list, scrollTo, hide, show } = aScrollingList();
    keepPanelScroll(panels);
    scrollTo(300);
    hide();
    layoutWidth.mockReturnValue(390);
    setScreenWidth(390);

    layoutWidth.mockReturnValue(768);
    show();
    scrollTo(120);
    setScreenWidth(768);

    expect(list.scrollTop).toBe(300);
  });

  it("is let go with the panels", () => {
    setScreenWidth(1024);
    const { panels, list, scrollTo } = aScrollingList();
    const letGo = keepPanelScroll(panels);
    scrollTo(300);

    letGo?.();
    list.scrollTop = 0;
    setScreenWidth(768);

    expect(list.scrollTop).toBe(0);
  });
});
