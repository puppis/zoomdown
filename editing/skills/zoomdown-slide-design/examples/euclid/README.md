# Example: Euclid's algorithm, written by the skill

This deck was written by Claude with this skill, from one request and nothing else:

> Make me a ZoomDown deck (slides.zd) for a 10-minute part of a first-year lecture on Euclid's
> algorithm: the algorithm, why gcd(a, b) = gcd(b, a mod b) (with the full proof, both
> directions), a run on (1071, 462) division by division, and why it terminates with a bound on
> the number of steps.

Claude read the skill, planned the talk, wrote the markup, and checked it with the lint, the layout
check and a look at every stop. Nothing was edited by hand afterwards, except the path of the theme
(`../../assets/theme.yaml`, the skill's own) and one line of the plan comment. The test is
`evals/euclid-long-argument`.

When the skill gained its alignment rules and checks, the deck was brought in line with them: one
split for its two-column slides (`.split`), the framed lemma and bound written as paragraphs and
indented by the frame's margin (`.inset`), with what follows placed against the frame, the run's
two closing notes on one baseline, and a view of its own for the bound on the last slide, which
was crowded against the closing note.

When the skill gained its rules on composition, the deck followed them too: each part opens on
its title alone, the root's row of tiles stands centered in the room under the hook, the division
in the proof has a small bar beside it, and a claim that left a word alone on its last line was
shortened.

To see it, from the ZoomDown folder:

```bash
zoomdown serve editing/skills/zoomdown-slide-design/examples/euclid/slides.zd
```

or open `slides.zd` in the desktop app (File ▸ Open Deck).

## What it shows

- **A map shown at once.** The root opens on a question, "What is gcd(1071, 462)?", which the run
  answers. Its four tiles are the plan of the section: their titles show from the start, and each
  fills in with its slide once visited, so the talk ends on all of it at a glance.
- **Bare-title openings.** Each part opens on its title alone, its first block at the first click,
  so that the speaker introduces it before anything else is on screen.
- **Rules and a run.** The loop in code sits beside one round written as a formula, with the two
  claims it needs. Each claim is answered by a later part.
- **Steps on a fixed drawing.** The run gives one division per click, the rows aligned on `=` and
  `+`. Beside them, a 1071 × 462 rectangle is cut into squares at the same clicks, the leftover
  strip in the remainder's color, until squares of side 21 tile it all.
- **A long proof on one slide, with a picture.** The proof that a round keeps the gcd runs past
  the bottom of its slide. The division $a = qb + r$ has a bar beside it, two copies of $b$ and the
  remainder, drawn as the run's rectangle is. At the click of the first inclusion, `[[move-viewport: below=#lemma]]` moves the view
  down: the setup stays in view, and the two inclusions stand side by side.
- **A longer argument in three views.** Termination, the halving claim with its two cases in a
  grid, and the bound, boxed, each come in a view of their own. The last view ends on a footnote
  (Lamé) placed against `#BOTTOMLEFT`, that is, at the bottom of that view.
- **Colors with one meaning each.** Teal marks a remainder, purple a common divisor and the gcd,
  and blue the heads of the inclusions and the cases.

## The checks

- `scripts/lint_zd.py`: no warning.
- `scripts/layout_check.js`: no problem and no warning on alignment and spacing. It counts 5 slides and 30 stops. That is more than one
  stop per minute, since a full proof costs about one click per sentence and each part opens on
  its title alone; the previewed map saves the caption clicks and the returns between parts.
