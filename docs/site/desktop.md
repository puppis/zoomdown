---
title: The desktop app
description: Open decks, preview edits, set up your tools and manage updates on macOS, Windows and Linux.
---

The [desktop app](getting-started.html#install-the-desktop-app) uses the same player and preview as
the browser. You get the same tools, plus a File menu with your recent decks. The app includes
everything it needs to run.

You can [set up the command, editors and AI
assistants](#set-up-the-command-editors-and-ai-assistants) from the app. To read or change the
source code, get a [full copy of ZoomDown](getting-started.html#or-get-a-full-copy-of-zoomdown):
its `npm run setup` builds the app from your copy and installs it.

## Open a deck in the app

- Choose **File ▸ Open Deck** and select a `.zd` file, a PDF or the `index.html` file of a
  Slajdomat presentation. Use **Open Recent** to return to a deck.
- Drag a file onto the app window.
- Double-click a `.zd` file.

The first time you open ZoomDown, it offers to download and open the **tour deck**. You can also
choose **File ▸ Download the Tour Deck…** at any time. The app downloads the tour from the ZoomDown
website. If the tour requires a newer version of the app, you’ll see an update offer first.

Choose where to save the tour. To see how a slide works or try a change, open
`zoomdown-tour/slides.zd` in your editor.

To start with a single slide, follow [Write your first
deck](getting-started.html#write-your-first-deck) and open `slides.zd` with File ▸ Open Deck.

## Who can reach the app

By default, other devices on your network can open the current deck. This lets you [use a tablet as
a drawing pad](player.html#draw-from-a-tablet) or a second screen. Anyone on the same network who
knows your computer’s address can also view the deck and play its recordings in a browser.

Only the presenting computer can save recordings and whiteboards to the deck folder, delete or
render a talk, export the deck or open source lines in your editor. Other websites in your browser
can’t do this either. Viewers can’t read your other files.

On a network you don’t trust, [start the app with `--local`](#start-the-app-from-a-terminal) to
restrict access to this computer.

If macOS asks about incoming connections, choose **Allow** to let your tablet connect. The Help
menu shows the app’s address. The app uses port 8765 when available.

## Edit while the app shows the deck

Each time you save, the preview reloads at the same slide and step. Use the menus to **Reload
Deck**, go full screen or zoom. **Reveal Deck Folder** opens the folder in Finder or your file
manager. Your [recorded talks](recording.html) are in the `recordings/` subfolder. Web links open
in your usual browser.

To move from a line in your editor to the corresponding step in the app, use your editor’s preview
shortcut (⌘⌥J on a Mac with Sublime Text or VS Code set up).

To go the other way, press **E** in the app to open the source line for the current step. To find
the line for a particular word, formula or picture, hold **⇧⌘** on macOS or **Shift+Ctrl** on
Windows and Linux and click it.

ZoomDown looks for an editor you already have open. To choose a specific editor or disable this
feature, use **File ▸ Open Source Lines In**.

## Set up the command, editors and AI assistants

When you open your first deck, choose which tools to set up.

- **The `zoomdown` command** lets you preview and build decks from a terminal or editor. The app
  runs it without a separate Node.js installation.
- **Text editors.** Choose from the [supported editors](editors.html) the app finds on your
  computer.
- **AI assistants.** Install the design skill and its standing instruction for Claude Code and
  Codex, or get the zip file to [upload to Claude or ChatGPT](ai-assistants.html). Add
  [ZoomDown's tools](manual-ai.html) to Claude Code, Codex and the ChatGPT app, and the Claude app:
  with them, an assistant sees the deck it edits, drawn by this app.

Select the tools you want and choose **Set Up**, or choose **Not Now** to decide later. The app
lists what it did. Any remaining steps, such as reloading an editor window or starting a new
assistant session, appear in bold.

After each update, the app shows the dialog again with your current choices selected. To remove a
tool the app set up, clear its checkbox and choose **Set Up**. You can reopen this dialog from
**ZoomDown ▸ Set Up the Command, Editors and AI Assistants…** on macOS or the **Help** menu on
Windows and Linux.

The command depends on the installed app. Here’s where to find it on each system.

- **macOS** links to the app in Applications from `/usr/local/bin`. You may need to enter your
  password.
- **Linux** links to the installed package or AppImage from `~/.local/bin`. Ubuntu adds this folder
  to your PATH the next time you log in.
- **Windows** adds a folder from the installed app to your PATH. Use the installer for this option.

Editors and assistants use files in your data folder. The app refreshes these files after each
update. The folder is `~/Library/Application Support/ZoomDown` on macOS, `%LOCALAPPDATA%\ZoomDown`
on Windows and `~/.local/share/zoomdown` on Linux.

If you already set up a tool from a full copy of ZoomDown, the app leaves it in place. Select it to
let the app manage it from now on.

## Update the app

ZoomDown checks for updates when you open a deck and every hour after that. If an update is
available, the app links to the release notes and offers to download it in the background. Once the
download finishes, choose one of these options.

- **Install and Restart** installs the update and reopens your deck.
- **Later** reminds you the next time you start the app.
- **Skip This Version** waits until a newer version is available.

To check manually, choose **Check for Updates…** from the ZoomDown menu on macOS or the Help menu
on Windows and Linux. Updates never interrupt a full-screen presentation or a recording.

How the update works depends on how you installed ZoomDown.

- **macOS.** The app updates in place in Applications. If you run it from a disk image, open the
  new image and drag ZoomDown to Applications.
- **Windows.** The installed app updates in place. The portable version saves a new `.exe` in
  Downloads.
- **Linux.** The AppImage updates in place. For a `.deb` installation, enter your password when
  prompted to install the package and restart the app. If that fails, install the package from
  Downloads.

## Open decks with a double-click

To open a deck by double-clicking it, make ZoomDown the default app for `.zd` files.

- **macOS.** Move the app to Applications and open it once so Finder recognizes it. Use File ▸ Get
  Info ▸ Open with to choose a different app for a file.
- **Windows.** The installer sets this up for you. For the portable `.exe`, use Open with ▸ Choose
  another app and select “Always use this app”.
- **Linux.** The `.deb` package sets this up for you. For the AppImage, use your file manager’s
  Open With dialog.

## Start the app from a terminal

With the `zoomdown` command, `zoomdown open` shows a deck in the app. It starts the app if needed;
an app that is already open shows the deck in its window. Your editors' Preview shortcut runs this
command.

```bash
zoomdown open path/to/slides.zd
```

You can also start the app itself, with the path to your deck followed by any `zoomdown serve`
options.

```bash
# macOS
/Applications/ZoomDown.app/Contents/MacOS/ZoomDown path/to/slides.zd --editor code
# Linux
./ZoomDown.AppImage path/to/slides.zd
# Windows
ZoomDown.exe path\to\slides.zd
```

Once you set up the `zoomdown` command, you can run any command in the [command line
manual](manual-command.html) from any folder.

In the macOS example, `--editor code` tells ZoomDown to open source lines in Visual Studio Code
when you press E. See [Use another editor](editors.html#use-another-editor) and the [full list of
options](manual-command.html#zoomdown-serve-the-preview).

The desktop app [allows connections from your network](#who-can-reach-the-app) by default. With
`zoomdown serve`, you need to add `--host` to allow them. To limit the desktop app to this
computer, add `--local` after the deck name.

```bash
/Applications/ZoomDown.app/Contents/MacOS/ZoomDown path/to/slides.zd --local
```
