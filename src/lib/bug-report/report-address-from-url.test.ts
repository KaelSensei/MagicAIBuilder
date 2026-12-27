/** The report form's address when there is no router to ask. */
import { describe, expect, it } from "vitest";
import { reportAddressFromUrl } from "./report-address-from-url";

describe("reportAddressFromUrl", () => {
  it.each([
    ["/collection", "/report-problem?page=%2Fcollection"],
    ["/fr/collection", "/fr/report-problem?page=%2Fcollection"],
    ["/fr", "/fr/report-problem?page=%2F"],
    ["/", "/report-problem?page=%2F"],
    ["/share/a1b2c3", "/report-problem?page=%2Fshare%2F%5Btoken%5D"],
  ])("leads from %s to %s", (pathname, address) => {
    expect(reportAddressFromUrl(pathname, {})).toBe(address);
  });
});
