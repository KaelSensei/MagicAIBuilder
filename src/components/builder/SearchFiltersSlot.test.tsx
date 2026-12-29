/**
 * The search filters, loaded on demand (I-71 slice 7): their place while their code is on its way,
 * and the failure with Try again. The code is a dynamic `import()` the test settles by hand
 * (`controlledImport`).
 */
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SearchFilters } from "@/components/search/SearchFilters";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { logger } from "@/lib/logger";
import { NO_SEARCH_FILTERS } from "@/lib/scryfall/search-filters";
import { renderWithProviders } from "@/test/render";
import { SearchFiltersSlot } from "./SearchFiltersSlot";

/** Renders the slot with code that waits for the test. */
function renderSlot(onChange = vi.fn()) {
  const { importCode, calls } = controlledImport<typeof SearchFilters>();
  renderWithProviders(
    <SearchFiltersSlot
      filters={NO_SEARCH_FILTERS}
      onChange={onChange}
      code={onDemandPart("SearchFilters", importCode)}
    />
  );
  return calls;
}

const lands = () => screen.queryByRole("button", { name: "Land" });

afterEach(() => {
  vi.restoreAllMocks();
});

describe("SearchFiltersSlot", () => {
  it("holds the filters' place, busy, until their code arrives, then passes a choice on", async () => {
    const onChange = vi.fn();
    const calls = renderSlot(onChange);
    expect(document.querySelector("[aria-busy=true]")).toBeInTheDocument();
    expect(lands()).toBeNull();

    await act(async () => calls[0].resolve(SearchFilters));
    expect(document.querySelector("[aria-busy=true]")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Land" }));

    expect(onChange).toHaveBeenCalledExactlyOnceWith({
      ...NO_SEARCH_FILTERS,
      landFilter: true,
    });
  });

  it("says that the filters could not load, and Try again loads them", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const calls = renderSlot();

    await act(async () => calls[0].reject(aChunkLoadError()));
    expect(screen.getByRole("alert")).toHaveTextContent(/^This could not load/);

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await act(async () => calls[1].resolve(SearchFilters));
    expect(lands()).toBeInTheDocument();
  });
});
