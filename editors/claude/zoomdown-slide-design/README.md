# zoomdown-slide-design: a Claude skill for designing ZoomDown decks

With this skill, Claude writes ZoomDown decks the way a careful lecturer would. It plans the
content as a tree of slides and picks a layout for each relationship between ideas. The markup
places elements by flow, layouts and relations rather than by coordinates. Then it checks what
the audience will see. You describe the technical content and add directives only where you
want something different from the defaults (audience, length, aspect, theme). The decks it
writes need ZoomDown 0.9.7 or later.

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
| `examples/euclid/` | a deck the skill wrote from a one-sentence request, as it wrote it, with what it shows |
| `evals/` | the request for the Euclid deck as a test, with its grading criteria (`claude plugin eval .` runs it, with and without the skill) |

## Install

**Claude Code.** Link the folder into your skills, for every project:

```bash
ln -s "$PWD/editors/claude/zoomdown-slide-design" ~/.claude/skills/zoomdown-slide-design
```

or copy it into a project's `.claude/skills/` to use it there only. Claude then uses it whenever
you ask for a ZoomDown deck; you can also name it (`/zoomdown-slide-design`).

**Claude apps.** Zip the folder (with the folder itself at the top of the zip) and upload it
where you manage your skills.

## Use

Describe the content of the talk. This is the exact request, given with nothing else, that
produced `examples/euclid/slides.zd`:

> Make me a ZoomDown deck (slides.zd) for a 10-minute part of a first-year lecture on Euclid's
> algorithm: the algorithm, why gcd(a, b) = gcd(b, a mod b) (with the full proof, both
> directions), a run on (1071, 462) division by division, and why it terminates with a bound on
> the number of steps.

The skill writes the deck with a plan comment at its top, lints it, loads it, runs the layout
check, looks at every stop, and reports the tree, the colors, what it dropped or demoted and what
it could not check.
