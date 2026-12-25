# Design principles

The rules an interface change follows. Values (colours, sizes, radii, durations) are not repeated here: they live in the code and in the design system. Every statement links the decision it comes from; what is undecided is under [Open](#open).

## What the interface is

A neutral instrument around the cards. The chrome has no hue: colour on screen comes from card art and from data that means something, such as mana, brackets and warnings ([design system, intro](design/design-system.md)). The system is called Ledger; it merged into `dev` on 2026-12-22 (#2226) ([I-117, Coordination with Ledger](product/specs/i117-responsive-layout.md#coordination-with-the-ledger-redesign)).

## Where the values live

- Tokens: [`src/styles/globals.css`](../src/styles/globals.css). Primitives: `src/components/ui/`. When the code and the design system disagree, the code is right and the page needs a fix ([design system, intro](design/design-system.md)).
- What each token and component is for: [design-system.md](design/design-system.md) ([Colour](design/design-system.md#colour), [Type](design/design-system.md#type), [Space and shape](design/design-system.md#space-and-shape), [Motion](design/design-system.md#motion), [Components](design/design-system.md#components)).
- The token block in [project-spec.md](product/project-spec.md#theme--design-tokens) predates Ledger; do not use it.

## Principles

### Colour and status

- Dark is the default; the light theme overrides the same token names ([Colour](design/design-system.md#colour)).
- A status is never told by hue alone: the number, the word or the icon sits beside it ([Status](design/design-system.md#status)).
- A chart reads without its colours and offers the same figures as a table ([Charts](design/design-system.md#charts)).
- No violet, purple or indigo class, no `Sparkles` icon and no emoji ([What the tests enforce](design/design-system.md#what-the-tests-enforce)).

### Layout

- Panels lie flat; a box is only for what stands apart from the page: a dialog, a menu, a notice ([Space and shape](design/design-system.md#space-and-shape)).
- One `primary` button per view ([Components](design/design-system.md#components)).
- A card is shown whole, with its artist and copyright lines, as Scryfall asks; an art crop only where the whole card is one step away ([Cards](design/design-system.md#cards)).

### Phone and tablet

- Supported widths are 360 to 1920 px; at 360, 390, 430, 768, 1024 and 1440 px no page scrolls sideways, and wide content scrolls inside its own box ([I-117, 1](product/specs/i117-responsive-layout.md#1-breakpoints-and-width)).
- Tailwind's default breakpoints; no custom breakpoint without a written reason in its file. Full-height shells use `dvh`, not `h-screen` ([I-117, 1](product/specs/i117-responsive-layout.md#1-breakpoints-and-width)).
- Below `lg` the header shows the logo, the menu toggle and at most two actions, in one row at 360 px ([I-117, 2](product/specs/i117-responsive-layout.md#2-navigation)).
- The builder on a phone keeps full editing, with heavy tools behind an overflow menu. On a tablet, tabs first; two panels at 768 px is a later slice ([I-117, Decisions](product/specs/i117-responsive-layout.md#decisions)).
- Below `sm` a dialog is a full-width sheet, its main action above the on-screen keyboard ([I-117, 5](product/specs/i117-responsive-layout.md#5-dialogs)).
- Touch targets: 44 px for primary controls and close buttons on a coarse pointer, the 24 px WCAG AA floor elsewhere ([I-117, Decisions](product/specs/i117-responsive-layout.md#decisions), [6](product/specs/i117-responsive-layout.md#6-touch)).
- No action is reachable by hover alone: a control hidden until hover shows under `(hover: none)` and on focus ([I-117, 6](product/specs/i117-responsive-layout.md#6-touch)).
- One responsive site; I-117 changes layout, not the visual direction ([I-117, Non-goals](product/specs/i117-responsive-layout.md#non-goals)).

### Keyboard, focus and dialogs

- Deck workflows stay usable without a mouse; focus moves only after an explicit user action; dismissal and error recovery are predictable ([root PRODUCT.md, #966](https://github.com/KaelSensei/MagicAIBuilder/pull/966)).
- One focus indicator, drawn by `globals.css` on every native control; a component draws no focus ring of its own ([Focus](design/design-system.md#focus)).
- A dialog traps focus while open, closes on Escape (only the topmost when stacked) and returns focus to what opened it (`src/components/ui/Modal.tsx`, [root PRODUCT.md, #966](https://github.com/KaelSensei/MagicAIBuilder/pull/966)). The phone menu does the same ([I-117, 2](product/specs/i117-responsive-layout.md#2-navigation)).
- Text and tones reach 4.5:1, control borders and the focus ring 3:1, on every surface of both themes ([What the tests enforce](design/design-system.md#what-the-tests-enforce)). No certification level is claimed ([root PRODUCT.md, #966](https://github.com/KaelSensei/MagicAIBuilder/pull/966)).

### Motion

- Anything that moves by itself sits behind `motion-safe:` or stops under `prefers-reduced-motion`, and nothing is readable only once an animation has run ([Motion](design/design-system.md#motion)).

### Copy and prompts

- Say what happened and what to do next, in short sentences. No em dash, no emoji, no sparkle for model output: the word "AI" says it ([Copy](design/design-system.md#copy)).
- A decline control has the size and weight of its accept; no confirmshaming, pre-ticked box, countdown or scarcity claim; at most one sign-up prompt visible; no control for a feature that does not exist ([I-39, 7](product/specs/i39-first-run-activation-and-measurement.md#7-no-dark-patterns)).
- Locale files are the only non-English text in the repository ([ADR 0008](adr/0008-english-only.md)).

## What the tests enforce

Contrast, the hue-free chrome, the accent as a fill only, the single focus ring, radius and shadow tokens, and em dashes in locale files fail a test: see the table in [design system, What the tests enforce](design/design-system.md#what-the-tests-enforce). The phone layout is gated by the `@phone` Playwright suite, blocking for the pages in its list ([I-117, 7](product/specs/i117-responsive-layout.md#7-the-gate), [Decisions](product/specs/i117-responsive-layout.md#decisions)).

## Open

- **I-117 question 1:** which page and which phone prompted the owner's "le site n'est pas responsive" ([I-117, Open questions](product/specs/i117-responsive-layout.md#open-questions)).
- **I-117 slice 6:** search and the card page have no route of their own; close the slice without them, or give them a route first ([I-117, Delivery slices](product/specs/i117-responsive-layout.md#delivery-slices)).
- **Phone width in the design system:** [Space and shape](design/design-system.md#space-and-shape) still says 390 px; I-117 tightened it to 360 px ([I-117, header](product/specs/i117-responsive-layout.md)). design-system.md needs the fix.
- **Search focus on open:** the root PRODUCT.md (#966) says a search input is not focused when its surface opens, but `Modal` moves focus to the first control and `AddToCollectionDialog.test.tsx` expects the card search to take it. No decision reconciles the two.
