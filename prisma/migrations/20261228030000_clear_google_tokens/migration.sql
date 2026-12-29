-- Clear the Google tokens nobody reads (I-61 slice 10, requirement 10.2).
--
-- Auth.js stored an access token, an ID token and, when Google sent one, a
-- refresh token at the first sign-in with Google. No code ever read them, and
-- this version stores none. What is left is a risk for the player if the
-- database leaks, and nothing else.
--
-- This changes data, not the schema: the three columns stay, empty. It cannot be
-- undone, and nothing needs it to be: signing in uses "provider" and
-- "providerAccountId", which are not touched, nor is any other column.
--
-- Safe to run twice: the second run finds no row. The site works the same before
-- and after. The version before this one still stores tokens, so apply it once
-- this version serves; run it again by hand if a sign-up came in between.
UPDATE "Account"
SET "access_token" = NULL,
    "refresh_token" = NULL,
    "id_token" = NULL
WHERE "provider" = 'google'
  AND ("access_token" IS NOT NULL
    OR "refresh_token" IS NOT NULL
    OR "id_token" IS NOT NULL);
