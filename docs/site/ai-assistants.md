---
title: Write decks with an AI assistant
description: A skill for Claude that writes ZoomDown decks from a description of their content, and revises or converts existing ones. It is a work in progress; a deck it wrote shows what it can do.
---

ZoomDown comes with a **skill** for Claude, Anthropic's AI assistant: instructions and two small
checking tools that teach Claude to write good decks in ZoomDown's markup. You describe the
content of a talk, and Claude writes the deck. It plans the talk as slides inside slides, picks a
layout for each relation between ideas (a detail beside what it details, a contrast in two
columns, cases in a grid, a long proof that scrolls), places everything by the flow and by
relations rather than by coordinates, and looks at every stop before it hands the deck over. It
can also revise a deck you have, or turn lecture notes or existing slides into a deck.

**The skill is a work in progress.** It is new and it still changes. What it writes is a first
draft to read and correct, not a finished talk: look at every slide, and expect to learn how to
ask for what you want.

## A deck it wrote

[Open the deck ↗](euclid.html)

Claude wrote this deck with the skill from this request alone:

> Make me a ZoomDown deck (slides.zd) for a 10-minute part of a first-year lecture on Euclid's
> algorithm: the algorithm, why gcd(a, b) = gcd(b, a mod b) (with the full proof, both
> directions), a run on (1071, 462) division by division, and why it terminates with a bound on
> the number of steps.

Nobody edited its slides afterwards. Press → to go through it. Its source, and what each slide shows, are
in the skill's folder, under
[examples/euclid](https://github.com/puppis/zoomdown/tree/main/editors/claude/zoomdown-slide-design/examples/euclid).

## Install the skill

The skill is the folder `editors/claude/zoomdown-slide-design` of ZoomDown
([on GitHub](https://github.com/puppis/zoomdown/tree/main/editors/claude/zoomdown-slide-design)).

- **Claude Code.** From a copy of ZoomDown, link the folder into your skills, for every project:

  ```bash
  ln -s "$PWD/editors/claude/zoomdown-slide-design" ~/.claude/skills/zoomdown-slide-design
  ```

  or copy it into a project's `.claude/skills/` folder, to use it there only.
- **The Claude apps.** Zip the folder, with the folder itself at the top of the zip, and upload
  the zip where you manage your skills.

Claude then uses the skill whenever you ask for a ZoomDown deck.

## Ask for a deck

Describe the content as you would to a colleague: the topic, what the audience already knows, how
long the talk is, and the parts it must cover.

> Make a deck for a 20-minute lecture on Paxos for my distributed systems course: the problem,
> the two phases, a run with a competing proposer, and why it is safe but not live.

What you do not say, Claude chooses: slides of 16 by 9, the skill's own colors and sizes, about
one stop per minute of talk. It says what it chose, and its report gives the plan of the deck,
what each color means, what it left out and what it could not check.

It works better when you:

- point it to the settings file or a deck of the same course, so that the new slides look like
  the others: *extend `../course.yaml`*;
- say what must stay word for word (a definition, a theorem) and what it may leave out;
- ask for the plan of the deck first, correct it, and only then ask for the deck.

## Revise or convert slides

> Revise `slides.zd`: the run on the second slide is too dense. Split it, and keep the rest as
> it is.

> Turn `notes/consensus.md` into a ZoomDown deck that extends `../course.yaml`.

When it converts slides or notes, the skill keeps every definition, result and example. It
shortens prose by drawing it, by moving details into slides of their own or onto later clicks,
and it lists whatever it leaves out.

## What to check

- The content. The skill checks how the deck looks, with ZoomDown's own checks; it does not know
  whether a proof or a number is right.
- The length. A first deck often has more clicks than the talk has minutes: ask for a shorter
  plan, or for fewer clicks.
- The wording. It is plain, but it may not be yours: read each slide aloud.
