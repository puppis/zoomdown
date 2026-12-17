---
title: Presenting a deck
description: Navigate a deck, point and draw, use a tablet or camera, and customize keyboard shortcuts.
---

<a class="try" href="tour.html#slide=player">Open in the tour ↗</a>

The **player** shows your deck in the desktop app and on exported web pages. The controls work the
same way in both. To save a whiteboard, keep recordings with a deck or draw from a tablet, use the
app.

Click the deck below to try the shortcuts. Press → three times to reach the second slide, then ← to
go back. Hold **Shift** and move the mouse to point. Press **D** and drag to draw, **W** to open
the whiteboard or **O** to see the outline. This example has the camera and recording turned off.

```zoomdown code=hidden caption="The first slide reveals two lines, one click at a time. The second shows a formula."
::: slide {#try width=20}
# Try the player here

This line is there from the start.

This one comes with the first press of →. {step=1}

This one with the second. {step=2}
:::

::: slide {#formula width=20}
# A second slide

$$ e^{i\pi} + 1 = 0 $$

Hold **Shift** and point at the formula, or press **D** and circle it.
:::
```

## Move through the presentation

| Key | What it does |
| --- | --- |
| →, Space or Page Down | the next step |
| ← or Page Up | the step before, playing its animation backwards |
| Home | back to the start |
| A | play the current step again |

The **footer** at the bottom of the window has navigation buttons, the current step number and a
thin progress bar. To go to another step, click the step number, type a new one and press Enter.
Press Esc to leave it unchanged. The **header** at the top shows the current slide and its parents, as in `Talk /
Part one`.

Clicking the slide itself won’t advance the presentation.

