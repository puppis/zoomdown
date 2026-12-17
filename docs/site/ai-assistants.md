---
title: Write decks with an AI assistant
description: Set up Claude, ChatGPT or Codex to draft, revise and convert ZoomDown decks. Try a sample lecture on Euclid’s algorithm.
---

Describe your talk to Claude, ChatGPT or Codex and ask it to draft a deck. ZoomDown includes a
**skill**, a set of instructions and tools that helps the assistant write and check slides. You can
also ask it to revise a deck or convert lecture notes and existing slides.

The assistant organizes the talk into slides and child slides. It can put an explanation next to a
term, compare two ideas in columns, arrange cases in a grid or scroll through a long proof. It
positions elements relative to each other and checks the layout at each step.

**The skill is a work in progress.** Treat the result as a first draft. Review each slide and
adjust the wording, content and layout as needed.

## What the skill gives the assistant

The skill is what a careful designer of talks would tell a newcomer, written for an assistant:

- **a method**: list the ideas of the talk, say how each relates to the others, and turn that into
  a tree of slides, where a child slide holds the details of a part of its parent;
- **a layout for each relationship**: columns to compare, a grid for cases, a definition beside
  its example, a proof that scrolls, each with markup that has been tried and checked;
- **a house style**: one set of text sizes, spacings, colors with one meaning each, and few words
  on each slide;
- **checks**: a lint of the source, a layout check that finds text leaving a slide, overlaps,
  tiles too small to read and uneven alignment, and pictures of what the audience will see.

ZoomDown itself is built so that an assistant can work on a deck as a person does. The source is
plain text that an assistant reads and edits. The player knows which source line each stop comes
from, so a stop and its line lead to each other. And ZoomDown has **tools for assistants**: through
the Model Context Protocol (MCP), the common way to give an assistant tools, an assistant opens a
deck, checks it and gets pictures of its stops directly, without a browser window. The deck stays
loaded between edits, and after each edit the assistant sees only the stops that changed, which
makes each round of edit and check quick and cheap. The [Assistant tools manual](manual-ai.html)
describes them.

## A deck it wrote

[Open the deck ↗](euclid.html)

Claude created this deck from a single request.

> Make me a ZoomDown deck (slides.zd) for a 10-minute part of a first-year lecture on Euclid's
> algorithm: the algorithm, why gcd(a, b) = gcd(b, a mod b) (with the full proof, both
> directions), a run on (1071, 462) division by division, and why it terminates with a bound on
> the number of steps.

