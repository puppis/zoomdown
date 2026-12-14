---
title: Write decks with an AI assistant
description: A skill that teaches AI assistants (Claude, ChatGPT, Codex) to write ZoomDown decks from a description of their content, and to revise or convert existing ones; how to set it up, step by step, for each assistant. It is a work in progress; a deck it wrote shows what it can do.
---

ZoomDown comes with a **skill** for AI assistants: a folder of instructions and small checking
tools that teaches an assistant to write good decks in ZoomDown's markup. It works with Claude,
Anthropic's assistant, and with OpenAI's ChatGPT and Codex. You describe the content of a talk,
and the assistant writes the deck. It plans the talk as slides inside slides and picks a layout
for each relation between ideas: a tile next to the term it explains, two columns for a
contrast, a grid for cases, a long proof that scrolls down. It places everything by the flow and
by relations rather than by coordinates, and it looks at every stop before it hands the deck
over. It can also revise a deck you have, or turn lecture notes or existing slides into a deck.

**The skill is a work in progress** and will keep changing. Treat what it writes as a first
draft: go through every slide and fix what needs fixing. Expect some practice before you know how
to ask for what you want.

## A deck it wrote

[Open the deck ↗](euclid.html)

Claude wrote this deck with the skill, from this request alone:

> Make me a ZoomDown deck (slides.zd) for a 10-minute part of a first-year lecture on Euclid's
> algorithm: the algorithm, why gcd(a, b) = gcd(b, a mod b) (with the full proof, both
> directions), a run on (1071, 462) division by division, and why it terminates with a bound on
> the number of steps.

Nobody edited its slides afterwards. Press → to step through it. Its source, with notes on what
each slide shows, is in the skill's folder, under
[examples/euclid](https://github.com/puppis/zoomdown/tree/main/editing/skills/zoomdown-slide-design/examples/euclid).

## Set up the skill

The skill is the folder `editing/skills/zoomdown-slide-design` of ZoomDown
([on GitHub](https://github.com/puppis/zoomdown/tree/main/editing/skills/zoomdown-slide-design)).
How it gets to your assistant depends on where the assistant runs:

- **Claude Code and Codex** run on your computer. The desktop app's setup sets them up
  ([Set up the command, editors and AI assistants](desktop.html#set-up-the-command-editors-and-ai-assistants)),
  and so does one command of a [full copy of ZoomDown](getting-started.html#or-get-a-full-copy-of-zoomdown).
- **The Claude and ChatGPT apps** take the skill as a zip file that you upload; the desktop app's
  setup makes the zip and shows you where it is.

Either way, the setup has two parts: the skill, and a **standing instruction**, a sentence that
the assistant reads at the start of every conversation. An assistant picks a skill by its
description, which covers decks and any change to a `.zd` file. So the assistant often uses the
skill on its own, even when you only ask for a change to a deck and don't say ZoomDown, as in
*shorten the title of the proof slide in my deck*. The standing instruction makes this a rule:

> Files with the extension .zd are ZoomDown decks (zooming slides). Whenever a task involves a .zd file, even a small change to one, or asks for a ZoomDown deck, use the zoomdown-slide-design skill: read it before you write or change the deck.

The same sentence is in the file `editing/skills/instruction.md`.

### Claude Code and Codex

You need a full copy of ZoomDown, and Claude Code or Codex installed. If you installed the
assistant before you ran `npm run setup`, its setup is done already. Otherwise, in a terminal, go
into the folder `ZoomDown` and type:

```bash
npm run setup:ai
```

For each of the two assistants that it finds on your computer, the command:

1. links the skill's folder into the assistant's skills: `~/.claude/skills/` for Claude Code,
   `~/.agents/skills/` for Codex. Through the link, `git pull` in the folder `ZoomDown` updates
   the skill as well. Where a disk takes no links, the command copies the folder instead, says
   so, and replaces that copy each time it runs;
2. adds the standing instruction to the assistant's own instructions: `~/.claude/CLAUDE.md` for
   Claude Code, `~/.codex/AGENTS.md` for Codex. It writes the sentence between two marker lines
   and leaves the rest of the file as it is;
3. lists the programs that the skill's checks use and that are missing, with what to install.

Then start a new session of the assistant. Running the command again changes nothing that is
already in place. After `--`, it takes a few options: `--list` shows which assistants it finds and
whether they are set up, `--only claude` or `--only codex` sets up one of them,
`--no-instruction` leaves the instruction files alone, and `--remove` takes out the links and the
instruction again:

```bash
npm run setup:ai -- --list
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

The skill changes with new versions of ZoomDown. In a full copy, `git pull` updates it for
Claude Code and Codex, through the links; run `npm run setup` after it anyway, as
[Update a full copy](getting-started.html#update-a-full-copy) says, since it also refreshes a copy
made where a disk takes no links, and the zip for the apps. A zip uploaded to an app stays as it
was. When the skill has changed since its last run, `npm run setup` says so under **To do by
hand** and makes the zip again: remove the skill from the app, and upload the new zip. Without a
full copy, download the new zip from this page. If you use both the Claude desktop app and
Claude Code, Claude Code may also list the copy you uploaded to the app, next to the one it
links: keep that copy up to date too, or remove it from the app.

### Use the skill

The assistant now uses the skill whenever you ask for a ZoomDown deck or work on a `.zd` file.
You can also call it by name: `/zoomdown-slide-design` in Claude Code, `$zoomdown-slide-design`
in Codex, or `@` followed by its name in ChatGPT.

To check a deck, the skill runs commands: Python to lint the source, ZoomDown to load the deck,
and a browser to look at it. The browser is the assistant's own browser tool when it has one, or
else Chrome, driven by a script of the skill that needs Node 22 or later. Claude Code and Codex
run these commands on your computer, once the programs are installed. An app that runs code in a
sandbox of its own may lack some of them: the assistant then says what it could not check, and
you open the deck yourself with `zoomdown serve`.

## Ask for a deck

Describe the content as you would to a colleague: the topic, what the audience already knows, how
long the talk is, and the parts it must cover, as the request for the deck above does.

For anything you leave out, the assistant picks a default: slides of 16 by 9, the skill's own
colors and sizes, about one stop per minute of talk. Its report says what it chose: it gives the
plan of the deck and what each color means, and lists what it left out and what it could not
check.

It works better when you:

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

For such a revision, the skill records where every element stands, looks over the deck on
contact sheets (four slides to a picture), and fixes what its layout check reports: edges that
almost line up, frames a little higher than their neighbors, labels of one row on several
baselines, titles off the margin, text crowded above the bottom line or under a frame, a label
touching an icon. It then compares the new positions with the old ones, so that nothing moves
that should not.

## What to check

- The content. The skill checks how the deck looks, not whether a proof or a number is right.
- The length. A first deck often has more clicks than the talk has minutes: ask for a shorter
  plan, or for fewer clicks.
- The wording. It is plain, but it may not sound like you: read each slide aloud.
