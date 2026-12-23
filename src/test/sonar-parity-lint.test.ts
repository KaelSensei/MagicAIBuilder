// @vitest-environment node
/**
 * Pins the SonarCloud parity rules of `eslint.config.mjs` by linting small
 * component sources with the repository's own config. SonarCloud is advisory
 * (docs/engineering/quality-gate.md), so each rule it kept reporting on new
 * pull requests has an ESLint twin that fails `pnpm lint` locally:
 *
 * - `jsx-a11y/prefer-tag-over-role` (Sonar S6819): a `role` that a native
 *   element already carries, such as `<div role="dialog">`;
 * - `no-alert` (Sonar S1442): the browser's `alert`, `confirm` and `prompt`;
 * - `react/no-unstable-nested-components` (Sonar S6478): a component declared
 *   inside another component's body, which React remounts on every render.
 *
 * The Node API ignores `eslint-suppressions.json`, so the baseline does not
 * hide anything here.
 */
import { ESLint } from "eslint";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

/** The repository root, two levels above this file (`src/test/`). */
const REPO_ROOT = join(__dirname, "..", "..");

/** A component module under `src/components/`, where shipped UI lives. */
const COMPONENT_FILE = join(REPO_ROOT, "src/components/example/Example.tsx");

/**
 * How long loading the repository's ESLint configuration may take: about 1.2 s on an idle
 * machine, several times that in a loaded full run, where it exceeded a test's 5 s (#1640).
 */
const CONFIG_LOAD_TIMEOUT_MS = 60_000;

let eslint: ESLint;

// The first lint loads the configuration, its parser and its plugins. Doing it here, under the
// hook's own timeout, leaves each test with only its own lint to time.
beforeAll(async () => {
  eslint = new ESLint({ cwd: REPO_ROOT });
  await eslint.lintText("", { filePath: COMPONENT_FILE });
}, CONFIG_LOAD_TIMEOUT_MS);

/** The rule ids ESLint reports for `source` linted as a component, in order. */
async function rulesReportedFor(source: string): Promise<readonly string[]> {
  const [result] = await eslint.lintText(source, { filePath: COMPONENT_FILE });
  return (result?.messages ?? []).map((message) => message.ruleId ?? "fatal");
}

describe("native elements over ARIA roles (Sonar S6819)", () => {
  it.each([
    ["dialog", "dialog"],
    ["group", "fieldset"],
    ["status", "output"],
  ])(
    'rejects <div role="%s">, which the native <%s> element already announces',
    async (role) => {
      const source = `export function Example() {\n  return <div role="${role}" />;\n}\n`;

      expect(await rulesReportedFor(source)).toEqual([
        "jsx-a11y/prefer-tag-over-role",
      ]);
    }
  );

  it("accepts the native element in place of the role", async () => {
    const source =
      'export function Example() {\n  return (\n    <dialog open aria-label="Share">\n      <output aria-live="polite">saved</output>\n    </dialog>\n  );\n}\n';

    expect(await rulesReportedFor(source)).toEqual([]);
  });

  it("accepts a role with no native element, such as a switch", async () => {
    const source =
      'export function Example() {\n  return <button type="button" role="switch" aria-checked="false" />;\n}\n';

    expect(await rulesReportedFor(source)).toEqual([]);
  });
});

describe("the app's own dialogs (Sonar S1442)", () => {
  it.each([
    'window.confirm("Delete?")',
    'confirm("Delete?")',
    'globalThis.prompt("Name")',
    'alert("Done")',
  ])("rejects the browser's %s", async (call) => {
    const source = `export function ask() {\n  return ${call};\n}\n`;

    expect(await rulesReportedFor(source)).toEqual(["no-alert"]);
  });

  it("accepts a local function of the same name", async () => {
    const source =
      "export function ask(confirm: () => void) {\n  confirm();\n}\n";

    expect(await rulesReportedFor(source)).toEqual([]);
  });
});

describe("components declared outside render (Sonar S6478)", () => {
  it("rejects a component declared inside another component's body", async () => {
    const source =
      "export function Example() {\n  function Row() {\n    return <li />;\n  }\n  return (\n    <ul>\n      <Row />\n    </ul>\n  );\n}\n";

    expect(await rulesReportedFor(source)).toEqual([
      "react/no-unstable-nested-components",
    ]);
  });

  it("accepts a component declared at module level and a plain inner callback", async () => {
    const source =
      "function Row() {\n  return <li />;\n}\nexport function Example() {\n  const handleClick = () => undefined;\n  return (\n    <ul onClick={handleClick}>\n      <Row />\n    </ul>\n  );\n}\n";

    expect(await rulesReportedFor(source)).toEqual([]);
  });
});
