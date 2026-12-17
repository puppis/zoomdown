# Why the rules hold

The skill's rules come from three places: published advice on scientific talks and on learning
from slides, a study of the author's earlier zooming lectures, and the author's reviews of
converted decks and of the ZoomDown tour. This file gives the reasons, so that a case the rules
do not cover can be decided the same way. Numbers in brackets point to the sources at the end.

## Published advice

**One message, one idea per view.** A talk serves one message; anything that does not serve it
goes [1][3]. Decide that message first and build toward it [8]. One idea per slide,
about a minute each [1][2][10][12]. A talk is not the paper: it gives intuition and the wish to
read more; details and backup go elsewhere [3][8], which in ZoomDown is a child off the main
path.

**Few words, shown when spoken.** Working memory holds about four units: at most four items of at
most two lines [16]; 20 to 40 words per frame, never smaller fonts [10]. Learners do better when
irrelevant material is cut (coherence), when labels sit next to what they label (spatial
contiguity), when each element appears as it is discussed (temporal contiguity), when a process
is split into presenter-paced steps (segmenting), and when the parts and names are introduced
before the process that uses them (pre-training) [15]. Printing the presenter's script hurts;
printing technical terms, formulas and names helps [15]. Content that disappears must be held in
memory, so keep what matters on screen or bring it back [18][19].

**Titles that say something.** A short sentence that states the point makes a better title than
a topic label [2][5][12]. The evidence for this is modest, though [6]. The same advice pairs each
such title with a picture as evidence; do not force a picture onto a slide that does not need one
[6]. With ZoomDown's 80-point titles a full sentence does not fit, so the skill keeps titles short
and specific and puts the claim on the slide's first line.

**Reveal cumulatively, and only to pace.** Build a slide one element at a time as you speak, and
keep what appeared [15][16][17]. Reveals do not fix a crowded slide; rewriting does [4][10][14].
Overlays (successive versions of one figure, shown click by click) suit small changes to one
complex figure [11][12].

**Animate change, nothing else.** Animation helps when it shows a change in the subject (a run, a
structure evolving, information flowing), slowly, schematically and with the changing part
marked; a sequence of static states often works as well [18][20]. Decorative animation and
transitions distract [2][10].

**Color by meaning.** Black and neutrals by default; color to highlight or to encode a meaning
fixed for the whole deck [10][11][12][16][21]. Three or four encoded categories at most [23].
About one man in twelve has a red-green deficiency: avoid red against green, prefer palettes made
for color-blind viewers (Okabe-Ito), vary lightness, and never let color be the only cue: add a
shape, a label, a position, a line style [22][23][26].

**Show, do not tell.** Most slides should pair text with a figure, a table or a diagram [2][12][13];
label every picture [11]; give each icon one meaning and reuse it [12][13]; use tables for
comparisons [11][16]; no chartjunk or template clutter [7][14][21]. Align to a grid, group by
proximity, repeat positions of recurring elements [10][16][24]. Bullet hierarchies hide cause and
effect: show the links explicitly [7].

**Mathematics and computer science.** Introduce notation early and recall it where it is used;
minimal, distinct notation [9][11][14]. State results by name and say what they mean in words
[10][11]. Sketch a proof's structure and do one key step carefully; say what you omit [11][14].
Hierarchical proofs, top-level steps with sub-proofs on demand, map onto zoom levels [35].
Examples are the main weapon: when time is short, drop the general case, not the example [3];
a running example helps [12]. A worked example, a solution shown step by step, teaches newcomers
better than a problem to solve, and less so as they grow expert [30]. Comparing cases side by side
teaches well [36]. Make algorithms
concrete with a run on an example; keep the pseudocode short, put it beside the state it changes,
and at each step mark the line that acts [10][12][15][18][37].

**Zooming presentations.** Spatial layouts are rated better organized and help presenters convey
structure, but they do not by themselves improve recall [25][27][28]: zoom buys orientation, not
learning. So the canvas layout should follow the content's structure [25][28]. The pattern is overview,
zoom into one topic, zoom out, next topic [28][29][31]. Most good canvases use three levels at
most [28]. Rotation is decorative and harms spatial memory [28]. Camera moves should be calm, and
each should mean something [16][29][32]. Never land on a view without landmarks, elements that
tell viewers where they are [33]. Recall the
definitions a child needs, since the parent's text is off screen [19]. Use zoom for close-ups of
intricate figures and for details on demand [10][31]. Some viewers are sensitive to motion: keep
moves short and purposeful [26][34].

