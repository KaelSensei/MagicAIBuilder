# MagicAIBuilder design system: Ledger

The interface is a neutral instrument around the cards. Its chrome has no hue: the colour on screen comes from card art and from data that means something (mana, brackets, warnings).

The source of truth is the code: [`src/styles/globals.css`](../../src/styles/globals.css) for the tokens, `src/components/ui/` for the primitives. This page says what they are for. When the two disagree, the code is right and this page needs a fix.

## Colour

Dark is the default. `[data-theme="light"]` overrides the same names.

| Token                | Dark      | Light     | Use                                                                            |
| -------------------- | --------- | --------- | ------------------------------------------------------------------------------ |
| `--background`       | `#0e0f10` | `#f7f7f5` | The page, the header, the editor's panels                                      |
| `--surface`          | `#151618` | `#ffffff` | A panel that must leave the page: dialog, menu, card                           |
| `--surface-elevated` | `#1b1c1f` | `#ffffff` | A panel on a panel                                                             |
| `--surface-hover`    | `#222428` | `#eeeeeb` | The fill under the pointer                                                     |
| `--border`           | `#6d7179` | `#85878c` | The outline of a control that a player types in or picks from. 3:1 on surfaces |
| `--line`             | `#2a2c30` | `#e2e2de` | The hairline between panels and rows. Decoration: nothing may depend on it     |
| `--text-primary`     | `#eceded` | `#17181a` | Names, titles, figures                                                         |
| `--text-secondary`   | `#a1a4aa` | `#56585e` | Labels, help, what can wait                                                    |
| `--accent`           | `#eceded` | `#17181a` | The fill of the primary button. Never a text colour                            |
| `--accent-hover`     | `#cfd1d4` | `#3a3c41` | That fill under the pointer                                                    |
| `--on-accent`        | `#111213` | `#fafafa` | The label on that fill. Never `text-white`: the fill is near-white in dark     |
| `--accent-text`      | `#eceded` | `#17181a` | Emphasised copy: a link, the chosen state                                      |
| `--accent-soft`      | `#26282c` | `#e9e9e6` | The quiet fill of a chosen option, and of a skeleton                           |
| `--focus-ring`       | `#7aa2ff` | `#1f4fd1` | Keyboard focus, and nothing else                                               |

### Status

| Token            | Dark      | Light     | Means               | Bracket |
| ---------------- | --------- | --------- | ------------------- | ------- |
| `--tone-success` | `#5cc489` | `#1c7243` | Done, legal, owned  | 1       |
| `--tone-info`    | `#79a8f0` | `#245cb0` | Neutral information | 2       |
| `--tone-warning` | `#e0ac4a` | `#8a5a00` | Look at this        | 3       |
| `--tone-danger`  | `#f07f76` | `#b3302a` | Error, illegal      | 4       |
| `--tone-special` | `#d692d8` | `#8d3a92` | cEDH                | 5       |

Write a status with its token: `text-[var(--tone-danger)]` for its words, `bg-[var(--tone-danger-fill)]` and `border-[var(--tone-danger-border)]` for a notice around them. Success, info, warning and danger have a fill and a border. A fill is an 8% tint, the most that keeps every tone at 4.5:1 on it in the light theme. Never fade a status text with an opacity: at 70% it falls to about 3:1 in the light theme.

A status is never told by its hue alone. Draw its icon with `StatusIcon` (`src/components/ui/StatusIcon.tsx`), which has a shape for each: a check for good, an "i" for information, a triangle for a warning, a crossed circle for an error. A screen reader does not hear it, so write the word beside it, in an `sr-only` text when the figure is enough for the eye. Bracket colours come from `src/components/deck/bracket-badge-styles.ts` and the number is always there.

A chosen toggle is not told by a border's colour, a size or an opacity alone either. It shows a check: `SelectedMark` (`src/components/ui/SelectedMark.tsx`) on the corner of a picture, or Lucide's `Check` before a word. A filled background does as well, as on the filters' Any, All and Exact buttons.

`pnpm lint` rejects a raw Tailwind status hue, such as `text-red-400`, in a component (`RAW_STATUS_HUE_BANS` in `eslint.config.mjs`). The few files it lets through are listed there with their reason: the star ratings, the bracket colours, the kinds of evidence and the toasts. For them `@theme` still maps the Tailwind names onto the tones, for shades 200 to 500 depending on the hue. `red-600` and `red-700` are fills under white text and stay allowed as `bg-red-600`, `bg-red-600/80` and `bg-red-700`.

