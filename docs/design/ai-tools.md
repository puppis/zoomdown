# ZoomDown tools for AI assistants

A design for letting an AI assistant (Claude, ChatGPT, Codex) work on a deck as a person does:
edit the source, then look at what the audience will see, then fix. Written on 2026-12-16.

## The problem

An assistant that writes a deck has to see it. Today it can do so in three ways, all slow or costly:

- **With a browser tool**, it serves the deck, opens the page, runs `layout_check.js` there and
  screenshots stop by stop. Every picture shows the player's header and footer, and every picture
  is a tool call of its own.
- **Without one** (Claude Code, Codex), `check_deck.mjs` starts from nothing on every run: it starts
  `zoomdown serve`, launches Chrome, loads the deck and pictures every stop into files, then quits.
  The assistant opens each file with another call. After the next edit it all starts again, even
  when one slide changed.
- **The chat apps** (the Claude app, the ChatGPT app) run no scripts, so they never see the deck.

Pictures cost tokens: about 1,800 for a 1600 by 900 picture in Claude. Looking at all 126 stops of
the tour would take over 200,000. An assistant either spends that or looks at too little.

## The idea

ZoomDown gives assistants a small set of tools, through the Model Context Protocol (MCP), the
standard way to add tools to an assistant. The assistant starts `zoomdown mcp` as a program on the
computer and talks to it over its standard input and output.

- **A renderer that stays loaded.** The first call loads the deck in a browser without a window.
  After an edit, the page reloads as the preview does and the next call renders only what it is
  asked for: well under a second instead of a fresh start.
- **Pictures in the answer.** A tool returns the picture itself, of the slide area only (no header
  or footer), at the size asked for. A copy goes into a temporary folder too, for assistants that
  read pictures from files.
- **The assistant's own terms.** Stops are found by number, by slide id or by a line of the source,
  through the forward search the editors already use.
- **Text before pictures.** Markup errors, the lint and the layout check come back as text, which
  is cheaper and more precise than a picture.
- **What changed.** After an edit, `changes` pictures only the stops that look different from the
  last look, the old and the new side by side, including side effects the assistant did not intend.
- **Never a stale picture.** A call made after a save waits for the reload that the save causes.

### Who can use it

Every assistant that runs on the computer can start a local MCP server:

| Assistant | How it is added |
| --- | --- |
| Claude Code | `claude mcp add zoomdown -- zoomdown mcp` |
| The Claude app | its configuration file (Settings, Developer), or later a one-click extension |
| Codex (command line, editor extension, app) and the ChatGPT app | `~/.codex/config.toml`, which they share |

Only the web versions (chatgpt.com, claude.ai in a browser) cannot: they call tools from their own
servers, which cannot reach this computer. `zoomdown mcp --config` prints the lines for each.

## The tools

| Tool | Gives back |
| --- | --- |
| `open_deck(path)` | the deck's title, slides (ids, titles, source lines, stops), the number of stops, and its errors |
| `stops(slide?)` | the stops, each with its slide, view and source line |
| `check()` | markup errors with their lines, then the lint and the layout check, as text |
| `picture(stop, slide or line; width?, region?)` | the slide area at that stop; `region` crops a part of it at full detail |
| `sheet(slides?, page?)` | the last stop of each slide, nine to a picture, each labeled |
| `changes(slides?)` | the stops that look different since the last look, old beside new |
| `locate(file, line)` | the stops a source line produces |
| `read_source`, `edit_source`, `write_source` | for assistants without file tools of their own (the chat apps): text files inside the deck's folder only |

Assistants with file tools (Claude Code, Codex) edit with their own, as a person edits in an editor.

### Rules

- **Local only.** The server talks to the assistant that started it and to nothing else. Its deck
  server listens on this computer only and is not listed among the previews, so `zoomdown jump` and
  the editors leave its page alone.
- **Its own page.** The assistant's renderer is never the presenter's window.
- **Fast start.** The program answers at once; the browser and the deck load on the first call that
  needs them (Codex gives a server 10 seconds to start and a call 60 seconds to finish).
- **Bounded calls.** A call that would take longer (pictures of a long deck) stops in time and says
  how to go on.

## Phases

1. **Done (2026-12-16):** `zoomdown mcp` with the tools above, rendering in Chrome, Chromium or
   Edge without a window (the code that `check_deck.mjs` uses); the skill's instructions for it;
   tests.
2. **Done (2026-12-16):** the desktop app lends hidden windows (desktop/assistant.mjs) over a
   socket of the user's own (bin/app-socket.mjs), so no Chrome is needed while it runs; with
   neither the app running nor Chrome, the tools start the app. `current` says which stop the
   person's preview shows (pages report it to their server), and `show` moves it there (a jump by
   stop number). `npm run setup` (once `npm run setup:ai`) and the app's setup add the tools to Claude Code (through
   `claude mcp add`), Codex and the ChatGPT app (`~/.codex/config.toml`, between marker lines)
   and the Claude app (`claude_desktop_config.json`), asking first.
3. **Maybe:** the web versions, through an address that reaches this computer (a tunnel).

Later (2026-12-16), with the app as the only way to show a deck, the same socket takes the
command's requests to show a deck (`zoomdown open`), and `zoomdown check` replaced `check_deck.mjs`:
it draws the deck as the tools do, so the skill needs no Node.js or Chrome of its own.

A hidden window must load a page before its debugger answers, and it draws WebGL as a shown one
does; Electron's offscreen rendering lost the WebGL drawing, so it is not used.

## The skill

- Step 6 of `SKILL.md` chooses how to look: the ZoomDown tools, else a browser tool, else
  `zoomdown check`, else the lint alone.
- `references/viewing.md` gives the loop and a budget of pictures: edit and save; `check`; fix the
  errors and findings; `changes`; look; fix. Sheets to look over a part, a full picture only for a
  stop under work, crops to read small text, and every stop seen once at the end.
- After editing a line, `locate` finds its stops rather than guessing a number.