## The author's earlier zooming lectures

A study of twelve lectures made with Slajdomat (the zooming tool that inspired ZoomDown; 340
slides, about 1,600 stops) found what worked and what did not.

What worked:

- The front page is a map of the lecture that fills in as the lecture goes: newspaper columns of
  section tiles, a numbered grid of sections, a concept tree growing out of the title's key word,
  a taxonomy split, a hub with its components around it.
- Tiles sit next to the words they detail: under a list item or a term, under each side of a
  "versus", under each branch of a proof tree, in a corner for a quiz or an aside. A word can be
  a portal: the tile lies on the word and the child's title is that word.
- Contrast is parallel columns with matching rows; the same template is reused across sibling
  variants; **gray marks what is inherited, black what is new**.
- Categories are line-split trees, grids of labeled cells, or axes of a classification.
- Algorithms are code on the left and a run on the right (a space-time diagram, a graph), or a
  flipbook of steps. Proofs are theorem and lemma labels with an induction tree whose base and
  step are tiles.
- Color is semantic: red crosses for failure, green for success and replies, one color per
  message in a run, a yellow highlighter on changed lines, the same color for a phrase and its
  symbol.
- Trees are shallow (mostly one or two levels below the root); siblings are visited one after
  another, without a return to the parent between them, and the map is revisited at section
  boundaries.
- Long sections are chains of overlapping pages: child slides of one size, each overlapping half
  of the one before, so that the camera pans from one to the next. Examples: an algorithm as four pages down one column of
  the front page (the idea, its data, a round, its cost), an architecture continued by a second
  page half a page lower, three warm-up cases each half a page right of the one before. The
  camera pans, each view keeps the end of the previous page, and the column reads as one page on
  the map.

What did not work, and became rules:

- Front pages and inline tiles too small to read: only the headings carried the map.
- Titles wider than their tiles, cut at the edge.
- Content bleeding past a frame; neighbor tiles peeking into a view.
- Sibling titles in inconsistent styles and sizes.
- Overfull text slides and tables; memes that carry no content.

## The author's reviews

From converting lectures to ZoomDown and reviewing the result:

- Lose nothing silently; compress by encoding, nesting, splitting or demoting. Parents are maps,
  children give depth; one idea per frame; three or four items per frame; diagrams and tables
  instead of prose; specific titles; the deck's styles only.
- One set of text sizes for the whole deck; never shrink text to fit, change the layout.
- A child's title is its own `step=-1` caption, the same size everywhere; no parent caption
  repeating it.
- No arrows between tiles.
- One table look for every table.
- Relative placement over coordinates, above all for text.
- Gaps by three named spacings. Write an attribute only where it changes the result.
- Succinct text. Show the ideas that figures support, not every figure.
- A node of the plan that needs long text or many elements is best shown as one continuous flow
  that the camera moves along. There are two ways to do it: sibling pages that partly overlap, or
  one slide whose viewport moves down at clicks (`[[move-viewport]]`, a feature designed with the
  author). Both are very convenient for organizing long sections of a talk.

From a review of the ZoomDown tour deck:

- Overviews must be readable at a glance: larger headings, one recognizable visual per topic.
- Put a cue (a short line that says what the next click does) next to the thing that will change, not in a footer; mark where a moving object
  starts.
- A demonstration that mixes many kinds of element is hard to read: a 2 × 2 grid of clear text
  shows a grid better than a medley; separate examples visually (drawn lines, space, headings).
- Things placed in a row read as a sequence: separate what is not one.
- Pale text and thin pale lines vanish; contrast matters.
- Keep wording plain; drop phrases that say nothing ("saved next to"); never leave a box placed
  for no visible reason.
- Give the last view a finish, such as a next step, rather than the opening view as it was at
  the start.

## Sources

