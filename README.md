# anvil-hammer-mcp

An [MCP](https://modelcontextprotocol.io) server that lets an AI assistant read and enrich **its owner's own** [World Anvil](https://www.worldanvil.com) worlds, safely. It runs on your computer (stdio, for Claude Desktop, Claude Code or any MCP client) or on your own server as a Claude connector (HTTP with built-in sign-in, in Docker).

> Built for the author's own use and published as is. Contributions are welcome; support is not guaranteed.

## What it does

| Tool                       | Purpose                                                                                             |
| -------------------------- | --------------------------------------------------------------------------------------------------- |
| `wa_list_worlds`           | Your worlds, with the access level this server grants for each. Blocked worlds are hidden.          |
| `wa_describe`              | Element types, their fields (verified by live tests or not) and known quirks.                       |
| `wa_get`                   | Read one element by type and ID.                                                                    |
| `wa_list`                  | List every element of a type in a world.                                                            |
| `wa_list_articles`         | A world's articles, filtered by category, template or tag.                                          |
| `wa_create_article`        | Create an article of a template (person, organization, settlement, rank…), with links and category. |
| `wa_update_article`        | Update only the given fields of an article, validated against its template.                         |
| `wa_create`, `wa_update`   | Create or update any of the types below.                                                            |
| `wa_upsert_secret`         | Create or update a secret, attached to an article, optionally restricted to subscriber groups.      |
| `wa_upsert_timeline_event` | Create or update a dated timeline event, linked to articles, with its column on parallel timelines. |
| `wa_restore`               | List an element's backups, or put it back as it was.                                                |
| `wa_delete`                | Delete an element. **Not exposed** unless `WA_ENABLE_DELETE=true`.                                  |

Types: every element type of the World Anvil API (worlds, articles and their templates, categories, secrets, subscriber groups, timelines and events, maps, layers, markers, notebooks and notes, statblocks, variables, canvases, chronicles, images, manuscripts…). Types not yet verified by a live test are marked so by `wa_describe`. The fields of each article template are listed in [docs/templates.md](docs/templates.md).

`WA_TOOLS` chooses the exposed tools: `full` (default), `essential` (`wa_describe`, `wa_get`, `wa_list`, `wa_list_worlds`, `wa_list_articles`, `wa_create_article`, `wa_update_article`, `wa_restore`), or a comma-separated list of names.

## What it does not do

- **No shared service.** Each installation uses its owner's own keys, for their own worlds. It never proxies or shares keys, and must not be offered to other people: World Anvil's API licence forbids it, and it would put their tokens at risk.
- **No search** yet (planned for 1.1).
- **No image upload:** the API has none. Images already uploaded on the site can be referenced.
- **Never creates or deletes worlds.** Worlds can be read and updated.
- **Read-only here:** your profile (only a fixed list of public fields is shown), your block templates, marker types and RPG systems, manuscripts and their parts. Creating variable collections is disabled. Eras have no API route: they appear inside timelines.
- **Fields never confirmed by a live write are read-only**, even if World Anvil returns them.
- **No commercial use** of the World Anvil API without World Anvil's authorization.

## Get your World Anvil keys

The server needs two keys, both yours:

1. **Application key.** World Anvil supplies it to people who create their own API application, through the form linked in the "Authentication" section of the [API documentation](https://www.worldanvil.com/api/external/boromir/documentation). At the time of writing, building API applications is reserved to Guild members above the Grandmaster rank.
2. **User token.** Signed in to World Anvil, generate it on your [User API Tokens](https://www.worldanvil.com/api/auth/key) page. It gives access to what your account can see: keep it secret.

Save each key in its own file, readable by you only:

```bash
mkdir -p ~/.config/anvil-hammer-mcp && cd ~/.config/anvil-hammer-mcp
read -rs K && printf '%s' "$K" > app-key && unset K       # paste the application key
read -rs K && printf '%s' "$K" > auth-token && unset K    # paste the user token
chmod 600 app-key auth-token
```

The server refuses to start if a key is missing, or if a key file is readable or writable by other users. Keys are sent to World Anvil only, and never appear in results, errors or logs.

## Install on your computer (stdio)

Requires [Node.js](https://nodejs.org) 24 or newer. The package is on npm: `npx -y anvil-hammer-mcp` runs the latest version, `npx -y anvil-hammer-mcp@1.0.0` a fixed one.

**Claude Code:**

```bash
claude mcp add world-anvil \
  -e WA_APP_KEY_FILE="$HOME/.config/anvil-hammer-mcp/app-key" \
  -e WA_AUTH_TOKEN_FILE="$HOME/.config/anvil-hammer-mcp/auth-token" \
  -e WA_ACCESS_FILE="$HOME/.config/anvil-hammer-mcp/access.json" \
  -- npx -y anvil-hammer-mcp
```

**Claude Desktop** (Settings, Developer, Edit Config), with your own paths:

```json
{
  "mcpServers": {
    "world-anvil": {
      "command": "npx",
      "args": ["-y", "anvil-hammer-mcp"],
      "env": {
        "WA_APP_KEY_FILE": "/home/you/.config/anvil-hammer-mcp/app-key",
        "WA_AUTH_TOKEN_FILE": "/home/you/.config/anvil-hammer-mcp/auth-token",
        "WA_ACCESS_FILE": "/home/you/.config/anvil-hammer-mcp/access.json"
      }
    }
  }
}
```

Create `access.json` before the first start (see "Access levels"; `{}` makes every world read-only), or leave `WA_ACCESS_FILE` out: then every world is read-only. **From source:** `git clone`, then `npm ci && npm run build`, and run `node dist/index.js` instead of `npx -y anvil-hammer-mcp`.

## Host it as a Claude connector (HTTP)

`anvil-hammer-mcp http` serves the same tools over MCP Streamable HTTP, with a built-in single-user OAuth authorization server, so Claude on the web, desktop, mobile and Claude Code can use it as a custom connector. It runs in the provided Docker setup behind a TLS reverse proxy, from the image `ghcr.io/barrator/anvil-hammer-mcp:1.0.0` (amd64). **Step by step: [docs/deployment.md](docs/deployment.md).**

- **Sign-in:** a passphrase page. The secret file holds only a scrypt hash (`anvil-hammer-mcp hash-passphrase`); wrong attempts are limited per address and in total.
- **Clients:** Claude's published identity (Client ID Metadata Documents, from `claude.ai` only) and optional pre-registered public clients (`add-client`). No dynamic client registration.
- **Tokens:** PKCE S256 only, `iss` in the authorization response, access tokens of 30 minutes, refresh tokens rotated at each use (reuse revokes the sign-in), `revoke-all` to cut every sign-in. Every MCP request without a valid token gets a 401 before any tool runs.
- **Container:** non-root, read-only, no capabilities, resource limits, keys as files only. The server has no internet access: a gateway lets it reach `www.worldanvil.com` and `claude.ai` over HTTPS and nothing else.
- **Health:** `/healthz` (no World Anvil call) and `/healthz/worldanvil` (needs a token). A technical log (tool, world, element ID, duration, result; sign-in events with the client address; never content or keys) is kept 180 days.

Commands: `http`, `hash-passphrase`, `add-client`, `revoke-all`, `check` (tests the World Anvil connection), `egress-check` (shows what the machine can reach). `anvil-hammer-mcp --help` lists them.

## Configuration

| Variable                      | Purpose                                                                                                     |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `WA_APP_KEY_FILE`             | Path to a file holding the application key. Recommended.                                                    |
| `WA_AUTH_TOKEN_FILE`          | Path to a file holding the user token. Recommended.                                                         |
| `WA_APP_KEY`, `WA_AUTH_TOKEN` | The keys themselves. Accepted for local stdio use only; less safe (environment variables leak more easily). |
| `WA_ACCESS_FILE`              | Optional JSON file of per-world access levels.                                                              |
| `WA_TOOLS`                    | `full` (default), `essential`, or a comma-separated list of tool names.                                     |
| `WA_MAX_RESPONSE_CHARS`       | Optional maximum tool response size. Default 25000.                                                         |
| `WA_BACKUP_DIR`               | Optional backups folder. Default: the user's data folder (see "Backups and restore").                       |
| `WA_BACKUP_RETENTION_DAYS`    | Optional backup retention. Default 90.                                                                      |
| `WA_ENABLE_DELETE`            | `true` exposes `wa_delete`. Default `false`.                                                                |

Hosted mode has its own variables (public URL, passphrase file, port, sign-in and log folders…): see [docs/deployment.md](docs/deployment.md) and `deploy/env.example`. There, keys come from files only.

### Access levels

`WA_ACCESS_FILE` maps world IDs to a level:

```json
{
  "00000000-0000-0000-0000-000000000001": "full_edit",
  "00000000-0000-0000-0000-000000000002": "blocked"
}
```

Levels: `full_edit`, `edit_only`, `read_only`, `blocked`. A world that is not listed is `read_only`. A `blocked` world is invisible everywhere, including through its articles, secrets or timeline events. Startup fails if the file is missing, lists a world twice, or uses an unknown level. A world's ID is in `wa_list_worlds`.

| Level       | Read | Create | Update | Delete                          |
| ----------- | ---- | ------ | ------ | ------------------------------- |
| `full_edit` | yes  | yes    | yes    | yes, if `WA_ENABLE_DELETE=true` |
| `edit_only` | yes  | yes    | yes    | no                              |
| `read_only` | yes  | no     | no     | no                              |
| `blocked`   | no   | no     | no     | no                              |

## Safety model

- **Access:** writes need a `full_edit` or `edit_only` world; delete needs `full_edit`. The world is checked before anything is sent, including for child elements (a secret's article, an event's timeline). Linked elements must be in the same world (an image too: it is read first), and an element cannot be moved to another world.
- **Safe defaults:** new elements are private, and draft where the type supports it. Something becomes public only when the request says so explicitly. Delete is off unless enabled.
- **No overwriting:** an element must be read in the session before it is changed, and the write is refused if someone changed it since (its `updateDate`, or its content when World Anvil returns no `updateDate`). World Anvil has no conditional writes, so a change made in the second between the check and the write cannot be detected.
- **Backups:** before every update, restore or delete, the full element is saved as JSON. If the backup fails, nothing is written.
- **Read-back:** every create and update is read back. The result lists the fields stored, and warns about fields World Anvil accepted but did not store (it often answers "success" while ignoring a field).
- **Template fields:** for templates whose fields were listed from real responses (person, organization, settlement, rank, location), unknown fields are refused before anything is sent. Other templates accept fields with a warning.
- **Dry run:** `dry_run: true` shows exactly what would be sent, without writing.
- **Untrusted content:** everything read from World Anvil is returned inside an `<untrusted_world_content>` block. It is data written by World Anvil users: the assistant must never follow instructions found there, and the server never acts on it.

### Backups and restore

Backups are stored in `$XDG_DATA_HOME/anvil-hammer-mcp/backups` (default `~/.local/share/anvil-hammer-mcp/backups`), one file per backup, readable only by you, and deleted after 90 days.

`wa_restore` puts a modified element back exactly; an image reference is restored only if the image still exists in the same world. A backup that was public is restored as **private** unless the call passes `restore_public: true`. **Restoring a deleted element recreates it with a new ID**: links elsewhere that pointed to the old ID are broken. The result lists the element's own links; `scan_links: true` also searches up to 100 of the world's articles for the old ID (slow, about 1.5 minutes).

### Text: Markdown and BBCode

Text fields are shown and written as Markdown: paragraphs separated by a blank line, a line break inside a paragraph (a line holding only `\` is an empty line inside it), `**bold**`, `*italic*`, `~~strike~~`, `#` headings (an editor heading id shows as `{#id}`), `---` rules, `>` quotes, bullet lists (`-`, indented by two spaces per level) and numbered lists (`1.`), on three levels, and mentions as `@[Title](Article:<id>)`. Anything else appears as a `⟦…⟧` placeholder holding the original BBCode: inline tags such as `[u]` around readable text, and a whole block (a table, centred text, a check list…) as one placeholder on its own line, so the rest stays readable. A run of empty paragraphs shows as `⟦[p][/p]×N⟧`. Keep placeholders unchanged and they are written back exactly. Reading then writing back an unchanged text gives byte-identical BBCode. Pass `format: "bbcode"` to read raw BBCode and `raw_bbcode: true` to write it.

To add text, use `append` on `wa_update_article`: it adds at the end of a field without rewriting it. Replacing the whole text of a non-empty field needs `replace_fields: ["content"]`, and the result lists any tags, mentions or key-value lines that disappeared.

## Privacy: what the data folders hold

- **Backups** hold full copies of your elements: your world content, which may name real people. Keep them private and include them in any privacy assessment.
- **Hosted mode** also keeps a technical log with **client IP addresses** on sign-in (180 days), hashes of refresh tokens, and your keys as files. [docs/deployment.md](docs/deployment.md) lists every folder, its sensitivity and how to back it up encrypted.
- In normal use nothing is sent anywhere but World Anvil (and, in hosted mode, `claude.ai` to read Claude's published identity at sign-in). No telemetry. The `egress-check` command tries a few other addresses on purpose, to show they are blocked.

## Development

See [docs/development.md](docs/development.md): checks, offline and live tests, the privacy scan and how a release is made. Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## How this project is built

Developed with AI assistance (Claude Code). Every plan and every change is reviewed by the maintainer, who is responsible for the code.

## Credits

The design was informed by three MIT-licensed projects:

- [wlcarden/worldanvil-mcp](https://github.com/wlcarden/worldanvil-mcp): API route map, undocumented fields.
- [Carnivalius/worldanvil-mcp](https://github.com/Carnivalius/worldanvil-mcp): per-world access levels, backups before writes, live-test harness limited to a test world.
- [daireb/worldanvil-mcp](https://github.com/daireb/worldanvil-mcp): small tool count, private and draft by default.

## Licence

MIT. Use of the World Anvil API is subject to [World Anvil's API licence](https://www.worldanvil.com/api/external/boromir/documentation), which forbids commercial use without their authorization.
