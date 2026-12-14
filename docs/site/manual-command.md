---
title: Command line manual
description: The zoomdown command with every option, for looking things up: installing it, serve and what the preview reloads, build and the two forms of export, jump, migrate, the development page and the package scripts.
---

This manual describes the `zoomdown` command, one command per section, for looking things up
with the search box. The guide pages [Install ZoomDown and open a deck](getting-started.html) and
[Exporting: PDF, web pages and videos](exporting.html) introduce it from the start. The desktop
app runs the same preview inside its window and accepts the same options
([The desktop app](desktop.html)).

```bash
zoomdown serve <deck> [--port N] [--host] [--no-open] [--editor NAME] [--scene Name] [--watch PATH]...
zoomdown build <deck> -o <folder> [--one-file] [--show-outline] [--without-notes] [--scene Name]
zoomdown jump <file> <line>
zoomdown migrate <file>... [--from VERSION] [--no-check]
```

## Installing the command

The command comes with the sources of ZoomDown. It needs Git, npm, and Node.js 22.12 or any
later release; 20.19 or a later 20 also works. Node 21, and any release older than 20.19, fail
inside the build with `crypto.hash is not a function`. The current LTS release of Node.js is the
simplest choice. Showing a deck needs a browser with WebGL 2. Nothing else is needed to write,
present and export decks: no Python, no LaTeX. Rendering a recorded talk as an MP4 video uses
[ffmpeg](https://ffmpeg.org) when it is installed; without it the browser makes a WebM video.

One set of checks, before and after installing:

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

`npm run setup:command` runs `npm install`, then `npm link`, which puts a `zoomdown` command on
your path that runs the checkout as it is, so `git pull` updates it;
`npm run setup:command -- --remove` removes it. (`npm run setup` does the same, and sets up the
editors and AI assistants too.) Without the link, `node bin/zoomdown.mjs` from the checkout does
the same. When npm may not write to its global folder, as with a Node.js installed by the system's
packages on Linux, the command says so and what to do. If `zoomdown --help` answers `command not found` in a terminal, npm's
global `bin` folder is not on the terminal's `PATH`: `npm prefix -g` prints the folder that holds
it (its `bin` subfolder on macOS and Linux, the folder itself on Windows), which your shell's
configuration should add to `PATH`. An editor started from the Dock or a menu may not see the
command although a terminal does: [When something does not work](editors.html#when-something-does-not-work)
says how to give it the command's full path.

## What a deck can be

The `<deck>` of `serve` and `build` is one of:

- a `.zd` file, with its settings in the block at its top (a deck saved as `.md` before the `.zd`
  extension existed works too);
- a PDF, whose pages become the slides;
- a [Slajdomat presentation](existing-slides.html), by its folder, its `index.html` or its
  `manifest.json` (another `.json` file is refused, with a message saying to move its settings
  into the deck). ZoomDown plays it with its own player; Slajdomat's `animate` events are not played,
  its comments, search, stopwatch and sound recordings are not read, and it cannot be exported
  as a web page (printing it to a PDF works);
- a JavaScript or TypeScript module that exports a deck written in code
  ([Slides written in TypeScript](code-slides.html)); `--scene Name` picks a named export instead
  of the default one.

Both commands read the deck's settings, with the files they extend. A `deck.json` beside a deck is no longer read: its settings belong in the block at the top of the deck, where `imports` is now called `classes`.

## zoomdown serve: the preview

```bash
zoomdown serve talk/slides.zd
```

Serves the deck at `http://127.0.0.1:8000/` (or the next free port, printed in the terminal),
opens it in the browser, and reloads it every time the deck or a file it loads is saved, coming
back to the slide and step you were on. Ctrl+C stops the server; it also stops by itself when the
program that started it ends, an editor's build panel say.

| Option | Effect |
| --- | --- |
| `--port N` | serve on this port instead of 8000; a tablet that trusts the deck finds it again only on the same port |
| `--host` | also listen on the network, so that a [tablet](manual-player.html#a-tablet-as-a-drawing-pad) can pair with the player |
| `--no-open` | do not open a browser |
| `--editor NAME` | the editor that the player's E key and ⇧⌘ + click open source lines in: `emacs`, `sublime`, `code`, `vim`, `jetbrains`, … or a command with `{file}` and `{line}`; `ZOOMDOWN_EDITOR` is the default ([Write decks in your editor](editors.html)) |
| `--scene Name` | for a deck written in code, a named export instead of the default one |
| `--watch PATH` | also reload when this file or folder changes; may be given several times |

With `--host` the server answers to the computer's addresses, to any `.local` name and to the
computer's own host name; a request under another name is refused, as a guard against DNS
rebinding.

Other devices on the network can then open the deck, watch it and play its recorded talks. Only
this computer can change anything through the preview: save a recorded talk or the whiteboard,
delete or render a talk, export the deck, or open a source line in the editor. The server refuses
these requests when they come from another device, and when they come from a page of another
site that is open in a browser on this computer. On another device the player records and exports
as an exported deck does, by downloads.

### What reloads the preview

The preview serves the deck's folder, the folders its settings name and those of the files it
extends. It reloads for what the deck loads, not for everything in those folders: the deck and the
whole chain of files it extends, every file its pages open or look for (imports, components,
themes, images, directives, fonts), anything in its library folders (`artworks/`, `fonts/`,
`directives/`, …), and any `--watch` path. The list is read anew at each reload. Another deck
beside a shared settings file, a README or a stray file reloads nothing.

A reload follows a save, whether the editor writes the file in place, renames a new copy over it
or moves the old one away as a backup; what is not saved is not shown. What a program writes
rather than you reloads nothing: exports (any `build` or `dist` folder below the deck's or another
served folder), `node_modules`, `.git`, `recordings/` and the saved whiteboard; nor does anything
reload while the player is writing an export. The deck itself and the files it extends reload
wherever they are kept, also below folders of those names. Settings saved half-written leave the
preview watching the files the deck extended before, so the next save of any of them reloads it.

Errors in the deck are shown on the page with the line they come from.

## zoomdown build: exporting a deck

```bash
zoomdown build talk/slides.zd -o out/talk              # a folder
zoomdown build talk/slides.zd -o out/talk --one-file   # one HTML file
```

Exports the deck as last saved, in one of two forms. Both play the deck with the same player as the
preview, with the outline, the keys, the settings, the pen, the laser, going back and links to a
step (`#step=`, `#slide=`). Neither records anything in advance: like the preview, the exported
player prepares the deck when it opens, so a changed deck needs a new export, while settings such
as key bindings stay with the viewer's browser.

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

The frames and dots of slides marked `debug` stay out of every export.

**The deck travels parsed.** A build parses the deck, so a deck with an error is not exported:
the command reports the error with its file and line. The page then gets the parsed deck, not
the markup: neither the text of the deck nor its comments, nor the files it imports, its
components or its themes. With `--with-source` the markup travels as it is written, and the page
parses it when it opens.

**Only the files the deck names.** A picture, a video, a page, a data file or a document travels
when the deck names it by its path; an artwork, a font, a language profile or a code theme when
the deck names it by its name. So does a file that a travelling page, style sheet or drawing
names, and every file of a folder that the deck's code writes in a path. The other files of the
deck's folder (a README, a draft, a stray PDF) stay behind, and the command lists them;
`--all-files` carries them too, for a deck whose code makes up file names the build cannot see.
Markup files travel only with `--with-source`.

**What `-o` overwrites.** A build writes its files over those of the same name and deletes
nothing. `--one-file` writes `offline.html` alone. A folder export writes `index.html`, the
player's pieces in `assets/` and the deck's files in `deck/`; the player's pieces have names that
change with each release, and a file removed from the deck stays in `deck/`, so an earlier export
into the same folder leaves files behind that nothing uses. Export into an empty folder, or
delete the old one first, before publishing it.

### One self-contained file

With `--one-file`, the folder gets `offline.html`: the player, the bundled fonts, the deck and
every file it names (images, animated images, videos, embedded pages) in a single HTML file;
files that code loads by itself while it runs are not collected, as the list below says. It
opens with a double-click and runs from disk, from an e-mail attachment or from any web server.
The tour linked from this documentation is such a file.

- **Size.** The player weighs about 15 MB before your files, most of it the formula renderer,
  which the file carries as plain text and starts only when a formula needs it. Your files are
  embedded and add their own size, so long videos belong in a folder export.
- **Decks written in code** embed their code too, but images they load by themselves while they
  run are not collected: put such images next to the exported file, or use the Markdown image
  syntax.
- **Recorded talks** are left out: their sound and video would not fit in a page.

### A folder for a web server

Without `--one-file`, the folder gets `index.html`, `assets/` (the player and the parsed deck,
split into pieces loaded when needed) and `deck/` (the files your deck names, as they are). Host or copy the whole
folder. Browsers need it served over HTTP rather than opened from disk, since the player loads as
JavaScript modules. `zoomdown serve out/talk`, or the desktop app, shows the exported folder as
it is (the page carries a mark that tells them it is an export, not a deck); any static server
works too, for example:

```bash
cd out/talk && python3 -m http.server 8000
```

Links in the deck's folder are followed, to folders too, so a deck may link a folder it shares
with others (`animations -> ../../animations`) and the export holds real files. The deck's own
scripts and `dist` and `build` folders stay behind, except the files an embedded web page loads by
a relative path, including the paths its scripts try (`'../dist/library.js'`): those travel with
the page. A PDF deck is copied into `deck/` beside `index.html`.

The folder export also copies the deck's `recordings/` folder, unpacking each talk into its media
files and its timeline, so a published deck shows its Talk button and plays its recorded talks;
a web server serves them like any other file.

### Exporting from a script

The same entry points serve a page of your own around the player:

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

Moves the running preview to the step that shows line 42 of the file, as last saved (also
written `slides.zd:42`). The [editor setups](editors.html) bind it to a key.

The step chosen is the one at which everything written up to that line has appeared: a line
inside a slide's text goes to the slide, the line of an element with `step=3` to its third step,
a line after an `[[include: …]]` to the return from that child, and a line of an imported file to
the slide it belongs to. The line is looked up in the deck as it was last saved, so lines added or
removed since shift it. The command finds the preview by itself: every preview registers where
it runs and which folders it serves, and the jump goes to the preview of the file's folder (to
every running preview when none matches, since a file may be imported from elsewhere). A jump
sent while the preview reloads is picked up when the page is back.

When a jump does nothing, check in this order:

1. **A preview shows the deck.** Start one with `zoomdown serve` or the desktop app, and open the
   deck in it.
2. **The file is saved.** The preview knows the deck as it was last saved, so the line must be in
   the saved file.
3. **The preview serves the file's folder.** Run the jump in a terminal: it says whether it found
   a preview. "No preview is running" means that no preview serves this file's folder, or that
   the preview runs an older `zoomdown`.
4. **The versions match.** A preview started before an update keeps running the old code until it
   is restarted; "unknown command" means the `zoomdown` the editor runs is outdated.

An editor that can send an HTTP request needs no command: `POST /__zoomdown/sync/jump` on the
preview's address with a JSON body `{"file": "/absolute/path.zd", "line": 42}` (or the same as
`?file=…&line=…` on a GET) does what `zoomdown jump` does, and `GET /__zoomdown/sync` answers with
the editor the preview was started with.

### Opening a source line from the player

The other way round, the player's **E** key opens the source line of the current step, and
**⇧⌘ + click** (Shift + Ctrl + click on Windows and Linux) the line of the element under the
pointer: the text, formula, image, shape or listing clicked, also inside a child slide's tile, or
the `[[include: …]]` line for a click on a tile's empty area. The gesture can be changed in the
player's settings ([Player manual](manual-player.html#settings)).

For this the preview must know your editor: `zoomdown serve … --editor NAME`, where `NAME` is
`emacs`, `sublime`, `code` (also `codium`, `cursor`), `vim`, `gvim`, `mvim`, `textmate`, `zed`,
`jetbrains` (the first IDE launcher on the `PATH`) or one of `idea`, `webstorm`, `pycharm`,
`phpstorm`, `goland`, `clion`, `rubymine`, `rider`, `rustrover`, or any command with `{file}` and
`{line}` in it, such as `--editor "gedit +{line} {file}"`. The environment variable
`ZOOMDOWN_EDITOR` is the default. The editor setups pass the right value when they start the
preview, and the server prints what it will run. Without an editor, the player says so in its
header when you press E.

The desktop app, which nothing passes an editor to when it is started from the Dock, the Finder or
a desktop menu, looks for one itself. It knows Sublime Text, VS Code (and VS Code Insiders,
VSCodium, Cursor), Emacs (through `emacsclient`, so Emacs must run a server), MacVim or gvim, and
the JetBrains IDEs, and finds their programs where they are installed or on the `PATH` of your
login shell. Each time E is pressed it takes the one that is open, those that the setup gave
ZoomDown's keys first. **File ▸ Open Source Lines In** shows what it found and keeps another
choice: one editor, or None. `--editor` and `ZOOMDOWN_EDITOR` still win over both.

## zoomdown migrate: updating a deck written for an earlier release

A deck written in an earlier spelling of the markup is refused, each former spelling with a
message that gives the new one ([Former spellings](manual-markup.html#former-spellings)). The
command rewrites it:

```bash
zoomdown migrate talk/slides.zd talk/parts/*.zd ../course.yaml --from 0.8.22
```

Two things to know before running it:

- **It edits the files in place.** Try it on a copy first (copy the deck's folder), or commit the
  deck to Git, so that you can compare and go back.
- **Run it once on a deck.** It cannot tell a deck it already rewrote from one it did not, and
  with `--from` a second run would move the coordinates again.

Name every file that belongs to the deck: the deck, the parts it imports (`[[import: …]]`), the
components it uses from `components/`, and the settings file it extends (`extends:`). Migrate the
decks that share a part or a settings file in one command, naming the shared file once: a second
run with `--from` would rewrite it again.

It reads every deck before and after, and writes nothing unless each one makes the same document.
`--from` names the release the deck was written for, so that what changed meaning since is
rewritten too: since 0.9.0, coordinates start at the slide's top-left corner with `y` downward, and
the points a graph's or a timeline's lines give are in its own frame. `--no-check` writes the
rewritten files without comparing them.

## Editor setups copied from an earlier version

Up to version 0.8.12 the [editor setups](editors.html) saved decks by themselves. Where you copied
one, replace it:

- **Sublime Text**: copy the whole `editing/sublime/ZoomDown/` folder over `Packages/ZoomDown`, its
  `Preferences.sublime-settings` included, which turns the earlier `save_on_focus_lost` off.
- **VS Code**: take `files.autoSave` and `files.autoSaveDelay` out of the settings, and add
  `"task.saveBeforeRun": "never"`.
- **Vim and Neovim**: copy the three folders of `editing/vim/` again; a `g:zoomdown_autosave` in
  your own configuration has no effect any more.
- **Emacs**: a load path that names the checkout has the new file already, after a restart; take
  `zoomdown-autosave` and `zoomdown-autosave-delay` out of your own configuration.

## The desktop app's options and updates

The [desktop app](desktop.html) takes the options of `zoomdown serve` after the deck, and one of
its own. Unlike `zoomdown serve`, it listens on the network from the start, so that a tablet can
pair without `--host`; `--local` keeps it to this computer. It takes port 8765 when that is free,
so that a trusted tablet finds the deck again at the same address, and the next free port
otherwise; `--port` insists on one. The first time, macOS may ask whether ZoomDown may accept
incoming connections: answer Allow for a tablet to reach it. The server's address is in the Help
menu, and `zoomdown jump` reaches it like any preview.

Updates come from the GitHub releases. Once a deck is open, and every hour after while the app
runs, the app checks for a newer release and offers it; the download (about 200 MB) runs in the
background, and every download is checked against the digest GitHub publishes for it. The app
offers an update only while a deck is shown, never over another of its dialogs, a deck shown full
screen or a talk being recorded; a version put off with Later is offered again at the next start,
or from Check for Updates. How the new version is put in place
depends on how the app was installed:

- **macOS**: an app in Applications, or in any folder you can write to, replaces itself. Run from
  the disk image, or from Downloads without being moved, it cannot: the new disk image is
  downloaded to your Downloads folder and opened, for you to drag ZoomDown to Applications. macOS
  may ask again for the camera, the microphone and Screen Recording after an update.
- **Windows**: the installed app runs the new installer silently over the old version, which takes
  a minute or so without a window, and starts again. The portable `.exe` cannot replace itself
  while it runs: the new one is downloaded to your Downloads folder.
- **Linux**: an AppImage in a folder you can write to is replaced by the new one. For the `.deb`,
  the new package is downloaded to your Downloads folder and opened with the system's software
  installer, which asks for your password.

## The development page

From the checkout, `npm run dev` serves `http://localhost:5173/`, which opens the tour deck.
`?deck=` selects another: a `.zd` or `.md` file, a PDF or a module path, also
`/@fs/absolute/path`, as in `/?deck=path/to/slides.zd`; `&scene=` picks a named export of a deck
written in code. Files under `examples/` reload the page when they change, and `zoomdown jump`
and the editor's inverse search work there too (set `ZOOMDOWN_EDITOR` before `npm run dev`).
`npm run dev -- --host` makes it reachable from a tablet.

## Package scripts

| Script | Does |
| --- | --- |
| `npm run dev` | the development page |
| `npm run serve -- <deck>` | the preview, as `zoomdown serve` |
| `npm test`, `npm run typecheck` | the unit tests, the TypeScript check |
| `npm run docs` | rebuild this documentation into `docs/html/` |

## Building the desktop app

The app lives in `desktop/` of the repository and is packaged with electron-builder:

```bash
npm install
npm run desktop                 # run the app from the checkout (pass a deck after --)
npm run desktop:dir             # an unpacked build in release/, for a quick check
npm run desktop:build           # the installers for this system, in release/
```

Each system builds its own installers: run `npm run desktop:build` on a Mac for the macOS ones,
on Linux for the AppImage and the `.deb`, on Windows for the installer and the portable program.
The repository's **Desktop app** workflow does the three at once: it runs when a version tag
(`v1.2.3`) is pushed, builds on macOS, Linux and Windows and attaches the installers to the
GitHub release of that tag; a manual run of the workflow keeps them as artifacts instead. Run from
a checkout (`npm run desktop`), the app does not look for updates. Every downloaded update is
checked against the digest GitHub publishes for it.

The app finds ffmpeg on the `PATH`, in Homebrew's folders or in `/usr/local/bin`, or where
`ZOOMDOWN_FFMPEG` names it.

