import { describe, expect, it } from "vitest";
import { embedSnippet } from "./embed-snippet";

const SRC = "https://site.example/embed/deck/deck-1?theme=dark&lang=fr";

/** The elements a blog gets when it holds the code. */
function pasted(code: string): HTMLCollection {
  const blog = document.createElement("div");
  blog.innerHTML = code;
  return blog.children;
}

describe("the code to paste", () => {
  it("is one frame that loads when it comes into view, as wide as the article", () => {
    expect(embedSnippet({ src: SRC, title: "Superfriends" })).toBe(
      '<iframe src="https://site.example/embed/deck/deck-1?theme=dark&amp;lang=fr" title="Superfriends" width="100%" height="480" style="border:0" loading="lazy" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"></iframe>'
    );
  });

  it("stays one frame whatever the deck is named", () => {
    const title = `Fire & Ice" onload="alert(1)"><script>alert(2)</script>`;
    const elements = pasted(embedSnippet({ src: SRC, title }));

    expect(elements).toHaveLength(1);
    const frame = elements.item(0);
    expect(frame?.tagName).toBe("IFRAME");
    expect(frame?.getAttribute("title")).toBe(title);
    expect(frame?.getAttribute("src")).toBe(SRC);
    expect(frame?.hasAttribute("onload")).toBe(false);
  });
});
