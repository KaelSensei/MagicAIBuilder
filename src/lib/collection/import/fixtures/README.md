# Collection export fixtures

The four `*-real-export.csv` files are what each app wrote, byte for byte. They come from
[StepKie/MtgCsvHelper](https://github.com/StepKie/MtgCsvHelper/tree/e8488c7c982bf4663d62e184cf23e34ce11e7b34/MtgCsvHelper/Resources/SampleCsvs/Tests)
(Apache-2.0, commit `e8488c7c`), whose maintainer imported one reference collection into each app
and exported it again in May and June 2026; `SITE_BEHAVIOR.md`, beside them there, tells how.
Copied on 2026-12-23. Line endings may have been normalised by git.

| File                        | App       | What it does not show                                                             |
| --------------------------- | --------- | --------------------------------------------------------------------------------- |
| `manabox-real-export.csv`   | ManaBox   | one binder's export: no `Binder Name` and `Binder Type`, which a whole export has |
| `moxfield-real-export.csv`  | Moxfield  |                                                                                   |
| `deckbox-real-export.csv`   | Deckbox   | the default columns: here the optional `Scryfall ID` was ticked before the export |
| `archidekt-real-export.csv` | Archidekt | other choices of columns, which the player picks before the export                |

A changed format shows as a failing test here: replace the file with a new export and say its date.
Never add a made-up file to this folder; a test that needs one writes it inline.
