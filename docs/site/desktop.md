---
title: The desktop app
description: ZoomDown as a program of its own for macOS, Linux and Windows: opening decks, the preview while you edit, updates, opening decks with a double-click, and starting the app from a terminal.
---

The desktop app is ZoomDown in a window of its own. Inside, it runs the same preview as the
`zoomdown` command, so a deck looks and behaves exactly as it does in the browser, and every tool
of the player works in it. What the app adds is what a program is expected to have: an icon to
double-click, a File menu with recent decks, and nothing else to install.
[Install the desktop app](getting-started.html#install-the-desktop-app) shows how to get it.

The app is ZoomDown's engine and nothing more: it does not include the tools for writing decks.
The setups for text editors and the installer of the skill for AI assistants are files of a
[full copy of ZoomDown](getting-started.html#or-get-a-full-copy-of-zoomdown), which can live
beside the app on the same computer. With the app alone, you write decks in any text editor, and
the app shows each change when you save. A full copy can also build the app itself, with
`npm run build:app` ([Build the desktop app yourself](getting-started.html#build-the-desktop-app-yourself)).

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

In the macOS line, `--editor code` makes the E key open lines in Visual Studio Code, as in
[Use another editor](editors.html#use-another-editor). All the options are in the
[command line manual](manual-command.html#zoomdown-serve-the-preview).

There is one difference with `zoomdown serve`: the app can be reached from other devices on the
same network, as [Who can reach the app](#who-can-reach-the-app) explains, while `zoomdown serve`
needs `--host` for that. `--local` after the deck keeps the app to this computer:

```bash
/Applications/ZoomDown.app/Contents/MacOS/ZoomDown path/to/slides.zd --local
```
