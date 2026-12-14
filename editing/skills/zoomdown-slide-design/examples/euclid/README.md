# Example: Euclid's algorithm, written by the skill

Claude used this skill to create the deck from a single request.

> Make me a ZoomDown deck (slides.zd) for a 10-minute part of a first-year lecture on Euclid's
> algorithm: the algorithm, why gcd(a, b) = gcd(b, a mod b) (with the full proof, both
> directions), a run on (1071, 462) division by division, and why it terminates with a bound on
> the number of steps.

Claude planned the talk, wrote the markup, ran the lint and layout checks, and inspected every
stop. The only manual edits to that first version were the theme path (`../../assets/theme.yaml`)
and one line in the plan comment. See `evals/euclid-long-argument` for the test.

Later revisions applied the new alignment and composition rules. All two-column slides now use
the same split (`.split`). The framed lemma and bound use inset paragraphs (`.inset`), with the
next element aligned to the frame. The two notes at the end of the example share a baseline.
The bound has its own view to leave room for the closing note.

Each part now opens with just its title. The row of tiles is centered below the opening question.
A small bar illustrates the division in the proof. A shorter claim avoids leaving a single word
on the last line.

To preview the deck, run this command from the ZoomDown folder.

```bash
zoomdown serve editing/skills/zoomdown-slide-design/examples/euclid/slides.zd
```

You can also open `slides.zd` in the desktop app (File ▸ Open Deck).

## What it shows

- **An overview.** The root opens on a question, "What is gcd(1071, 462)?", which the worked example
  answers. Its four tiles are the plan of the section: their titles show from the start, and each
  fills in with its slide once visited, so the talk ends on all of it at a glance.
- **Titles first.** Each part opens on its title alone, its first block at the first click,
  so that the speaker introduces it before anything else is on screen.
- **Rules and a run.** The loop in code sits beside one round written as a formula, with the two
  claims it needs. Each claim is answered by a later part.
- **Steps on a fixed drawing.** The run gives one division per click, the rows aligned on `=` and
  `+`. Beside them, a 1071 × 462 rectangle is cut into squares at the same clicks, the leftover
  strip in the remainder's color, until squares of side 21 tile it all.
- **A long proof on one slide, with a picture.** The proof that a round keeps the gcd runs past
  the bottom of its slide. The division $a = qb + r$ has a bar beside it, two copies of $b$ and the
  remainder, drawn as the run's rectangle is. When the first inclusion appears, `[[move-viewport: below=#lemma]]` moves the view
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
