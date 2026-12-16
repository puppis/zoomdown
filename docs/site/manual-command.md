---
title: Command line manual
description: Show a deck in the app from a terminal, jump to a source line, check and export decks, or update older files. Look up options and package scripts.
---

Use the search box to find a command or option. For a walkthrough, see [Install ZoomDown and open a
deck](getting-started.html) and [Exporting: PDF, web pages and videos](exporting.html). The
`zoomdown` command comes with the [desktop app](desktop.html): it shows decks in the app, and runs
the checks and exports of the app without a window.

```bash
zoomdown open <deck> [--editor NAME] [--scene Name] [--watch PATH]... [--port N] [--local]
zoomdown jump <file> <line>
zoomdown check <deck> [--shots DIR] [--sheets DIR] [--slides ID,ID] [--geometry FILE] [--chrome PATH]
zoomdown build <deck> -o <folder> [--one-file] [--show-outline] [--without-notes] [--scene Name]
zoomdown mcp [--chrome PATH] [--root FOLDER]... [--config]
zoomdown migrate <file>... [--from VERSION] [--no-check]
```

## Installing the command

The app’s [setup dialog](desktop.html#set-up-the-command-editors-and-ai-assistants) installs the
command. It runs inside the app, so it needs no Node.js.

- **macOS** links `/usr/local/bin/zoomdown` to the app in Applications. Move the app there first:
  an app run from its disk image can’t give a lasting command.
- **Linux** links `~/.local/bin/zoomdown` to the installed package, or writes a small script there
  for the AppImage. The package also puts the app's program on the `PATH` as `zoomdown`, and it
  acts as the command too when a command comes first, as in `zoomdown open slides.zd`.
- **Windows** puts a folder of the installed app on your `PATH`. The portable program can’t.

In a [full copy of ZoomDown](getting-started.html#build-zoomdown-from-source), `npm run setup`
builds and installs the app and then links its command in the same place (`npm run setup -- --only
app` does only that). `npm run setup -- --only app --remove` takes out both. Without the app, run `node bin/zoomdown.mjs` from the `ZoomDown` folder
in place of `zoomdown`: every command works this way except `open`, which needs the app.

Check the command in a new terminal.

```bash
zoomdown --help        # lists the commands: the command is found
```

If `zoomdown --help` returns `command not found`, open the setup dialog again and select **The
zoomdown command**. On Linux, log out and back in after the first setup, so that `~/.local/bin` is
on your `PATH`. If an editor started from the Dock or a menu still can’t find the command, [give
it the full path](editors.html#when-something-does-not-work).

To show a deck, the app uses WebGL 2. You can write, present and export decks without Python or
LaTeX. Install [ffmpeg](https://ffmpeg.org) for MP4 video. Otherwise the app produces WebM.

## What a deck can be

The commands `open`, `check` and `build` accept the following inputs as `<deck>`, subject to the
export restrictions below.

- A `.zd` file with settings at the top. Older decks saved as `.md` also work.
- A PDF. Each page becomes a slide.
- A [Slajdomat presentation](existing-slides.html). Give its folder, `index.html` or
  `manifest.json`. ZoomDown rejects other `.json` files and asks you to move the settings into the
  deck. Its player skips Slajdomat’s `animate` events, comments, search, stopwatch and recordings.
  You can print to PDF but can’t export a Slajdomat presentation as a web page.
- A JavaScript or TypeScript module that exports a deck. Use `--scene Name` to select a named
  export in place of the default. See [Slides written in TypeScript](code-slides.html).

The commands read the deck settings and any files they extend. If you have an old `deck.json` next
to the deck, move its settings to the top of the deck and rename `imports` to `classes`. ZoomDown
no longer reads `deck.json`.

## zoomdown open: the deck in the app

```bash
zoomdown open talk/slides.zd --editor code
```

Show the deck in the [desktop app](desktop.html), in a window of its own, and print its address.
If the app is open, the command hands it the deck and no second copy of the app starts; if the
deck is open already, its window comes to the front. If the app is not open, the command starts
it. The command waits until the app shows the deck, so that a problem is reported where you ran
it. `zoomdown serve`, the name of this command in earlier releases, does the same.

The [editor setups](editors.html) run this command for their preview shortcut, with `--editor`
naming the editor, so that E opens source lines there.

| Option | Effect |
| --- | --- |
| `--editor NAME` | the editor that the player's E key and ⇧⌘ + click open source lines in: `emacs`, `sublime`, `code`, `vim`, `jetbrains`, … or a command with `{file}` and `{line}`; `ZOOMDOWN_EDITOR` is the default ([Write decks in your editor](editors.html)) |
| `--scene Name` | for a deck written in code, a named export instead of the default one |
| `--watch PATH` | also reload when this file or folder changes; may be given several times |
| `--port N` | serve the deck on this port; a tablet that trusts the deck finds it again only on the same port |
| `--local` | keep the deck to this computer: tablets and other devices can't reach it |

The app serves the first deck at port 8765 and each other deck at the next free port. A deck asked
for again with another port, other paths to watch or `--local` is served again with them, in the
same window.

The command prints the deck’s address, and its addresses on your network. Open the first one in
another browser to present the deck there as well; it reloads on each save, as the app does. The
Help menu of the app copies the same addresses.

By default the app accepts requests addressed to the computer’s own host name, its IP addresses or
any `.local` name, so that a [tablet](manual-player.html#a-tablet-as-a-drawing-pad) can pair with
the player. It rejects other names to guard against DNS rebinding.

Other devices on the network can view the deck and play recordings. Only this computer can save
recordings or the whiteboard to the deck folder, delete or render a talk, export to disk or open a
source line in your editor. The app rejects those requests from other devices and from other
websites open on this computer. On other devices, the player saves recordings and exports as
downloads, just as it does in an exported deck.

When the app is not open, the command looks for it where the installers and `npm run setup` put it:
`/Applications/ZoomDown.app` or `~/Applications/ZoomDown.app` on macOS, the installer's folder
(`%LOCALAPPDATA%\Programs\ZoomDown`, then `%ProgramFiles%\ZoomDown`) on Windows, and
`/opt/ZoomDown` or `~/Applications/ZoomDown.AppImage` on Linux. The `zoomdown` command that the
app's setup installs always uses its own app.

### What reloads a deck

The app serves the deck folder, the folders named in its settings and the folders of any
settings files it extends. It watches the deck, the full chain of settings files and anything the
deck loads or looks for, including imports, components, themes, images, directives and fonts. It
also watches every file in library folders such as `artworks/`, `fonts/` and `directives/`, plus
any `--watch` paths.

The app updates this list on every reload. Saving an unrelated README or another deck next to a
shared settings file won’t trigger a reload.

Save your changes to see them. The app detects saves even if the editor replaces a file or moves
the old version to a backup.

By default, the app ignores `build` and `dist` directories under any served folder, along with
`node_modules`, `.git`, `recordings/` and the saved whiteboard. It pauses reloads while the player
writes an export. The deck and its inherited settings files still trigger reloads wherever you
store them. If a settings file is incomplete when you save it, the app keeps watching the
previous set of files so the next save can fix the problem.

If the deck contains an error, the app shows the message and the source line.

## zoomdown build: exporting a deck

```bash
zoomdown build talk/slides.zd -o out/talk              # a folder
zoomdown build talk/slides.zd -o out/talk --one-file   # one HTML file
```

Export the last saved version of your deck as a single file or a folder. Both use the same player
as the app, including its outline, shortcuts, settings, pen, laser, backward navigation and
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

Copy the whole folder and serve it over HTTP so the browser can load JavaScript modules. The app
recognizes the export and shows it as it is: open the folder with `zoomdown open out/talk` or File ▸
Open Deck. You can also use any static web server, for example the following command.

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

Show, in the app, the step for line 42 of the last saved file. You can also write `slides.zd:42`.
The [editor setups](editors.html) give this command a keyboard shortcut. The app stays as it is
otherwise: no window opens and no second copy of the app starts, so an editor or an AI assistant
can send jumps as often as it likes.

ZoomDown goes to the step where everything up to the chosen line has appeared. A line of ordinary
text takes you to its slide. An element with `step=3` takes you to that step. A line after
`[[include: …]]` takes you to the return from that child. A line in an imported file takes you to
the slide that uses it. Save first, since unsaved edits can shift the line numbers.

Each deck the app shows registers its address, the file it shows and the folders it serves. The
jump goes to the window that shows your file. If none does, it goes to the windows that serve your
file’s folder, and if none matches, to every window, because another deck may import the file. A
jump sent during a reload takes effect when the page is ready.

If the app doesn’t move, check the following in order.

1. **Show the deck.** Open it with `zoomdown open`, your editor’s preview shortcut or File ▸ Open
   Deck.
2. **Save the file.** The app uses the last saved line numbers.
3. **Read what the command says.** Run the jump in a terminal. “The ZoomDown app shows no deck”
   means that no window is open, or that the app is older than the command.
4. **Check the version.** Restart the app after an update. If you see “unknown command”, your
   editor is running an outdated copy of `zoomdown`.

Editors can also send HTTP requests to a deck’s address. To jump to a line, send `POST
/__zoomdown/sync/jump` with the JSON body `{"file": "/absolute/path.zd", "line": 42}` or send a GET
request with `?file=…&line=…`. Use `GET /__zoomdown/sync` to find out which editor opens source
lines.

### Opening a source line from the player

Press **E** in the player to open the source line for the current step. Use **⇧⌘ + click** (Shift +
Ctrl + click on Windows and Linux) to open the line for a text block, formula, image, shape or
listing, even inside a child tile. Click an empty part of the tile with the same keys to open its
`[[include: …]]` line. You can change this gesture in [Settings](manual-player.html#settings).

The app looks for editors in their installation folders and on your login shell’s `PATH`, even
when you start it from the Dock, Finder or a menu. It recognizes Sublime Text, VS Code, VS Code
Insiders, VSCodium, Cursor, Emacs (with a running server for `emacsclient`), MacVim, gvim, JetBrains
IDEs, Zed and TextMate. Each time you press E, it looks for an open editor and gives priority to
those with ZoomDown shortcuts. Use **File ▸ Open Source Lines In** to see the list and save a
specific choice or select None. With no editor named or found, the player says so in its header
when you press E.

To name the editor yourself, use `zoomdown open … --editor NAME`, where `NAME` is `emacs`,
`sublime`, `code` (also `codium`, `cursor`), `vim`, `gvim`, `mvim`, `textmate`, `zed`, `jetbrains`
(the first IDE launcher on the `PATH`) or one of `idea`, `webstorm`, `pycharm`, `phpstorm`,
`goland`, `clion`, `rubymine`, `rider`, `rustrover`, or any command with `{file}` and `{line}` in
it, such as `--editor "gedit +{line} {file}"`. The environment variable `ZOOMDOWN_EDITOR` is the
default. The editor setups pass the right value when they show the deck. An editor named this way
answers the E key until you pick another under File ▸ Open Source Lines In.

## zoomdown check: checking a deck without a window

```bash
zoomdown check talk/slides.zd --shots shots/
```

Load the deck without a window and print what the checks of the [design
skill](ai-assistants.html) find: the lint of the source, when Python is installed, and the layout
check of every slide, with warnings on alignment and spacing. If the deck does not load, the
command prints the error and its line, and ends with status 1.

The app draws the deck in a hidden window while it is open. Otherwise the command uses Chrome,
Chromium or Edge without a window, and when none is installed, it starts the app.

| Option | Effect |
| --- | --- |
| `--shots DIR` | save a picture of every stop, listed in `DIR/stops.txt` with its slide, view and source line |
| `--sheets DIR` | save contact sheets: the last stop of each slide, four to a picture, listed in `DIR/sheets.txt` |
| `--slides ID,ID` | take the pictures of these slides only |
| `--geometry FILE` | write the box of every element of every slide as JSON, to compare before and after a revision |
| `--chrome PATH` | draw the deck in this browser, even while the app is open |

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

The app’s own program takes decks and the options of `zoomdown open` after them, as in
`ZoomDown slides.zd --editor code --local`. Started while the app is already open, it hands its
decks and options to the open app and quits: a double-click on a deck works this way. The
`zoomdown` command reaches the open app through a socket of your user’s instead, so it starts no
second copy.

If macOS asks about incoming connections, choose Allow to use a tablet.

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

`npm run` alone lists the scripts of a full copy, each with a line that says what it makes.

| Script | What it makes |
| --- | --- |
| `npm run setup` | sets up this computer from this copy: links your editors and AI assistants to it, then builds the app, installs it and links its `zoomdown` command; `-- --only editors`, `ai` or `app` for one part |
| `npm run build` | installers of the app for this computer, in `release/`; it installs nothing |
| `npm run app -- <deck>` | runs the app straight from this copy, without building or installing it |
| `npm run dev` | the development page |
| `npm test`, `npm run typecheck` | the unit tests, the TypeScript check |
| `npm run docs` | this documentation, in `docs/html/` |
| `npm run docs:lite` | the documentation's notebooks, editable in the browser with JupyterLite, in `docs/html/lite/` |
| `npm run player` | the player as one script that a web page loads without a bundler, in `dist/standalone/` ([A deck inside a web page](embedding.html)) |
| `npm run library` | the JavaScript library for web pages built with a bundler, in `dist/` |

## Building the desktop app

The desktop app is in `desktop/`, and the `zoomdown` command it carries in `bin/`. electron-builder
packages them.

```bash
npm install
npm run app                     # run the app from the checkout (pass a deck after --)
npm run build                   # the installers for this system and processor, in release/
npx electron-builder --dir      # the app without an installer, in release/, for a quick check
```

Each operating system builds its own installers. Run `npm run build` on macOS for a Mac disk
image, on Linux for the AppImage and `.deb`, or on Windows for the installer and portable program.

Pushing a version tag such as `v1.2.3` starts the **Desktop app** workflow. It builds on all three
systems and attaches the installers to the GitHub release for that tag. A manual run saves the
installers as workflow artifacts.

When you run the app from a checkout with `npm run app`, it skips update checks. Packaged
versions verify each update against the digest published by GitHub.

The app looks for ffmpeg on the `PATH`, in Homebrew’s folders, in `/usr/local/bin` and at the path
specified by `ZOOMDOWN_FFMPEG`.

