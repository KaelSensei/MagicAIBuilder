# MagicAIBuilder — User Guide

_Last updated: 2026-04-06_

## Landing Page

When you first visit MagicAIBuilder without being logged in, you'll see an immersive 3D spellbook scene:

- **ARCHITECT** (indigo glyph, left page) — click to Sign In
- **RECRUIT** (green glyph, right page) — click to Sign Up
- The camera zooms cinematically into your chosen glyph before redirecting

On mobile devices or with `prefers-reduced-motion`, a clean 2D fallback is shown instead.

---

## Getting Started

### Creating a Deck

1. Open the app and sign in
2. On **My Decks**, choose your format in **New deck format** (Commander, Duel Commander, Standard, Modern, Pioneer, Legacy, Vintage, Pauper, Brawl, Oathbreaker)
3. Click **New Deck** beside it: the deck is created and opens in the builder
4. Click its name in the builder's title bar to rename it

**New Deck** in the header, on any page, creates a Commander deck and opens it.

Before your first deck, **My Decks** offers the three ways to start: **Create Deck**, **Import a decklist** and **Build with AI**. **Import a decklist** works like the header's **Import**: it opens the import dialog, and once you confirm the import, creates a deck named after today's date, in the format chosen in **New deck format**. Nothing is created when you cancel.

On **My Decks**, each deck shows a bracket tag, in the grid and in the list. **B3** is the target bracket you chose for the deck; **B3 ⚙** is a bracket you set by hand. A line under the decks says what each tag on the page means. The tag never shows the app's estimate: the builder's bracket badge does. Brackets are Commander's own scale, so a deck of another format has no tag, no bracket filter finds it, and the sort puts it below bracket 1.

**My Decks** lists every deck you own, and the search, the folders, **Filter** and the sort read all of them. If some decks could not be loaded, a notice says how many are missing from the list; press **Retry** to load them.

**Filter**, on My Decks, narrows the list by commander, color identity, bracket, last edit, and the cards a deck runs or leaves out. **Commander** lists the commanders of your own decks, each with its number of decks. A partner counts as a commander, so a deck with two is under both. **No commander** finds your constructed decks and the Commander decks that have none yet. With more than eight choices, type a part of a name in **Find a commander**; accents and capitals do not matter. Press several commanders to see the decks of any of them. **Last edited** reads the same date as the **Updated** sort: the last 7 days, the last 30 days, or over 6 months ago. **Clear filters** takes every filter off and keeps the folder and the search. When no deck matches, **Show all my decks** also clears those two. Filters are not saved: they last until you leave the page.

**Find similar decks**, on My Decks, looks for decks you keep twice. Nothing is compared before you press it. Two decks are similar when they have the same format and the same commander, or the same two partners, and at least 80% of the cards of their main decks in common. Every copy counts, basic lands included, and the percentage is that of the larger of the two main decks. For each pair, choose the deck that keeps the build and press **Create the build**: that deck gets a build with the cards of the other, which stays in My Decks as it was. In the builder, the list of builds does the same with **The cards of another of my decks**.

To delete the deck you are editing, press **Delete** in the builder's title bar and confirm in the dialog. If a change is still saving, the dialog waits for it first. The deck is deleted for good, and you land back on your deck list. A deck kept in this browser without an account has no Delete button.

### Format Rules

Each format has different rules that are automatically enforced:

| Format         | Deck Size | Copies        | Commander | Bracket |
| -------------- | --------- | ------------- | --------- | ------- |
| Commander      | 100       | 1 (singleton) | Required  | Yes     |
| Duel Commander | 100       | 1 (singleton) | Required  | No      |
| Brawl          | 60        | 1 (singleton) | Required  | No      |
| Oathbreaker    | 60        | 1 (singleton) | Required  | No      |
| Standard       | 60        | Up to 4       | No        | No      |
| Pioneer        | 60        | Up to 4       | No        | No      |
| Modern         | 60        | Up to 4       | No        | No      |
| Legacy         | 60        | Up to 4       | No        | No      |
| Vintage        | 60        | Up to 4       | No        | No      |
| Pauper         | 60        | Up to 4       | No        | No      |

