---
title: Focus-only decorations
description: Elements that appear only while their slide is focused, such as an opaque local canvas.
---

<a class="try" href="tour.html#slide=focus">Open in the tour ↗</a>

```markdown
[[rectangle: #paper at=center:(10,5.625) width=20 height=11.25 fill-color="#1E293B" fill-opacity=1 stroke-width=0 focus-only=true]]

## Decorations visible only in focus

[This caption fades in with focus and out when the camera leaves]{#caption x=0.65 y=5.025 width=19 focus-only=true color=TEAL}
```

Static text, math, images, listings, shapes, icons, tables, charts and groups with `focus-only=true` fade in when their
slide is focused and out when the camera leaves, including to a child. They are drawn behind the
slide's ordinary content, still take part in layout and can anchor other elements.

The typical use is an opaque local canvas with its heading: while the slide is focused the parent's
text cannot show through, and on return the panel disappears so the parent is not covered.

Focus-only elements cannot carry `step`, `hide` or `play`, and `show`/`hide`/`transform`
directives cannot target them. A slide whose region of the parent is empty needs no local canvas.
