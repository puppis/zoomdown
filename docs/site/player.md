---
title: Presenting a deck
description: Move through a deck, jump with the outline, go full screen, point with the laser or the spotlight, draw with the pen, write on the whiteboard, show the camera, draw from a tablet, and change the keys.
---

<a class="try" href="tour.html#slide=player">Open in the tour ↗</a>

The **player**, the part of ZoomDown that shows a deck, is the same everywhere: in the desktop
app, in the browser with `zoomdown serve`, and in a deck exported as a web page. It has the same
keys and tools everywhere, except for the few that write files next to the deck or need a
connection from a tablet: saving the whiteboard, keeping recorded talks next to the deck, and
drawing from a tablet need the desktop app or `zoomdown serve`. This page goes through the
tools, from moving to the next slide to drawing from a tablet.

You can try the keys on the deck below: click it first, so that it receives the keys. Press →
three times to reach the second slide and ← to come back; then hold **Shift** and move the mouse,
press **D** and drag to draw, **W** for the whiteboard, and **O** for the outline. The decks of
this documentation leave out the camera and recording; everything else works.

```zoomdown code=hidden caption="A deck of two slides: the first shows two lines one press at a time, the second shows a formula."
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
| → or Space | the next step |
| ← | the step before, playing its animation backwards |
| Home | back to the start |
| A | play the current step again |

The bar at the bottom of the window, the **footer**, has the same moves as buttons, with the
number of the current step, and a thin progress bar along its top edge. The line at the top, the
**header**, shows where you are: the slide, and the slides around it, as in `Talk / Part one`.

A click on a slide does not move the presentation, so that you never skip a step by accident.

## Jump to a slide with the outline

**O** shows the outline: the list of all the slides, child slides indented under their parents.
Click a slide to jump to it; **O** again hides the list.

The address of the page follows the presentation: it ends in `#step=12` on the twelfth step.
For a deck that is published on the web, copy the address to send someone straight to that step,
or bookmark it: `https://puppis.github.io/zoomdown/tour.html#step=12` opens the tour at its
twelfth step. An address can also name a slide by its ID, as `#slide=results` does, to open it at
its first step: `tour.html#slide=player` is the tour's slide about the player.

The address of a preview, which starts with `http://127.0.0.1` or `http://localhost`, works only
on the computer that runs it: to others, send the address of a deck published on a website.

## Show the presentation full screen

**F** shows the slides on the whole screen, without header and footer; **Esc** or **F** again
leaves full screen.

## Point with the laser or the spotlight

Hold **Shift** and move the mouse: a red **laser** dot follows it. Press **L** to switch to the
**spotlight**, which darkens the slide except for a circle around the mouse; **L** again brings
the laser back.

- **Shift + scroll** makes the dot or the circle larger or smaller.
- **Shift + drag** draws a mark, to underline or circle something. The marks stay while Shift is
  held and fade out three seconds after you release it.

The settings (below) change how long the marks stay, or keep them for good.

## Draw on a slide with the pen

Press **D** to turn drawing on: the mouse pointer becomes a pencil, and a drag draws. Press **D**
again to turn it off, so that the mouse clicks links again instead of drawing.

- The keys **1** to **5**, or the colored dots in the footer, choose the color: the deck's text
  color, red, blue, green or yellow. Choosing a color also turns drawing on.
- **⌘Z** (Ctrl+Z on Windows and Linux) takes back the last stroke, **⌘⇧Z** (Ctrl+Shift+Z) brings it
  back, and **Delete** clears the slide.
- A pen with pressure, such as an Apple Pencil or a graphics tablet, draws thicker as you press
  harder. A pen always draws, even with drawing turned off.
- On a touch screen a finger never draws, so a resting palm leaves no marks. Rubbing a stroke
  with a fingertip erases it.

Strokes belong to the slide you drew them on, and last until the presentation moves to another
slide: coming back to the slide shows it clean. For notes that should stay, use the whiteboard.

## Write on the whiteboard

**W** covers the slides with a blank page: the **whiteboard**. Draw on it as on a slide. It has
no edges: the arrow keys, the mouse wheel or two fingers on a trackpad move it to fresh space.
**W** again brings back the slides, where you left them.

The whiteboard keeps what you wrote while you move through the deck, so you can come back to it
during the whole talk.

**⌘S** (Ctrl+S on Windows and Linux) saves the whiteboard in a file next to the deck:
`slides.whiteboard.json` for a deck `slides.zd`. When the deck opens again, in the app or the
preview, the saved whiteboard is back, and its strokes can still be undone or erased. Saving needs the preview
(the desktop app or `zoomdown serve`), since a deck exported as a web page cannot write files.

## Show yourself with the camera

**C** shows the computer's camera in a corner of the slides. **C** again shows it full frame,
in place of the slides: a way to show an object or a real blackboard. A third **C** turns it
off. The browser asks for permission the first time.

When the mouse is over the camera picture, the picture steps aside, so that you can see and draw
on what it covers.

## Draw from a tablet

A tablet, such as an iPad, can serve as a drawing pad. The audience keeps watching the main
screen, the computer's or the projector's; the tablet shows you the current slide, you write on
it with a pencil, and the strokes appear on the main screen as you draw them. The tablet only
draws: it never changes the slide, so a stray touch is harmless.

The tablet and the computer must be on the same network, such as the same Wi-Fi. Then:

1. Make the preview reachable from the tablet. The desktop app already is. With the command,
   start the preview with `--host`:

   ```bash
   zoomdown serve talk/slides.zd --host
   ```

2. On the computer, open the settings with the **,** key, choose **Tablet**, then **Show the
   pairing code**. A QR code appears.
3. Scan the code with the tablet's camera. The drawing pad opens on the tablet, with the slide,
   colors, undo and the whiteboard.

If the tablet cannot open the page, choose one of the computer's numeric addresses (such as
`192.168.1.20`) with the toggle above the code instead of its name: some networks do not find
computers by name. A network that keeps devices apart, as some hotel and university networks do,
needs a USB cable instead, as the
[player manual](manual-player.html#pairing-over-a-usb-cable) explains.

If the deck has notes for the presenter, the tablet shows them under the slide (how to write notes is explained in Writing slides). On an iPad,
turn off Scribble (Settings ▸ Apple Pencil) while you present: it can take quick pencil strokes
for handwriting and swallow them.

A tablet you use often can be trusted, so that it comes back next time without the code: the
[player manual](manual-player.html#a-tablet-as-a-drawing-pad) explains how.

## Change the keys and the settings

The **,** key, or the gear at the right of the footer, opens the settings. They are grouped by
topic: the pointer and its gestures, the pen, recording, the tablet, the keyboard, and a few
advanced options such as the speed of animations.

Every key can be changed under **Keyboard**: click a key to remove it, or **Add key** and press a
new one. The settings are kept by the browser, for every deck you open in it.

## All the keys at a glance

| Key | What it does |
| --- | --- |
| → or Space, ← | next step, step before |
| Home, A | back to the start, play the current step again |
| O, F | the outline, full screen |
| Shift (held), L | the laser or the spotlight, switch between the two |
| D, 1 … 5 | drawing on or off, the pen's color |
| ⌘Z, ⌘⇧Z, Delete | undo, redo, clear the slide |
| W, ⌘S | the whiteboard, save it |
| C | the camera: in a corner, full frame, off |
| R, S | record a talk, film the screen (next page) |
| P, X | print to PDF, export (on the page after next) |
| , | the settings |

The [player manual](manual-player.html) describes every key, setting and tool in full.
