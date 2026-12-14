---
title: The desktop app
description: ZoomDown as a program of its own for macOS, Linux and Windows: opening decks, the preview while you edit, updates, opening decks with a double-click, and starting the app from a terminal.
---

The desktop app is ZoomDown in a window of its own. Inside, it runs the same preview as the
`zoomdown` command, so a deck looks and behaves exactly as it does in the browser, and every tool
of the player works in it. What the app adds is what a program is expected to have: an icon to
double-click, a File menu with recent decks, and nothing else to install.
[Install the desktop app](getting-started.html#install-the-desktop-app) shows how to get it.

The app also carries the tools for writing decks that a
[full copy of ZoomDown](getting-started.html#or-get-a-full-copy-of-zoomdown) sets up: the
`zoomdown` command, the setups for text editors, and the skill for AI assistants. It offers to set
them up when it starts, as [Set up the command, editors and AI assistants](#set-up-the-command-editors-and-ai-assistants)
explains. A full copy remains the way to read and change ZoomDown's sources, and to build the app
itself, with `npm run build:app` ([Build the desktop app yourself](getting-started.html#build-the-desktop-app-yourself)).

## Open a deck in the app

- **File ▸ Open Deck**, or **Open Recent**, chooses a deck: a `.zd` file, a PDF, or the
  `index.html` of a presentation made with Slajdomat (explained on the next page).
- Dropping a file on the app's window opens it.
- Double-clicking a `.zd` file opens it in the app (see below).

The very first time it starts, the app offers to download the **tour deck**, a presentation of
ZoomDown's features, into a folder of yours, and opens it. **File ▸ Download the Tour Deck…** does
the same later. The tour comes from the ZoomDown website, so it is always the one the website
shows; when it is written for a newer ZoomDown than the app, the app says so first and offers its
update. The copy is a folder `zoomdown-tour` inside the folder you chose, and its deck is the file
`slides.zd` there: open that file in your editor to change it and to learn from it.

The tour is long. To start a deck of your own instead, make a folder with a file `slides.zd`
holding one slide, as in [Write your first deck](getting-started.html#write-your-first-deck),
and open it with File ▸ Open Deck.

## Who can reach the app

The app lets other devices on the same network open the deck it shows, so that a tablet can
serve as a drawing pad and a companion screen (see Presenting a deck, in the section
Presenting). This means that someone else on the same network, who knows your computer's address,
can open the deck in a browser too, as a tablet does: watch it and play its recorded talks. They
cannot change anything: saving a recorded talk or the whiteboard into the deck's folder, deleting
or rendering a talk, exporting the deck and opening a source line in your editor work only from
this computer, and a website open in your browser cannot do them either. Nor can anyone read
your other files. On a network you do not trust, start the app with the option `--local`, as in
[Start the app from a terminal](#start-the-app-from-a-terminal), so that only this computer can
open the deck.

The first time, macOS may ask whether ZoomDown may accept incoming connections: answer Allow, or
the tablet cannot reach the app. The app uses port 8765 when it is free, and its Help menu shows
its address.

## Edit while the app shows the deck

The app shows the preview: save the deck in your editor and the app reloads it, at the slide and
step you were on. The menus add **Reload Deck**, full screen, zoom, and **Reveal Deck Folder**,
which opens the deck's folder in the Finder or the file manager. Talks that you record (see
Recording a talk, in the section Presenting) are saved in a folder `recordings/` inside it. Links to web pages
open in your usual browser.

The app and your editor also follow each other. In the editor, the key that shows the line under
the cursor (⌘⌥J in Sublime Text and VS Code once set up, see below) moves the app to the step of
that line. In the app, **E** opens the line of the current step in your editor, and **⇧⌘ + click**
(Shift + Ctrl + click on Windows and Linux) the line of the word, formula or picture clicked. The
app finds your editor by itself: the one that is open at that moment, among those on the
computer. To always use the same one, or none, choose it in **File ▸ Open Source Lines In**.

## Set up the command, editors and AI assistants

Once the first deck is open, the app asks what else to set up on this computer:

- **the `zoomdown` command**, for terminals and for the editor setups, which use it to preview and
  build a deck; the app's own program runs it, so it needs no Node.js;
- **your text editors**, each one the app finds: the same setups as
  [Write decks in your editor](editors.html) describes;
- **your AI assistants**: the design skill and its standing instruction for Claude Code and Codex,
  and the skill's zip for the Claude and ChatGPT apps, which take it as an upload
  ([Write decks with an AI assistant](ai-assistants.html)).

Tick what you want and choose **Set Up**: the app says what it did, and in bold what is left to
you, such as reloading an editor's window or starting a new session of an assistant. **Not Now**
puts it off. After each update the app asks again, with what is set up already ticked, so that
you can keep it, add to it or take some out; **ZoomDown ▸ Set Up the Command, Editors and AI
Assistants…** (in the Help menu on Windows and Linux) asks at any time. Untick something the app
set up and choose **Set Up** to take it out.

Each part goes where its system expects it. The command is a link in `/usr/local/bin` on macOS
(the system asks for your password when that folder needs it), a link in `~/.local/bin` on Linux,
which Ubuntu puts on the PATH at your next login, and a folder of the app's on your PATH on
Windows; it needs the app installed (in Applications on macOS, with the installer on Windows, the
package or the AppImage on Linux). The editors and the assistants link to a copy of their files in
your data folder (`~/Library/Application Support/ZoomDown` on macOS, `%LOCALAPPDATA%\ZoomDown` on
Windows, `~/.local/share/zoomdown` on Linux), which the app brings up to date after each update.

If a full copy of ZoomDown already set something up, the app says so and leaves it alone: tick it
to move it over to the app.

## Update the app

Once a deck is open, and then every hour while it runs, the app checks whether a newer release is
out. If there is one, it says so,
with a link to what changed, and offers to download it. The download runs in the background while
you keep working. When it is ready, you choose:

- **Install and Restart** puts the new version in place and opens the same deck again;
- **Later** waits until the next start (the hourly checks leave that version alone meanwhile);
- **Skip This Version** stops the offers until an even newer version is out.

**Check for Updates…** (in the ZoomDown menu on macOS, in Help elsewhere) checks at any time. An
update never interrupts a deck shown full screen or a talk being recorded.

Not every copy of the app can replace itself. On macOS it can when it is in Applications. Run
from the disk image, it downloads the new disk image for you to drag to Applications. The Windows
installer and the Linux AppImage update in place. The Linux `.deb` installs the new package after
the system asks for your password, then starts again; where it cannot, the package goes to your
Downloads folder, for you to install. The portable `.exe` downloads the new file to your Downloads
folder too.

## Open decks with a double-click

Installing the app makes it the program that opens `.zd` files, so a double-click on a deck
presents it:

- **macOS**: once the app is in Applications (the Finder may need a first start of the app to
  notice). File ▸ Get Info ▸ Open with chooses another program for a file.
- **Windows**: with the installer. The portable `.exe` registers nothing: choose it once with Open
  with ▸ Choose another app, and tick "Always use this app".
- **Linux**: with the `.deb` package. For the AppImage, choose it in the file manager's Open With
  dialog.

## Start the app from a terminal

The app can also be started from a terminal, with the deck and the options of `zoomdown serve`
after it:

```bash
# macOS
/Applications/ZoomDown.app/Contents/MacOS/ZoomDown path/to/slides.zd --editor code
# Linux
./ZoomDown.AppImage path/to/slides.zd
# Windows
ZoomDown.exe path\to\slides.zd
```

Once the app has set up the `zoomdown` command (above), every command of
[the command line manual](manual-command.html) works too, from any folder.

In the macOS line, `--editor code` makes the E key open lines in Visual Studio Code, as in
[Use another editor](editors.html#use-another-editor). All the options are in the
[command line manual](manual-command.html#zoomdown-serve-the-preview).

There is one difference with `zoomdown serve`: the app can be reached from other devices on the
same network, as [Who can reach the app](#who-can-reach-the-app) explains, while `zoomdown serve`
needs `--host` for that. `--local` after the deck keeps the app to this computer:

```bash
/Applications/ZoomDown.app/Contents/MacOS/ZoomDown path/to/slides.zd --local
```
