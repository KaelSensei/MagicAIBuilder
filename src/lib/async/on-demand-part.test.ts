import { afterEach, describe, expect, it, vi } from "vitest";
import { logger } from "@/lib/logger";
import { aChunkLoadError, controlledImport } from "./testing/controlled-import";
import { onDemandPart } from "./on-demand-part";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("an on-demand part's code", () => {
  it("is idle until asked for, then loading, then ready with the code its import gave", async () => {
    const { importCode, calls } = controlledImport<string>();
    const part = onDemandPart("Dialog", importCode);
    expect(part.state()).toEqual({ status: "idle" });

    const loaded = part.load();
    expect(part.state()).toEqual({ status: "loading" });
    calls[0].resolve("the dialog");
    await loaded;

    expect(part.state()).toEqual({ status: "ready", value: "the dialog" });
  });

  it("can be loaded again after a failed load, and the second import is the one that counts", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const { importCode, calls } = controlledImport<string>();
    const part = onDemandPart("Dialog", importCode);

    const failed = part.load();
    calls[0].reject(aChunkLoadError());
    await failed;
    expect(part.state()).toEqual({ status: "failed" });

    const retried = part.load();
    expect(calls).toHaveLength(2);
    calls[1].resolve("the dialog");
    await retried;

    expect(part.state()).toEqual({ status: "ready", value: "the dialog" });
  });

  it("starts one import for every load asked while one is on its way, and none once it has arrived", async () => {
    const { importCode, calls } = controlledImport<string>();
    const part = onDemandPart("Dialog", importCode);

    const first = part.load();
    const second = part.load();
    calls[0].resolve("the dialog");
    await Promise.all([first, second, part.load()]);
    await part.load();

    expect(calls).toHaveLength(1);
  });

  it("reports a failed load with the part's name, and tells its subscribers of each change", async () => {
    const report = vi
      .spyOn(logger, "error")
      .mockImplementation(() => undefined);
    const { importCode, calls } = controlledImport<string>();
    const part = onDemandPart("ExportModal", importCode);
    const seen: string[] = [];
    part.subscribe(() => seen.push(part.state().status));

    const failed = part.load();
    const error = aChunkLoadError();
    calls[0].reject(error);
    await failed;

    expect(seen).toEqual(["loading", "failed"]);
    expect(report).toHaveBeenCalledWith(error, "OnDemandPart", {
      part: "ExportModal",
    });
  });
});
