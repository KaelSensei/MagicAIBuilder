"use client";
/**
 * The printed page of the Text view (I-37 requirement 2.6): the deck's name, its
 * format, its counts and its text, black on white.
 *
 * Deck building (ui), loaded with `TextView`. It stands beside the app in the
 * document, hidden on screen; a rule of `globals.css` shows it alone to the
 * printer, so the browser's own Print gives the same page as the button. The
 * costs are the letters of the symbols: no image has to load before it prints.
 *
 * @module deck/DeckTextPrint
 */
import { createPortal } from "react-dom";
import type { TextSection } from "@/components/deck/use-text-sections";

interface DeckTextPrintProps {
  readonly deckName: string;
  /** Under the name: the format and the counts. */
  readonly summary: string;
  readonly sections: readonly TextSection[];
}

/** A cost or a price, which the page's style keeps on one line. */
function Detail({ text }: { readonly text: string | undefined }) {
  return text === undefined ? null : <span>{text}</span>;
}

/** The page, at the end of the document's body. */
export function DeckTextPrint({
  deckName,
  summary,
  sections,
}: DeckTextPrintProps) {
  return createPortal(
    // Not the `hidden` attribute: Tailwind's base layer hides it with an
    // `!important` that no rule outside a layer can undo for the printer.
    <div data-deck-print="" style={{ display: "none" }}>
      <h1>{deckName}</h1>
      <p>{summary}</p>
      <div>
        {sections.map(({ id, title, count, lines }) => (
          <section key={id}>
            <h2>{`${title} ${count}`}</h2>
            <ul>
              {lines.map((line) => (
                <li key={line.id}>
                  {line.quantity} {line.name} <Detail text={line.manaCost} />{" "}
                  <Detail text={line.price} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>,
    document.body
  );
}
