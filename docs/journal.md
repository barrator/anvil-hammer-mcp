# Change journal

The server keeps a journal of every write it sends to World Anvil, so that you can review what an assistant changed, for example in a weekly security review. It is separate from the hosted mode's technical log, and it exists in local (stdio) and hosted mode alike.

## Where

- Folder: `WA_LOG_DIR`, by default `$XDG_DATA_HOME/anvil-hammer-mcp/logs`, else `~/.local/share/anvil-hammer-mcp/logs`. In the Docker deployment: `data/logs`.
- One file per UTC day: `journal-YYYY-MM-DD.jsonl`. Files are readable by their owner only (0600), the folder is 0700.
- Retention: `WA_JOURNAL_RETENTION_DAYS`, 180 days by default, judged by the date in the file name. Old files are deleted at startup and when the day changes. The technical log (`technical-YYYY-MM-DD.jsonl`) has its own retention, `WA_LOG_RETENTION_DAYS`.

## What is journaled

One line per write sent: every create, update, restore and delete, from every tool (`wa_create_article`, `wa_update_article`, `wa_create`, `wa_update`, `wa_upsert_secret`, `wa_upsert_timeline_event`, `wa_restore`, `wa_delete`), including a write World Anvil refuses. Nothing is journaled for a dry run, or for a write the server refuses before sending (access level, conflict, validation, write cap): nothing was sent.

Before a write is backed up or sent, the server checks that today's journal file can be opened for appending (it creates the folder and the file if needed). If it cannot, the write is refused with the error code (for example `EACCES` or `ENOTDIR`), nothing is sent, and the write cap does not count it. If the line still cannot be appended once the write was sent, the write stands: the tool result carries a warning and the server says so once on stderr.

## Format

Each line is a JSON object (JSON Lines). Keys that do not apply are left out.

| Key | Meaning |
|---|---|
| `ts` | When the outcome was known, ISO 8601 in UTC. |
| `tool` | The tool that made the write. |
| `batch`, `op` | Writes of a batch (`wa_batch`): the batch's ID (12 hex digits, derived from its confirmation token, never the token itself) and the operation's rank, from 1. The batch's writes are counted in their own hourly budget. |
| `action` | `create`, `update`, `restore` (an existing element put back from a backup), `recreate` (a deleted element created again from its backup, with a new ID), `delete`. |
| `type` | Element type (`article`, `secret`, `history`…). |
| `id` | Element ID. For a create, the new ID, once World Anvil returned it. |
| `world` | World ID. |
| `result` | `ok`: sent and accepted, then read back (a delete is not read back). `unverified`: accepted, but the read-back failed or no ID came back; check the element on World Anvil. `failed`: World Anvil refused the write, or the call failed. |
| `error` | For `unverified` and `failed`: the kind of error, never its message: `rejected`, `not_found`, `unauthorized`, `forbidden`, `rate_limited`, `server`, `invalid_response`, `network` (from World Anvil or the connection), `no_id` (a create was accepted but no ID came back), `unexpected`. |
| `backup` | The backup taken just before the write (updates, restores, deletes). It is the `backup_id` to give `wa_restore`, and it holds the whole element as it was. |
| `fields` | One entry per field sent: `before` (the value before the write, for updates and restores) and `after` (the value read back after the write; for `failed` and `unverified`, the value sent). A field with no `before` was empty or absent. Long values are summarised, below. |
| `ignored` | Fields sent that World Anvil did not store (from the read-back). |
| `different` | Fields World Anvil stored with another value than the one sent. |

### Values

- A value of **200 characters or less** is kept whole (for a value that is not text, its JSON form is measured).
- A longer value is replaced by `{"chars": <length>, "sha256": "<first 12 hex digits>"}`: its length in characters and a short hash of its text. **No excerpt is ever kept.** Two hashes that match mean the same text, so you can follow a field from one write to the next.
- For long text, the field also has `added` and `removed`: the number of characters added and removed between the start and the end the two versions share. An `append` shows `removed: 0`.
- Text is the BBCode World Anvil stores, not the Markdown the assistant wrote.
- The detail of a long text is read in the backup named by `backup`, or on World Anvil.

### Keys

Every line goes through the same filter as tool results: the application key and the user token are replaced by `[REDACTED]`, even inside a value pasted by mistake.

## Example

An update of a short field and of a long text, then a delete (lines wrapped here; one line each in the file):

```json
{"ts":"2026-08-01T10:12:03.418Z","tool":"wa_update_article","action":"update","type":"article",
 "id":"article-edit-0001","world":"world-edit-0003","backup":"20260801T101202417Z-k3d9x2-update.json",
 "result":"ok","fields":{"nickname":{"before":"Original nickname","after":"New nickname"},
 "content":{"before":{"chars":5120,"sha256":"3d5a85b323f7"},"after":{"chars":5348,"sha256":"9b01c4e2aa70"},
 "added":228,"removed":0}}}
{"ts":"2026-08-01T10:15:40.002Z","tool":"wa_delete","action":"delete","type":"secret",
 "id":"secret-full-0001","world":"world-full-0004","backup":"20260801T101539981Z-p0q7r1-delete.json",
 "result":"ok"}
```

## Privacy

The journal holds every short value written, such as titles, names and short fields, in clear. Treat the logs folder as sensitive: keep it private, include it in any privacy assessment, and back it up encrypted.

## Write cap

The journal also lets the write cap (`WA_MAX_WRITES_PER_HOUR`, 60 by default) survive a restart: at startup, the server counts the lines of the last hour. Every line counts, `failed` ones included, since those writes were sent.
