# zoomdown-slide-design: a skill for designing ZoomDown decks

With this skill, an AI assistant (Claude, ChatGPT or Codex) writes ZoomDown decks the way a
careful lecturer would. It plans the content as a tree of slides and picks a layout for each
relationship between ideas. The markup places elements by flow, layouts and relations rather
than by coordinates. Then it checks what the audience will see. You describe the technical
content and add directives only where you want something different from the defaults (audience,
length, aspect, theme). The decks it writes need ZoomDown 0.9.7 or later.

The skill follows the open [Agent Skills](https://agentskills.io) format, so the same folder
works with Claude and with OpenAI's ChatGPT and Codex.

## Files

| File | What it is |
| --- | --- |
| `SKILL.md` | the skill: principles, the design process, house style, checks |
| `references/patterns.md` | the catalog of patterns (relationship → layout → markup), anti-patterns, checklist |
| `references/markup.md` | the markup cookbook: layouts, relative placement, tiles, steps, styles, traps |
| `references/evidence.md` | why the rules hold: published advice, the author's earlier zooming lectures, reviews |
| `assets/theme.yaml` | the theme a new deck extends: colors by meaning, sizes, spacings, table look |
| `assets/starter.zd` | the skeleton of a new deck |
| `assets/gallery.zd` | every pattern rendered: `zoomdown serve assets/gallery.zd` |
| `scripts/lint_zd.py` | source lint: coordinates on text, sizes on blocks, hex colors, long titles, wordy slides, deep trees, chains of pages |
| `scripts/layout_check.js` | run in the page of a loaded deck: text leaving its slide, overlaps, unreadable tiles, text outside its view on a long slide, chains of pages, stops |
| `scripts/check_deck.mjs` | the layout check without a browser tool: loads the deck in Chrome without a window, prints the report and saves a picture of every stop (Node 22 or later) |
| `agents/openai.yaml` | the name and description that ChatGPT and Codex show in their lists of skills |
| `examples/euclid/` | a deck the skill wrote from a one-sentence request, as it wrote it, with what it shows |
| `evals/` | the request for the Euclid deck as a test, with its grading criteria (Claude Code's `claude plugin eval .` runs it, with and without the skill) |

## Install

**Claude Code.** Link the folder into your skills, for every project:

```bash
ln -s "$PWD/editing/skills/zoomdown-slide-design" ~/.claude/skills/zoomdown-slide-design
```

or copy it into a project's `.claude/skills/` to use it there only. Claude then uses it whenever
you ask for a ZoomDown deck; you can also name it (`/zoomdown-slide-design`).

**Claude apps.** Zip the folder (with the folder itself at the top of the zip) and upload it
where you manage your skills.

**Codex.** Link the folder into your skills, for every project:

```bash
mkdir -p ~/.agents/skills
ln -s "$PWD/editing/skills/zoomdown-slide-design" ~/.agents/skills/zoomdown-slide-design
```

or copy it into a repository's `.agents/skills/` to use it there only. Codex then uses it
whenever you ask for a ZoomDown deck; you can also name it (`$zoomdown-slide-design`).

**ChatGPT.** Zip the folder as for the Claude apps. In ChatGPT, choose **Plugins** in the
sidebar, then the **Skills** tab, **Add** and **Upload from your computer**. At present, ChatGPT
offers skills on its Business, Enterprise, Healthcare and Edu plans. It uses the skill when you
ask for a deck; you can also pick it by typing `@`.

An uploaded copy does not follow changes to the folder: upload the zip again when the skill
changes.

Assistants pick a skill by its description, and this one also covers any change to a `.zd` file.
So the assistant often uses the skill when you only ask for a change to a deck and don't say
ZoomDown (*shorten the title of the proof slide in my deck*); Claude Code and Codex, for
instance, read the skill on their own before they change the deck. To make it a rule, add a
sentence such as *Use the zoomdown-slide-design skill whenever you work on a .zd file* to the
assistant's standing instructions: `~/.claude/CLAUDE.md` for Claude Code, `~/.codex/AGENTS.md`
for Codex, the custom instructions in ChatGPT's settings.

## Use

Describe the content of the talk. This is the exact request, given with nothing else, that
produced `examples/euclid/slides.zd`:

> Make me a ZoomDown deck (slides.zd) for a 10-minute part of a first-year lecture on Euclid's
> algorithm: the algorithm, why gcd(a, b) = gcd(b, a mod b) (with the full proof, both
> directions), a run on (1071, 462) division by division, and why it terminates with a bound on
> the number of steps.

The skill writes the deck with a plan comment at its top, lints it, loads it, runs the layout
check, looks at every stop, and reports the tree, the colors, what it dropped or demoted and what
it could not check. To load the deck, the assistant needs to run commands: Python for the lint,
ZoomDown, and a browser tool or Node with Chrome for the rest. Claude Code and Codex run commands
on your computer, so they can do all of it once these are installed. Where some are missing, as
in a chat app that runs code in its own sandbox, the assistant lints the deck and says what it
could not check; open the deck yourself with `zoomdown serve slides.zd`.
