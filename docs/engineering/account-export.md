# Account Export

`GET /api/user/export` returns everything tied to the signed-in account as one JSON file: the **account archive**. This answers an access request (GDPR Art. 15) and lets a player take their data elsewhere (Art. 20). Spec: [I-38 requirement 7](../product/specs/i38-trust-safety-and-user-rights.md#7-full-data-export), slice 4.

Players reach it from **Settings → Account → Download my data** (`/settings/account`, I-38 slice 5). The page calls the route and never `src/lib/account-export/*`: `src/components/settings/account-archive-request.ts` reads the file name from `Content-Disposition` and the wait from `Retry-After`. When a section is added to the archive, update the one-sentence summary in `settings.account.data.contents` in every catalog.

## The request

| Case                          | Answer                                                                                                                                                                  |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Signed in                     | `200`, `Content-Type: application/json; charset=utf-8`, `Content-Disposition: attachment; filename="magicaibuilder-account-YYYY-MM-DD.json"`, `Cache-Control: no-store` |
| No session                    | `401 { "error": "Unauthorized" }` (route policy `session`)                                                                                                              |
| Second export within the hour | `429 { "error": "…" }` with `Retry-After` in seconds                                                                                                                    |
| Database failure              | `500 { "error": "Failed to export account" }`                                                                                                                           |

The export is free on every plan: there is no plan check (I-38 requirement 10.1). The rate limit is one export per account per hour, through `checkRateLimit` (`account-export` in `src/lib/rate-limit/limits.ts`), counted for all server instances together.

## The schema

The contract is `accountArchiveSchema` in `src/lib/account-export/archive-schema.ts`. Every object in it is strict, so the route test fails if the archive carries a field the schema does not publish. Dates are ISO 8601 strings in UTC.

`schemaVersion` is `2`. Version 2 names what a report is about by `targetType` and `targetId`, where version 1 had a `deckId` (I-38 slice 8). It moves by one when a field is removed or changes meaning. Adding a section or a field does not move it, so a reader should ignore fields it does not know.

| Section                           | Holds                                                                                                                    |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `schemaVersion`, `generatedAt`    | The archive version and when the export ran                                                                              |
| `profile`                         | Id, username, display name, email, email verification date, avatar URL, onboarding and moderator flags, dates            |
| `decks`                           | Each deck's settings, folder id, theme, cards and notes, snapshots, `changeSets`, `builds`, `printingRule`, `plainText`  |
| `deckFolders`                     | The account's deck folders                                                                                               |
| `collection`                      | Collection cards: printing, quantity, foil, condition, acquisition date, price                                           |
| `acquisitionIntents`              | How each missing printing of a deck will be acquired                                                                     |
| `cardPackages`                    | Card packages the account authored, with their cards                                                                     |
| `ratings`, `votes`, `comments`    | The account's star ratings and written reviews, up and down votes, and comments, each with the deck id                   |
| `playtests`                       | Recorded playtest sessions                                                                                               |
| `following`, `followers`          | The other player's public username and the date of the follow, nothing else                                              |
| `savedDecks`, `publicDeckFolders` | Saved public decks and the folders they are filed in                                                                     |
| `notificationPreferences`         | The four event switches, or `null` before the account ever set them                                                      |
| `printingPreference`              | The printing rule (I-57): order, frame, what it leaves out, owned copies first; `null` while none is saved               |
| `printingPins`                    | The printings the player pinned (I-57): the card, its Oracle id, the printing, its set and number, the date              |
| `wantedItems`                     | The wanted list (I-56), in its order: each card, the printing, what will do, how many, the switches, source, the date    |
| `deckProjects`                    | The deck projects (I-113): name, slots, and per decided slot the deck by id, the commander planned, the note, the skip   |
| `giftReservations`                | The cards the account is buying from other people's gift lists: name, copies, state, dates; never whose list             |
| `wishlistSettings`                | The gift link of that list: on or off, prices shown or not, dates, never its token; `null` before the first choice       |
| `apiKeys`                         | Each key's name, scopes and dates                                                                                        |
| `reportsFiled`                    | Reports the account filed on any public item: the item, the reason, the explanation, the status and the reference given  |
| `moderationDecisions`             | Moderators' decisions about the account's content: the item, the action, the ground, the facts and the date              |
| `problemReports`                  | Problem reports the account sent to the team (I-52): the texts, the deck id if any, the context, the state, the answer   |
| `sessions`                        | Each sign-in: how, on what browser and system, from what country, and its dates (I-61)                                   |
| `securityEvents`                  | The security log of the last 90 days: sign-ins, changes to what opens the account, sessions ended by the player          |
| `passkeys`                        | Each passkey: its name, its dates and whether it is synced, never the credential id nor the key (I-61)                   |
| `twoStep`                         | Since when two-step sign-in is on and how many recovery codes are left, or `null` while it is off (I-61)                 |
| `linkedAccounts`                  | Each account elsewhere that opens this one: the provider and its own id of the player (I-61)                             |
| `releaseNotesSeen`                | The newest version **What's new** has shown the account (I-52), or `null` before the first visit                         |
| `helpPanelsDismissed`             | The **What's this** panels the account dismissed, by name (I-64)                                                         |
| `aiUsage`                         | Metered AI calls per key and month (`monthlyCounts`), and each call's route, provider, model, outcome and date (`calls`) |

A deck's `changeSets` are the cards added, resized, removed or given another printing in one press from a reviewed proposal (I-58 slice 16, I-57 slice 9): what proposed them (`kind`), when they were added and taken back, the snapshot taken just before, and the lines as stored.

A deck's `builds` are its named builds (I-55): what the owner says of each, and its changes to the deck's own cards as stored, each with what the deck held (`expected`) and what the build holds (`value`). `visibility` says who sees the build: `private`, the owner alone, or `withDeck`, whoever may read the deck.

A snapshot's `cardCount` is the cards it holds, counted as the deck list and the builder's history count them (`snapshotCardCopies` in `src/lib/deck/snapshot-card-count.ts`): every copy in the main zone, plus the commander and the partner; the sideboard, Considering and the companion stay out. It is read from the snapshot's `cardList`, so a snapshot saved when the database stored its row count exports its copies too. When the card list cannot be read, it is the stored number.

`plainText` is the deck as the deck builder's "Plain text" export writes it (`exportPlainText` in `src/lib/deck/export.ts`), so another deckbuilder can import it. It is built from the stored rows by `deckPlainText` in `src/lib/account-export/deck-plain-text.ts`, and a parity test keeps the two identical.

## What stays out, and why

No credential leaves in the archive. The reader names its columns in a `select` and the builder copies each field by name, so a new column stays out until someone adds it on purpose. A route test checks that the serialised archive has no key matching `password`, `hash`, `token` or `secret`, and contains none of the seeded credential values.

- `User.password`: the password hash.
- `ApiKey.tokenHash` and `ApiKey.displayPrefix`: the key's hash and the first characters of the key.
- `Passkey.credentialId`, `publicKey`, `counter` and `transports`: what a sign-in is checked with. The private key never left the player's device.
- `TotpFactor.secretCiphertext` and `RecoveryCode.codeHash`: the sealed secret of the authenticator app, and the digests of the recovery codes.
- `Account.access_token`, `refresh_token` and `id_token`: columns that held Google's tokens until I-61 slice 10, and are empty since.
- `UserSession.sid` and `UserSession.deviceId`: the name of the session a cookie holds, and a digest of the device cookie.
- `Deck.shareToken`: the share link's secret. `shareEnabled` says whether a link is live.
- Who decided or reported: a moderation decision names neither the moderator nor the players who sent reports.
- Another player's email or any private field: a follow carries only their public username.
- The cost of AI calls and their token counts: what a call cost the service, not the player's data.

Some models are excluded on purpose, each with its reason in `src/lib/account-export/archive-coverage.ts`:

| Excluded             | Why                                                                                                                        |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `Session`            | Auth.js's own table: session tokens, and nothing writes it. `UserSession` is exported                                      |
| `VerificationToken`  | One-time sign-in tokens keyed by email                                                                                     |
| `AuthChallenge`      | The random question behind a passkey or a link to Google: five minutes, used once, and half of a credential while it waits |
| `PendingSignIn`      | A sign-in that waits for its second step: five minutes, used once, and the digest of the cookie that finishes it           |
| `RateLimitCounter`   | Rate-limit counters keyed by an HMAC, with no personal data in clear; they expire within 30 days                           |
| `PublicDeckSearch`   | The search copy of a public deck, computed from the deck, which is exported. It is deleted with the deck                   |
| `Report.reviewedBy`  | A moderator's review of another player's report                                                                            |
| `Decision.moderator` | A decision about another player's content, whose archive holds it                                                          |
| `DeckReport`         | Retired by `Report`, which holds its rows; a later release drops it                                                        |

## The guard

`src/lib/account-export/archive-coverage.test.ts` reads `prisma/schema.prisma` and lists every relation from a model to `User` (`userId`, `authorId`, `followerId`, `followingId`, `reviewedById`). Each one must be either in `EXPORTED_USER_RELATIONS`, with the archive section that holds its rows, or in `EXCLUDED_USER_RELATIONS`, with a reason. A new user-owned model that is in neither table fails the test, which names it as `Model.field`.

When you add such a model, add its rows to the reader (`prisma-account-rows.ts` and `account-row-selects.ts`, or `deck-row-selects.ts` for what belongs to a deck), the builder and the schema, then list the relation as exported. Or list it as excluded and say why.
