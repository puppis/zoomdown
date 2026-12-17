# Looking at a deck with ZoomDown's tools

ZoomDown gives assistants tools to see a deck as its audience will: `zoomdown mcp`, a server of
the Model Context Protocol that the assistant starts. Its tools are `open_deck`, `decks`,
`close_deck`, `stops`, `check`, `picture`, `sheet`, `changes` and `locate`; `current` and `show`
for the deck's window in the person's ZoomDown app; and, for assistants without file tools of
their own, `read_source`, `edit_source` and `write_source`. When you have them, use them for step
6 of the skill instead of a browser tool or `zoomdown check`: they keep the deck loaded between
calls and send pictures of the slide area only, at the size you ask for. If the ZoomDown app is
running, it draws the pictures; otherwise Chrome does. It makes no difference to you.

Several decks can be open at once (a lecture and the deck it borrows from, say). Each tool works
on the deck used last. To work on another deck, pass its path, as given to `open_deck`, in the
`deck` argument. `decks` lists the open decks, and the windows the person sees. `show` changes the
stop shown in the deck's own window, so showing one stop after another opens no new windows.

When you do not have ZoomDown's tools and the person has ZoomDown, the setup adds them (`npm run
setup`, or the app's setup dialog), and `zoomdown mcp --config` prints the lines that add them by
hand.

## The loop

1. `open_deck` with the deck's path, once. It lists the slides with their titles, stops and
   source lines, and records how every stop looks; `changes` later compares the deck with that first look.
2. Edit the source with your own file tools (or `edit_source`), and save.
3. `check`: markup errors with their lines, the lint, and the layout check, as text. A deck that
   does not load says so in every tool, with the line: fix that first.
4. Fix what `check` reports, or note why it stays.
5. `changes`: the stops that look different since the last look, each shown as it was beside how
   it is now. Look at each pair: is the change the one you meant, and did nothing else move?
   Stops that changed and that you did not mean to change are a side effect to fix.
6. Back to 2 until `check` is clean and the changes are right.
7. At the end, look over the whole deck once (below).

Every call after a save waits until the drawn deck shows that save: there is no need to wait or reload.

## A few slides at a time

On a long deck (more than about 40 stops), draw only the slides you work on: add `only-this` to
each of them and `start-here` to the first, as attributes of their `::: slide` lines. The deck then
opens in seconds and `changes` looks at their stops only (in one measurement, the deck opened in 4
seconds instead of 8, and `changes` took half a second instead of 5). While they are there:

- stops are numbered among the slides drawn: list them again with `stops`;
- the layout check reports the other slides as not shown, and does not check their tiles on a
  parent;
- `debug` on a slide adds its frame and a dot at each whole unit to the pictures: read positions
  and sizes from them rather than guessing.

Take all three out before the last look at the whole deck, and before handing the deck over: the
lint lists any left as EDIT. Tell the person if you add them to a deck they are presenting from.

## Pictures cost tokens

A picture 1024 pixels wide costs about 800 tokens of your context; text costs far less. So:

- **Text first.** `check` and `stops` answer most questions without a picture.
- **Changes, not everything.** After an edit, `changes` shows only what differs. It pairs old and
  new for four stops or fewer; for more, one sheet of how they look now.
- **Sheets to look over.** `sheet` puts nine stops (or 4, or 16) in one picture: by default the
  last stop of each slide, the slide with all its clicks played. Give `sheet` the argument
  `slides` (slide ids) for a part of the deck, or `stops` (stop numbers) for given stops (all the
  stops of one slide, say).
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

Step 6 of the skill, done with the tools:

- `check` covers the lint and the layout check (items 1 and 3 of step 6).
- `sheet` with no argument but `page` (1, 2, … up to the last sheet) shows every slide once (item
  4 of step 6). Look at each parent
  at its own scale: every tile must read as a landmark. Picture a parent's stops one by one only
  where the sheet is not enough to judge it.
- On a slide whose viewport moves, picture each view: `stops` with `slide` lists them.
- A child's view must not show half of the next tile: picture the child's first stop.

## Working with the person

- When the person says *this slide* or *here*, `current` says which stop the deck's window in
  their ZoomDown app shows.
- To ask them to judge a change, `show` puts the stop in front of them in that window (it opens
  the deck in a window of its own when none shows it, and starts the app if needed), then say
  what to look at.

## Files

Assistants with file tools of their own (Claude Code, Codex) edit with those, as a person edits in
an editor. `read_source`, `edit_source` and `write_source` are for the others (the chat apps).
They reach only the folders of the open decks, and folders the person gave `zoomdown mcp` with
`--root`.

Each picture is also saved in a temporary folder, whose path the tool gives: open it from there if
the picture itself does not reach you.

## In the report

Say that you looked with ZoomDown's tools, which stops you pictured, and what `check` still
reports and why.
