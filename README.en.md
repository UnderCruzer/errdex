<p align="center"><img src="https://raw.githubusercontent.com/UnderCruzer/errdex/main/app/build/icon.png" alt="errdex" width="128"></p>

# 📕 errdex — the Error Dex

[한국어](README.md) | **English**

> Why let all those errors go to waste?
> **errdex** is a CLI that collects the errors you meet in your terminal, like a Pokédex.

Wrap any command with `errdex run` and it spots errors in the output and adds them to your dex.
A new error gets a big welcome. One you have already caught just gets its counter bumped.
**90 species** are waiting for you across Python, JavaScript/Node, TypeScript, Rust, Go, Java, git, npm, Docker and more.

- Zero dependencies (just Node.js 18+)
- Your command's output and exit code are left untouched
- Records stay on your machine (`~/.errdex/dex.json`) and are never sent anywhere

> **Note:** errdex's own messages and dex descriptions are written in **Korean**. That's part of the charm; the screenshots below include translations.

<p align="center"><img src="https://raw.githubusercontent.com/UnderCruzer/errdex/main/docs/screenshots/discover.png" alt="errdex: a new error discovered" width="760"></p>

*"✨ New error discovered! #009 ZeroDivisionError — registered in the dex (25/90)"*
*"Dividing by zero, the arrogance of it. Exactly what your math teacher told you never to do."*
*On the second run it's just `📖 ZeroDivisionError ×2`.*

## Install

### Desktop app (.dmg / .exe)