A presenter remote works without any setup: its arrows send Page Down and Page Up, and its start
button (F5) turns full screen on and off. See [A presenter remote](manual-player.html#a-presenter-remote)
to test what yours sends.

## Jump to a slide with the outline

Press **O** to open the outline. Child slides appear indented under their parents. Click a slide to
jump to it, then press **O** again to hide the list.

The address changes as you present. To share or bookmark a particular step in a published deck,
copy the address. For example, `https://puppis.github.io/zoomdown/tour.html#step=12` opens the tour
at step 12.

To link to the first step of a slide, use its ID, as in `#slide=results`. For example,
`tour.html#slide=player` opens the slide about the player.

Preview addresses starting with `http://127.0.0.1` or `http://localhost` work only on your
computer. To share a deck, send its published web address.

## Show the presentation full screen

Press **F** to fill the screen and hide the header and footer. Press **Esc** or **F** to leave full
screen.

## Keep an eye on the time

The thin progress bar under the slides shows how far you are into the deck. Press **T** when your
talk begins, and the same bar shows the time instead: it fills up from left to right as the time
passes, and reaches the right edge at the end of the talk. A line of small text in the bottom left
corner says "Timer started (50 minutes)" and fades out after a moment.

In full screen, where the bar under the slides is hidden, the timer's bar stays along the bottom
edge of the screen while the timer runs. It is meant for you alone, and nothing else on the slides
changes. You only have to know where to look.

- Press **T** again to pause the timer, for example during questions. The bar shows the progress
  through the deck again, and in full screen it goes away. Press **T** once more to resume the
  timer where it stopped. The small text tells you how many minutes are left.
- Press **Shift+T** to reset the timer, so that the next **T** starts it from zero.
- A talk lasts 50 minutes unless you change it. Press **,** and choose **Timer** to set its length.

Recordings, videos and PDFs leave the bar out. Anyone who sees your screen, for example in a video
call where you share it, sees it as you do.

## Point with the laser or the spotlight

Hold **Shift** and move the mouse to point with a red **laser** dot. Press **L** to switch to a
**spotlight** that dims everything outside a circle around the pointer. Press **L** again to return
to the laser.

- **Shift + scroll** changes the size of the dot or circle.
- **Shift + drag** underlines or circles something on the slide. Marks stay visible while you hold
  Shift and fade three seconds after you release it.

In settings, you can change how long the marks stay visible or keep them indefinitely.

## Draw on a slide with the pen

Press **D** to turn the pointer into a pencil. Drag to draw. Press **D** again to stop drawing and
follow links.

- Press **1** to **5** or click a colored dot in the footer to start drawing in the deck’s text
  color, red, blue, green or yellow.
- Press **⌘Z** to undo a stroke and **⌘⇧Z** to redo it. On Windows and Linux, use **Ctrl+Z** and
  **Ctrl+Shift+Z**. **Delete** clears the slide.
- A stylus draws even when drawing mode is off. With a pressure-sensitive pen such as an Apple
  Pencil, press harder for a thicker stroke.
- On a touch screen, resting your hand on the screen leaves no marks. Rub a stroke with a fingertip
  to erase it.

When you leave a slide, its pen strokes disappear. Use the whiteboard for notes you want to keep.

## Write on the whiteboard

Press **W** to open a blank **whiteboard**. Draw as you would on a slide. When you need more space,
pan with the arrow keys, the mouse wheel or two fingers on a trackpad. Press **W** again to return
to the same slide and step.

The whiteboard keeps your notes as you move through the deck. Reopen it at any point in the talk.

In the desktop app, press **⌘S** (**Ctrl+S** on Windows and Linux) to save. For
`slides.zd`, ZoomDown creates `slides.whiteboard.json`. The next time you open the deck, you can
still undo or erase the saved strokes. Exported web pages can’t save a whiteboard.

## Show yourself with the camera

Press **C** once to show your camera feed in a corner of the slide. Press it again to fill the
screen, for example to show an object or a blackboard. Press **C** a third time to turn the camera
off. The browser asks for permission the first time.

Move the pointer over the camera feed to move it aside and draw on the area underneath.

## Draw from a tablet

Use a tablet such as an iPad to draw on the current slide. The audience sees your strokes as you
draw, on the computer or projector. A stray touch on the drawing pad won’t change slides.

Connect the tablet and computer to the same network, such as your Wi-Fi.

1. Open the deck in the desktop app. It accepts connections from your network unless you opened
   the deck with `zoomdown open --local`.
2. On the computer, press **,** to open settings. Choose **Tablet**, then **Show the pairing
   code**.
3. Scan the QR code with the tablet’s camera. The drawing pad shows the current slide, pen colors,
   undo and the whiteboard.

If the page won’t open, use the switch above the code to select a numeric address such as
`192.168.1.20`. Some networks can’t find computers by name. If your network blocks connections
between devices, as some hotel and university networks do, [pair over
USB](manual-player.html#pairing-over-a-usb-cable).

Presenter notes appear below the slide on the tablet. On an iPad, turn off Scribble under Settings
▸ Apple Pencil so it won’t interpret quick strokes as handwriting.

If you use the same tablet regularly, [mark it as
trusted](manual-player.html#a-tablet-as-a-drawing-pad) to reconnect without scanning the code.

## Change the keys and the settings

Press **,** or click the gear at the right of the footer to open settings. You can adjust the
pointer and gestures, pen, recording, the timer, tablet, keyboard and advanced options such as
animation speed.

Under **Keyboard**, click a shortcut to remove it. To assign a new one, choose **Add key** and
press the key. Your browser remembers the settings for all decks you open in it.

## All the keys at a glance

| Key | What it does |
| --- | --- |
| →, Space or Page Down; ← or Page Up | next step, step before |
| Home, A | back to the start, play the current step again |
| O, F | the outline, full screen |
| Shift (held), L | the laser or the spotlight, switch between the two |
| D, 1 … 5 | drawing on or off, the pen's color |
| ⌘Z, ⌘⇧Z, Delete | undo, redo, clear the slide |
| W, ⌘S | the whiteboard, save it |
| C | the camera: in a corner, full frame, off |
| T, Shift+T | start or pause the talk timer, reset it |
| R, S | record a talk, film the screen (next page) |
| P, X | print to PDF, export (on the page after next) |
| , | the settings |

The [player manual](manual-player.html) describes every key, setting and tool in full.
