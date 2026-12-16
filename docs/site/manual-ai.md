---
title: Assistant tools manual
description: Give Claude, ChatGPT or Codex ZoomDown's tools to open, check and see a deck while it edits the source. Look up each tool, its arguments and its limits.
---

ZoomDown has tools for AI assistants: the assistant opens a deck, edits its source and sees what
the audience will see, without a browser window and without taking screenshots. The tools follow
the **Model Context Protocol** (MCP), the common way to give an assistant tools: the assistant
starts the command `zoomdown mcp` on your computer and calls the tools through it. For how the
design skill uses them, see [Write decks with an AI assistant](ai-assistants.html).

The tools draw decks in Chrome, Chromium or Edge, which must be installed. They work with
assistants that run on your computer: Claude Code, the Claude app, Codex and the ChatGPT app. The
web versions (claude.ai and chatgpt.com in a browser) can't reach a program on your computer.

## Add the tools to an assistant

Run this command. It prints the lines for each assistant, with the paths of your computer.

```bash
zoomdown mcp --config
```

Then restart the assistant.

- **Claude Code.** Run the `claude mcp add` command it prints, in a terminal.
- **Codex and the ChatGPT app.** They share one settings file, `~/.codex/config.toml`. Add the
  `[mcp_servers.zoomdown]` lines it prints at its end.
- **The Claude app.** Choose **Settings ▸ Developer ▸ Edit Config** and add the `"zoomdown"` line
  it prints inside `"mcpServers"` in the file that opens.

The lines name Node.js and ZoomDown by their full paths, since the apps don't see the folders your
terminal finds programs in. In the desktop app's own command, they also set `ELECTRON_RUN_AS_NODE`,
which makes the app run as Node.js.

## How the tools see a deck

- **A preview of their own.** The tools start a preview server and a page of their own, in a
  browser without a window. Your preview, if you have one open, doesn't move, and `zoomdown jump`
  and your editor leave the tools' page alone.
- **Loaded once.** The first tool call loads the deck; later calls use the page as it is. A
  picture takes a fraction of a second.
- **Always the saved deck.** After a save, the page reloads as a preview does. A call made after
  the save waits for that reload, so it never describes the deck as it was before.
- **The slide area only.** Pictures show the slides without the player's header and footer, at
  the size the assistant asks for (1024 pixels wide by default, at most 1568).
- **A copy of each picture.** Each picture is also saved in a temporary folder, whose path the tool
  gives, for assistants that read pictures from files. The folder goes when the assistant closes
  the tools.
- **On this computer only.** The tools talk to the assistant that started them and to nothing else.
- **One deck at a time.** Opening a deck closes the one before.

## The tools

Stops are numbered from 1, as the player's counter shows them. Slides are named by their ID, with
or without `#`; a slide without an ID (a page of a PDF, a slide of a module) is `slide-N`, as the
tools list it.

### open_deck

Opens a deck: a `.zd` file, a PDF or a slide module.

| Argument | Value |
| --- | --- |
| `path` | the deck's file, absolute or relative to the folder the assistant runs in |

It gives the deck's title, size and number of stops, and each slide with its title, its stops and
the line that defines it. It also takes a first look at every stop, which `changes` compares with
later.

### stops

Lists the stops in the order they play, each with its slide, its view (on a slide whose
[viewport moves](manual-markup.html#move-viewport)) and its source line. `slide` keeps the list to
one slide.

### check

Checks the deck as it is saved now, and answers in text:

1. the markup error that keeps the deck from loading, with its line;
2. errors the page reported while loading;
3. the design skill's lint of the source, when Python 3 is installed;
4. the design skill's layout check: text leaving its slide, overlaps, tiles too small to read,
   then warnings on alignment and spacing.

### picture

A picture of the slide area at one stop.

| Argument | Value |
| --- | --- |
| `stop` | the stop's number |
| `slide` | a slide: its last stop, with all its clicks played |
| `step` | with `slide`, another of its stops, from 1 |
| `line` | a source line: the stop at which everything written up to it has appeared |
| `file` | with `line`, the source file when it isn't the deck file |
| `width` | the width in pixels, 256 to 1568; 1024 by default |
| `region` | a part: [left, top, right, bottom] as fractions of the picture, drawn at twice the pixels to read small text |

Name the stop with one of `stop`, `slide` or `line`.

### sheet

Many stops in one picture, each labeled with its number and slide. By default it shows the last
stop of each slide, nine to a sheet.

| Argument | Value |
| --- | --- |
| `slides` | only these slides |
| `stops` | these stops instead, by number |
| `per_sheet` | 4, 9 or 16 pictures to a sheet |
| `page` | which sheet, when there are more |

### changes

The stops that look different since the last look: since the deck was opened, or since the last
call of `changes`. For four stops or fewer it shows each as it was beside how it is now; for more,
one sheet of how they look now. It also lists stops that are new or gone. `slides` keeps it to
some slides.

It pictures every stop, small, to compare them: about a fifth of a second each. When that would
take longer than 40 seconds, it stops, says how many stops it left, and goes on at the next call.

### locate

The stop that shows a source line, and the stops of its slide: the same search as
[`zoomdown jump`](manual-command.html#zoomdown-jump-showing-the-step-of-a-source-line). Give `line`,
and `file` for another file than the deck.

### read_source, edit_source and write_source

For assistants without file tools of their own, such as the chat apps. They reach only files
inside the open deck's folder, and inside folders given to `zoomdown mcp` with `--root`.

| Tool | Arguments | What it does |
| --- | --- | --- |
| `read_source` | `path`, `offset`, `limit` | gives the file with numbered lines |
| `edit_source` | `path`, `old_text`, `new_text`, `replace_all` | replaces text that appears once in the file (or everywhere with `replace_all`) |
| `write_source` | `path`, `text` | writes a whole file, making its folder if needed |

Assistants with file tools, such as Claude Code and Codex, edit with their own.

## Options

```bash
zoomdown mcp [--chrome PATH] [--root FOLDER]... [--config]
```

| Option | Effect |
| --- | --- |
| `--chrome PATH` | the browser to draw with, when it isn't in a usual place (or the `CHROME` variable) |
| `--root FOLDER` | another folder the source tools may read and write, besides the deck's |
| `--config` | prints the lines that add the tools to each assistant |

Put options after `mcp` in the line the assistant runs: in `args` for Codex and the Claude app.

## Limits

- **Time.** Codex waits 60 seconds for a tool by default; the lines `--config` prints raise that to
  120. Opening a large deck takes up to half a minute, most of it for the first look.
- **The browser.** The tools need Chrome, Chromium or Edge even when the desktop app is
  installed.
- **Pictures cost the assistant's context.** A picture 1024 pixels wide counts as about 800 tokens
  for Claude. Text answers (`check`, `stops`, `locate`) cost far less, and `changes` and `sheet`
  save pictures.
