import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render-with-intl";
import { BulkSelectBar } from "./BulkSelectBar";

const defaultProps = {
  selectedCount: 0,
  totalCount: 5,
  moveTargets: [
    { zone: "main" as const, label: "\u2192 Main" },
    { zone: "maybeboard" as const, label: "\u2192 Maybe" },
  ],
  onSelectAll: vi.fn(),
  onDeselectAll: vi.fn(),
  onBulkMove: vi.fn(),
  onBulkDelete: vi.fn(),
};

describe("BulkSelectBar", () => {
  it("renders Select all button when nothing selected", () => {
    renderWithIntl(<BulkSelectBar {...defaultProps} />);
    expect(screen.getByRole("button", { name: /select all/i })).toBeInTheDocument();
  });

  it.each([
    ["Select all", 0],
    ["Deselect all", 5],
  ])("gives %s a 24 px target, and 44 px on a coarse pointer", (name, count) => {
    renderWithIntl(<BulkSelectBar {...defaultProps} selectedCount={count} />);
    expect(screen.getByRole("button", { name })).toHaveClass(
      "min-h-6",
      "[@media(pointer:coarse)]:min-h-11"
    );
  });

  it("calls onSelectAll when clicking Select all", async () => {
    const onSelectAll = vi.fn();
    const user = userEvent.setup();
    renderWithIntl(<BulkSelectBar {...defaultProps} onSelectAll={onSelectAll} />);
    await user.click(screen.getByRole("button", { name: /select all/i }));
    expect(onSelectAll).toHaveBeenCalledOnce();
  });

  it("renders Deselect all when all cards selected", () => {
    renderWithIntl(<BulkSelectBar {...defaultProps} selectedCount={5} />);
    expect(screen.getByRole("button", { name: /deselect all/i })).toBeInTheDocument();
  });

  it("calls onDeselectAll when clicking Deselect all", async () => {
    const onDeselectAll = vi.fn();
    const user = userEvent.setup();
    renderWithIntl(<BulkSelectBar {...defaultProps} selectedCount={5} onDeselectAll={onDeselectAll} />);
    await user.click(screen.getByRole("button", { name: /deselect all/i }));
    expect(onDeselectAll).toHaveBeenCalledOnce();
  });

  it("shows selection counter when cards selected", () => {
    renderWithIntl(<BulkSelectBar {...defaultProps} selectedCount={3} />);
    expect(screen.getByText(/3 cards selected/i)).toBeInTheDocument();
  });

  it("shows singular 'card' when 1 selected", () => {
    renderWithIntl(<BulkSelectBar {...defaultProps} selectedCount={1} />);
    expect(screen.getByText(/1 card selected/i)).toBeInTheDocument();
  });

  it("hides action buttons when nothing selected", () => {
    renderWithIntl(<BulkSelectBar {...defaultProps} selectedCount={0} />);
    expect(screen.queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();
    expect(screen.queryByText("\u2192 Main")).not.toBeInTheDocument();
  });

  it("shows move and delete buttons when cards selected", () => {
    renderWithIntl(<BulkSelectBar {...defaultProps} selectedCount={2} />);
    expect(screen.getByRole("button", { name: /delete/i })).toBeInTheDocument();
    expect(screen.getByText("\u2192 Main")).toBeInTheDocument();
    expect(screen.getByText("\u2192 Maybe")).toBeInTheDocument();
  });

  it.each(["\u2192 Main", "\u2192 Maybe", "Delete"])(
    "gives %s a 24 px target, and 44 px on a coarse pointer",
    (name) => {
      renderWithIntl(<BulkSelectBar {...defaultProps} selectedCount={2} />);
      expect(screen.getByRole("button", { name })).toHaveClass(
        "min-h-6",
        "[@media(pointer:coarse)]:min-h-11"
      );
    }
  );

  it("offers a way out only where the player entered a selection", async () => {
    const onDone = vi.fn();
    const { rerender } = renderWithIntl(<BulkSelectBar {...defaultProps} />);
    expect(screen.queryByRole("button", { name: "Done" })).not.toBeInTheDocument();

    rerender(<BulkSelectBar {...defaultProps} onDone={onDone} />);
    const done = screen.getByRole("button", { name: "Done" });
    expect(done).toHaveClass("[@media(pointer:coarse)]:min-h-11");
    await userEvent.click(done);
    expect(onDone).toHaveBeenCalledOnce();
  });

  it("calls onBulkMove with correct zone when clicking move button", async () => {
    const onBulkMove = vi.fn();
    const user = userEvent.setup();
    renderWithIntl(<BulkSelectBar {...defaultProps} selectedCount={2} onBulkMove={onBulkMove} />);
    await user.click(screen.getByText("\u2192 Main"));
    expect(onBulkMove).toHaveBeenCalledWith("main");
  });

  it("calls onBulkDelete when clicking Delete", async () => {
    const onBulkDelete = vi.fn();
    const user = userEvent.setup();
    renderWithIntl(<BulkSelectBar {...defaultProps} selectedCount={2} onBulkDelete={onBulkDelete} />);
    await user.click(screen.getByRole("button", { name: /delete/i }));
    expect(onBulkDelete).toHaveBeenCalledOnce();
  });
});