Download from [**Releases**](https://github.com/UnderCruzer/errdex/releases/latest).

| OS | File |
| --- | --- |
| macOS (Apple Silicon) | `errdex-<version>-mac-arm64.dmg` |
| macOS (Intel) | `errdex-<version>-mac-x64.dmg` |
| Windows | `errdex-<version>-windows-setup.exe` |

- Browse your dex in a window, with your progress in the menu bar / tray. Closing the window keeps errdex in the menu bar so it can still notify you.
- On first launch it offers to **install the terminal command**, so `errdex run` works even without Node.js
  (macOS: `/usr/local/bin/errdex`, Windows: added to your user PATH; you can reinstall from the menu bar menu any time).
- Toggle notifications and launch-at-login from the menu bar menu.

> **Seeing a warning on first launch?** The app isn't code-signed with a paid certificate yet.
> - **macOS**: it's blocked the first time. Go to **System Settings → Privacy & Security** and click **"Open Anyway"** at the bottom,
>   or run `xattr -dr com.apple.quarantine /Applications/errdex.app`.
> - **Windows**: on the "Windows protected your PC" screen, click **More info → Run anyway**.

### Terminal command only (npm)

```bash
npm install -g errdex
```

## Screenshots

| A legendary error appears | Detail card |
| --- | --- |
| <img src="https://raw.githubusercontent.com/UnderCruzer/errdex/main/docs/screenshots/legendary.png" alt="Legendary error" width="420"> | <img src="https://raw.githubusercontent.com/UnderCruzer/errdex/main/docs/screenshots/show.png" alt="Detail card" width="420"> |
| ★5 *"Two histories from different universes met. Recorded as a legend."* | Rarity, type, description, plus when, where and how you first met it |

<details>
<summary><b>Dex list</b> (<code>errdex</code>) · <b>Stats</b> (<code>errdex stats</code>)</summary>

<p><img src="https://raw.githubusercontent.com/UnderCruzer/errdex/main/docs/screenshots/dex.png" alt="Dex list" width="640"> <img src="https://raw.githubusercontent.com/UnderCruzer/errdex/main/docs/screenshots/stats.png" alt="Stats" width="640"></p>

Errors you haven't met yet show up as silhouettes (`#002 ???`). Stats show total encounters, your top 5, recent discoveries and completion per language.
</details>

> Screenshots are generated with `node scripts/screenshots.mjs`, which runs real commands (part of the dex data is a demo sample).

## Usage

```bash
errdex run -- <command...>      # run a command and catch errors from its stderr
<command> 2>&1 | errdex scan    # catch errors from stdin (output you already have)
errdex                          # progress bar + dex list
errdex show <number|name>       # detail card (e.g. errdex show 9, errdex show KeyError)
errdex stats                    # statistics
errdex ui                       # browse your dex in the browser (live)
errdex reset                    # wipe the dex (asks first, keeps dex.json.bak)
```

### 🖥️ Web dex (`errdex ui`)

```bash
errdex ui                # opens http://localhost:7979 in your browser
errdex ui --port 8080    # choose a port (falls back to a free one if busy)
errdex ui --no-open      # just print the address
```

- Card grid: unseen errors as `???` silhouettes, legendaries with a shimmering border
- Language filter, search, sorting (number, most met, recently found, rarity) and "caught only"
- Click a card for details (first encounter, command, directory, sample message)
- Titles that grow with your collection, from "에러 새내기" (error rookie) to "에러 마스터" (error master)
- **Live**: leave it open, run `errdex run` in another terminal, and the new card pops in with a NEW badge
- Deep links: `http://localhost:7979/#no-77` opens that species' card
- Listens on 127.0.0.1 only; other websites can't read your dex

<p align="center"><img src="https://raw.githubusercontent.com/UnderCruzer/errdex/main/docs/screenshots/web.png" alt="Web dex" width="820"></p>
<p align="center"><img src="https://raw.githubusercontent.com/UnderCruzer/errdex/main/docs/screenshots/web-detail.png" alt="Web dex detail card" width="820"></p>

### 🔔 Desktop notifications

A newly caught error triggers an OS notification (macOS Notification Center, Linux `notify-send`, Windows balloon tip); legendaries get a special title.

- Only when run from a terminal, never in CI (`CI` env var)
- Disable with `export ERRDEX_NOTIFY=0`; force on with `ERRDEX_NOTIFY=1`
- On macOS, if nothing shows up, allow "Script Editor" in System Settings → Notifications

### 💡 Alias tip

```bash
alias e='errdex run'
```

Now `e npm test`, `e python3 app.py` or `e cargo build` is all it takes.

## How it works

### `errdex run`

- stdout is passed straight through; **only stderr** is piped, echoed as-is and analyzed.
- The **original exit code is returned**, so it's safe in CI and `&&` chains.
- errdex ignores `Ctrl-C` itself, so it survives to save the record while the child stops.
  That's how it catches `KeyboardInterrupt`.
- If the terminal is a TTY, the child gets `FORCE_COLOR=1` so colors are kept.
- A child killed by `SIGSEGV` is recorded as **segfault**; by `SIGKILL`, as **killed**.
- A command that can't be found is recorded as **command not found**. Typos are memories too.
- For tools that print errors to stdout (some test runners), use `<command> 2>&1 | errdex scan`.

### Detection

- ANSI color codes are stripped first; each species counts once per run.
- The same `TypeError` is told apart by context:
  1. `Traceback (most recent call last)` → Python
  2. a `    at file:line:col` stack or `node:internal` → JavaScript
  3. otherwise the command name (`python`, `pip`, `node`, `npm`, `deno`, `bun` …)
- Errors not in the dex (your own `BananaError`, `E0599`, …) are kept separately as **unrecorded species**.

| Group | Examples |
| --- | --- |
| Python | SyntaxError, IndentationError, KeyError, ModuleNotFoundError, RecursionError, KeyboardInterrupt, JSONDecodeError … |
| JS/Node | TypeError, ReferenceError, MODULE_NOT_FOUND, ERR_REQUIRE_ESM, heap out of memory, UnhandledPromiseRejection … |
| System | ENOENT, EACCES, EADDRINUSE, ECONNREFUSED, ENOSPC, EMFILE, killed … |
| TypeScript | TS2304, TS2322, TS2339, TS2532, TS7006, **TS2589 (legendary)** … |
| Rust | E0382, E0499, E0502, E0308, E0277, panic! … |
| Go | nil pointer, index out of range, **deadlock (legendary)**, concurrent map writes … |
| Java | NullPointerException, OutOfMemoryError, StackOverflowError, ConcurrentModificationException … |
| Shell / git | command not found, Permission denied, merge conflict, push rejected, **unrelated histories (legendary)** … |
| npm / pip / Docker / C / curl | ERESOLVE, EINTEGRITY, externally-managed-environment, daemon not running, segfault, (6) Could not resolve host … |

Rarity runs from ★1 (common) to ★5 (legendary). The full list lives in [`src/species.js`](src/species.js).

## Configuration

| Variable | Meaning |
| --- | --- |
| `NO_COLOR` | Disables color if set (color is also off when output isn't a TTY) |
| `ERRDEX_HOME` | Where the dex is stored (default `~/.errdex`) |
| `ERRDEX_NOTIFY` | `0` disables desktop notifications, `1` forces them on |

For each species the dex stores first/last seen time, count, the first command and directory, and a sample message.
Because the first command is saved verbatim, be careful if you put passwords or tokens on the command line.

## Development

```bash
git clone https://github.com/UnderCruzer/errdex && cd errdex
npm test                       # unit tests (node:test)
npm link                       # use your local checkout as the errdex command
node scripts/screenshots.mjs   # regenerate README screenshots (macOS + Chrome)
ERRDEX_HOME=/tmp/dex node bin/errdex.js run -- node -e "null.x"   # experiment without touching your real dex
```

Desktop app (`app/`, Electron):

```bash
cd app && npm install
npm start            # run in development
npm run dist:mac     # build a dmg (app/dist)
npm run icons        # regenerate icons (app/scripts/make-icons.mjs)
```

Pushing a `v*` tag makes GitHub Actions build the macOS and Windows installers and attach them to the Release.

To add a species, append it to the **end** of the array in `src/species.js` (so existing dex numbers don't shift), add a rule in `src/detect.js` and a sample in `test/detect.test.js`.

## License

MIT
