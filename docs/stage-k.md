# Stage K — Release 1.6.0: authors

Read `CLAUDE.md` first. One pull request. Plan approved by the owner on 2026-12-25.

## Goal

The owner asks the assistant to make a co-author the author of one article, of a batch of articles, or of any other element that allows it.

## What changes

- `author` (username or user ID) on `wa_create_article`, `wa_update_article` and the article operations of `wa_batch`; also accepted in `fields`, `links` and the generic tools.
- `author` in `data` for ten other types: timeline, history, map, layer, notebook, notesection, note, blockfolder, canvas, chronicle.
- The new author must be the world's owner or one of its listed co-authors, read from the world (granularity 1) after the access check and kept one minute per session.
- An author the article already has is not sent. A restore never changes the author.
- `displayAuthor` is writable.

## What the live run showed (test world, 2026-12-25)

- Article: the author is stored on update, changed back, and stored on create. The world's owner can still edit and delete the article while someone else is its author. World Anvil accepted a user who has no role in the world.
- Secret: once given to another user, every call by the world's owner answers 403. Its author stays read-only. Two test secrets were left that way in the test world.
- The ten types above: stored, changed back, deleted.
- Marker group: locked like the secret. One was left in the test world; its map was deleted.
- Not tested: blocks (no block template) and images (no test image can be created).

## Not known yet

- Whether being the author lets an advanced writer edit the article on the site: the owner checks it with one article before handing over many.

## Out of scope

- The owner and co-authors of a world, and an image's owner.
- The other read-only fields: a later stage.
