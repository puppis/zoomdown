---
title: Command line manual
description: Install the zoomdown command, preview and export decks, jump to a source line or update older files. Look up options and package scripts.
---

Use the search box to find a command or option. For a walkthrough, see [Install ZoomDown and open a
deck](getting-started.html) and [Exporting: PDF, web pages and videos](exporting.html). The
[desktop app](desktop.html) uses the same preview and accepts the same options.

```bash
zoomdown open <deck> [--editor NAME] [--browser]
zoomdown serve <deck> [--port N] [--host] [--no-open] [--editor NAME] [--scene Name] [--watch PATH]...
zoomdown build <deck> -o <folder> [--one-file] [--show-outline] [--without-notes] [--scene Name]
zoomdown jump <file> <line>
zoomdown mcp [--chrome PATH] [--root FOLDER]... [--config]
zoomdown migrate <file>... [--from VERSION] [--no-check]
```

## Installing the command

To run ZoomDown from source, install Git, npm and Node.js. The current LTS release of Node.js is
the easiest choice. Use 22.12 or later, or 20.19 or later in the 20.x series. Node 21 and versions
older than 20.19 fail during the build with `crypto.hash is not a function`.

To show a deck, use a browser with WebGL 2. You can write, present and export decks without Python
or LaTeX. Install [ffmpeg](https://ffmpeg.org) for MP4 video. Otherwise the browser produces WebM.

Run these checks before and after installation.

```bash
git --version          # any version
node --version         # v22.12 or later, or v20.19 or a later v20
npm --version          # comes with Node.js
```

```bash
git clone https://github.com/puppis/zoomdown.git ZoomDown
cd ZoomDown
npm run setup:command   # the dependencies, this documentation into docs/html/, the zoomdown command
```

```bash
zoomdown --help        # lists the commands: the command is found
```

`npm run setup:command` runs `npm install` and then `npm link`. The link gives you a `zoomdown`
command that runs your local copy, so `git pull` also updates the command. Remove the link with
`npm run setup:command -- --remove`. The full `npm run setup` also configures editors and AI
assistants and installs the desktop app. It asks before each change, including the link. Without a link, you can run `node bin/zoomdown.mjs` from the ZoomDown folder.

If npm can’t write to its global folder, the command explains what to do. This can happen on Linux
when you install Node.js through the system package manager.

If `zoomdown --help` returns `command not found`, run `npm prefix -g`. On macOS and Linux, add the
`bin` subfolder of the path it prints to your shell’s `PATH`. On Windows, add the printed path
itself. If an editor started from the Dock or a menu still can’t find the command, [give it the
full path](editors.html#when-something-does-not-work).

## What a deck can be

Both `serve` and `build` accept the following inputs as `<deck>`, subject to the export
restrictions below.

- A `.zd` file with settings at the top. Older decks saved as `.md` also work.
- A PDF. Each page becomes a slide.
- A [Slajdomat presentation](existing-slides.html). Give its folder, `index.html` or
  `manifest.json`. ZoomDown rejects other `.json` files and asks you to move the settings into the
  deck. Its player skips Slajdomat’s `animate` events, comments, search, stopwatch and recordings.
  You can print to PDF but can’t export a Slajdomat presentation as a web page.
- A JavaScript or TypeScript module that exports a deck. Use `--scene Name` to select a named
  export in place of the default. See [Slides written in TypeScript](code-slides.html).

Both commands read the deck settings and any files they extend. If you have an old `deck.json` next
to the deck, move its settings to the top of the deck and rename `imports` to `classes`. ZoomDown
no longer reads `deck.json`.

## zoomdown open: the deck in the desktop app

```bash
zoomdown open talk/slides.zd --editor code
```

Show the deck in the [desktop app](desktop.html). The command starts the app if needed; an app
that is already open shows the deck in its window. It waits until the app shows the deck and then
returns. The [editor setups](editors.html) run this command for their preview shortcut, with
`--editor` naming the editor, so that E opens source lines there.

The command looks for the app where the installers and `npm run setup` put it:
`/Applications/ZoomDown.app` or `~/Applications/ZoomDown.app` on macOS, the installer's folder
(`%LOCALAPPDATA%\Programs\ZoomDown`, then `%ProgramFiles%\ZoomDown`) on Windows, and
`/opt/ZoomDown` or `~/Applications/ZoomDown.AppImage` on Linux. The `zoomdown` command that the
app's setup installs always uses its own app.

Without the app, `zoomdown open` does what `zoomdown serve` does and takes its options. Add
`--browser` to use the browser even when the app is installed.

## zoomdown serve: the preview

```bash
zoomdown serve talk/slides.zd
```

The command opens the deck in your browser at `http://127.0.0.1:8000/`. If port 8000 is busy, it
prints the next available port in the terminal. Save the deck or a file it uses to reload the
preview at the same slide and step. Press Ctrl+C to stop the server. It also stops when the program
that launched it closes, for example when you close an editor’s build panel.

| Option | Effect |
| --- | --- |
| `--port N` | serve on this port instead of 8000; a tablet that trusts the deck finds it again only on the same port |
| `--host` | also listen on the network, so that a [tablet](manual-player.html#a-tablet-as-a-drawing-pad) can pair with the player |
| `--no-open` | do not open a browser |
| `--editor NAME` | the editor that the player's E key and ⇧⌘ + click open source lines in: `emacs`, `sublime`, `code`, `vim`, `jetbrains`, … or a command with `{file}` and `{line}`; `ZOOMDOWN_EDITOR` is the default ([Write decks in your editor](editors.html)) |
| `--scene Name` | for a deck written in code, a named export instead of the default one |
| `--watch PATH` | also reload when this file or folder changes; may be given several times |

With `--host`, the server accepts requests addressed to the computer’s own host name, its IP
addresses or any `.local` name. It rejects other names to guard against DNS rebinding.

Other devices on the network can view the deck and play recordings. Only the local preview can save
recordings or the whiteboard to the deck folder, delete or render a talk, export to disk or open a
source line in your editor. The server rejects those requests from other devices and from other
websites open on this computer. On other devices, the player saves recordings and exports as
downloads, just as it does in an exported deck.

### What reloads the preview

The preview serves the deck folder, the folders named in its settings and the folders of any
settings files it extends. It watches the deck, the full chain of settings files and anything the
deck loads or looks for, including imports, components, themes, images, directives and fonts. It
also watches every file in library folders such as `artworks/`, `fonts/` and `directives/`, plus
any `--watch` paths.

The preview updates this list on every reload. Saving an unrelated README or another deck next to a
shared settings file won’t trigger a reload.

Save your changes to see them. The preview detects saves even if the editor replaces a file or
moves the old version to a backup.

By default, the preview ignores `build` and `dist` directories under any served folder, along with
`node_modules`, `.git`, `recordings/` and the saved whiteboard. It pauses reloads while the player
writes an export. The deck and its inherited settings files still trigger reloads wherever you
store them. If a settings file is incomplete when you save it, the preview keeps watching the
previous set of files so the next save can fix the problem.

If the deck contains an error, the preview shows the message and the source line.

## zoomdown build: exporting a deck

```bash
zoomdown build talk/slides.zd -o out/talk              # a folder
zoomdown build talk/slides.zd -o out/talk --one-file   # one HTML file
```

Export the last saved version of your deck as a single file or a folder. Both use the same player
as the preview, including its outline, shortcuts, settings, pen, laser, backward navigation and
links to specific steps or slides (`#step=` and `#slide=`). The player prepares the deck when you
open it. Export again after changing the deck. Personal settings such as keyboard shortcuts stay in
each viewer’s browser.

| Option | Effect |
| --- | --- |
| `-o <folder>` | the output folder (required); it is created if needed, and nothing in it is deleted (see below) |
| `--one-file` | write one self-contained `offline.html` instead of a folder |
| `--show-outline` | open the slide outline when the deck starts |
| `--without-notes` | leave the presenter's `::: notes` out, for a deck handed to the audience |
| `--without-talks` | leave the recorded talks out of a folder; a single file never holds them |
| `--with-source` | keep the deck's markup in the export as written, comments included, for others to study |
| `--all-files` | carry every file of the deck's folder, not only those the deck names |
| `--scene Name` | for a deck written in code, a named export instead of the default one |

Exports always omit the frames and dots that `debug` adds.

**Source files.** ZoomDown parses the deck before exporting it. If it finds an error, it stops and
reports the file and line. By default, the export contains the parsed deck and omits the original
markup, comments, imports, components and themes. Use `--with-source` to include the original
markup and let the player parse it when the page opens.

**Included files.** ZoomDown copies the images, videos, pages, data files and documents you
reference by path. It also copies artwork, fonts, language profiles and code themes you reference
by name. It follows references in pages, style sheets and drawings, and includes the contents of
folders that appear in paths in your code.

The command lists files it leaves out, such as a README, draft or unrelated PDF. If your code
generates file names at runtime, use `--all-files` to include files the build can’t detect. Markup
still requires `--with-source`.

**What `-o` overwrites.** ZoomDown replaces files with matching names and leaves all others in
place. A single-file export writes only `offline.html`. A folder export writes `index.html`, the
player in `assets/` and the deck files in `deck/`. Player file names can change with each release,
and old deck files may remain even after you remove them from the presentation. To avoid publishing
obsolete files, export to an empty folder.

### One self-contained file

With `--one-file`, ZoomDown creates `offline.html`. It includes the player, bundled fonts, deck and
referenced files such as images, animations, videos and embedded pages. Files loaded dynamically by
code may need separate handling. Double-click the file to open it from disk, share it as an email
attachment or put it on a web server. The tour in this guide uses this format.

- **Size.** The player alone takes about 15 MB. Most of that is the formula renderer, stored as
  text and started only when needed. Your files add to the total. For long videos, use a folder
  export.
- **Decks written in code.** The export includes your code. Put any images it loads at runtime next
  to the exported file or reference them with Markdown image syntax.
- **Recorded talks.** Single-file exports omit recordings because the audio and video would make
  the page too large.

### A folder for a web server

Without `--one-file`, ZoomDown writes `index.html`, `assets/` and `deck/`. The player loads modules
and parts of the parsed deck from `assets/` as needed. The `deck/` folder contains the referenced
files in their original form.

Copy the whole folder and serve it over HTTP so the browser can load JavaScript modules. Both
`zoomdown serve out/talk` and the desktop app recognize the export and open it directly. You can
also use any static web server, for example the following command.

```bash
cd out/talk && python3 -m http.server 8000
```

ZoomDown follows symbolic links to files and folders, so you can share a folder such as `animations
-> ../../animations` across decks. The export contains the actual files. It normally omits the
deck’s scripts and the `dist` and `build` folders. Embedded pages keep files they load through
relative paths, including paths in scripts such as `'../dist/library.js'`. For a PDF deck, the PDF
goes into `deck/` next to `index.html`.

A folder export also copies `recordings/`. ZoomDown unpacks each talk into media files and a
timeline that any web server can serve. Viewers can play the recordings with the Talk button.

### Exporting from a script

To put the player in your own page, use the same entry points.

```ts
import { runDeck, loadMarkupDeck } from 'zoomdown';

runDeck(await loadMarkupDeck({ url: '/decks/lecture/slides.zd', title: 'Lecture 1', showOutline: true }));
```

Bundle it with Vite or any bundler that handles JavaScript modules and assets. For a deck that is
one part of a larger page, see [A deck inside a web page or a notebook](embedding.html).

## zoomdown jump: showing the step of a source line

```bash
zoomdown jump talk/slides.zd 42
```

Show the step for line 42 of the last saved file in the running preview. You can also write
`slides.zd:42`. The [editor setups](editors.html) give this command a keyboard shortcut.

ZoomDown goes to the step where everything up to the chosen line has appeared. A line of ordinary
text takes you to its slide. An element with `step=3` takes you to that step. A line after
`[[include: …]]` takes you to the return from that child. A line in an imported file takes you to
the slide that uses it. Save first, since unsaved edits can shift the line numbers.

Each preview registers its address and the folders it serves. The command finds the preview for
your file’s folder automatically. If none matches, it tries all running previews because another
deck may import the file. A jump sent during a reload takes effect when the page is ready.

If the preview doesn’t move, check the following in order.

1. **Open a preview.** Start `zoomdown serve` or the desktop app and open the deck.
2. **Save the file.** The preview uses the last saved line numbers.
3. **Check the folder.** Run the jump in a terminal to see whether it found a preview. “No preview
   is running” can mean that no preview serves this folder or that the preview uses an older
   version of ZoomDown.
4. **Check the version.** Restart the preview after an update. If you see “unknown command”, your
   editor is running an outdated copy of `zoomdown`.

Editors can also send HTTP requests to the preview address. To jump to a line, send `POST
/__zoomdown/sync/jump` with the JSON body `{"file": "/absolute/path.zd", "line": 42}` or send a GET
request with `?file=…&line=…`. Use `GET /__zoomdown/sync` to find out which editor launched the
preview.

### Opening a source line from the player

Press **E** in the player to open the source line for the current step. Use **⇧⌘ + click** (Shift +
Ctrl + click on Windows and Linux) to open the line for a text block, formula, image, shape or
listing, even inside a child tile. Click an empty part of the tile with the same keys to open its
`[[include: …]]` line. You can change this gesture in [Settings](manual-player.html#settings).

Without `--editor`, `zoomdown serve` finds your editor as the desktop app does (see below): each
time you press E, the editor you have open, else the first one found, those with ZoomDown's
shortcuts first. It prints the editors it found when it starts. To choose one yourself, use
`zoomdown serve … --editor NAME`, where `NAME` is
`emacs`, `sublime`, `code` (also `codium`, `cursor`), `vim`, `gvim`, `mvim`, `textmate`, `zed`,
`jetbrains` (the first IDE launcher on the `PATH`) or one of `idea`, `webstorm`, `pycharm`,
`phpstorm`, `goland`, `clion`, `rubymine`, `rider`, `rustrover`, or any command with `{file}` and
`{line}` in it, such as `--editor "gedit +{line} {file}"`. The environment variable
`ZOOMDOWN_EDITOR` is the default. The editor setups pass the right value when they start the
preview, and the server prints what it will run. With no editor named or found, the player says so
in its header when you press E.

When you start the desktop app from the Dock, Finder or a menu, it looks for editors in their
installation folders and on your login shell’s `PATH`. It recognizes Sublime Text, VS Code, VS Code
Insiders, VSCodium, Cursor, Emacs (with a running server for `emacsclient`), MacVim, gvim, JetBrains
IDEs, Zed and TextMate. `zoomdown serve` recognizes the same editors, on the `PATH` of the terminal
it runs in.

Each time you press E, the app looks for an open editor and gives priority to those with ZoomDown
shortcuts. Use **File ▸ Open Source Lines In** to see the list and save a specific choice or select
None. The `--editor` option and `ZOOMDOWN_EDITOR` override this choice and automatic detection.

## zoomdown mcp: tools for AI assistants

`zoomdown mcp` gives an AI assistant tools to open a deck, check it and see pictures of its stops
while it edits the source. The assistant starts the command itself, through the Model Context
Protocol; you add it to the assistant once. This command prints the lines for Claude Code, Codex,
the ChatGPT app and the Claude app:

```bash
zoomdown mcp --config
```

The tools, their arguments and their options are in the [Assistant tools manual](manual-ai.html).

## zoomdown migrate: updating a deck written for an earlier release

When a deck uses outdated syntax, ZoomDown reports the error and suggests the [current
spelling](manual-markup.html#former-spellings). Use the following command to update the files.

```bash
zoomdown migrate talk/slides.zd talk/parts/*.zd ../course.yaml --from 0.8.22
```

Before you run the command, take these precautions.

- **Back up the files.** The command edits them in place. Try it on a copy of the deck folder or
  commit the files to Git first so you can review or undo the changes.
- **Run the migration only once.** ZoomDown can’t tell whether you’ve already migrated a deck.
  Running `--from` a second time would convert the coordinates again.

List the deck, all files it imports with `[[import: …]]`, the components it uses from `components/`
and every settings file it extends with `extends:`. If several decks share a file, migrate them
together in one command and list the shared file only once.

By default, ZoomDown parses each deck before and after migration. It writes the files only if every
comparison gives the same document. Use `--no-check` to skip the comparisons.

Use `--from` to specify the version you wrote the deck for. This also converts syntax whose meaning
has changed. Since 0.9.0, coordinates start at the slide’s top-left corner, `y` increases downward,
and graphs and timelines use their own coordinate systems for points.

## Editor setups copied from an earlier version

Through version 0.8.12, the [editor setups](editors.html) saved decks automatically. If you copied
one of those setups, update it as follows.

- **Sublime Text**: copy the whole `editing/sublime/ZoomDown/` folder over `Packages/ZoomDown`, its
  `Preferences.sublime-settings` included, which turns the earlier `save_on_focus_lost` off.
- **VS Code**: take `files.autoSave` and `files.autoSaveDelay` out of the settings, and add
  `"task.saveBeforeRun": "never"`.
- **Vim and Neovim**: copy the three folders of `editing/vim/` again; a `g:zoomdown_autosave` in
  your own configuration has no effect any more.
- **Emacs**: a load path that names the checkout has the new file already, after a restart; take
  `zoomdown-autosave` and `zoomdown-autosave-delay` out of your own configuration.

## The desktop app's options and updates

The [desktop app](desktop.html) accepts `zoomdown serve` options after the deck name. It listens on
the network by default so tablets can pair. Use `--local` to restrict access to this computer. The
app prefers port 8765 so trusted tablets can reconnect at the same address. If that port is busy,
it uses the next available port. Use `--port` to require a specific port.

If macOS asks about incoming connections, choose Allow to use a tablet. The Help menu shows the
server address. The app also accepts `zoomdown jump` like any other preview.

Started while it is already open, the app hands the deck and `--editor` to the open app and quits.
`zoomdown open` starts it this way. An editor named with `--editor` answers the E key until you
pick another under File ▸ Open Source Lines In.

The app checks GitHub for updates when you open a deck and every hour after that. It downloads
updates in the background (about 200 MB) and checks each download against the digest GitHub
publishes.

The app offers updates only while a deck is open. It waits until you close other dialogs, leave
full screen or finish recording. Choose Later to see the offer again at the next launch, or select
Check for Updates at any time. Installation depends on your platform and how you installed the app.

- **macOS.** The app replaces itself in Applications or any other folder where you can write. If
  you run it from a disk image or directly from Downloads, it opens a new disk image in Downloads.
  Drag ZoomDown to Applications. After an update, macOS may ask again for access to the camera,
  microphone and Screen Recording.
- **Windows.** The installed app runs the installer silently and restarts. You may see no window
  for about a minute. If you use the portable `.exe`, you’ll find the new copy in Downloads because
  the running program can’t replace itself.
- **Linux.** The app replaces an AppImage if you can write to its folder. For a `.deb`
  installation, the app saves the package in Downloads and opens your system’s installer, which
  asks for your password.

## The development page

Run `npm run dev` from the ZoomDown folder to open the tour at `http://localhost:5173/`. Choose
another deck with `?deck=`, for example `/?deck=path/to/slides.zd`. You can specify a `.zd` or
`.md` file, a PDF or a module path, including `/@fs/absolute/path`. Use `&scene=` for a named
export.

Changes under `examples/` reload the page. You can also use `zoomdown jump` and inverse search. Set
`ZOOMDOWN_EDITOR` before running `npm run dev`. Use `npm run dev -- --host` to connect a tablet.

## Package scripts

| Script | Does |
| --- | --- |
| `npm run dev` | the development page |
| `npm run serve -- <deck>` | the preview, as `zoomdown serve` |
| `npm run setup:app` | build the desktop app from this copy and install it, as the last step of `npm run setup` does |
| `npm run build:app` | the desktop app's installers for this computer, in `release/` |
| `npm test`, `npm run typecheck` | the unit tests, the TypeScript check |
| `npm run docs` | rebuild this documentation into `docs/html/` |

## Building the desktop app

The desktop app is in `desktop/`. Use electron-builder to package it.

```bash
npm install
npm run desktop                 # run the app from the checkout (pass a deck after --)
npm run desktop:dir             # an unpacked build in release/, for a quick check
npm run desktop:build           # the installers for this system, in release/
```

Each operating system builds its own installers. Run `npm run desktop:build` on macOS for Mac
installers, on Linux for the AppImage and `.deb`, or on Windows for the installer and portable
program.

Pushing a version tag such as `v1.2.3` starts the **Desktop app** workflow. It builds on all three
systems and attaches the installers to the GitHub release for that tag. A manual run saves the
installers as workflow artifacts.

When you run the app from a checkout with `npm run desktop`, it skips update checks. Packaged
versions verify each update against the digest published by GitHub.

The app looks for ffmpeg on the `PATH`, in Homebrew’s folders, in `/usr/local/bin` and at the path
specified by `ZOOMDOWN_FFMPEG`.

