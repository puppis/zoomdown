# Looking at a deck with ZoomDown's tools

ZoomDown gives assistants tools to see a deck as its audience will: `zoomdown mcp`, a server of
the Model Context Protocol that the assistant starts. Its tools are `open_deck`, `stops`,
`check`, `picture`, `sheet`, `changes` and `locate`, and, for assistants without file tools of
their own, `read_source`, `edit_source` and `write_source`. When you have them, use them for
step 6 of the skill instead of serving the deck yourself, a browser tool or `check_deck.mjs`:
they keep the deck loaded between calls and send pictures of the slide area only, at the size
you ask for.

When you do not have them and the person has ZoomDown, `zoomdown mcp --config` prints the lines
that add them to Claude Code, Codex, the ChatGPT app and the Claude app.

## The loop

1. `open_deck` with the deck's path, once. It lists the slides with their titles, stops and
   source lines, and takes a first look at every stop, which `changes` compares with later.
2. Edit the source with your own file tools (or `edit_source`), and save.
3. `check`: markup errors with their lines, the lint, and the layout check, as text. A deck that
   does not load says so in every tool, with the line: fix that first.
4. Fix what `check` reports, or note why it stays.
5. `changes`: the stops that look different since the last look, each shown as it was beside how
   it is now. Look at each pair: is the change the one you meant, and did nothing else move?
   Stops that changed and that you did not mean to change are a side effect to fix.
6. Back to 2 until `check` is clean and the changes are right.
7. At the end, look over the whole deck once (below).

Every call after a save waits until the page shows that save: there is no need to wait or reload.

## Pictures cost tokens

A picture 1024 pixels wide costs about 800 tokens of your context; text costs far less. So:

- **Text first.** `check` and `stops` answer most questions without a picture.
- **Changes, not everything.** After an edit, `changes` shows only what differs. It pairs old and
  new for four stops or fewer; for more, one sheet of how they look now.
- **Sheets to look over.** `sheet` puts nine stops (or 4, or 16) in one picture: by default the
  last stop of each slide, the slide with all its clicks played. Use `slides` for a part of the
  deck, `stops` for given stops (all the stops of one slide, say).
- **One picture for the stop you work on.** `picture` at 1024 pixels is enough to judge a layout;
  smaller (`width` 512) for a quick look.
- **Crops to read.** `region` [left, top, right, bottom], as fractions of the picture, draws a part
  at twice the pixels: small text, a formula, the edge of a tile.

## Naming stops

- By number, from 1, as the player's counter shows it.
- By slide: its id, with or without `#`. Alone it means the slide's last stop; `step` picks
  another of its stops. Slides without an id (pages of a PDF, slides of a module) are named
  `slide-N` in the lists.
- By source line: `picture` with `line` (and `file` for another file than the deck) shows the stop
  at which everything written up to that line has appeared; `locate` says which stop that is and
  the stops of its slide. After editing a line, look at it this way rather than guessing a number.

## Looking over the whole deck

Step 6's checks, with the tools:

- `check` covers the lint and the layout check (steps 1 and 3).
- `sheet` with no argument, page after page, shows every slide once (step 4). Look at each parent
  at its own scale: every tile must read as a landmark. Picture a parent's stops one by one only
  where the sheet is not enough to judge it.
- On a slide whose viewport moves, picture each view: `stops` with `slide` lists them.
- A child's view must not show half of the next tile: picture the child's first stop.

## Files

Assistants with file tools of their own (Claude Code, Codex) edit with those, as a person edits in
an editor. `read_source`, `edit_source` and `write_source` are for the others (the chat apps).
They reach only the open deck's folder, and folders the person gave `zoomdown mcp` with `--root`.

Each picture is also saved in a temporary folder, whose path the tool gives: open it from there if
the picture itself does not reach you.

## In the report

Say that you looked with ZoomDown's tools, which stops you pictured, and what `check` still
reports and why.
