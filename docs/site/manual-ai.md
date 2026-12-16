---
title: Assistant tools manual
description: Give Claude, ChatGPT or Codex ZoomDown's tools to open, check and see a deck while it edits the source. Look up each tool, its arguments and its limits.
---

ZoomDown has tools for AI assistants: the assistant opens a deck, edits its source and sees what
the audience will see, without a browser window and without taking screenshots. The tools follow
the **Model Context Protocol** (MCP), the common way to give an assistant tools: the assistant
starts the command `zoomdown mcp` on your computer and calls the tools through it. For how the
design skill uses them, see [Write decks with an AI assistant](ai-assistants.html).

The tools draw decks in the [desktop app](desktop.html) when it runs, in windows you don't see,
and otherwise in Chrome, Chromium or Edge. They work with assistants that run on your computer:
Claude Code, the Claude app, Codex and the ChatGPT app. The web versions (claude.ai and
chatgpt.com in a browser) can't reach a program on your computer.

## Add the tools to an assistant

The setup adds them, asking first for each assistant it finds: in the desktop app, select
**ZoomDown's tools in …** in the [setup dialog](desktop.html#set-up-the-command-editors-and-ai-assistants);
in a full copy, run `npm run setup:ai` (`--no-tools` leaves them out, `--remove` takes them out
again). Then restart the assistant.

To add them by hand instead, run this command. It prints the lines for each assistant, with the
paths of your computer.

```bash
zoomdown mcp --config
```

- **Claude Code.** Run the `claude mcp add` command it prints, in a terminal.
- **Codex and the ChatGPT app.** They share one settings file, `~/.codex/config.toml`. Add the
  `[mcp_servers.zoomdown]` lines it prints at its end.
- **The Claude app.** Choose **Settings ▸ Developer ▸ Edit Config** and add the `"zoomdown"` line
  it prints inside `"mcpServers"` in the file that opens.

The lines name Node.js and ZoomDown by their full paths, since the apps don't see the folders your
terminal finds programs in. In the desktop app's own command, they also set `ELECTRON_RUN_AS_NODE`,
which makes the app run as Node.js.

## How the tools see a deck

- **A preview of their own.** The tools start a preview server and a page of their own. Your
  preview, if you have one open, doesn't move, and `zoomdown jump` and your editor leave the tools'
  page alone.
- **Drawn by the app, else by Chrome.** When the desktop app runs, it lends the tools windows you
  don't see, which draw with the app's own engine. Otherwise the tools use Chrome, Chromium or Edge
  without a window. With neither, they start the app with the deck. If the app quits while an
  assistant works, the next call goes on in Chrome. `open_deck` says which one draws.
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

### current

Which stop you are looking at in your own preview of the deck, in a browser or in the app: the
assistant then knows what *this slide* means. It answers in text; `picture` shows that stop.

### show

Shows a stop in your own preview, as the assistant names it (as for `picture`: `stop`, `slide`
and `step`, or `line` and `file`), to point you at what it means or ask you to judge it. When no
preview of the deck is open and the desktop app is installed, the app opens the deck first.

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

## Work on a few slides

On a long deck, an assistant works faster with only the slides it changes drawn: it marks them
with [`only-this`](slides.html#draw-only-the-slides-you-are-working-on), and one of them with
`start-here`. The deck then loads in a few seconds and `changes` looks at their stops only; stops
are numbered among them, and the layout check says the other slides are not shown. `debug` on a
slide adds its frame and a dot at each whole unit to the pictures, to read positions. The design
skill's lint lists these flags as EDIT, so that they come out before the deck is handed over.

## Limits

- **Time.** Codex waits 60 seconds for a tool by default; the lines the setup and `--config` write
  raise that to 120. Opening a large deck takes up to half a minute, most of it for the first look.
- **Something to draw with.** The tools need the desktop app or Chrome, Chromium or Edge.
- **Pictures cost the assistant's context.** A picture 1024 pixels wide counts as about 800 tokens
  for Claude. Text answers (`check`, `stops`, `locate`) cost far less, and `changes` and `sheet`
  save pictures.
