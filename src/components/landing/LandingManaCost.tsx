import { manaSymbolSvgUrl } from "@/lib/scryfall/constants";

/**
 * A mana cost as symbols, without `next/image`: the app's `ManaCostDisplay`
 * would add that runtime to the landing's first load.
 *
 * Decorative here (`alt=""`): the sheet names each card, and a screen reader
 * does not need sixty costs read out.
 *
 * @param props.manaCost - as Scryfall writes it, `{1}{G}`; nothing is drawn
 *   for an empty cost
 */
export function LandingManaCost({ manaCost }: { readonly manaCost: string }) {
  const symbols = manaCost.split(/[{}]/).filter(Boolean);
  if (symbols.length === 0) return null;

  return (
    <span className="flex shrink-0 gap-0.5">
      {symbols.map((symbol, index) => (
        // eslint-disable-next-line @next/next/no-img-element -- see above
        <img
          // eslint-disable-next-line react/no-array-index-key -- a cost repeats symbols and never reorders
          key={`${symbol}-${index}`}
          src={manaSymbolSvgUrl(symbol)}
          alt=""
          width={14}
          height={14}
          loading="lazy"
          className="h-3.5 w-3.5"
        />
      ))}
    </span>
  );
}
