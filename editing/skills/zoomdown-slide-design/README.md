# zoomdown-slide-design: a skill for designing ZoomDown decks

Describe your talk to Claude, ChatGPT or Codex. You can specify the audience, length, aspect
ratio and theme or leave those choices to the assistant. It organizes your ideas into a tree of
slides, chooses a layout for each relationship and checks what the audience will see. It uses
the flow of text, layouts and relative positions to arrange elements, with coordinates where needed.

The decks require ZoomDown 0.9.17 or later. The same folder works with all three assistants
because it follows the open [Agent Skills](https://agentskills.io) format.

**Seeing the deck.** With ZoomDown's tools for assistants (`zoomdown mcp`; `zoomdown mcp --config`
prints how to add them to each assistant), the assistant opens the deck once and, after each edit,
gets the errors and the layout check as text, and pictures of only the stops that changed.
Without them it uses a browser tool or `scripts/check_deck.mjs`.

## Files

| File | What it is |
| --- | --- |
| `SKILL.md` | the skill: principles, the design process, house style, checks |
| `references/patterns.md` | the catalog of patterns (relationship → layout → markup), anti-patterns, checklist |
| `references/markup.md` | the markup cookbook: layouts, relative placement, tiles, steps, styles, traps |
| `references/evidence.md` | why the rules hold: published advice, the author's earlier zooming lectures, reviews |
| `references/viewing.md` | looking at a deck with ZoomDown's tools for assistants (`zoomdown mcp`): the loop of edit, check and changes, and a budget of pictures |
| `assets/theme.yaml` | the theme a new deck extends: colors by meaning, sizes, spacings, table look |
| `assets/starter.zd` | the skeleton of a new deck |
| `assets/gallery.zd` | every pattern rendered: `zoomdown serve assets/gallery.zd` |
| `scripts/lint_zd.py` | source lint: coordinates on text, sizes on blocks, hex colors, long titles, wordy slides, deep trees, chains of pages, flags left from editing |
| `scripts/layout_check.js` | run in the page of a loaded deck: text leaving its slide, overlaps, unreadable tiles, text outside its view on a long slide, chains of pages, stops; then warnings on alignment and spacing (EDGE, LEVEL, BASELINE, MARGIN, CRAMPED, OVERLAP) |
| `scripts/check_deck.mjs` | the layout check without a browser tool: loads the deck in Chrome without a window, prints the report, and saves a picture of every stop (`--shots`), contact sheets of four slides to a picture (`--sheets`), only some slides (`--slides`), or every element's box as JSON (`--geometry`) (Node 22 or later) |
| `scripts/geometry.js` | run in the page: every element's box per slide, as JSON |
| `scripts/compare_geometry.mjs` | two geometry files, before and after a revision: what moved, and by how much |
| `agents/openai.yaml` | the name and description that ChatGPT and Codex show in their lists of skills |
| `examples/euclid/` | a deck the skill wrote from a one-sentence request, as it wrote it, with what it shows |
| `evals/` | tests with their grading criteria (Claude Code's `claude plugin eval .` runs them, with and without the skill): the request for the Euclid deck, and a revision of a deck with faults of alignment and spacing |

## Install

[Write decks with an AI assistant](https://puppis.github.io/zoomdown/ai-assistants.html#set-up-the-skill)
explains the setup step by step, for each assistant.

**Claude Code and Codex.** In a full copy of ZoomDown (cloned with Git), `npm run setup` sets the
skill up along with the rest; to set up the skill alone, run

```bash
npm run setup:ai
```

It links this folder into `~/.claude/skills/` for Claude Code and into `~/.agents/skills/` for
Codex, so that `git pull` updates the skill. It adds the standing instruction of
`editing/skills/instruction.md` to `~/.claude/CLAUDE.md` and `~/.codex/AGENTS.md`, between two
marker lines, and it lists the programs that the checks need and that are missing.
`npm run setup:ai -- --remove` undoes all of it; `npm run setup:ai -- --help` lists the other
options. To use the skill in one project only, copy
this folder into the project's `.claude/skills/` or `.agents/skills/` instead. You can then also
name the skill: `/zoomdown-slide-design` in Claude Code, `$zoomdown-slide-design` in Codex.

**The Claude apps and ChatGPT.** Upload the zip that the documentation offers
(`npm run setup:ai -- --zip` makes the same one): in Claude, **Plugins ▸ Add ▸ Upload
plugin**; in ChatGPT, **Plugins ▸ Skills ▸ Add ▸ Upload from your computer** (at present on its
Business, Enterprise, Healthcare and Edu plans). Then paste the standing instruction into the
app's settings: **Settings ▸ Your Claude ▸ Instructions** in Claude, **Settings ▸ Personalization
▸ Custom instructions** in ChatGPT. An uploaded copy does not follow changes to the folder:
upload the new zip when the skill changes. In ChatGPT, you can also pick the skill by typing `@`.

Assistants pick a skill by its description, and this one also covers any change to a `.zd` file.
So the assistant often uses the skill when you only ask for a change to a deck and don't say
ZoomDown (*shorten the title of the proof slide in my deck*); Claude Code and Codex, for
instance, read the skill on their own before they change the deck. The standing instruction
makes it a rule.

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