**Duel Commander** is the two-player Commander format of [duelcommander.org](https://www.duelcommander.org/), with its own ban list: 100 cards, one copy of each, 20 life, no sideboard. What the app does with its rules:

- **Banned as commander only.** Some cards may be played in the 99 but may not lead the deck. The commander search leaves them out, and the builder refuses one in the commander or partner slot and says why. A deck that already has one, for example after a switch from Commander, keeps it: the switch preview warns you, and the legality panel names it. A guest deck has no legality panel, so there only the preview and the refusal tell you.
- **Where the lists come from.** The banned cards and the cards banned as commander are Scryfall's, read as you build. Scryfall does not carry the companion ban, so **Lutri** comes from the committee's list of 30 November 2026, and a later change reaches the app with an update.
- **Mulligans.** The committee's rules name the London mulligan and no free one, so the playtest gives none. They do not say it in so many words.
- **No brackets**, no Game Changer warnings and no commander damage in the playtest.
- **Not there yet:** the rule that lets only one of two partners be cast from the command zone in a game is not applied in the playtest.
- **Importing one from its address.** When **Archidekt** lists the deck as Duel Commander, or an **MTGTop8** address carries its Duel Commander code (`f=EDH`), the preview says so if your deck has another format, and offers to set your deck to Duel Commander. The box is ticked for an empty deck and unticked for one that already has cards. If you leave it unticked, the cards join your deck in its present format. A list from Moxfield or any other site makes no offer: pick the format yourself in the deck's settings.

Search results are automatically filtered to show only cards legal in your deck's format.

### Building a Deck

The builder has three panels:

- **Left** — Card search. When you type a word the site explains, such as `proxy` or `GC`, a **Help** line above the cards opens its definition in a new tab.
- **Center** — Deck editor
- **Right** — Stats & analysis

Under the deck title, one line names the Comprehensive Rules edition the app ships, says prices are the USD amount stored with each card, and says card data is not loaded from the daily file. A date the product did not store is left out. The same line is on a public deck. It does not look up a price.

Under the three panels, the deck summary bar keeps the deck's figures in view while you edit: the card count against the format's size, the format with the bracket the Bracket panel shows ("set by you" when you chose it; a format without brackets shows its name only), the total price of the Deck Price panel with the number of cards that have no price, and the counts by card type. Each card counts once, under the first type its front face has in this order: land, creature, planeswalker, battle, artifact, enchantment, instant, sorcery, so an artifact creature is a creature and the counts add up to the card count. On a narrow screen the type counts open from the **Types** button.

#### Searching for Cards

- Use the **Name** tab to search by card name
- Use **By Set** to browse cards from a specific expansion. Until you choose a set, the panel asks you to choose one
- Use **By Color** to browse by color identity. Until you choose a color (or type a name), the panel asks you to choose colors. A check marks each color you chose
- In the **Name** tab, click **Show filters** to filter by CMC, price, color and more. There too, a check marks each color you chose, and **Colorless** and **Land** when they are on
- When a search finds no card, the panel says what to try next: **Clear filters** while a filter narrows the search, or, in the **Name** tab, a hint at the Scryfall search syntax with an example. The commander, partner and companion searches read only the color filters and **Collection only**, so only those bring up **Clear filters** there; **By Set** and **By Color** offer neither
- **Quick add** (Ctrl+K, or ⌘K, or the Quick add button in the deck toolbar) is a second way to find a card. Type a name, a role such as ramp or removal (rampe or retrait in French), or switch to rules text with Alt+R. The Scryfall query is shown above the results. Enter adds to the zone whose tab is open (the main deck when the builder opens), Shift+Enter to the sideboard and Alt+Enter to considering, and the palette stays open so the next card can be added. When a commander is set, the search stays inside that commander's colours. **Quick add also finds your other decks by name**, whatever the case and the accents: up to three of them show under the cards, in a group called **Your decks**. Press one to open it, or reach it with the arrow keys or Page Down and press Enter. The first card stays the one Enter adds; when no card answers the line, Enter opens the first deck. The rules text reading looks for cards only. **Quick add also runs the builder's commands**: undo, save, export, import, select every card, go to the card search, clear it, add its first result, and show the shortcuts. Leave the line empty to see them all, each with its key, or type part of a name, such as `export`. Up to three show under the cards and the decks. Press one, or go to it with the arrow keys or Page Down and press Enter; Enter alone never runs a command. A command that cannot act now is greyed and says why, such as "Nothing to undo". The Name, By Set and By Color panel is unchanged and remains the search that opens with the builder.

#### Adding Cards

- Click a card to open its **printing selector**: the printing you pick there is added to the zone the editor shows, even when you own another printing of the card
- Hover a search result, or move the keyboard focus onto it, and a **+** adds that card to the main deck. The **…** button opens Main, Sideboard and Considering and shows how many cards are already in each zone. Arrow keys move through that menu; Escape closes it. The card picture stays clear until then. On a screen without hover, the same two buttons sit in the corner of the card. A check marks the card for a moment after it is added. Clicking the picture opens the printing selector instead.
- Drag a card from search into the deck editor
- A card added any other way (dragged, imported or suggested) takes a printing you own first, when your collection holds one
- Once you have saved a printing rule in **Settings → Printings**, that rule chooses instead, for your commander and the basic lands of a proposal too. A list you import then says how its printings were chosen
- One deck can follow a rule of its own, such as special versions for a deck you like to show: open **This deck’s printing rule** in the **Deck Price** panel. Cards you add to that deck, from anywhere, then follow it instead of your rule. The cards already in it do not change, and going back to your rule changes none either. A duplicate of your deck keeps its rule; a deck you copy from another player has none
- To always get one printing of a card, press **Pin** under it in the printing selector. It goes before your rule and the copies you own, in every deck, even without a saved rule. A list that names a printing keeps that one. Pinning changes no card already in a deck. **Settings → Printings** lists your pins and removes them
- **A card picked in the printing selector or dragged goes to the active zone**: on the Sideboard tab, it joins the sideboard. The **+** always adds to the main deck

You can also bring a card in from another site. Drag a card image or a card link from scryfall.com, or a card link from edhrec.com, and drop it anywhere on the builder: a banner says which zone it goes to, and the card lands in the zone the editor shows. To use the keyboard instead, copy the link or a card name, click an empty part of the builder so no text field has focus, and press Ctrl+V (Cmd+V on a Mac). A Scryfall link or image adds that exact printing; an EDHREC link or a name takes a printing you own first. A message names the card that was added, so a wrong match shows at once, and Ctrl+Z (Cmd+Z) undoes it like any add. Links from other sites, Moxfield included, are not read, and a dropped file is not read either: use **Import** for a file. Dropping and pasting are off while a dialog is open.

#### Deck Zones (Main / Sideboard / Considering)

Server requests to open an individual deck stop waiting after 15 seconds rather
than remaining pending indefinitely. Local guest decks do not make this request.
If opening a server deck fails, an error notification asks you to try again.

If removing a card fails, the editor restores its zone and quantity and asks you
to retry. The failed removal does not remain in the undo history.
Its position is restored before the surviving cards that originally followed it;
other successful removals and their undo entries are preserved.

Undo applies to the deck where the recorded action took place, even if you have
since opened another deck. Your current deck selection remains unchanged.
When several cards were moved or removed together and some could not be brought
back, one message says so and the next undo tries those cards again.
When several printings share a card name, undoing an addition prioritizes the
recorded card identifier instead of another printing with the same name.
If that identifier is missing and several cards share the name, undo preserves
the cards and action and reports the ambiguity rather than removing an arbitrary
printing. Legacy name matching still works when only one card matches.
If the original deck is not loaded, undo keeps its action and asks you to open
that deck before retrying, without sending an update to the server.

After a deck is successfully deleted, its undo actions are removed so they cannot
block undo in another deck. A rejected deletion keeps the deck and its history.
If an undo request fails after its deck has been successfully deleted, it does
not put an obsolete retry action back into the history.
An undo that completes successfully after its deck is deleted does not announce
a successful edit or recreate the deleted deck.
A pending save refresh that returns after successful deck deletion also leaves
the deck deleted and does not announce a successful save.
If refreshing an existing deck fails, an error asks you to retry and leaves the
current deck unchanged. A late failure after deletion does not show an obsolete
refresh warning.
If renaming a deck fails, its previous name is restored when the failed name is
still displayed, and a retry message appears. A different, newer name is kept;
a failed rename cannot recreate a deleted deck.
If saving the target bracket fails, the previous displayed target is restored
when the attempted value is still current, and a retry message appears. A
different newer target is preserved; deleted decks are not restored or warned
about by a late failure.
If saving or clearing the deck budget fails, the previous displayed budget is
restored when the attempted value is still current, and a retry message appears.
A different newer budget is preserved; a late failure does not recreate or warn
about a deleted deck.

If saving a manual bracket or returning to automatic calculation fails, the
previous setting is restored when the attempted value is still current, and a
retry message appears. A different newer setting is preserved; a late failure
does not recreate or warn about a deleted deck.

When manual bracket saves overlap, the save indicator remains active until all
of those requests have finished, including rejected requests.

If undoing a card addition fails to save, the card is restored with its zone and
quantity and the undo action remains available to retry. An error replaces the
success notification.

If undoing a card removal fails to save, the unsaved restored card is removed
again and the undo action remains available to retry, with an error notification.

A successfully restored card retains its printing, zone and quantity and uses
the new saved identifier for subsequent edits and removals.

If the same saved card is already present, an obsolete removal undo is discarded
without adding another copy or changing its current zone and quantity.

On a phone, the bar at the bottom of the builder has **Search**, **Quick add**, **Layout**, **Undo** and **More**. While the search or the statistics are on screen, **Deck** takes the place of **Layout** and leads back to the deck. **More** holds the statistics, the playtest, sharing, exporting, a comparison with another of your decks, and the deck's other actions.

The deck editor has three tabs:

- **Main** — your main deck: 99 cards beside the commander in Commander, 98 with a partner
- **Sideboard** — cards available for sideboard play
- **Considering** — cards you're evaluating but haven't committed to

Switch tabs to view, add, or move cards between zones. The card count in the title bar holds the main deck with the commander and the partner; the sideboard, Considering and the companion stay out of it.

Category edits are saved in order for each card. If the latest save fails, the
editor restores the last confirmed category and asks you to retry.

Card-note edits appear immediately while saving. If the latest save fails, the
last successfully saved note is restored and an error asks you to retry. Rapid
edits of the same card are saved in order rather than racing each other.

When you move several cards between zones in quick succession, the save indicator
stays active until all pending zone moves finish. A failed move restores the last
confirmed zone and displays an error so you can retry.

The indicator also stays active when a card-note save overlaps a zone move;
finishing the move does not imply that the note has already been saved.

Finishing a quantity update also keeps the indicator active while other quantity,
note, or zone updates are still pending.

Likewise, completing a note or zone save does not hide a quantity save that is
still in progress.

Bulk zone moves recover each card independently: successfully saved cards stay in
the destination, while a failed card returns to its last confirmed zone and an
error tells you to retry. Moves of the same card use the existing save queue.

#### Grid vs List View

When a bulk removal partially fails, only the rejected cards return to the
editor, with their original zone and quantity. Successfully removed cards stay
removed, and a retry message appears. A late failure does not recreate a
deleted deck. Rejected cards return before their next surviving original card,
or to the end when no original successor remains. This preserves their relative
order even when failures finish out of order. Overlapping removal recovery
remains follow-up work.

A bulk removal with several rejected cards shows a single retry notification
after the batch finishes, rather than one notification for every rejected card.

Repeated card identifiers in a bulk removal are processed once, preventing
duplicate requests and conflicting recovery for the same card.

Bulk removal ignores selected identifiers that are no longer present in the
active deck. An entirely stale selection does not send a request or change the
deck or its save indicator.

When bulk removal batches overlap, the save indicator stays active until all
of those batches finish. Activity shared with other action types remains
outside this guarantee.

Bulk removal and manual bracket saves also keep each other's activity visible:
finishing either action does not hide the other while it is still pending.
Other action combinations remain outside this guarantee.

Toggle between **List** (categorized rows), **Grid** (card images), **Stacks** (columns of overlapped cards), **Table** (one line per card, with columns you can sort) and **Text** (columns of names) using the icons in the toolbar.

Every view shows the deck in the groups you chose (type, CMC, color or none). Click a group's heading to fold it, and **Collapse all** in the sort toolbar to fold every group (**Expand all** opens them again). A folded heading still shows its number of cards and its price, and still takes a card you drag onto it. The heading stays in view while its cards scroll. This browser remembers each deck's folded groups.

**Find a card** opens a filter over the zone on screen: it is in the sort toolbar of **Main**, and above the cards of **Sideboard** and **Considering**. Type words from a card's name, type line or rules text, in English or in your language, or pick a category, a type, a mana value, a color or, in a format with brackets, the Game Changers. Only the matching cards stay on screen, in every view, and a line says how many ("Showing 14 of 100"). The filter stays on from tab to tab, and each tab says how many of its cards match ("Sideboard 2/15"). When the open zone has no match, the message has a button for each other zone that has some, and one press goes there. In **Sideboard** and **Considering**, **Select all** ticks only the cards the filter shows, and a ticked card that the filter hides is unticked. Each filter is on a chip that removes it, and **Clear all** removes them all. On a phone the filter takes the place of the sort and group buttons until you close it, and **More filters** opens the lists. Folded groups open while a filter is on. The filter only hides cards from view: the deck's count, price, legality and statistics do not change, and a card you add while a filter hides it is named under the chips. The filter is not saved, so a deck always opens in full.

**Select several** in the sort toolbar puts a box on every card of the main deck. Tick the cards, then move them **→ Sideboard** or **→ Considering**, **Delete** them, or press **Category** and choose the category to file them all under; a message then says how many cards are in that category. **Done** ends the selection. Hold Shift to tick every card from the last one you pressed; Ctrl-click (⌘-click on macOS) a card to tick it without opening the selection first. With the focus in the deck (click a card's name, for example), Ctrl+A (⌘A on macOS) starts the selection and does the same as **Select all**; in a text field it still selects the text. **Select all** ticks every card of the main deck, folded groups included, or only the ones a filter shows. A card that a filter hides, or that leaves the main deck, is no longer ticked. On a phone the selection takes the place of the sort and group buttons, and in the grid a tap on the image ticks the card. Holding a finger on a card ticks it and starts the selection. To select among a few cards, find them first, close the filter, then choose **Select several**.

Cards moved or removed together, from any zone, come back together with one **Undo**. So do the categories of the cards you filed together, and the category of a single card; a card you filed elsewhere since keeps your later choice. When the format allows no more copies of some of them, the others still move and a message says how many did.

**Undo** takes back the copies you changed with **−** and **+** too. Presses made on one card while it is still being saved come back together; a press made after that is a change of its own. An undo never gives a card more copies than the format allows, even when the deck held them before (from an import, say): it stops at the limit and a message says so. A change of copies that could not be saved leaves nothing to undo.

In **Grid mode**, a density picker appears (2 / 3 / 4 / 6 / 8 columns). Default is 6.

This browser remembers the view and the density: every deck opens the way you left the last one, reloads included.

On a screen at least 1024 px wide, the **Card panel** button, beside the zone tabs, opens a panel next to the cards, in every view and every zone. It shows the card you point at, or the one you reach with Tab, and keeps it when the pointer leaves: both faces, the rules text, the price of your printing, whether you own it, its rulings, and its Scryfall and EDHREC pages. Moving over the cards never moves them, and the preview that follows the pointer stays away while the panel is open. Under 1280 px, the panel takes the place of the statistics. Press **P** or the button again to close it; this browser remembers the choice. The **Text** view has nothing to reach with Tab, so the panel follows the pointer alone there.

- Hover a card to see the **remove** button (×) and zone move shortcuts
- Click any card (including commander) to open the **printing selector**

In **Stacks mode**, each group is a column, and every card shows its number of copies and its name. Point at a card, or reach it with Tab, to see its image over the others; no other card moves. Click its name to open the **printing selector**. The arrow at the end of its name opens its actions: move it to **Considering** or the **Sideboard**, remove it, or change its category. Drag it to another column or zone by the grip beside the arrow; on a touch screen, the grip is among the actions. A triangle marks a card outside your commander's color identity, and a crossed circle a banned one. On a screen under 768 px wide, the deck shows as a list unless you choose Stacks there: the columns then scroll sideways in their own box. The Sideboard and Considering stay lists.

In **Table mode**, each card is one line under your groups: its name, its copies, its mana cost, its mana value (**CMC**), its type, its category and its two prices, and an **Owned** or **Buy** badge when your collection holds cards. Click a column's heading to sort the deck by it, and again to turn the order round. The sort is the deck's, so the other views keep it; when it is one the sort toolbar does not usually offer (**Copies**, **Mana cost**, **Category**, **Collection**), the toolbar shows it for as long as it is on. **Mana cost** sorts by the colors of the cost, then by mana value, with the cards that have no cost at the end. Change the copies with **−** and **+**, under the same rules as in the list, and the category from its list; one **Undo** gives a card its category or its copies back. The buttons at the end of the line move the card to **Considering** or the **Sideboard**, or remove it, and its name opens the **printing selector**. With the keyboard, Tab reaches every control and the arrow keys go from one to the next: ← and → along the line, ↑ and ↓ along the column. On a category list, ↑ and ↓ change the category. The headings and the names stay in view while the table scrolls in its own box. On a screen under 768 px wide, the deck shows as a list unless you choose Table there.

In **Text mode**, the whole deck shows as columns of names under your groups, with the commander, the companion and the Sideboard under headings of their own. It is there to read, copy and print: no card can be moved, selected or changed from it. **Show mana costs** and **Show prices** add those beside each name; the price is for one copy. **Copy the list** copies a decklist that **Import** reads back with the same cards and counts: English names, without the group headings, costs and prices. **Print**, or your browser's own print command, gives a page with the deck's name, its format, its number of cards and the text, black on white. A group you folded is copied and printed all the same. While a filter is on, the copy and the print hold only the cards it keeps, and a line says how many ("12 of 100 cards"). Considering is left out: it is not part of the deck.

In **List mode**, hover a row, or reach its buttons with Tab, to edit the card in place:

- **−** and **+** around the count change the number of copies. They appear on cards you may run more than once: basic lands, cards whose text allows any number (Relentless Rats), Seven Dwarves (up to 7) and Nazgûl (up to 9). A card allowed once shows only its count, unless it holds extra copies (from an import, say), where **−** brings it back to one. The count never goes below one: use × to remove the card. For a basic land the deck already holds, this row or Bulk Edit is the place to change the number: adding it again from the search adds nothing, and a message says so.
- The **crown** sets the card as your commander. It appears on cards that can be a commander: a legendary creature, Vehicle or Spacecraft, or a card whose text says it can be your commander. The card leaves the list and replaces your current commander, which leaves the deck. Your partner stays only if the new commander can have one.
- The **image** icon opens the **printing selector** for that row; the card keeps its count, zone, category and note, and takes the price of the printing you pick, so deck totals and shopping lists follow it. When the printing you pick has no price in a currency, its row says so ("No USD", "No EUR").
- The **note** icon (main deck only) opens a private note on the card. Ctrl+Enter (⌘+Enter on a Mac) or clicking away saves it; Esc cancels. Empty the note and save to delete it.

On a phone, a row shows the card's name over its mana value and its two prices. Tap the **arrow** at the end of the row to open the buttons above; the **×** that removes the card and the button that changes its category stay in view.

On a phone, the sort, the groups, the view, **Find a card**, **Select several** and **Collapse all** are behind the **Layout** button of the bar at the bottom. When you sort or group the deck another way than the usual one, a line under the tabs says how. The dates of the rules, prices and card data are at the top of the **Stats** tab, and of the statistics column on a wider screen.

On a computer, **Find a card**, **Select several** and **Collapse all** show their icon alone when the sort toolbar has no room for their words, so that it stays on one line. Rest the pointer on an icon to read its name. A tablet or another touch screen has no pointer to rest, so there the words stay and the toolbar may take a second line.

When your collection holds cards, each row shows an **Owned** or **Buy** badge. The **Collection** switch at the right of the sort toolbar hides these badges on every zone's rows, Sideboard and Considering included, and shows them again. This browser remembers your choice across reloads and decks. The Collection panel and the acquisition plan stay as they are.

#### Setting Your Commander

Commander, Duel Commander, Brawl and Oathbreaker decks have a commander. In Standard, Pioneer, Modern, Legacy, Vintage and Pauper the builder shows no commander, partner or companion button, no crown and no AI suggestions or meta panel, which all start from a commander. A deck you switch to one of these formats keeps the commander it had until you remove it; the exports and **Bulk Edit** then list that card in the main deck. In Bulk Edit it stays while its line does, with its printing and its note, and a `Commander` heading there seats nobody.

1. Enable **Commander** mode in the search panel
2. Search for your commander
3. Click to set them as commander

The mode ends once the card is in its place, so the next card you press is an ordinary one. To choose
another commander, enable **Commander** again. **Undo** takes back the last change of commander or
partner: the ones it replaced or removed return.

#### Partner / Background (second commander slot)

Some commanders support a **second slot** (shown next to the Commander button):

- **Partner / Partner With / Friends Forever / Doctor’s Companion**: enable the second-slot button, search, then click the card to set it.
- **Choose a Background** commanders (e.g. Jaheira): the second-slot button becomes **Background**. Use it to search and select a **Background** enchantment.

Notes:

- The **Background** search targets Background cards (not commanders).
- If you accidentally click a Background while Commander mode is enabled, the app will treat it as the **Background slot** (it won’t replace your commander).

#### Ikoria Companion (outside the 99)

This is **not** the same as the Partner / Background slot — it is the optional **[Companion](https://mtg.fandom.com/wiki/Companion)** mechanic: **at most one** card, **outside** your 99, listed in the companion zone for deck registration (separate from arbitrary **Sideboard** tab cards).

1. Set your **commander** first (the **Companion** button stays disabled until then).
2. Enable **Companion** in the search row (next to **Commander** / **Partner**). Results are filtered to Companion keyword cards (`keyword:companion`, Commander-legal).
3. Click a card to set it as your companion. It appears under **Companion (sideboard)** above the zone tabs — **not** inside the Sideboard list. In **grid (image) view**, the companion’s **card image** is also shown in the main deck grid **right after** your commander (and partner, if any), with a **COMP** badge; hover the tile and use **×** to clear, or use **Clear** in the companion block.
4. Use **Clear** in that block to remove the companion.

The editor shows a **short rule summary** where the app encodes it (for example Lurrus → each permanent card’s mana value ≤ 2) and **warnings** if commander color identity or that mechanical check fails. For companions we only describe as **custom**, verify the printed **Companion —** rule yourself; **Lutri** is refused as a companion in Commander, Duel Commander and Brawl.

**Oathbreaker** has no companions: its rule 906.13 stops every ability that refers to cards outside the game. The builder refuses a new one and says why, and a deck that already holds one keeps it with a warning. You can still play such a card in the deck itself.

### Why a Card or a Deck Is Flagged

A warning about a rule of the game has a small **Why?** beside it: colors outside your commander's, a banned card, a deck of the wrong size, and, when you switch a deck's format, too many copies of a card. Press it and a short explanation opens on the spot, with the numbers of the official rules and the edition they come from. A number opens that rule in a new tab, so your deck stays where it is. For the ban list, the explanation gives the day the list last changed. Press **Why?** again to close it.

**Commander** and **Brawl** have these explanations, except Brawl's ban list. The other formats have rules of their own that are not written yet, so their warnings show no **Why?**.

In a **Commander** deck, **Why?** also stands beside what the brackets say, in the right panel: your Game Changers, a two-card infinite combo, and an estimated bracket above your target. It explains what a bracket is, why such a card or combo moves your deck up, and what your target means, with a link to Wizards' text and its date. Brackets are a guide for the talk before a game, not a rule: the app only estimates, and your table decides (Rule 0). No other format has brackets, so none has these explanations.

### Deck Details

The **Deck details** panel opens the right panel (**More**, then **Statistics**, on a phone). It holds the settings of the deck itself; every change is saved with the deck:

- **Description** — your notes on how the deck plays. Click the pencil to write, or open the line and click the text; an empty description offers a **primer template** (game plan, mulligan guide, win conditions…). It saves when you click **Save**, press Ctrl+Enter (Cmd+Enter on a Mac) or click away; Esc drops your changes. Up to 2,000 characters.
- **Tags** — short labels such as `casual` or `WIP`. Click **Add tag**, type a tag and press Enter; Tab takes the first suggestion. Click × on a tag to remove it.
- **Target bracket** (Commander only) — the bracket you are building for, from 1 Exhibition to 5 cEDH. The Game Changers badge and the deck checks measure your deck against it; the estimated bracket below is the app's own reading of your list.
- **Theme** — count the cards that hold the theme you name, by creature type, card type, first letter, or a word in the name or in the rules text. Up to three handles; **Save theme** keeps them with the deck. In a format with a commander, the deck's **Rule 0 sheet** then shows your saved theme and how many cards are on it, under **Your theme**. Only you see it. Under each off-theme card, **Find on-theme alternatives** writes a Scryfall search for on-theme cards that do the same job (ramp, removal, draw…) in your commander's colors. Read the search, then press **Run this query**. The cards come by mana value, each with the handle and the text it matched. **Add** puts one copy in the main deck and replaces nothing; **Undo**, or Ctrl+Z, takes it back.
- **Budget per card** — the most you want to pay for one card, in US dollars. Type an amount and press Enter or click away; leave the field empty for no limit. When some cards cost more, the stats show how many in a **Budget** box, as **Over budget**.

Under the panel's title, a line says when the deck was **created** and when it was last **updated**, for example "Created Mar 3, 2026 · Updated 2 days ago". An update up to 30 days old reads as relative time; an older one, and the creation date, read as a date in your language. Hover a date to see its full date and time. The update date moves as soon as you change the deck. A public deck's page shows the same two dates to every visitor. The app shows only the dates it stored; when a date is missing it shows nothing rather than a guess.

### Deck Statistics

The right panel shows:

- **Estimated bracket** (1–4): the app's estimate of your list's bracket, named with the official bracket names (Exhibition, Battlecruiser, Clash, High-Power) and marked **Beta** while Wizards labels the Commander Brackets beta. It is the higher of two readings: the lowest bracket the official rules allow for your Game Changers and two-card combos, and our own reading of five terms (ramp, draw, removal, win speed and average mana value). A list under 60 cards is estimated from the official rules alone. Bracket 5 (cEDH) differs from Bracket 4 only by the cEDH metagame, so the estimate never reaches it; set it as your target or as a manual override. A bracket you set with **Override** takes the estimate's place on the badge under **Set by you**; the audit still shows the estimate
- **Target warning** — when the estimated bracket is above your target bracket, the badge's strategic suggestions say so, with both numbers: "The estimated bracket (3) is above the target bracket (2)." It reads the estimate (the badge's number, unless you set a bracket by hand, which the warning does not read), so a list under 60 cards is compared on the official rules alone. An estimate at or under your target gives no warning
- **How is this estimated?** — under the estimated bracket, opens the audit of the estimate. It shows each official rule with its source and date, its count, its cards and the bracket it sets; each term with its counts, bounds, score and cards, and the sum written out; the cards no rule classifies; and what a list cannot show. Each bound line says how a count equal to a bound reads: it does not pass a bound where more is stronger, and passes one where lower is stronger. Every count says whether it is **Exact** or **Estimated**, and where it comes from. While the combo check has not run (fewer than ten different cards in the commander and main deck together), is still running or has failed, the audit says the two-card combo rule was not checked and marks itself incomplete, and the deck summary bar says "combos not checked" ("combos not checked yet" while the check runs)
- **Game Changers** count (cards that push bracket to 3+). The estimate, its audit, this count and the Game Changer notices show in Commander only
- **⚡ Game Changer badge** — any GC forces Bracket 3 minimum; >3 forces Bracket 4
- **∞ 2-card combo badge** — if your deck contains an infinite combo with exactly 2 cards, Bracket 4 is the minimum: Brackets 1 to 3 allow no two-card combos. Shown with a red ∞ icon
- **Tutors** do not change the bracket: Wizards removed the tutor restriction on 2025-10-21, and the most efficient tutors are Game Changers
- **AI suggestions** for improvement. Pick cards to add or cut, and **Before and after** shows what the change does to the card count, the average mana value and the known card value before you apply it. When some cards have no price, the value shows the known total and how many cards are without a price ("$12.40 · 2 without price"); when none has a price, it says "no price" rather than $0. The price of a suggestion is that of the printing adding it would give, by your pin, your collection or your printing rule, and the panel says when it is over your **Budget/card** or has no known price. The site checks every card the AI proposes against your deck. **Refused by the site’s check**, after the cards you can add, lists those that break a rule, each with its rule: no card has this name, outside your commander's color identity, banned or not legal in the format, not released yet, or already in the deck as many times as it may be. A refused card has no Add button; its alternatives do when they fit. A price over your limit refuses nothing, and when Scryfall does not answer, the panel says that the card could not be checked
- **Combo detection** via Commander Spellbook
- **Mana curve**, color distribution, category breakdown

For **non-Commander decks** the panel swaps the Commander benchmarks for checks that fit the format:

- **Curve** — the average mana value your format tends to want. Legacy and Vintage decks are expected to be cheaper than Standard ones.
- **Threats** — creatures, planeswalkers and win conditions, as a share of your non-land cards. Too few and the deck never closes a game.
- **Interaction** — removal, board wipes and protection, same share. Too little and you cannot answer what the opponent does.

The card count is also measured against your format's real deck size (60 rather than 100), and the brackets and the Game Changers count are hidden, on the deck's public page too. A Game Changer card carries no mark in the deck's lists. The Rule 0 sheet shows only in a format with a commander.

Each bar of the **mana curve** stacks its permanents (solid) and its spells, meaning instants and sorceries (striped); a double-faced card counts by its front face. Above the chart, next to the average, you see the median mana value without and with lands (lands count as 0) and the deck's total mana value. Click a bar, or focus it and press Enter, to list its cards under the chart: each card with its quantity and type line, then the bar's permanents and spells and its cards by colour. The 7+ bar also shows each card's mana value. Click the bar again or press Escape to close the list. Someone who opens your deck through its share link sees the same chart, figures and card lists; the lists are read-only there. The page's other numbers (cards, lands, roles, Game Changers and colours) are the builder's too: they count every copy of the commanders and the main deck, and leave out the companion, the Sideboard and Considering.

**Press a figure to see its cards.** In the statistics, an underlined figure shows its cards in the deck: Lands, Ramp, Card draw, Removal, the Game Changers count, and the counts by card type under the panels. In a mana curve bar's list, **Show in the deck** does the same for the bar, and so does each of its colours. The main deck then shows exactly the cards the figure counts, commander included, with the filter on a chip that removes it; a filter you had set makes way for it. On a phone the press takes you from Stats to Deck. A figure that does not count cards one by one, such as the color distribution, which counts mana symbols, is not underlined.

The **color distribution** marks each colour with its mana symbol, in the bar and beside its count, so you can read it without telling the hues apart. **Show as table**, under either chart, swaps the drawing for the same figures in a table, and **Show as chart** brings it back.

### Prices and Budgets

**Each card of a deck keeps two prices**, the US dollars and the euros Scryfall gave when the card took its printing, and nothing in the app converts one into the other. The Deck Price panel adds up each currency on its own. Budgets, shopping lists and the other totals are in US dollars. Budget targets are USD too — a budget of 50 means $50.

**Scryfall's euro prices** show beside its dollar prices in four places: the printing selector, the results of quick add, each card of the deck list and of the table, and the deck total. Each amount is the one Scryfall sends for the non-foil card. When it sends none in a currency, the app says so ("No EUR") rather than showing zero, and it never works one amount out from the other. A card saved before the app kept euros has none: change its printing, or remove it and add it again, and it gets them.

For the deck, open **Total in dollars and euros** in the Deck Price panel of the statistics. The app then reads today's prices from Scryfall for the deck you play: the commander, the partner and the main deck. It shows both totals, how many cards have no price in each currency, and when the prices were read; it keeps them for up to a day. Both can differ from **Total value**, which adds up the prices saved with your cards. Nothing in your deck changes.

**Apply my printing rule**, in the same panel, gives the cards already in your deck the printings your saved rule chooses (Settings → Printings), or the deck's own rule when it has one. You first see every change: the set, the number, the version and the price now and with your rule, and what the deck costs before and after. The printings you picked, pinned or own start unchecked. A card added before the app noted who chose its printing says **Reason not recorded**: you may have picked it yourself, so uncheck it if you want to keep it. Only the checked cards change, all together, and the deck is saved in its History first. **Undo** gives the former printings back and keeps your other edits; a card whose printing you changed since stays as it is, and is named. If the deck changed while you were reading the list, nothing is written and you are asked to look again.

Some screens previously showed a euro sign on those same dollar figures. They were never euros; only the label was wrong, and it has been corrected.

In the shopping list, cards whose price Scryfall does not know are **listed without a price** rather than left out. A buy list that quietly drops a card is a list you cannot shop from. The total adds up the known prices and says how many copies have none; when none has a price, it says "Price unavailable" rather than $0, and the copied text writes "USD ?". The collection page's **Acquisition plan** follows the same rule for the copies your decks still need, and shows a dash when none has a price. A deck with builds needs, for each printing, the most copies any one of its builds plays, since you put together one build at a time; the line names the build when it is the reason. Tick **Assembled separately** beside a build, in the list of the deck’s builds, when you keep it together next to the others: its copies are then added.

To play several builds with one deck box, open the list of the deck’s builds and press **Swap kit**. It lists the cards to carry beside the main build for the builds you tick, a sheet of what to take out and put in for each, and a list to go straight from one build to another. You can copy, download or print them; printed, each card has a box to tick.

In the deck list, every group heading ends with the **price of its cards**, under whichever grouping you chose (none, type, mana value or colour), so you can see whether the money sits in the lands, the creatures or the removal. When some cards of a group have no price, the heading shows the known subtotal and how many cards are without a price ("USD 12.40 · 2 without price"); when none has a price, it says "no price" rather than $0. The Deck Price panel adds a second line, **Without basic lands**, under the total value whenever the deck holds a basic land — Snow-Covered lands and Wastes included, Dryad Arbor not — for the price of what you would actually buy if you already own your basics.

**Compare decks**, on My Decks and on a commander's public deck page, puts two decks side by side. Its **Estimated price** covers the deck you play: the commander, the partner and the main deck. When some of those cards have no price, it shows the known total and how many cards are without a price ("$12.40 · 2 without price"); when none has a price, it says "no price" rather than $0.

The copy button beside **Only in first**, **Only in second** and the shared-card count copies that section as text, one "quantity name" line per card and nothing else, ready to paste into another list. For the shared cards, the quantity is the number of copies both decks hold: nine Islands against four copies as 4 Island. When the browser refuses the copy, the page says so and shows the text in a field to copy by hand; every other **Copy** button also says when nothing was copied, and what to do instead.

The **colour filter** above those lists narrows them to the colours you choose, so two blue decks can be compared without their blue cards in the way. A card shows when its colour identity holds any chosen colour; **Colorless** shows the cards without one. The line beside the filter says how many cards it hides, the shared-card count and the copy buttons follow what is on screen, and **All colors** brings every card back. The filter changes neither deck, and the average mana value, the price, the colours and the roles above it still describe both decks in full.

### Mana Alignment

The colour distribution chart tells you what your **spells** cost. The **Mana Alignment** panel tells you whether your **lands** can actually pay for them — in any format, Commander included.

Each colour you play gets a row reading `sources / recommended · share of pips`:

- **Sources** — how many of your lands can tap for that colour.
- **Recommended** — how many there would be if your land slots mirrored your pips. A deck where 40% of the pips are red wants roughly 40% of its lands producing red.
- A ⚠️ marks a colour more than 15 points away from its share, in either direction. Too few sources and you hold uncastable cards; too many and you are paying for fixing you never use.

Lands that only make colourless mana are listed separately — they count towards your land total but cannot cast a coloured spell.

Two things the panel does **not** know:

- **When you need the colour.** The recommendation is a flat proportion. A colour you want on turn one deserves more sources than its pip share suggests; a colour you only need for a six-drop deserves fewer. In a Commander deck, the Mana Base Check below gives each colour a target from its most demanding spell.
- **Every land's exact output.** What a land produces is read from its printed type line and rules text. Unusual lands may be read conservatively, and a land whose text the app cannot parse falls back to its colour identity.

Treat a warning as a reason to look at the mana base, not as a verdict on it.

### Mana Base Check

In a Commander deck, the statistics show a **Mana base check**, just before Mana Alignment. It is read-only: it changes nothing in your deck. It follows Frank Karsten's published tables for 99-card decks, and every figure names the table entry and the article it comes from.

**How many lands.** The check counts the lands in your 99 by card type, not by the category a card is filed under. A modal double-faced card with a land on its back counts as part of a land, at Karsten's weight. It then works Karsten's formula with your average mana value and your cheap ramp and draw, and shows his rule of thumb and The Command Zone's template as reference lines.

**Sources per colour.** For each colour your spells ask for, the check gives Karsten's target: the sources of that colour the deck needs to cast its most demanding spell in that colour on curve. That spell is the colour's **driver**. A line reads, for example, "White ({W}): 26 sources for {2}{W}{W} (Karsten 2022, 99-card column, entry 2CC), driven by Wrath of God."

- **The entry.** A cost maps by its mana value and that colour's pips: {1}{G}{G} is entry 1CC, 28 sources. A cost past the table, such as {7}{U}{U}, uses the published entry with the same pips and the nearest lower mana value, here 5CC, and the line says so. Nothing is extrapolated.
- **Gold spells.** A spell with pips of two or more colours adds one source to the target of each of its colours, as Karsten does, and the line says so. The extra source can make a gold spell the driver.
- **Your commander.** Your commander's cost, and your partner's, always count as candidate drivers, though they start in the command zone. A tie goes to the commander. Companion, Sideboard and Considering cards never drive.
- **A spell you do not need on curve.** Under a colour's driver, **Skip** sets that card aside: it drives no colour, the next most demanding card does, and your sources now are counted toward that one. Your commander can be skipped too. The card stays in the demand table, marked, and **Count … again** brings it back. When you skip every card that could set a target, the colour has none. The choice is not saved: it lasts until you leave the deck.
- **Cards with two halves.** Each half of a split card or an adventurer is a candidate driver, and the card counts once in a colour, at its more demanding half. A modal double-faced card is read by the cost the deck stores, its front face's.
- **The demand table.** Under each colour, a folded table lists the cards that ask for it, by mana value and pips, with Karsten's sources for each row. The most demanding row, the driver's unless you skipped it, comes first. Open it to see whether one card or twenty set the target.
- **Not in the table.** Some costs have no entry, and the check names them with the reason instead of guessing: an X spell with a coloured pip (Karsten counts it by the lands you expect to tap for it), five or more pips of one colour, hybrid and Phyrexian pips, colourless {C} and snow {S} pips, and a mana symbol the check cannot read. Lands, cards with no mana cost and costs of generic mana only, such as Sol Ring's {1}, ask for no colour and are not listed.
- **"Consistent."** Karsten calls a mana base consistent for a spell of mana value M when it holds the spell's coloured sources by turn M at least (89 + M)% of the time on the play. The check states no other probability, and links his article.
- **Your sources now.** Beside each target, the check counts the lands that make the colour and names those that enter tapped, which count from turn 2. Signets, mana creatures, two-mana land ramp and spells that can be lands count for part of a source, at Karsten's weights, each on its own line. A land whose colours depend on your opponents' lands, such as Exotic Orchard, counts in no colour and is named.
- **A driver that costs one mana.** A land that always enters tapped or cannot be your first land does not count for it, and the check says how many lands do.
- **Lands that cannot be your first land.** The check names them, with the reason: they need another land to return to your hand (Azorius Chancery), at least one other land to sacrifice (Lotus Field), or another source to pay for them (Rupture Spire).

The check does not yet count cards that make Treasures.

### Completing a Deck from Your Collection

For a Commander deck that has its commander, **Complete** in your deck list opens a page that proposes cards **you own** for what the deck still lacks. Nothing is added until you press a button.

- **Jobs of the deck** counts the ramp, card draw, removal, board wipes, protection and tutors you have now, and what you would have with the proposed cards. The numbers aimed at come from the bracket guide and follow the deck's **target bracket**; they are advice, not rules.
- **Cards you own** says how many of the deck's cards are in your collection, now and with the proposed cards. Any printing counts, basic lands count as owned, and a copy may already be in another of your decks. The **Collection** panel of the editor counts exact printings, so it may show fewer.
- **Each proposed card** says which job it does and how far it brings you. Cards in this deck's **Considering** come first. A card may already be in another of your decks.
- **Your choices.** The cards are grouped by job. Under each one, the **alternatives** list up to four other cards you own for the same slot, with their reasons: **Swap in** puts one in its place. **Skip** leaves the slot open, and **Fill this role** brings back the cards you skipped for a job. The counts, the lands and the buttons follow at once, and nothing is written until you add. One card is never in two slots.
- **Basic lands** are proposed for the slots kept for lands, shared between your colours, with the count each colour aims at. You are assumed to own them.
- **Add one card**, or use the button above the list to add everything left at once. The deck is first saved in its **History**, as "Before completion" with the date and time. **Undo** puts that deck back, unless the deck has changed since: your later changes are never dropped without a word. Each card is checked once more when it is added: one that no longer fits the deck, or that left your collection, stops the add.
- **Cards you own that a rule kept out**, at the end of the page, gives the reason for each: the Game Changer limit of the bracket, a two-card infinite combo below Bracket 4, extra turns, mass land denial, or your companion's condition. You can still add any of them yourself in the editor.

A job can stay short: the page says whether the deck has no slot left, whether a rule keeps the cards out, whether nothing else you own does that job, or whether it comes from your own swaps and skips.

### Replacing One Card with a Card You Own

In a Commander deck, the **More actions** menu of a card in the main deck offers **Replace with a card I own…** when your collection does not hold that card, in any printing. It works on a full deck too. Nothing changes until you press a button.

- **Up to three cards you own** that do the same job: ramp, card draw, removal, board wipes, protection or tutors. Each one shows the line of its own text that does it, its mana value beside the other's, and the jobs it does not do. Doing the same job does not make a card as strong: the choice stays yours.
- **The order.** Cards that share the most jobs come first, then the order of the Complete page. A card more than one mana away is proposed only when no closer one fits.
- **Swap in** puts the card in the deck and moves the one it replaces to **Considering**, with its printing and its note. The deck is first saved in its **History**, as "Before swap" with the date and time.
- **Undo the swap** puts everything back, and keeps the changes you made since. Later, the Complete page of the deck still offers it for your last swap.
- **When there is none**, the window says why: no card you own does the job, a rule keeps them out, or we do not recognise a job in the card's text.

Lands are not compared. The commander, its partner and the companion have no such action, and neither does the guest deck, which has no collection.

### Turn 1 Playability

A cheap curve and a healthy land count each look fine on their own. This panel asks the harder question: how often do they turn up **in the same opening hand**?

- **Any one-drop** — the chance your opening seven holds a land and a one-mana spell, whatever their colours.
- **One row per colour** — the same chance, but requiring a land that actually produces that colour. These read lower, and they are the honest number.

The gap between the two lines is the useful part. If "Any one-drop" is high but the colour rows are much lower, the problem is your mana, not your curve — you are drawing the spell and the land, and they do not match.

The figures are computed exactly, not simulated, so they do not wobble between visits.

What the panel assumes:

- **Your opening seven, and nothing else.** No mulligans, no scrying, no cantrips, no rituals or mana creatures. Real games give you more outs than this, so treat the number as a floor.
- **Your commander is not counted.** It waits in the command zone and is never drawn, so it neither fills a slot in your library nor helps you act on turn one.
- **Hybrid one-drops count for both colours**, since either will cast them. That is why the colour rows can add up to more than 100% — they overlap on purpose.

### Draw Odds

This panel answers one question at a time: what is the chance of drawing **at least** some number of lands, or of copies of one card, by a given point of the game?

- **Looking for** — your lands, or any one card in your library. Choosing a card asks for at least one copy; choosing lands asks for at least three. Change **At least** to ask for more or fewer.
- **When** — your opening hand, or one of your first ten turns.

Under the percentage, the panel lists the four numbers the figure comes from: the cards in your library, how many of them match, how many you have drawn, and the minimum you asked for. You can check the figure by hand from them.

What the panel counts:

- **Your library is your main deck.** Your commander and partner wait in the command zone, so a Commander library holds 99 cards, or 98 with a partner. Sideboard and Considering cards are never in it.
- **Lands are the cards filed as lands**, the same count the Deck Checks panel shows. A chosen card counts every copy, across printings.
- **One draw per turn.** In a Commander game nobody skips their first draw, so turn 3 means ten cards seen. In a two-player format the panel counts as the player who goes first, who skips the turn-1 draw, so turn 3 means nine. The panel says which rule it used.
- **No mulligans, no extra draws.** The figure is an exact count of equally likely hands, not a simulated or recorded game, so the same deck always shows the same digits.

When a question has no answer — an empty main deck, a blank minimum, or a turn that would draw more cards than your library holds — the panel says what is missing instead of showing 0%.

Under the question, **Lands in the opening hand** answers the land questions players ask most, without any input. It gives the lands an opening seven holds on average (a 99-card library with 36 lands averages 2.5), a table of the chance of exactly 0 to 7 lands in that seven, and a table of the chance of having drawn at least N lands by turn N, for turns 1 to 7, which is what a land drop every turn needs. Each chance is rounded to one decimal, so the first table may not add up to exactly 100%. The turns follow the same one-draw-per-turn rule as the question. The section counts the opening seven and the draws only: no mulligan, no ramp and no color, so it does not say whether a spell is castable on curve. With no main-deck card, or no land, it says so instead of showing a table of zeros.

### Simulated Opening Hands

Draw Odds answers one exact question about one hand. This section plays the start of 10,000 games with your deck instead, mulligans included, and reports what happened. It is closed until you press its title, under Draw Odds, and it saves nothing.

Choose how it plays before you run it:

- **Players** — for the formats played by two players or more. With more than two, the first mulligan is free and you draw on turn 1. With two, the first mulligan costs a card and the player who starts skips the first draw. Brawl's first mulligan is free either way.
- **Keep rule** — which opening hands are kept. **2 to 5 lands** looks at nothing but lands. The five **Bracket** rules, for Commander decks, are the ones the playtest's keep advice uses: they also count cheap ramp, which is the cards you filed under Ramp with a mana value of 2 or less. The rule of your deck's target bracket is marked. The list under the button shows, for the rule you chose, how many lands a hand is kept with.

Press **Run the simulation** to get three tables:

- **Hands kept** — how often the first seven cards are kept, then each hand that follows a mulligan, with the number of hands dealt.
- **A land to play every turn** — how often you have drawn at least as many lands as the turn number, on turns 2 to 5.
- **A land for each color** — for each color your cards ask for, how often you have drawn a land that makes it, on turns 2 to 5.

**Likely range.** A simulation depends on luck, so every figure has a range beside it. About 95 times out of 100, a range worked out this way holds the figure an endless simulation would give. It comes from the number of hands or games behind the figure: the fewer there are, the wider it is.

**Seed.** The seed decides every shuffle. The same seed with the same deck gives the same figures, to the last digit, on any device. Copy it to repeat a result or to let someone else check it. **New seed** draws another one. When you change the deck, a line says that the figures are those of the earlier list until you run the simulation again. The rule and the number of players are written beside the figures, and another line tells you when you have since chosen others.

**Compare with a saved version.** Under **Compare with**, choose a version you saved in **History**. Both lists then play 10,000 games by the same rule, each game from the same random numbers, and every figure shows your deck and the saved version, with the gap between them and its likely range on the line below. The first sentence is the answer: how many figures differ, or that the run can see no difference.

- A gap is called a difference only when luck is a poor explanation for it. With two equally good lists, fewer than 5 runs in 100 would call a difference anywhere in the tables.
- Any other gap reads **No difference this run can see**, with the number of games it would take to confirm a gap of that size. That is not proof that the lists are equal: it says how much this run can tell.
- A difference can be certain and still too small to matter in play. Look at its size, in percentage points.
- A color that only one of the two lists asks for is named, not compared.

A deck without a saved version says how to make one: press **Save** in History, change some cards, then come back. Saved versions need an account.

What the simulation assumes, listed under the button:

- **One fixed mulligan rule, the one you chose.** Any hand of five cards is kept. "2 to 5 lands" makes runs comparable; it is not advice, since it looks at nothing but lands. A bracket's rule comes from the computer model of the app's opening-hands guide, which plays average Commander decks alone, without opponents or colors: it says how fast a hand makes mana, not whether it suits your deck. The guide has no figure for six cards nor for a few rare sevens; those are kept with 2 to 4 lands.
- **The game's own mulligans.** With more than two players, and in Brawl, the first mulligan is free. Each other one puts one more card on the bottom: lands above three first, then the most expensive spells.
- **One draw and one land each turn**, with the same turn-1 draw rule as Draw Odds.
- **Lands only.** Mana rocks, mana creatures, spells that find lands and card draw are left out. A spell that can be played as a land counts as a land. A land whose colors depend on your opponents counts for no color.

The figures differ from those of the panels beside it. **Draw Odds** and **Turn 1 Playability** are exact and count one hand of seven without a mulligan. Draw Odds also counts the cards filed under Lands, and the section says so when the two land counts differ. The **Mana Base Check** asks for enough sources to cast demanding spells on time; here, one land of a color is enough.

The simulation runs in your browser and stops when you close the section. The main deck needs at least 12 cards, or 11 in a two-player format, and at least one land.

### Cards in Your Language

When you open the printing selector, the app looks for printings of that card in your interface language and shows the name, type line and rules text as they are actually printed on the card.

- **Not every card exists in every language.** Older and supplemental sets are English-only. When there is no printing in your language, you get the English one — you will not get an error or an empty panel.
- **Partial translations are handled.** Some printings carry a translated name but no translated rules text. You get the translated name and the English rules, rather than a blank box.
- **Picking a printing changes the text.** The panel follows whichever printing you have selected, so you can compare languages by clicking between them.

**Your deck shows its cards under their printed names** too, in every view and in the command zone, when a printing exists in your language. Both faces of a double-faced card take theirs.

**A card's printed name finds it** when the site is in your language. On the French site, "Elfes de Llanowar" finds Llanowar Elves in the card search, in quick add and in a pasted decklist. The English name is tried first: French names are looked for only when it finds no card. In the card search, that second look does not run while **Collection only** is on.

**Card names stay English in search results and exports, and in what a deck stores.** This is deliberate: deck lists need to stay portable between tools, and searching for a card by its English name has to keep working whatever your interface language is.

### Recording How a Playtest Went

The playtest is a goldfish — there is no opponent, so the app cannot tell whether a run went well. When you finish one, the header asks: **Win**, **Loss**, **Draw**, or **Skip**. On a phone or a tablet, press **Record the result** to open the same form; it stays folded until then, so the game keeps the screen, and folding it again keeps what you typed.

- **Turns and mulligans are filled in for you** from the run itself. You only say the outcome.
- **You can also say who you were up against** — Budget, Mid-range or cEDH — using the dropdown beside the buttons. Leave it on _Not saying_ if you would rather not; nothing is recorded for it and the run still counts everywhere else.
- **Skip records nothing.** Abandoning a run halfway is not a loss, and counting it as one would spoil your win rate. Use Skip freely.
- **If saving fails**, the playtest stays open and tells you. Your answer is not thrown away silently.

Recorded runs build up a picture of the deck over time: how often it wins, how many turns its wins take, and how the number of mulligans you took relates to how the game went.

**Your playtest records are private.** They are tied to your account, not to the deck. If you share a deck publicly, nobody else sees your practice results — and if two people practise the same shared deck, neither sees the other's.

### Your Deck's Record

Open the playtest on a deck you have played before and its record sits under the start button:

- **Games**, **win rate**, and **turns to win** — the last averaged over your wins only, so a long loss does not make the deck look slower than it is. It shows a dash until you have won at least once.
- **A breakdown by mulligans**, so you can see whether keeping a shaky seven is costing you games.
- **A breakdown by opponent**, listed weakest to strongest, for the runs where you said who you played against. It stays hidden until at least one run has named an opponent.
- **A verdict on the direction**: improving, steady, or declining.

Three things worth knowing about that verdict:

- **It needs at least four days of play.** Below that it says _Too few games_ rather than guessing. A trend drawn from one day on each side is decided by a single lucky game.
- **Busy days count for more.** Twenty games at 40% outweigh one game at 100%, so a single fluke cannot swing it.
- **Small movements read as steady.** Win rates over a handful of games bounce around; the panel only calls a direction once the change is large enough to mean something.

**Builds have their own record.** A run played from a build's screen is never counted here. Under the record, the main build's playtest names the builds you have played and how many games each has; open the playtest of a build to read its record.

The panel stays hidden entirely until you have recorded your first game — it will not show you a wall of zeroes and imply the deck has been losing.

These bands are **guidance, not rules** — a deliberate combo deck can sit far outside them and still be excellent. Treat an out-of-range reading as a reason to look, not a verdict.

### Playtesting a Deck

Click **Playtest** in the builder toolbar to goldfish your deck — play it solo, with no opponent, to see how it opens and flows.

**Starting a game.** Choose _Draw opening hand_ to shuffle and deal seven cards.

**Playtesting a build.** On the screen of a build, _Playtest this build_ deals that build's list, with its own commander and printings, instead of the main build's. The name of the build stays under the deck's name during the game. The result you record stays with that build, and so does a game you save. A change that waits for your review is not played yet: the main build's version of the card is, and the start screen says so. If your last changes could not be saved, save them first.

**Two players, or more.** For a Commander, Brawl or Oathbreaker deck, the start screen has a box, _Multiplayer game (more than two players)_. It is ticked at first; untick it for a two-player game. The line under it says what your answer changes:

|                | More than two players                           | Two players                                            |
| -------------- | ----------------------------------------------- | ------------------------------------------------------ |
| First mulligan | Free: seven new cards                           | Costs a card, except in Brawl, where it is always free |
| Turn 1         | You draw a card                                 | You go first, so you draw no card                      |
| Starting life  | 40 in Commander, 30 in Brawl, 20 in Oathbreaker | 40 in Commander, 25 in Brawl, 20 in Oathbreaker        |

The game keeps its number of players when you restart it, undo a move, or save it and resume it later; a line under the deck's name recalls it. The _Keep or mulligan drill_ follows the box too: in a two-player game it weighs each first hand against going to six cards. Duel Commander and the 60-card formats without a commander are always played by two, so they do not ask.

**Mulligans.** _Mulligan_ shuffles your hand back and deals seven new cards, following the London rule. Then you choose which cards go to the bottom of the library: one for each mulligan you took, the free one not counted. Mulligans are offered only while the opening hand is still in question: once you advance a turn or put a permanent onto the battlefield, the button greys out.

**Turn structure.** The phase tracker walks the turn: Untap → Upkeep → Draw → Main 1 → Combat → Main 2 → End. _Next phase_ steps one at a time and rolls into the next turn after End, untapping everything. _Next turn_ skips straight ahead and draws a card. The arrow before _Next phase_ goes back one step of the same turn, for a press made by mistake. It moves the marker only: a card already drawn stays in your hand, and going forward again does not draw a second one.

**Life total.** Starts at the total for your deck's format — 40 in Commander, 30 in Brawl (25 for two players), 20 in Duel Commander, Standard, Modern, Pioneer, Legacy, Vintage, Pauper and Oathbreaker. Use the ±1 / ±5 buttons or type any amount. Every change is logged with its turn and phase.

**Undoing a move.** _Undo_, at the bottom of the screen, takes back the last move of cards: a play, a draw, a shuffle, a token, a mulligan or the start of a turn. The cards return to the zones they left, in the same order. _Redo_ restores the move, until you make another one. Ctrl+Z and Ctrl+Shift+Z do the same (⌘Z and ⇧⌘Z on a Mac). Each says which move it was, in the words of the action log: _Undone: Moved Sol Ring from hand to battlefield_.

What you set by hand stays: life, commander damage, poison and other counters, designations, dice, notes, the phase you have reached, and the taps and counters of the permanents that did not move. A mistake there has its own correction, and the action log records it as one:

- **Life and counters:** change them again.
- **Commander damage:** type the wrong amount and press _Take off_.
- **The Ring's temptations:** press _−1_.
- **Day and night, the city's blessing:** press _Correct_ on their line. Nothing in a game takes them away, so this is for mistakes only.
- **The monarch and the initiative:** press the button that says an opponent takes them.
- **Permanents untapped by mistake (the U key):** tap them again, one by one or together with _Select several_.

A permanent that an undo sends back to your hand takes its own counters with it, and _Redo_ brings them back.

**Zones.** Click a card in hand to send it to the **battlefield** or the **graveyard**. On the battlefield you can tap and untap it, add or remove counters, or move it to the graveyard. Graveyard and exile are collapsible lists, and any card in them can be returned to another zone.

**Several permanents at once.** Choose _Select several_ above the battlefield, tick the permanents (or _Select all_), then _Tap_, _Untap_, or send them together _To hand_, _To graveyard_ or to _Exile_. With a mouse, Ctrl-click or ⌘-click a card to start. The keys G, E and H act on the whole selection, and Escape leaves it. Sending them away is one move, so one _Undo_ brings the whole group back.

**Searching your library.** When you goldfish a tutor or a fetch land, choose _Search library_ under your hand. The list shows the cards left in your library by name, with the cards that have a basic land type (Forest, Breeding Pool) in their own section at the top. Tick one card or several, choose how many copies when there are more than one, and choose where they go: _Battlefield_ or _Hand_. Then press _Put onto the battlefield_ or _Put into your hand_. The library keeps its order unless you press the button that ends in _then shuffle_. Either way it is one move, and _Undo_ takes it back.

**Restart** deals the whole deck again from scratch, clearing mulligans, life changes and every zone. Closing the playtest ends a game you did not save.

**Save game**, under the board, keeps the game so that you can close the playtest and come back to it. The next time you open this deck's playtest, press **Resume game**: the cards, life, counters and action log are as you left them.

- One game is kept per deck, for your account, in this browser. Saving another one replaces it, and nobody else who signs in on the same browser sees it.
- Undo starts again from the resumed game: the moves made before you saved cannot be taken back.
- Once you record its result, the game is over and is no longer offered.
- If the deck has changed since the game was dealt, you can still play on, but its result is not recorded: it would be counted for cards you did not play.
- If the browser's storage is full or blocked, the playtest says the game was not saved, and the game goes on. A visitor who is not signed in cannot save a game.

---

## Help

The **Help** page has short articles, in English and French: building a first deck, brackets and Game
Changers, the cards you own, printings, the free mulligan, importing, exporting, sharing, your account,
and what to do when something goes wrong. Open it from the footer of the home page or of **My Decks**, or
from the menu on a small screen; you do not need an account. Each article says which day it was compared
with the site. Help also leads to the glossary and to our methods.

Type in **Search the help** to find an article or a word of the glossary, with or without accents. Short
names work too, such as GC or mull. The list of articles stays below the results.

---

## Glossary

The **Glossary** page explains the words you meet on the site, such as bracket, free mulligan,
color identity, owned or proxy, each in one or two sentences, in English and French. Open it from
**Help**; you do not need an account.

- Type in **Find a word** to keep the words whose name or other names match, with or without accents.
- Beside each word you read whose definition it is: official, ours, the players' or a calculated figure.
- A rule number opens that rule on this site.

---

## Our methods

The **Our methods** page says how each figure of the site is computed, such as the estimated bracket,
the draw odds or the price of a deck, in English and French. Open it from the footer of the home page or
of **My Decks**; you do not need an account.

- For each figure you read what is counted, out of what, when there is no figure, what it does not tell and
  its sources.
- A word beside its name says what it rests on: computed by us, data from someone else, or the community.
- At the end, the page says where the data comes from, lists its versions and gives a line to cite it.

---

## Report a problem

**Report a problem** opens a form for a bug, a wrong card or rule, or an idea, in English and French; you do
not need an account. Open it from the bug icon in the header, from the menu on a phone, from a footer, or
from the page shown after an error.

- **What will be sent** lists everything the report holds: your text, the kind of page you came from (never
  its address), the language, the site version, the browser and system, and the width of the page.
- E-mail addresses and secret codes are taken out of your text.
- From a help article, the report names the article. Every help page ends with a link to the form.
- While you write, up to three help articles that may answer show beside the form. Your words are compared
  with them in your browser, and sent nowhere until you send the report.
- From a deck, a box lets you attach the deck's number. It is empty until you tick it, and only your own
  decks and public ones can be attached.
- Once the report is received, the page gives its reference.
- If it cannot be sent, the page says so and keeps your text.

**Follow a report.** Open **Account → My reports**. Each report you sent while signed in shows its state in
plain words, the team's answer if there is one, and a link to the public GitHub issue when the work is
followed there. An issue never holds your words, your name or anything sent with your report. A report sent
while signed out is anonymous: nobody can follow it.

With an account, your reports and the answers are in your data export, and deleting the account deletes them.

---

## Deck Projects

A project is a set of decks you want to have, such as one deck for each of the 32 colour identities. Open **Deck projects** from the links on **My Decks**, or from the colour identities of your statistics. You need to be signed in, and **nobody else can see your projects**.

**Creating one:** press **New project**, choose its slots and give it a name. The slots are the 32 colour identities, the 10 colour pairs, the 5 shards, the 5 wedges or the 5 four-colour identities. You can keep up to 50 projects.

**What fills a slot:** your Commander decks fill the slots by themselves, each time you open the project. A deck fills the slot that has exactly its colour identity, the deck you created first by default; the others are listed under **Also fits**. A deck without a card yet fills none. Each slot is **Built**, **Planned**, **Empty** or **Skipped**, and the project shows its count, such as "19 of 32 built, 6 planned, 7 empty".

**What you can decide for a slot:**

- **Use this deck** puts another matching deck there, and **Back to the default deck** undoes it. If the deck you chose changes and no longer fits, it stays there and the slot says why.
- **Plan a commander** names the commander you mean to build there, with a short note. The site checks that the card can be a commander and that its colour identity is exactly the slot's.
- **Skip this slot** takes it out of the count, and **Take this slot back** returns it.

**A checklist to take along:** press **Checklist** on a project, then choose **Filled** or **Blank**. The filled one says what each slot holds: its state, its deck and commander, or the commander you plan and your note. The blank one lists every slot with a box to tick and room to write, and nothing of your decks, so you can plan with friends. **Print** gives it in black and white, and **Download as CSV** gives a file for a spreadsheet, in English.

**Your decks never change:** a project never edits, moves or deletes a deck, and deleting a project deletes no deck. Deleting a deck empties its slot and nothing else.

## Community Decks

### Browsing decks for a commander

Every commander has a public page listing the decks other players have shared for it: `/commanders/<commander-slug>/decks` — for example `/commanders/atraxa-praetors-voice/decks`. You can also reach it from the **Meta** panel in the builder, via _Browse community decks for this commander_.

The page is public: anyone can read it, signed in or not. Decks are ordered by community votes, and each row shows the deck's star average and its **Community Favourite** badge when it has earned one.

If nobody has published a deck for that commander yet, the page says so rather than showing an error.

### Looking at someone's deck

A public deck's page and a share link show the deck in four views; the icons beside the category names change it. **List** has the names in columns, and shows the card you point at beside them. **Card view** shows whole cards. **Stacks** has one column of overlapped cards per category: point at a card, or reach it with Tab, to see its image, and click it to keep it up until you click elsewhere or press Escape. **Text** has the commander, the companion and every category as columns of names, with **Show mana costs**, **Copy the list** and **Print**.

- The copy is a decklist that **Import** reads back, with the Sideboard's and Considering's cards under those headings. On the page, those cards stay under their category, as in the list.
- **Print**, or your browser's own print command, gives a page with the text alone. **Print guide** on a public deck still prints the page with its guide.
- With one category chosen, every view shows that category alone, and so do the copy and the printed page.
- Your browser remembers the view for every deck you open this way, apart from the view you use in the builder. On a screen under 768 px wide, the deck shows as a list unless you choose Stacks there: the columns then scroll sideways in their own box.
- Nothing on these views changes the deck, and neither page shows a card's price.

### Copying a deck

**Fork** on a public deck's page, or **Fork this deck** on a share link, makes a private copy in your account and opens it in the builder. The original stays as it is.

- Without an account, the page offers to create one or sign in, then brings you back to the deck. Saving a public deck works the same way.
- A share link also opens decks that are not public. Those cannot be copied: the page says so, and only the deck's owner can make it public.

### Showing a deck on another site

**Embed** on a public deck's page gives a short code to paste in a blog post or an article. Readers there see the deck as a plain list, with a link to its page here. As the deck's owner, you also find it in the builder, under **Share**, then **Embed this deck**.

- Choose the theme before you copy: **Light**, **Dark**, or **Reader's own**, which follows each reader's device. The preview shows the result. The list is in the language you use on the site.
- The list has the commander, the companion and the main deck by category, with quantities. The Sideboard and Considering are left out, as in the card count.
- The list follows the deck: a change shows within a minute.
- Only a public deck can be embedded. If you make it private or delete it, a message that names no deck replaces the list within a minute, everywhere the code was pasted.
- The list sets no cookie, runs no script and loads nothing from another site.
- Some sites remove frames from what you paste. Look for a block named "HTML" or "Embed" in their editor.

### Voting

Each deck has an up/down arrow. Voting says "this deck belongs near the top of the list" — it is a separate signal from the 1–5 stars, which say "this deck is good".

- Click the arrow again to take your vote back.
- Changing your mind replaces your vote; you never get two.
- You cannot vote on your own deck.
- You need to be signed in — the arrows are visible but disabled otherwise.

---

## Collection Mode

The Collection Mode lets you track your physical MTG card collection so you can see which cards you already own when building decks.

### Adding Cards to Your Collection

**From the Collection page:**

1. Navigate to **Collection** in the header
2. Click **Add Card**
3. Search for a card by name
4. Set the quantity, condition, and whether it's foil
5. Click **Add to Collection**

While your collection is empty, the page says what it is for and offers **Add cards**, which opens the same dialog.

**Conditions:** NM (Near Mint), LP (Lightly Played), MP (Moderately Played), HP (Heavily Played), DMG (Damaged)

### Viewing Your Collection

The `/collection` page shows:

- **Unique Cards** — how many distinct cards you own
- **Total Cards** — total physical copies across all entries
- **Total Value** — each entry's quantity times its saved price, added up, in US dollars. The saved price is the Scryfall USD market price the app had for that printing when you first added it, or when you last changed its printing. It is not a purchase price, and it does not follow the market afterwards. It is the regular (non-foil) price, even for a foil copy. When some copies have no price, the total covers the others, and a line under it says how many copies have none. When no copy has a price, a dash replaces the total.

Switch between **Grid view** (card art) and **List view** (table with quantity controls) using the icons beside the search bar.

Use the **search bar** to filter your collection by card name. The **Show** list narrows it to the foils, the non-foils, or the cards **without a price**. The three figures, **Copy** and **CSV** always cover your whole collection.

**Set** shows the cards of one set. Press it, then pick the set among those you own cards of, listed by name with the number of copies, or type a part of its name or its code, such as `mh2`. It works together with the search, **Show** and **Sort by**, and the **×** beside it shows every set again. Your collection stores printings without their sets, so the app reads them from Scryfall when you open the list: a few seconds for hundreds of cards, a few minutes for a collection of 20,000 different ones. This browser then remembers them and asks only for new cards. The list says how many copies have no known set, or could not be read.

**Sort by** orders the cards by name, by the value of all the copies of a card, by the price of one copy, or by the number of copies. Cards without a price come last in both price orders. A card you edit keeps its place until you choose another view, so it does not move away under the pointer.

A large collection is shown 120 cards at a time, with the pages above and below the cards. This browser remembers the layout and the order for your next visit; the search, the **Show** list and the **Set** start afresh.

### Seeing Card Art + Changing Printings

- **List view**: hover a card name to see its **image preview**.
- **Grid view**: hover a card and click **Art** to open the **printings modal**. On a touch screen, **Art** stands under the card.
- **List view**: hover a row and click the small **image** icon to open the **printings modal**.

Selecting a printing updates the saved art/printing for that collection entry.

### Managing Quantities

**In List view:** Use the `−` and `+` buttons next to each card to adjust quantity. Setting to 0 removes the card.

**In Grid view:** Hover over a card to see quantity controls and a Remove button. On a touch screen, they are always shown, under the card.

**When a change is not saved:** a message names the card, and the page goes back to the last saved quantity or printing; use the same control again to retry. When your session has ended, the page says so and offers **Sign in** instead. So does the message after **Own** in the search results, and after **Add to my collection** and **Mark all owned** in a deck: sign in from it and you come back to the same page. The **Add Card** dialog keeps the card, quantity, condition and finish you chose, and tells a search that failed from one that found no card. In a deck, **Mark all owned** says how many cards were not added; pressing it again sends only those.

### Your Wanted List

**Wanted list**, at the top of the collection page, opens the cards you would like to have (`/collection/wanted`). You need to be signed in. **Nobody else can see this list** unless you turn on a gift link, below.

**Adding a card:** press **Add a wanted card**, search for it, choose it, set your choices and press **Add to wanted list**. The dialog stays open for the next card. Or, wherever you choose the printing of a card, press **I want it** under a printing: one copy of that exact printing goes on the list.

**Pasting a list:** press **Paste a list** and paste up to 200 lines, one card per line, in the text format decks are pasted in. `2 Sol Ring` asks for any printing; `1 Sol Ring (CMM) 396 *F*` asks for that exact printing, in foil (`*E*` for etched foil). **Check the list** shows the cards it would add, those already on your list, which do not change, and every line left out with the reason. Nothing is saved until you press **Add**: then all the cards go on top of the list, in the order pasted, or none does. If something fails, your text stays in its field.

**Filling it from your decks:** press **Fill from my decks**, keep **All my decks** or choose some, and press **Check what is missing**. You see each card your decks need and your collection lacks, with its printing, the copies, the decks that need it, the copies you own and what you chose in a deck ("proxy now" or "buy later"). Copies you proxy for now are not counted; a card you proxy entirely is shown unticked. Untick what you do not want, then press **Save**: everything ticked is saved, or nothing is. A check shows up to 200 changes; fill again for the rest.

**Bringing it up to date:** press the same button again. With all your decks, the cards that came from them follow them: other numbers of copies, and cards no longer needed, each with its box. With chosen decks, cards are only added and copies only go up. A card you added yourself, or that you edited since, is never changed; moving it up or down is not an edit. If your decks or your list change between the check and the save, nothing is saved and the new changes are shown.

**Taking the list out:** **Copy or download** gives the whole list as text, in your order, which pastes back in here or into a deck. The text cannot say the language, the condition, how much you want a card, gifts and trades, "any printing from a set" or "not foil": pasted back, those choices take their first values.

**Sharing it for gifts:** press **Share for gifts**, then **Turn on the link**, and copy the address. Whoever has it sees the cards you left **Open to gifts**, the most wanted first, without an account: the image, the set and number, how many copies, and in plain words which version, finish, language and condition will do. The page never says whose list it is: your name, your decks and your other cards are not on it. Every card starts open to gifts, so look through your list before you send the link.

**Taking the link back:** **Replace the link** gives a new address, and **Turn off the link** makes the list private again. Either way the old address stops working at once, for everybody, and cannot be brought back. Untick **Show price estimates** to leave prices off the page.

**So that nobody gives the same card twice:** somebody who opens your link and presses **I'm shopping for this person** sees which cards are already being bought, and reserves one with **I'm buying this**. They need no account. A reserved card is kept for them for 30 days; they can keep it longer, say that they have bought it, or give it up. The first time, the page gives them a private link to do so later, and their browser remembers it. Someone signed in finds their reservations with their account. Nobody sees who reserved.

**Keeping the surprise:** while you are signed in, the site never tells you what is reserved, nor whether anything is, not even on your own gift page. It cannot stop you from opening the link signed out: the page only asks you not to look.

**If the link reached the wrong people:** press **Replace the link**, then **Clear the reservations**. Every card is free again, and people who had reserved one read that the reservations were reset. You are not told whether there were any. Clear only if the link was misused: somebody may have bought a card already. Replacing the link or turning it off does not clear anything.

**What you can say about a card:**

- **Copies**, from 1 to 99
- **How much you want it**: Most wanted, Would like it or Nice to have
- **Which printing will do**: any printing, any from one set, or only that one. **Choose another printing** changes the one pictured
- **Finish**, **Language** and **Worst condition you accept**, each of which can be "any"
- **Open to gifts** (on at first) and **Open to trades** (off at first). Your gift link shows the cards open to gifts; the choice about trades is only kept for now

**The same card twice:** a card asked for again with the same printing choice, finish, language and condition is already on the list, so nothing is added and the dialog says so. With any of these different, it is a line of its own.

**Order:** a new card goes first. **Up** and **Down** move a card by one place, with a mouse, a finger or the keyboard. **Remove** takes it off at once, and **Undo** puts it back in its place, until you remove another card or leave the page.

A price is Scryfall's, in US dollars, for the printing pictured, with its date. A card without one says so, and the list shows no total. The list is read 50 cards at a time; **Show more cards** brings the next ones. When a change is not saved, the form stays open with what you chose and says why.

### Seeing Your Collection in the Deck Builder

When you have cards in your collection:

**In Search Results:**

- Cards you own show a green **In Collection ×N** badge
- Turn on **📦 Only cards I own** in the filters to list only the cards you own. Any printing counts: a card you own in one edition is listed whatever printing the search shows, and a double-faced card counts by its front face. The filter works in name search, including when you pick a commander, partner or companion; set and colour search ignore it.
- The filter keeps the cards you own among the most-played matches, checking up to 700 of them. When a search matches more, a note says how many were checked: narrow the search to check the rest.
- Signed out, or with an empty collection, the results say so instead of showing an empty list.

**In the Deck Editor (List view):**

- Each card in your deck shows either:
  - **📦 Owned** (green) — your collection holds the copies this card needs
  - **🛒 Buy** (amber) — you need to acquire more copies; hover the badge to see how many
- Copies are counted per printing: owning another printing of the card does not count
- Basic lands have no badge, since you are never asked to buy them

This lets you instantly see what you need to buy to complete a deck.

Signed in, each card row in List view also has a **⋯ More actions** menu. **Add to my collection** records one copy of the row's printing, and the row's badge updates at once. **Add to another deck…** opens a list of your other decks, most recently updated first, with a name filter: pick **Main**, **Sideboard** or **Considering**, then a deck, and one copy of the row's printing goes there. When that zone already holds the card, it gets one more copy, up to the card's copy limit (one in Commander, four in constructed); at the limit nothing is added and the dialog says so. The deck you are editing does not change. When some of your decks cannot be loaded, the dialog lists the others, says how many are missing and offers a **Retry**.

### Tips

- The **In Collection ×N** badge counts the exact printing shown, so a card listed by **Only cards I own** may show no badge when you own a different printing
- Foil and non-foil copies are tracked separately
- Collection data is stored in the same PostgreSQL database as your decks

---

## Import / Export

### Importing a Deck

Click **Import** in the deck builder header to paste a decklist in:

- Plain text format (one card per line: `1 Card Name`)
- MTGO format
- Arena format

Under a `Commander` heading, the text's first card becomes the commander and the next one the
partner. In a format without a commander (Standard, Pioneer, Modern, Legacy, Vintage, Pauper)
those cards join the main deck, as in Bulk Edit. So do the commanders of a deck fetched from its
address. The preview's counts hold only the cards the import will add.

Headings are read in English and in French, with or without a count: `Commander` or `Commandant`,
`Sideboard` or `Réserve`, `Considering` or `À considérer`. A card type or a category of the site,
such as `Lands (37)` or `Terrains`, groups the cards of its zone and is not a card. A line that starts
with a number of copies is always a card. **Bulk Edit** and a deck fetched from its address read the
same headings.

On the French site, a pasted line may name its card in French: `1 Contresort`. The preview lists the
card each French name became before anything is added. When several cards share the name, the preview
offers them and adds none until you press one. A deck fetched from its address and **Bulk Edit** read
English names only.

A line with 0 copies, such as `0 Island`, adds nothing: the preview names it among the lines left out,
and so does **Bulk Edit** after the save.

An import keeps the printing its source names:

- a line with a set code and a collector number, in either case:
  `2 Negate (mh3) 42` or `2 Negate (MH3) 42`;
- a `.csv` row with a `Scryfall ID` column, or with a set code column (`Set Code`,
  `Edition Code`, `Set ID`, `Edition` or `Set`) and a `Collector Number` or
  `Card Number` column. A set's full name, such as `Commander 2021`, is not a set
  code: that row goes by its card name;
- a deck fetched from a Moxfield or Archidekt address, or from a site whose text
  list names the printing.

A foil or etched mark at the end of a line (`*F*`, `*E*`) is read and dropped: a
deck does not record a card's finish yet. A printing that is not found, or that
belongs to another card, is listed in the preview, and the card is imported by
its name.

A misspelt line is not lost. Under **Cards not found**, the preview shows the text typed beside the
card it probably means: press the card to import it with that line's copies, in that line's zone, and
press it again to leave the line out. A name may be typed in another language. A line that names a
printing the card does not have says which printing is used instead. A card is offered only
when its name is a few letters away from the text, or holds every word of it. None is offered when
the name is unknown or could mean several cards, nor past the first twelve lines not found.

A list copied from another deck site also comes in with that site's marks:

- a line ending in `*CMDR*`, as TappedOut and the app's own TappedOut export write
  it, sets the commander, and a second one the partner;
- Moxfield tags (`#Ramp`, `#!Staple`) and an Archidekt label (`^To buy^`) at the
  end of a line are left out, because a deck does not keep them. The preview says
  how many cards lose theirs and names each tag. **Bulk Edit** reads the same
  lines, and stays open after the save to name them.

**Bulk Edit** also reads the printing a line names. Change `1 Sol Ring` to `1 Sol Ring (C21) 263` and
save: the card changes to that printing in place, with its note, category and zone kept, and one undo
brings the old printing back. It works for the commander, the partner and the companion too. The text
does not show the printings your deck has, and a line without one never changes a card's printing. A
printing that is not found is named and nothing is saved: your text stays, ready to correct.

To import a downloaded decklist without opening it, click **Import from files…**
under the text box and choose up to 10 files of at most 1 MB each: plain text
(`.txt`), MTGO decks (`.dek`) or `.csv` files with a header row naming a
quantity column (`Count`, `Quantity`, `Qty` or `Amount`), a name column (`Name`
or `Card Name`) and, optionally, a zone column (`Board` or `Section`). The files'
decklists replace the text box, in the order chosen, and the status line says how
each file was read and lists any line it could not read, with its file and line
number. Nothing is set as the commander from a `.dek` file: set it after the
import. The files are read in your browser and never uploaded; only the card
names and the printings go to Scryfall when you preview.

When a deck cannot be fetched from its address, the dialog says why: no deck there,
a private deck, an empty one, a site that blocks automated access or does not
answer, or too many imports in a minute. Pasting the list always works.

An import adds to what the deck already holds: `10 Forest` in a deck with 5
Forest makes 15, and `4 Negate` joins the Negate already there. Two lines for the
same card in the same zone are added together: the preview names the cards that stand on several
lines, and the result counts the copies the deck took. Basic lands have
no copy limit, so importing the same list twice adds them twice: the preview
names each basic the deck already holds, with the copies held, added and
reached. Over a deck that holds cards, the preview also names the deck the list
joins, and the commander, partner or companion the list's own one would replace;
nothing changes until you press **Import this preview**. To replace the list instead, use **Bulk Edit**. When the format's
copy limit leaves room for fewer copies than the list asks for, the copies that
fit are added and the result names the card with both numbers. Ctrl+Z (Cmd+Z)
takes the copies back, one line of the list at a time.

### Exporting a Deck

Click **Export** in the deck builder to copy or download your deck in various
formats. Before you copy or download, each row lists the cards its format
leaves out or moves.

In a format with no commander, a commander the deck kept from another format is
one of the deck's cards: every list, the registration sheet included, puts it in
the main deck and says so. **EDHREC** covers decks led by a commander, so its row
shows in Commander, Duel Commander, Brawl and Oathbreaker only.

The MTG Arena, MTGO, Cockatrice, XMage, Forge, Tabletop Simulator and
TableCommander rows also say "Not yet tested with …". Their files are written from each format's
published description or its client's source code, but nobody has yet opened
one in that game or client and recorded the result, so the row makes no
promise that it opens. The line goes away once someone has.

**Cockatrice** downloads a `.cod` file. Your commanders are in its main deck,
the first one shown as the deck's banner card, and your companion and
sideboard are in its sideboard; Considering cards are left out. Each card keeps
the printing you chose when its set and collector number could be read. Under
the Cockatrice row, two boxes add more to the file, and both start unticked:
the deck description goes into the file's comments, and Considering cards go
into Cockatrice's maybeboard, which its deck editor shows and which never
enters a game. Each box shows only when the deck has a description or
Considering cards.
**XMage** downloads a `.dck` file, with no copy button: XMage reads a pasted
deck as plain text, not as a `.dck`, so open the file in XMage instead. For Commander, Duel Commander, Brawl and Oathbreaker, its
sideboard holds only your commanders and your companion, as XMage's Commander
check requires, so your sideboard and Considering cards are left out. For a
format with no commander, such as Modern, its sideboard holds your companion
and your sideboard, only Considering cards are left out, and a commander the
deck kept from another format goes in the main deck. A card whose printing
could not be read is written with `[?:1]`, `[?:2]` and so on in place of its
set and number, a number per line, and XMage finds it by name: its import
report lists the card twice, first as not found by its set and number, then
with the printing it chose, and XMage may save the file again with that
printing in its place. As no two lines share a number, the printing XMage
chooses for one card is never applied to the next.
**Forge** copies or downloads a `.dck` file, named after your deck with
`_forge` so it never takes the XMage file's name: Forge's Open Deck cannot read XMage's
`.dck`. Your commanders are in its Commander section, and your companion and
sideboard in its sideboard, where Forge looks for a companion; Considering
cards are left out. For a format with no commander, a commander the deck kept
from another format goes in the main deck. Cards are written by name only, so
Forge chooses each card's printing. In Forge's deck editor for your format,
open the file with **Open Deck** (Ctrl+O), or paste the copied text into
**Import**. A pasted deck name may stop at its first accented letter or
unusual punctuation mark; the file keeps the whole name.

**Tabletop Simulator** downloads a `.json` file, with no copy button: put it in
the game's `Saves/Saved Objects` folder (on Windows, in
`Documents/My Games/Tabletop Simulator`), then open it in the game from Saved
Objects. Each commander and your companion lie face up on their own, and your
main deck is one face-down pile. Every card shows Scryfall's picture of the
printing you chose, with its artist's name, so the game needs an internet
connection the first time it shows the deck. A card printed on both sides turns
over to its back as a second state, and a meld card turns over to the card it
melds into. A card Scryfall has no picture of shows a plain back with its name,
and the row lists it before you download. Your sideboard and Considering cards
are left out, unless you tick their boxes under the row: each then gets a
face-down pile of its own. Last on the table, face up in a pile of their own,
lie the tokens, emblems and markers (such as The Monarch or a dungeon) that the
cards in the file make, each once, with Scryfall's picture of it. For a format
with no commander, a commander the deck kept from another format is in the main
deck.

**TableCommander** copies or downloads the deck as text for a browser table's
paste box: a `Commander` section with both of your commanders, a `Companion`
section and a `Deck` section. Each card line ends with its set code and
collector number, such as `1 Sol Ring (C21) 263`, when the printing you chose
could be read; otherwise the line holds the card's name only and the table
chooses the printing. Considering cards are left out. Your sideboard is left
out too, unless you tick the box under the TableCommander row: it starts
unticked, shows only when the deck has a sideboard card besides its companion,
and puts the sideboard in a `Sideboard` section after the `Deck` section. For a
format with no commander, a commander the deck kept from another format goes
in the `Deck` section. Paste the copied text into TableCommander's deck import.
Other tables' paste boxes, such as Untap.in's, have not been tested with it.

**MTG Arena** copies a Brawl list for a Commander, Duel Commander, Brawl or Oathbreaker deck:
`Companion`, `Commander` and `Deck` sections, and no sideboard, because Brawl
decks have none. For a Standard, Pioneer, Modern, Legacy, Vintage or Pauper
deck, a `Sideboard` section follows the `Deck` section; a companion is listed
there too, as Arena does, and still counts as one copy. Each card line ends
with its Arena set code and collector number, such as
`1 Teferi, Hero of Dominaria (DAR) 207`, when Arena has the printing you chose
and its set's Arena code could be read; otherwise the line holds the card's
name only. Before you copy, the MTG Arena
row says how many of your cards Arena has in their printings, and lists the
cards in a printing Arena does not have and, for a Brawl list, the cards not
legal in Brawl.
Those cards stay in the list.

**MTGO** copies or downloads a `.dek` file. Your commanders are in its main
deck, because where Magic Online wants them has not been checked yet, and your
companion and sideboard are in its sideboard; Considering cards are left out.
Each card line carries the Magic Online catalogue ID (`CatID`) of the printing
you chose when Magic Online has that printing, and `0` otherwise. Before you
copy, the MTGO row lists the cards in a printing Magic Online does not have.
Those cards stay in the file.

---

## Keyboard Shortcuts

| Action         | Shortcut               |
| -------------- | ---------------------- |
| Search         | Type in the search bar |
| Commander mode | Click the Crown button |
| Rename deck    | Click the deck name    |

Press **?** in the deck builder, or click **Shortcuts** in its toolbar, to list
the keyboard shortcuts. Ctrl+K (⌘K on macOS) opens quick add, which
also opens another of your decks by its name and lists every command of the builder with its key. Ctrl+A (⌘A on macOS), with the focus in
the deck, ticks every card of the main deck. Ctrl+Z (⌘Z on macOS) undoes the last deck change, except
while you are typing in a text field such as a card note or the search bar:
there it undoes your typing instead.

### Where the keyboard focus is

When you move with Tab, the control that has the focus shows a blue outline,
in the light and the dark theme alike, and the outline stays in Windows
high-contrast mode. A text field shows it as soon as you click in it; a button
you click with the mouse shows none.

The first Tab on a page shows a **Skip to content** link. Press Enter on it to
pass the menu: the next Tab lands in the page itself, or on the deck's title bar
in the builder.

### Less motion

If your device asks for reduced motion, panels, dialogs and cards appear in
place without sliding or growing, and loading signs stand still. Colours and
opacity still fade. The setting is your system's: MagicAIBuilder has no switch of
its own.

### Single-key shortcuts

**/** (focus the search bar), **?** (list the shortcuts), **P** (show or hide the
card panel), **Esc** (clear the search), the **↑**/**↓** arrow keys and
**Enter** (add a search result) work without Ctrl or ⌘. They stay silent while a
text field, a drop-down, a list or a menu has focus, and Enter still presses a focused button or opens a focused
link. They also wait while an input method (IME) is composing text.

If you use speech input or a screen reader, a stray key can move the focus or
add a card. Turn these shortcuts off with the **Single-key shortcuts** switch in
the shortcut list. The playtest's key list shows the same switch, so you can
turn the playtest's letter keys off without leaving it; one switch covers both.
This browser remembers the choice. Ctrl/⌘ shortcuts (undo, save, export,
import) keep working, and Esc still closes dialogs.

---

## What's New

The **What's new** page tells you what each version of MagicAIBuilder brought: what is new, what is
better and what is fixed, newest version first, in English and French. Open it from the footer of the
home page or of **My Decks**; you do not need an account.

- Press **New**, **Better** or **Fixed** to see one kind of change, and **All** to see everything again.
- The date is the day the version was released.
- Signed in, the versions that came out since your last visit are marked **New for you**, and the
  link at the bottom of **My Decks** has a dot until you open the page. Without an account, the
  versions of the last 14 days are marked **Recent**.
- To hear of the next version without coming back to look, press **Follow with a feed reader (Atom)**
  and give that address to your feed reader. Each language has its own feed.

---

## Installing the App

MagicAIBuilder can sit on your phone's home screen or among your computer's
apps. It then opens in its own window, without the browser's toolbar.
Installing is optional: everything also works in a browser tab.

The **Install the app** page gives the steps for Safari on iPhone and iPad,
Chrome on Android, and Chrome or Edge on a computer, in English and French.
Open it from the user menu, or from the home page's footer when you are not
signed in. The app itself never asks you to install it.

---

## Reading a Deck Without a Connection

Save one of your decks on your phone or computer before game night, and read it where there is no
signal.

1. Sign in and open **My Decks**. On the deck, press the **Save for offline** icon (a disk with an
   arrow). The same action is on the deck's own page, under its images, when the deck is yours.
2. The dialog says about how much there is to download, usually 5 to 6 MB for a 100-card deck. It is
   an estimate. Press **Download** and keep the page open until it ends. **Cancel the download**
   stops it and changes nothing.
3. Without a connection, open the site as usual, at any page. The saved deck opens in its place.

The saved deck is read only. It shows:

- **the date it was saved**, first. Changes made to the deck since then are not in it;
- the commander, the list by category with its search box, and the sideboard. The maybeboard is left
  out;
- each card's image and text. **Larger image** and **Larger text** make them easier to read across a
  table, and **Show the other side** turns a double-faced card over;
- the tokens, emblems and other game pieces the deck names, and your primer. Links in the primer
  need a connection.

If some images could not be downloaded, the dialog says how many. **Download the missing images**
fetches only those. Until then those cards show their text.

**One deck at a time.** Saving another deck replaces the first; the dialog names the deck it will
replace. **Download again** updates the same deck and its date. **Delete from this device** removes
the copy, from the dialog or from the saved deck's page.

**Who can open it.** Only your account, on that device. Signing out deletes the copy, and so does
signing in with another account. Without a connection it opens for 7 days after your last visit to
the site, and the dialog shows the date. Anyone who can unlock the device can still open the browser
as you, so sign out on a device you share.

**If there is not enough space**, free some on the device or delete another site's data in the
browser's settings, then try again. A deck saved before is kept. Browsers can also clear saved data
by themselves when space runs low, and private browsing windows may refuse to save a deck.

---

## Your Account and Your Data

Open **Account** from the user menu.

**Download my data** saves one JSON file with everything tied to your account. It is free, once an
hour.

**Delete my account** deletes the account for good. Nothing can bring it back, so download your data
first if you want a copy.

1. Read what is deleted and what stays, then press **Delete my account**.
2. Type your current password and confirm. If you sign in with Google, your account has no password:
   sign in with Google again first, then confirm within 10 minutes.
3. You are signed out, and a page says that the account is deleted. If the deletion fails, the
   dialog says whether your account still exists.

Your profile, decks, collection, comments, ratings and API keys are deleted at once. A public page
can stay visible for up to a minute. Other players keep what is theirs: the replies they wrote to
your comments stay, without your comment, and so do the copies they made of your decks, without your
name. A copy of a deck you had deleted before your account still shows it.

This browser forgets the deck saved for offline and the playtests of the account. It keeps the
display settings, the saved search filters and the decks made without an account.

---

## Troubleshooting

**Cards not showing prices:** Prices come from Scryfall, and some printings have none. A price cannot be typed in: pick a printing that has one, in the deck or in the collection.

**The search shows too many results:** In the **Name** tab, press **Show filters** and narrow by color, type, mana value or price, or tick **Only cards I own**.

**Deck not loading:** If you navigate directly to a deck URL, the app will reload the deck from the database automatically.