The slides are unedited. Press → to step through them. See
[examples/euclid](https://github.com/puppis/zoomdown/tree/main/editing/skills/zoomdown-slide-design/examples/euclid)
for the source and notes on each slide.

## Set up the skill

The skill lives in
[`editing/skills/zoomdown-slide-design`](https://github.com/puppis/zoomdown/tree/main/editing/skills/zoomdown-slide-design).
Choose the setup that matches your assistant.

- **Claude Code and Codex.** Use the [desktop setup
  dialog](desktop.html#set-up-the-command-editors-and-ai-assistants) or run a command from a [full
  copy of ZoomDown](getting-started.html#build-zoomdown-from-source).
- **Claude and ChatGPT apps.** Upload a zip file. The desktop setup dialog creates it and shows you
  where to find it.
- **ZoomDown's tools for assistants**, for any of them that runs on your computer (Claude Code, the
  Claude app, Codex, the ChatGPT app): the setup dialog and `npm run setup` add them too, asking
  first. See [Add the tools to an assistant](manual-ai.html#add-the-tools-to-an-assistant).

Setup also includes a **standing instruction** that the assistant reads at the start of each
conversation. Assistants often recognize a request to edit a deck from the skill description alone.
The following instruction makes this explicit, even for requests like *shorten the title of the
proof slide in my deck*.

> Files with the extension .zd are ZoomDown decks (zooming slides). Whenever a task involves a .zd file, even a small change to one, or asks for a ZoomDown deck, use the zoomdown-slide-design skill: read it before you write or change the deck.

The same sentence is in the file `editing/skills/instruction.md`.

### Claude Code and Codex

If you used the desktop setup dialog or ran `npm run setup` after installing Claude Code or Codex,
you’re ready to start a new session. Otherwise, run this command from the `ZoomDown` folder in a
full copy.

```bash
npm run setup -- --only ai
```

For each assistant it finds, setup explains what it would change and asks first. If you accept, it
performs three steps.

1. It links the skill folder to `~/.claude/skills/` for Claude Code or `~/.agents/skills/` for
   Codex. Running `git pull` updates the linked skill. If the file system doesn’t support links,
   setup tells you it made a copy and refreshes it each time you run setup.
2. It adds the standing instruction between markers in `~/.claude/CLAUDE.md` or
   `~/.codex/AGENTS.md`, leaving the rest of the file intact.
3. It lists any missing programs needed to check slides and explains what to install.

Start a new assistant session. You can rerun setup without changing settings already in place. Add
options after `--only ai`. Use `--list` to check setup, `--yes` to skip the questions,
`--no-instruction` to leave the instruction files alone or `--remove` to remove the links and
instruction. To set up one assistant, name it in place of `ai`: `--only claude` or `--only codex`.
Setup doesn't ask about the one you name.

```bash
npm run setup -- --only ai --list
```

To use the skill in one project only, copy the folder `zoomdown-slide-design` into the project's
`.claude/skills/` folder for Claude Code, or `.agents/skills/` for Codex, instead.

### The Claude apps

Claude on the web, on the desktop and on phones takes the skill as a zip file:

1. Download [zoomdown-slide-design.zip](zoomdown-slide-design.zip). With a full copy,
   `npm run setup` makes the same file, `editing/skills/zoomdown-slide-design.zip` in the folder
   `ZoomDown`, when it finds the Claude or ChatGPT app, and says where it is.
2. In Claude, choose **Plugins** in the sidebar, then **Add** and **Upload plugin**, and choose the
   zip. If your sidebar shows **Customize** instead, choose **Customize ▸ Skills**, then **+**,
   and upload the zip there. Skills need code execution: if Claude does not offer the upload,
   turn code execution on in **Settings ▸ Capabilities**.
3. Click your initials in the lower left corner, choose **Settings**, then **Your Claude**, and
   paste the standing instruction under **Instructions**.

### ChatGPT

1. Download [zoomdown-slide-design.zip](zoomdown-slide-design.zip), the same file as for Claude.
2. In ChatGPT, choose **Plugins** in the sidebar, then the **Skills** tab, **Add** and **Upload
   from your computer**, and choose the zip. At present, ChatGPT offers skills on its Business,
   Enterprise, Healthcare and Edu plans.
3. In **Settings**, choose **Personalization**. Under **Custom instructions**, choose
   **ChatGPT**, paste the standing instruction in **ChatGPT instructions**, and **Save**. In the
   phone app, the same box is under **Settings ▸ Customize ChatGPT**.

### When the skill changes

After [updating a full copy](getting-started.html#update-a-full-copy), run `npm run setup`. This
refreshes any copied files and the zip. Linked copies update with `git pull`.

If you uploaded a zip, the setup tells you when it is out of date:

- **The Claude app** keeps a copy of the skills you uploaded on each computer where it is signed
  in, and the setup compares that copy with the current skill. When it is older, a line marked ⚠
  says so, with the date of your upload. `npm run setup` repeats it as its last lines, and the
  app's setup dialog shows it in a box at the top, and already on the row of the zip file before
  you click **Set Up**.
- **ChatGPT** keeps no copy on the computer, so the setup cannot compare. It gives the date this
  computer got the current version of the skill: if you uploaded the skill before that date,
  upload it again.

To update, remove the old skill from the app and upload the new zip, as in the steps above. You can
also download the latest zip from this page. Claude Code may list both its linked copy and the one
you uploaded to Claude. Update both or remove the uploaded copy.

### Use the skill

The assistant now uses the skill whenever you ask for a ZoomDown deck or work on a `.zd` file.
You can also call it by name: `/zoomdown-slide-design` in Claude Code, `$zoomdown-slide-design`
in Codex, or `@` followed by its name in ChatGPT.

The skill uses Python to check the source and the `zoomdown` command to load and picture the deck.
With ZoomDown's tools added, the assistant uses them. Otherwise it runs `zoomdown check`, which
prints the checks and saves pictures of the stops, or uses its own browser when it has one. Claude
Code and Codex run these checks on your computer. An app with a restricted environment may lack
some of the tools. The assistant reports any checks it couldn’t run. In that case, open the deck
in the app to review it yourself.

## Ask for a deck

Describe the talk as you would to a colleague. Include the topic, the audience’s background, the
time available and anything you must cover.

By default, the assistant uses 16-by-9 slides, the skill’s colors and sizes, and about one stop per
minute. Its report outlines the talk, explains the colors and lists any omissions or checks it
couldn’t run.

These details help the assistant match your needs.

- point it to the settings file or a deck of the same course, so that the new slides look like
  the others: *extend `../course.yaml`*;
- say what must stay word for word (a definition, a theorem) and what it may leave out;
- ask for the plan of the deck first, correct it, and only then ask for the deck.

## Revise or convert slides

> Revise `slides.zd`: the run on the second slide is too dense. Split it, and keep the rest as
> it is.

> Turn `notes.md` into a ZoomDown deck that extends `../course.yaml`.

When it converts slides or notes, the skill keeps every definition, result and example. To
shorten the text, it turns prose into drawings and moves details into slides of their own or onto
later clicks; it lists whatever it leaves out.

> Improve the positioning, spacing and alignment of `slides.zd`.

For a layout review, the assistant records the original positions and inspects four slides at a
time. It checks for uneven margins, misaligned frames and labels, crowded text and overlapping
elements. After making corrections, it compares the positions again to catch unintended changes.

## What to check

- **Accuracy.** Verify proofs, numbers and other claims yourself. The automatic checks cover
  layout.
- **Timing.** Rehearse the talk. If there are too many clicks, ask for a shorter plan or fewer
  steps.
- **Wording.** Read the slides aloud and adjust any phrases that don’t sound like you.
