/**
 * Which control an arrow key reaches in the deck's table (I-37 requirement 2.5).
 * Solitary: the rule reads a plain table, whose controls are named by their text.
 */
import { afterEach, describe, expect, it } from "vitest";
import { controlAtArrow } from "./table-arrow-keys";

/** A heading row, a group's line, two cards with a stepper and one without. */
const TABLE = `
  <table>
    <thead><tr>
      <th><button>Sort name</button></th><th><button>Sort copies</button></th><th></th>
    </tr></thead>
    <tbody>
      <tr><th colspan="3"><button>Lands</button></th></tr>
      <tr>
        <th><button>Forest</button></th>
        <td><button>Forest -</button><button>Forest +</button></td>
        <td><select aria-label="Forest category"><option>Land</option></select></td>
      </tr>
      <tr>
        <th><button>Sol Ring</button></th>
        <td>1</td>
        <td><select aria-label="Sol Ring category"><option>Ramp</option></select></td>
      </tr>
      <tr>
        <th><button>Island</button></th>
        <td><button disabled>Island -</button><button>Island +</button></td>
        <td><select aria-label="Island category"><option>Land</option></select></td>
      </tr>
      <tr>
        <th><button>Swamp</button></th>
        <td><button>Swamp -</button><button>Swamp +</button></td>
        <td></td>
      </tr>
      <tr>
        <th><button>Plains</button></th>
        <td><button>Plains -</button><button>Plains +</button></td>
        <td></td>
      </tr>
    </tbody>
  </table>`;

function nameOf(control: Element | null): string | null {
  return control && (control.getAttribute("aria-label") ?? control.textContent);
}

/** The name of the control the key reaches from the named one, or null. */
function from(name: string, key: string): string | null {
  document.body.innerHTML = TABLE;
  const start = [...document.querySelectorAll("button, select")].find(
    (control) => nameOf(control) === name
  );
  if (!start) throw new Error(`no control is named ${name}`);
  return nameOf(controlAtArrow(start, key));
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("the arrow keys of the table", () => {
  it.each([
    ["Forest", "ArrowRight", "Forest -"],
    ["Forest -", "ArrowRight", "Forest +"],
    ["Forest +", "ArrowRight", "Forest category"],
    ["Forest category", "ArrowLeft", "Forest +"],
    ["Island", "ArrowRight", "Island +"],
  ])("from %s, %s goes along the row to %s", (start, key, end) => {
    expect(from(start, key)).toBe(end);
  });

  it.each([
    ["Forest", "ArrowDown", "Sol Ring"],
    ["Sol Ring", "ArrowUp", "Forest"],
    ["Forest", "ArrowUp", "Lands"],
    ["Lands", "ArrowDown", "Forest"],
    ["Lands", "ArrowUp", "Sort name"],
  ])("from %s, %s goes along the column to %s", (start, key, end) => {
    expect(from(start, key)).toBe(end);
  });

  it("passes the rows whose cell holds no control", () => {
    expect(from("Forest +", "ArrowDown")).toBe("Island +");
    expect(from("Sort copies", "ArrowDown")).toBe("Forest -");
  });

  it("keeps its place in the cell, or takes the last control when there are fewer", () => {
    expect(from("Plains +", "ArrowUp")).toBe("Swamp +");
    expect(from("Island +", "ArrowUp")).toBe("Forest -");
    expect(from("Forest +", "ArrowUp")).toBe("Sort copies");
  });

  it.each([
    ["Forest", "ArrowLeft"],
    ["Forest category", "ArrowRight"],
    ["Sort name", "ArrowUp"],
    ["Plains", "ArrowDown"],
  ])("from %s, %s stops at the edge of the table", (start, key) => {
    expect(from(start, key)).toBeNull();
  });

  it.each(["ArrowUp", "ArrowDown"])(
    "leaves %s to a category list, whose choice it changes",
    (key) => {
      expect(from("Sol Ring category", key)).toBeNull();
    }
  );

  it("leaves the other keys alone", () => {
    expect(from("Forest", "Enter")).toBeNull();
  });

  it("answers nothing outside a control of a table", () => {
    document.body.innerHTML = `<button>Alone</button>${TABLE}`;
    const [alone] = document.querySelectorAll("button");
    const text = document.querySelector("td:not(:has(*))");
    if (!alone || !text) throw new Error("the fixture changed");

    expect(controlAtArrow(alone, "ArrowDown")).toBeNull();
    expect(controlAtArrow(text, "ArrowDown")).toBeNull();
  });
});