### Mana

Mana symbols are the official ones that Scryfall serves, drawn by `ManaSymbol` and `ManaCostDisplay` (`src/components/card/ManaSymbol.tsx`), in WUBRG order.

### Charts

A chart reads without its colours. Every mark carries a symbol, a pattern or a label, and every chart offers the same figures as a table: put the drawing in `ChartOrTable` (`src/components/deck/ChartOrTable.tsx`).

| Token                        | Use                                                                                 |
| ---------------------------- | ----------------------------------------------------------------------------------- |
| `--chart-mana-{w,u,b,r,g,c}` | A mana colour's marks. Each theme sets how light they are; the hue stays the mana's |
| `--chart-neutral`            | Marks whose height is the data, such as the mana curve's bars                       |
| `--chart-outline`            | The 1 px edge of black on dark and white on light, which melt into the page         |
| `--chart-grid`               | Guide lines behind the marks                                                        |

`src/styles/chart-tokens.test.ts` keeps every pair of mana colours apart under each colour-vision deficiency, and each mark at 3:1 or outlined. Put `chart-mark` on every mark: Windows contrast themes repaint fills, and that class gives the mark an outline there. `chart-solid`, `chart-striped` and `chart-grid` are the matching fills and guide line.

## Type

Geist for everything, with tabular numerals (`tabular-nums`) wherever figures line up. Inter follows it in the stack for Cyrillic, which Geist lacks. Both are files under `src/styles/fonts/`; a build downloads no font.

Three weights: 400 to read, 500 for a control or a label, 600 for a title. `font-bold` is 600.

| Role                   | Size and classes                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------- |
| Page title             | 28 px: `text-[28px] leading-9 font-semibold tracking-tight`                           |
| A deck's name, public  | 28 px, 36 px from `md`                                                                |
| Landing headings       | `clamp()` sizes in `src/components/landing/`, weight 500                              |
| Section title          | `text-lg font-semibold`                                                               |
| Page introduction      | 15 px: `text-[0.9375rem] leading-6 text-[var(--text-secondary)]`, at most `64ch` wide |
| Body                   | `text-sm`                                                                             |
| Dense rows and labels  | 13 px: `text-[0.8125rem]`, or `text-xs`                                               |
| The smallest text used | 11 px: `text-[0.6875rem]`, for a mark inside a row. Nothing is smaller                |

No uppercase labels above titles and no gradient text.

## Space and shape

- **Page**: `max-w-7xl mx-auto px-4 pt-10 pb-20 sm:px-8`, sections `gap-6` or `gap-8` apart. Text to read stays under 75 characters a line.
- **Panels lie flat.** A hairline (`border-[var(--line)]`) parts two sections. A box is for what stands apart from the page: a dialog, a menu, a notice.
- **Radii**: `--radius-control` (8 px) for buttons and fields, `--lumen-radius-sm` to `-3xl` (4 to 16 px) for panels, `--lumen-radius-pill` only for what is round by nature (switch, dot, avatar).
- **Shadows**: `--lumen-shadow-sm` is empty on purpose. `-md` and `-lg` are for what floats: menus, dialogs, a dragged card.
- **Phone**: nothing scrolls sideways at 390 px except a row of tabs. A bar at the edge of the window uses the `safe-*` utilities, explained in `globals.css`.

## Cards

