---
title: Write decks with an AI assistant
description: A skill that teaches AI assistants (Claude, ChatGPT, Codex) to write ZoomDown decks from a description of their content, and to revise or convert existing ones. It is a work in progress; a deck it wrote shows what it can do.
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

## Install the skill

The skill is the folder `editing/skills/zoomdown-slide-design` of ZoomDown
([on GitHub](https://github.com/puppis/zoomdown/tree/main/editing/skills/zoomdown-slide-design)).
Install it for your assistant:

- **Claude Code.** From a copy of ZoomDown, link the folder into your skills, for every project:

  ```bash
  ln -s "$PWD/editing/skills/zoomdown-slide-design" ~/.claude/skills/zoomdown-slide-design
  ```

  or copy it into a project's `.claude/skills/` folder, to use it there only.
- **The Claude apps.** Zip the folder, with the folder itself at the top of the zip, and upload
  the zip where you manage your skills.
- **Codex.** From a copy of ZoomDown, link the folder into your skills, for every project:

  ```bash
  mkdir -p ~/.agents/skills
  ln -s "$PWD/editing/skills/zoomdown-slide-design" ~/.agents/skills/zoomdown-slide-design
  ```

  or copy it into a repository's `.agents/skills/` folder, to use it there only.
- **ChatGPT.** Zip the folder in the same way. In ChatGPT, choose **Plugins** in the sidebar,
  then the **Skills** tab, **Add** and **Upload from your computer**. At present, ChatGPT offers
  skills on its Business, Enterprise, Healthcare and Edu plans.

A copy you upload to an app doesn't follow changes to the folder: upload the zip again when the
skill changes.

The assistant then uses the skill whenever you ask for a ZoomDown deck. It often uses it also
when you only ask for a change to a `.zd` file and don't say ZoomDown, as in *shorten the title
of the proof slide in my deck*: Claude Code and Codex, for instance, read the skill on their own
before they change the deck. If your assistant doesn't, call the skill by name:
`/zoomdown-slide-design` in Claude Code, `$zoomdown-slide-design` in Codex, or `@` followed by its
name in ChatGPT. To make it a rule, add a sentence such as *Use the zoomdown-slide-design skill
whenever you work on a .zd file* to the assistant's standing instructions: `~/.claude/CLAUDE.md`
for Claude Code, `~/.codex/AGENTS.md` for Codex, the custom instructions in ChatGPT's settings.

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

## What to check

- The content. The skill checks how the deck looks, not whether a proof or a number is right.
- The length. A first deck often has more clicks than the talk has minutes: ask for a shorter
  plan, or for fewer clicks.
- The wording. It is plain, but it may not sound like you: read each slide aloud.
