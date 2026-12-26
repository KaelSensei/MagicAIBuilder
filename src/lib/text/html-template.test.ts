// @vitest-environment node
import { describe, expect, it } from "vitest";
import { safeHtml } from "./html-template";

describe("safeHtml", () => {
  it("escapes text in an element and in a quoted attribute", () => {
    const text = `<b>"Fire" & 'Ice'</b>`;

    expect(safeHtml`<p title="${text}">${text}</p>`.toString()).toBe(
      '<p title="&lt;b&gt;&quot;Fire&quot; &amp; &#39;Ice&#39;&lt;/b&gt;">&lt;b&gt;&quot;Fire&quot; &amp; &#39;Ice&#39;&lt;/b&gt;</p>'
    );
  });

  it("nests another template, or a list of them, without escaping it twice", () => {
    const items = ["Fire", "Ice & snow"].map(
      (name) => safeHtml`<li>${name}</li>`
    );
    const rule = safeHtml`<hr>`;

    expect(safeHtml`<ul>${items}</ul>${rule}`.toString()).toBe(
      "<ul><li>Fire</li><li>Ice &amp; snow</li></ul><hr>"
    );
  });

  it("writes a number as it is, zero included, and nothing for null", () => {
    expect(safeHtml`<p>${0}${null}</p>`.toString()).toBe("<p>0</p>");
  });
});
