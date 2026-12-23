/**
 * Mana symbols: one token of a mana cost, and a whole cost in a row.
 *
 * Card catalog (ui). They draw the official symbols Scryfall serves, so a
 * hybrid, a Phyrexian or a two-generic symbol looks as it does on the card.
 * The browser caches each SVG: a deck of a hundred cards asks for about
 * twenty.
 *
 * @module card/ManaSymbol
 */
import Image from "next/image";
import { cn } from "@/components/ui/utils";
import { parseManaCost, type ManaToken } from "@/lib/mana/parse";
import { manaSymbolSvgUrl } from "@/lib/scryfall/constants";

/** What a token is called between braces on a card: `W`, `2`, `W/U`, `G/U/P`. */
function symbolOf(token: ManaToken): string {
  switch (token.kind) {
    case "generic":
      return token.value;
    case "color":
      return token.color;
    case "hybrid":
      return `${token.left}/${token.right}${token.orLife ? "/P" : ""}`;
    case "unknown":
      return token.raw;
    default: {
      const _exhaustive: never = token;
      return _exhaustive;
    }
  }
}

interface ManaSymbolProps {
  readonly token: ManaToken;
  readonly className?: string;
}

/**
 * One mana symbol, 14 px across unless the caller sizes it.
 *
 * @param props.token - a token of `parseManaCost`
 * @param props.className - added last, so a size it sets wins
 */
export function ManaSymbol({ token, className }: ManaSymbolProps) {
  const symbol = symbolOf(token);

  return (
    <Image
      src={manaSymbolSvgUrl(symbol.replaceAll("/", "").toUpperCase())}
      alt={`{${symbol}}`}
      width={14}
      height={14}
      unoptimized
      className={cn("h-3.5 w-3.5 shrink-0 select-none", className)}
    />
  );
}

interface ManaCostDisplayProps {
  readonly manaCost: string;
  readonly className?: string;
}

/**
 * A whole mana cost as a row of symbols; nothing for a card without one, such
 * as a land.
 *
 * @param props.manaCost - the cost as Scryfall writes it, `{2}{W/U}{B}`
 */
export function ManaCostDisplay({ manaCost, className }: ManaCostDisplayProps) {
  const tokens = parseManaCost(manaCost);
  if (tokens.length === 0) return null;

  return (
    <span
      className={cn("inline-flex shrink-0 items-center gap-0.5", className)}
      aria-label={manaCost}
    >
      {tokens.map((token, i) => (
        // Index key is safe here: tokens derive from a static manaCost string and are never reordered
        // eslint-disable-next-line react/no-array-index-key
        <ManaSymbol key={`${token.kind}-${i}`} token={token} />
      ))}
    </span>
  );
}
