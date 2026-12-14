/**
 * The bracket audit the builder's badge opens, as the player meets it: beside
 * the bracket they set, from the keyboard, and in French (I-77 slice 2,
 * requirements 1.3, 1.6 and 2.7).
 *
 * Sociable, through the shared harness (`testing/bracket-audit`): each
 * fixture deck goes through `computeDeckStats`, `explainBracket` and
 * `scoreBracket` as the builder runs them. Nothing is mocked.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it } from "vitest";
import {
  aCoreList,
  aCoreListWithOneGameChanger,
  aCreature,
  cards,
} from "@/lib/deck/testing/bracket-decks";
import type { DeckCard } from "@/lib/deck/types";
import {
  aDeckOf,
  definitionOf,
  HEURISTIC_DECIDES,
  loadAuditDialog,
  openAudit,
  renderBadge,
} from "./testing/bracket-audit";

beforeAll(loadAuditDialog);

describe("the bracket audit — the player's own bracket", () => {
  it("keeps a manual override beside the estimate, and still shows the audit", async () => {
    renderBadge({ deck: aDeckOf(aCoreList(), { manualBracket: 4 }) });
    const audit = await openAudit();

    expect(
      within(audit).getByText(
        "Set by you: Bracket 4. The estimate is computed from the list and does not change with your choice."
      )
    ).toBeInTheDocument();
    expect(within(audit).getByText(HEURISTIC_DECIDES)).toBeInTheDocument();
  });

  it("says a declared Bracket 5 is not estimated: the estimate stops at 4", async () => {
    const tenGameChangers = cards(10, (i): DeckCard => ({
      ...aCreature(i, 1),
      id: `gc-${i}`,
      isGameChanger: true,
    }));
    renderBadge({
      deck: aDeckOf([...aCoreList().slice(0, -10), ...tenGameChangers], {
        targetBracket: 5,
      }),
    });
    const audit = await openAudit();

    expect(
      within(audit).getByText(
        "Bracket 5 is declared, not estimated: a list cannot show the cEDH intent that sets it apart, so the estimate stops at Bracket 4."
      )
    ).toBeInTheDocument();
    expect(within(audit).getByText(/^Estimate = .* = 4\./)).toBeInTheDocument();
  });
});

describe("the bracket audit — keyboard", () => {
  it("opens from the badge with the keyboard and gives focus back to it on close", async () => {
    const user = userEvent.setup();
    renderBadge({ deck: aDeckOf(aCoreList()) });
    const trigger = screen.getByRole("button", {
      name: "How is this estimated?",
    });

    trigger.focus();
    await user.keyboard("{Enter}");
    expect(
      await screen.findByRole("dialog", { name: "Bracket estimate audit" })
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});

describe("the bracket audit — in French", () => {
  it("writes the result line, the floors, the badges and the unchecked combo floor in French", async () => {
    renderBadge({
      deck: aDeckOf(aCoreListWithOneGameChanger(), { targetBracket: 2 }),
      comboData: { kind: "unavailable" },
      locale: "fr",
    });
    const audit = await openAudit(
      "Comment cette estimation est-elle obtenue ?",
      "Audit de l'estimation du bracket"
    );

    expect(
      within(audit).getByText(
        "Estimation = le plus élevé entre le plancher (3) et l'heuristique (2) = 3. Les planchers officiels ont décidé."
      )
    ).toBeInTheDocument();
    expect(
      within(audit).getByRole("heading", { name: "Planchers officiels" })
    ).toBeInTheDocument();
    const gameChangers = within(audit).getByRole("listitem", {
      name: "Game Changers",
    });
    expect(definitionOf(gameChangers, "Nombre")).toHaveTextContent(
      /^1 Exact D'après la liste des Game Changers de Wizards du 14 décembre 2026, /
    );
    const combos = within(audit).getByRole("listitem", {
      name: "Combos à deux cartes",
    });
    // Exact: the row once read "Non vérifié. Combos à deux cartes : non vérifiés. …".
    expect(definitionOf(combos, "Nombre").textContent).toBe(
      "Combos à deux cartes : non vérifiés. L'estimation a été faite sans les données de combos."
    );
    expect(
      within(audit).getByText("Estimation sans données de combos.")
    ).toBeInTheDocument();
    expect(within(audit).getByText("Bracket estimé")).toBeInTheDocument();
    expect(within(audit).getByText("Bêta")).toBeInTheDocument();
  });

  it("stacks each label above its value until the audit body is 28rem wide, so a 360 px French screen keeps the value readable", async () => {
    renderBadge({ deck: aDeckOf(aCoreListWithOneGameChanger()), locale: "fr" });
    const audit = await openAudit(
      "Comment cette estimation est-elle obtenue ?",
      "Audit de l'estimation du bracket"
    );

    const ramp = within(audit).getByRole("listitem", {
      name: "Rampe, note 2",
    });
    const gameChangers = within(audit).getByRole("listitem", {
      name: "Game Changers",
    });
    const pairLists = [
      definitionOf(gameChangers, "Nombre").parentElement,
      definitionOf(audit, "Cartes comptées").parentElement,
      definitionOf(ramp, "Valeur de mana moyenne").parentElement,
    ];
    for (const pairs of pairLists) {
      expect(pairs).toHaveClass(
        "grid-cols-1",
        "@md:grid-cols-[auto_minmax(0,1fr)]"
      );
      expect(pairs).not.toHaveClass("grid-cols-[auto_minmax(0,1fr)]");
      expect(pairs?.closest(".\\@container")).not.toBeNull();
    }
  });

  it("writes each value a term compares with its bounds in French, with a decimal comma", async () => {
    renderBadge({ deck: aDeckOf(aCoreList()), locale: "fr" });
    const audit = await openAudit(
      "Comment cette estimation est-elle obtenue ?",
      "Audit de l'estimation du bracket"
    );

    expect(
      within(audit).getAllByText(
        "Valeur de mana moyenne : 3,65 face aux seuils 2,5 / 3 / 3,5 ; plus c'est bas, plus c'est fort ; une valeur égale à un seuil le franchit."
      ).length
    ).toBeGreaterThan(0);
    const ramp = within(audit).getByRole("listitem", { name: "Rampe, note 2" });
    expect(definitionOf(ramp, "Cartes de rampe")).toHaveTextContent(
      "Compté par nos règles sur le texte Oracle : categories/ramp."
    );
    expect(definitionOf(ramp, "Valeur de mana moyenne")).toHaveTextContent(
      "Entrée partagée : plusieurs termes la lisent."
    );
    // Mass land denial and extra turns: shown, not counted.
    expect(
      within(audit).getAllByText(
        "Affiché pour mémoire : la version 1 de la méthode ne compte pas ce plancher dans l'estimation."
      )
    ).toHaveLength(2);
    expect(
      within(audit).getByText(/^Méthode, version 1\. /)
    ).toBeInTheDocument();
  });

  it("calls removal « retrait » in French, and the printed card data « informations imprimées sur les cartes »", async () => {
    renderBadge({ deck: aDeckOf(aCoreList()), locale: "fr" });
    const audit = await openAudit(
      "Comment cette estimation est-elle obtenue ?",
      "Audit de l'estimation du bracket"
    );

    const removal = within(audit).getByRole("listitem", {
      name: "Retrait, note 2",
    });
    expect(definitionOf(removal, "Cartes de retrait")).toHaveTextContent(
      /^6 Estimé /
    );
    expect(
      within(removal).getByText(
        "Retrait, chaque destruction de masse comptant pour 1,5 : 6 face aux seuils 4 / 7 / 10 ; plus il y en a, plus c'est fort ; une valeur égale à un seuil ne le franchit pas."
      )
    ).toBeInTheDocument();
    const ramp = within(audit).getByRole("listitem", { name: "Rampe, note 2" });
    expect(definitionOf(ramp, "Valeur de mana moyenne")).toHaveTextContent(
      "D'après les informations imprimées sur les cartes (Scryfall), sans date enregistrée."
    );
  });
});