1. Bourne, *Ten Simple Rules for Making Good Oral Presentations* (2007), https://journals.plos.org/ploscompbiol/article?id=10.1371/journal.pcbi.0030077
2. Naegle, *Ten simple rules for effective presentation slides* (2021), https://journals.plos.org/ploscompbiol/article?id=10.1371/journal.pcbi.1009554
3. Peyton Jones, *How to give a great research talk*, https://www.microsoft.com/en-us/research/academic-program/give-great-research-talk/
4. Patterson, *How to Give a Bad Talk*, https://people.eecs.berkeley.edu/~pattrsn/talks/BadTalk.pdf
5. Alley, Garner et al., assertion-evidence research, https://www.assertion-evidence.com/
6. Farkas, *A brief assessment of Michael Alley's ideas* (2010), https://faculty.washington.edu/farkas/dfpubs/Farkas-Assessment%20Of%20Alleys%20Slide%20Design.pdf
7. Tufte, *PowerPoint Does Rocket Science*, https://www.edwardtufte.com/notebook/powerpoint-does-rocket-science-and-better-techniques-for-technical-reports/
8. Tao, *Talks are not the same as papers*, https://terrytao.wordpress.com/career-advice/talks-are-not-the-same-as-papers/
9. Halmos, *How to talk mathematics*, Notices of the AMS
10. Beamer User Guide, *Guidelines for Creating Presentations*, https://ctan.org/pkg/beamer
11. Parberry, *How to Present a Paper in Theoretical Computer Science*, https://www.cvast.tuwien.ac.at/sites/default/files/research-tips/speaker.pdf
12. Eisner, *How to give a talk*, https://www.cs.jhu.edu/~jason/advice/how-to-give-a-talk.html
13. Elkan, advice on speaking, https://cseweb.ucsd.edu//~elkan/254/speaking.html
14. Viray and Voight, *Practical tips for giving and preparing a talk*, https://b-viray.github.io/resources/talktips.html
15. Mayer, *Research-Based Principles for Designing Multimedia Instruction* (2023), https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-research-based-principles-for-designing-multimedia-instruction-mayer.pdf
16. Kosslyn et al., *PowerPoint Presentation Flaws and Failures* (2012), https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2012.00230/full
17. Ito and Ichikawa, cumulative presentation and learning (2026), https://www.tus.ac.jp/en/mediarelations/archive/20260709_1132.html
18. Tversky, Morrison and Bétrancourt, *Animation: can it facilitate?* (2002), https://hci.stanford.edu/courses/cs448b/papers/Tversky_AnimationFacilitate_IJHCS02.pdf
19. Cognitive load theory and transient information, https://researchers.mq.edu.au/en/publications/cognitive-load-theory-and-the-effects-of-transient-information-on/
20. Höffler and Leutner, *Instructional animation versus static pictures: a meta-analysis* (2007)
21. Rougier, Droettboom and Bourne, *Ten Simple Rules for Better Figures* (2014), https://journals.plos.org/ploscompbiol/article?id=10.1371/journal.pcbi.1003833
22. Okabe and Ito, *Color Universal Design*, https://jfly.uni-koeln.de/color/
23. Datawrapper, *Visualizing data for colorblind readers*, https://www.datawrapper.de/blog/colorblindness-part2
24. Reynolds, *Presentation Zen*, chapter 6 (contrast, alignment, repetition, proximity)
25. Good and Bederson, zoomable slide presentations (CounterPoint), https://drum.lib.umd.edu/items/4e47e353-235e-4be1-a1bd-fbc31455b60e
26. CUNY accessibility guide: Prezi, https://guides.cuny.edu/accessibility/prezi
27. Moulton, Türkay and Kosslyn, PowerPoint, Prezi and oral presentations (PLOS ONE 2017), https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0178774
28. Lichtschlag et al., Fly (CHI 2009) and *Canvas Presentations in the Wild* (CHI EA 2012), https://hci.rwth-aachen.de/Fly
29. Prezi, *Mastering the Prezi Zoom*, https://prezi.com/blog/mastering-the-prezi-zoom/
30. Atkinson, Derry, Renkl and Wortham, learning from worked examples (2000); Kalyuga, expertise reversal (2007)
31. Shneiderman, *The Eyes Have It* (1996)
32. Wilke, *My gripes with Prezi*, https://clauswilke.com/blog/2013/08/21/my-gripes-with-prezis-and-some-suggestions-for-making-good-prezi-presentations/
33. Jul and Furnas, "desert fog" in zoomable interfaces (UIST 1998)
34. W3C, *Understanding WCAG 2.3.3: Animation from Interactions*, https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html
35. Lamport, *How to Write a 21st Century Proof*, https://www.microsoft.com/en-us/research/wp-content/uploads/2016/12/How-to-Write-a-21st-Century-Proof.pdf
36. Alfieri, Nokes-Malach and Schunn, learning through case comparisons (2013); Rittle-Johnson, Star and Durkin, compare and explain (2020)
37. Hundhausen, Douglas and Stasko, *A Meta-Study of Algorithm Visualization Effectiveness* (2002)