A card is shown whole, with its artist and copyright lines, as Scryfall asks (https://scryfall.com/docs/api/images). Its corners are `--radius-card`, 3 mm on a card of 63 by 88 mm. An art crop is for a deck's cover and the editor's commander banner, where the whole card is one step away.

A row saved without an image shows the card's name in the card's place (`WholeCard`).

## Motion

`--transition-fast` (120 ms), `--transition-normal` (200 ms) and `--transition-slow` (400 ms) share one curve, `--ease-out`. A card under the pointer rises by 2 px. Anything that moves by itself sits behind `motion-safe:` or stops under `prefers-reduced-motion`.

An entry or an exit uses `motion` from `src/components/ui/motion.tsx`, never framer-motion's own elements: the library arrives after the page, and until then an element stands where its entry ends. A change that says something, such as a bar's width, is CSS, because it cannot wait for the library.

Under `prefers-reduced-motion`, one rule in `globals.css` stops every CSS animation and lets a transition fade but not move, and `Providers` tells framer-motion to do the same. Three things stay with the component: a chart bar carries its final size and grows with `motion-safe:animate-chart-rise` or `motion-safe:animate-chart-fill`; a script that scrolls asks `comfortableScrollBehavior()` (`src/lib/a11y/scroll-behavior.ts`); and nothing may be readable only once an animation has run.

## Focus

One indicator: a 2 px solid outline in `--focus-ring`, 2 px outside the control. The base layer of `globals.css` draws it on every native control, so a component adds no focus class. A field inside a shell hides its own outline and the shell draws it (`src/components/ui/focus.ts`).

## Components

| Component                                           | Use                                                                                 |
| --------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `ui/Button`, `ui/ButtonLink`                        | `primary` (one per view), `secondary` (outline), `ghost` (no outline)               |
| `ui/Input`                                          | Text field. `fieldShellClassName` gives a select the same look                      |
| `ui/SegmentedControl`                               | Two to five exclusive choices, such as a view or a density                          |
| `ui/Modal`, `ui/Card`, `ui/Toast`                   | What leaves the page                                                                |
| `rules-tab-styles.ts` (rules reference)             | Tabs: words on a hairline, a 2 px bar under the open one                            |
| `layout/RouteSkeleton`, `deck/DeckShowcaseSkeleton` | The loading state of a page: its own columns and hairlines, empty, so nothing moves |
| `deck/LibraryTool`                                  | A tool that opens under the library's toolbar when it is asked for                  |
| `ui/SelectedMark`                                   | The check on the corner of a chosen picture toggle, such as a mana symbol           |
| `deck/FilterToggle`                                 | One choice of a filter that takes several, such as a colour or a commander          |
| `deck/DeckFilterBar`                                | A filter over a list on screen: its fields, its count, and a chip per active filter |
| `deck/BulkSelectBar`                                | What acts on the ticked cards of a zone: select all, move, delete, done             |
| `deck/DeckGroupHeading`                             | A group that folds: label, count, price, stuck above its cards while they scroll    |
| `deck/DeckShowcase`, `deck/ReadOnlyDeckList`        | A deck someone else reads: the commander whole, the list in columns                 |
| `layout/BrandMark`                                  | The product's mark: an untapped card beside a tapped one                            |

Icons are Lucide, in the text's colour. An icon does not decorate a title.

## Copy

- Say what happened and what to do next, in short sentences.
- No em dash: use a full stop, a colon, a comma or parentheses. A card's type line keeps its own ("Creature — Elf"); it comes from the card data.
- No emoji, and no sparkle for what a model writes: the word "AI" says it.
- `en` and `fr` are written; the other locales carry the English text until someone translates them.
- A page's title leaves the product's name out: the root layout's template adds it.

## What the tests enforce

| Test                                   | Fails when                                                                                                                                                                                                                                                                  |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/styles/contrast.test.ts`          | A text or a tone is under 4.5:1 on a surface or on a `-fill`, or `--border`, `--focus-ring` or the `--accent` of a mark under 3:1, on any surface of a theme; a bracket's number is under 4.5:1 on its badge; a chrome token has a hue; `--line` is as strong as `--border` |
| `src/styles/chrome-policy.test.ts`     | A component writes white on the accent fill, uses a violet, purple or indigo class, a `Sparkles` icon or an emoji, or reads a `var()` that `globals.css` does not define                                                                                                    |
| `src/styles/accent-not-text.test.ts`   | `--accent` colours a text. It is a fill; `--accent-text` is for copy                                                                                                                                                                                                        |
| `src/styles/focus-ring-policy.test.ts` | A component draws its own focus ring                                                                                                                                                                                                                                        |
| `src/styles/lumen-tokens.test.ts`      | A radius or a shadow token leaves the values above                                                                                                                                                                                                                          |
| `src/i18n/messages.test.ts`            | A locale file contains an em dash                                                                                                                                                                                                                                           |

The policy test exists because nothing else reports these: white on the accent fill cannot be read in the dark theme, and an undefined `var()` paints nothing while TypeScript and Tailwind stay silent. Violet, sparkles and emoji are the look this design replaced, and the test keeps them out.
