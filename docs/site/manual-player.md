---
title: Player manual
description: Every key, setting and tool of the player, for looking things up: moving, the laser and the spotlight, the pen, the whiteboard, measuring, a tablet, the camera, recording a talk and its video, printing, exporting, rendering.
---

This manual describes everything the player does, one tool per section, for looking things up
with the search box. The guide pages [Presenting a deck](player.html),
[Recording a talk](recording.html) and [Exporting: PDF, web pages and videos](exporting.html)
introduce the same tools from the start.

## Keys and the footer

| Default keys | Action |
| --- | --- |
| `→`, Space | next stop (plays its animations) |
| `←` | previous stop, playing the current stop backwards |
| Home | first stop |
| A | replay the current stop (play it again) |
| ⌘Z / Ctrl+Z | undo the last pen or highlighter stroke |
| ⌘⇧Z / Ctrl+Shift+Z / Ctrl+Y | redo a stroke |
| Delete, Backspace | clear all strokes on this slide |
| D | drawing on or off: while on, a plain drag draws and the pointer shows the pen in its color |
| 1 … 5 | pen color (Default, Red, Blue, Green, Yellow): drawing on in that color, or off again when it is the color in use |
| L | switch the pointer tool between laser and spotlight |
| W | show or hide the whiteboard; while it is shown the arrows scroll it (their own entries in the settings) |
| ⌘S / Ctrl+S | save the whiteboard beside the deck, which brings it back when the deck opens again ([The whiteboard](#the-whiteboard)) |
| C | camera: in a corner, then full frame, then off |
| S | film the screen for the time spent in another application, or stop; the browser asks which screen the first time, and once shared the screen is filmed by itself whenever you leave the deck |
| R | record the talk (a new one, or continuing a saved one), or stop recording |
| E | open the source line of this stop in the editor (preview server with `--editor`; see [Opening a source line from the player](manual-command.html#opening-a-source-line-from-the-player)) |
| P, ⌘P / Ctrl+P | print the deck to a PDF, one page per stage |
| X | export the deck as a web page, or a recorded talk as a video ([Exporting a deck](#exporting-a-deck-as-a-web-page)) |
| F | toggle fullscreen; Esc leaves it |
| O | toggle the slide outline |
| , | open the settings |

While a recorded talk plays, Space or K pause and resume it, `←` and `→` seek five seconds, Home returns to the start and Esc leaves the playback ([Recording a talk](#recording-a-talk)).

The footer has four groups: the previous/next buttons with the stop counter; the pen colors and
the Whiteboard button; the Camera, Screen, Record, Pause and Talk buttons; and, at the
right, Print, Fullscreen, Export and the settings gear. A progress bar runs along its top edge. Camera,
Screen and Record turn red while they are at work: Camera while the camera is on, Screen while a
screen share is held, Record while a talk is recorded. The header shows the breadcrumb of the
current slide and the state: the player's (Playing, Paused, Rewinding), then whatever is on, as in
"Paused | Whiteboard | Camera | Recording". In fullscreen, header and footer are hidden and the
player shows no sign of its own: the system's indicators of the camera, the microphone and a
shared screen are the ones to watch.

## Settings

The gear button (or the `,` key) opens the settings dialog: six categories listed on the left, one shown at a time (the arrow keys move along the list, and the dialog reopens on the category last looked at):

- **Pointer**: the tool shown by the pointer gesture (laser or spotlight), how long the marks drawn
  with it stay, and the five gestures: the pen, the laser/spotlight with its marks, click-to-advance, the click that opens an element's source in the
  editor (⇧⌘ + click by default, Shift + Ctrl + click on Windows and Linux) and [measuring](#measuring-coordinates-on-a-slide) (Control held). "Set gesture" records
  one: hold the keys you want, any of Shift, Control, Alt and ⌘/Win together, and click. The button
  you click with counts for the two click gestures, so they can be a middle or a right click, with
  or without keys (a right click set here opens no menu on the slides); the pen, the spotlight and
  measuring take the main button only. For a gesture without keys, click "Set gesture" itself once
  more; Esc, or a plain click elsewhere, leaves things as they were. Clicking a gesture removes it
  ("Off"), and recording one already used by another action moves it.
- **Pen**: how pressure and motion shape a stroke; see [The pen](#the-pen-and-the-look-of-strokes).
- **Recording**: the microphone and camera, where the camera picture sits, whether a recording
  asks for the screen when it starts, whether a talk is rendered as a video when its recording
  stops, and the size and proportions of rendered and exported videos; see
  [Recording a talk](#recording-a-talk).
- **Tablet**: pairing a companion tablet, the tablets connected and the trusted ones; see
  [A tablet as a drawing pad](#a-tablet-as-a-drawing-pad).
- **Keyboard**: every action with its keys, in three groups: the keys while presenting, the keys
  while the whiteboard is shown (the arrows that scroll it, which come before the first group
  then), and the keys while a recorded talk plays (play or pause, seeking, leaving; only those
  and fullscreen work then). Click a key to remove it, or choose "Add key" and press the new
  combination, which may include modifiers; a combination already used in the same group moves to
  the new action.
- **Advanced**: the playback speed of the animations (0.5× to 2×), the four
  [rendering options](#rendering-options) and the reverse-playback switch, on by default.

Close at the bottom (or the × in the header, or Esc) closes the dialog; the settings are saved as
they are changed.

"Restore default gestures", "Restore the default pen" and "Restore default keys" undo the changes
of their section. Settings are stored in the browser and apply to every deck you open there.

## Moving through a deck

### The outline and links to a step

The outline lists every slide; clicking one jumps to its first stop. The address bar follows the
current stop as `#step=N`, which can be shared or bookmarked; `#slide=id` opens the first stop of a
slide by its markup ID (or a slide by name). A URL without a hash opens at the first stop, and a
hash typed into the address bar of an open deck moves it there; only the preview server's own
reload after a save returns to the stop you were looking at.

### Going back plays the animations in reverse

Going back plays the stop's animations in reverse: fades, property animations, effects, morphs and
camera moves retrace their path, including zooming back into a child you just left. Videos, loops
and updater-driven waits cannot run backwards and are passed over. Pressing `←` again during a
reverse settles it and steps back once more, so quick presses step through stops.
`presenter: { reverse-playback: false }` in the front matter restores instant jumps.

### Cuts instead of zooms

`presenter: { transition: cut }` in the front matter replaces the view at once when the camera
moves between slides, like turning the pages of a PDF, while fragments and animations inside a
slide still play; a slide's own `transition=` decides how the camera arrives at it. The rule is under
[Cuts instead of zooms](slides.html#arrive-at-a-slide-without-zooming).

### Steps that repeat or go on by themselves

Looping stops (`play=loop`, `stop({ loop: true })`) repeat until the next click. Stops marked with
`next` or `autoNext` advance by themselves once played; backward moves never trigger them.

## Laser, spotlight and the other pointer gestures

With the default gestures:

- **Drag** draws with the pen while drawing is on; a click leaves a dot. `D` turns drawing on or
  off: while on, the pointer over the slides is a pencil in the pen's color, the header says Pen,
  and links and live pages under the pointer are inert, so that a stroke can cross them; while
  off, the mouse only clicks and follows links, so that nothing is drawn by accident. Showing the
  whiteboard turns drawing on for as long as it is shown, and hiding it brings back what was before.
  The five colors in the footer (Default, which is the deck's text color, Red, Blue, Green and
  Yellow) are toggle buttons for drawing: a color turns drawing on in that color, another color
  changes it, and the color in use, shown pressed with a pencil on it, turns drawing off again. The
  keys `1` to `5` do the same, which is how the color is changed in fullscreen. The tip size is in the
  Pen section of the settings. A stylus always draws, whatever the drawing switch says.
- Hold **Shift** for a red laser dot that follows the pointer, or a spotlight: the `L` key (or the
  Pointer setting) switches between the two. Shift + scroll resizes either; **Shift + drag** draws a
  mark, red with the laser (half as wide as its dot) and yellow with the spotlight. The marks stay while Shift is held, however many you draw, and fade out together three
  seconds after it is released; holding Shift again before then keeps them, with the new ones.
  The Pointer section of the settings sets that time (from one to ten seconds), or keeps the marks
  as pen strokes are kept. A mark that has faded is gone for good: undo does not bring it back.
- A click never moves between stops unless you ask for it: the "Click: next step" gesture is
  off by default, and recording one in the settings (a key + click, or another mouse button) makes
  it behave like the `→` key.
- Hold **Control** to [measure](#measuring-coordinates-on-a-slide): the pointer is a crosshair with guides across the
  stage, and its coordinates in the slide show beside it; **Control + drag** draws a rectangle and
  gives its corner, width and height.

- **⇧⌘ + click** (Shift + Ctrl + click on Windows and Linux) an element to open its source line in
  your editor, when the deck is served by
  `zoomdown serve --editor …` (the element nearest to the pointer counts, a text inside a tile
  before the tile); the `E` key opens the line of the current stop. See
  [Opening a source line from the player](manual-command.html#opening-a-source-line-from-the-player).
- **Click** a link to follow it, that is a press and release without movement: a Markdown link, or
  any element with `href=`, which is how the tour's front page and its "Back to the overview"
  lines work. Targets inside the deck (`#slide=`, `#step=`) move to that stop; others open in a
  new tab. The pointer turns into a hand over a link while drawing is off; while it is on, links
  are inert and the pencil stays. A double-click also follows a link inside the deck. An include is not a link by itself: the
  tour's front page lays an invisible rectangle with `href=` over each tile.

Strokes belong to the current slide and clear when the slide changes; undo, redo and clear act on
the current slide's strokes (or on the whiteboard's while it is shown). Links and live pages keep
working while drawing is off: clicking one opens it, and a stylus drag over one still draws; while
drawing is on they are inert. On a touch screen a finger never draws, so a resting palm leaves no marks;
drawing takes a pen, a stylus or the mouse. A **fingertip rubbed over a stroke erases it**, and
undo brings it back where it was; two fingers scroll the whiteboard.

## Popups

An element or words with `hover=` open a popup (see the [markup manual](manual-markup.html#popups)).
With the mouse, a popup opens when the pointer comes over what opens it, and the pointer turns
into a question mark there; it stays open while the pointer is over that element or over the popup,
and closes when the pointer leaves both. Another element that opens the same popup takes it along.
While a button is held (a stroke of the pen, say), nothing opens or closes.

A finger or a pen on the screen opens a popup with a tap (a press and release within half a
second, moving less than 6 pixels) and closes it with another tap, or with a tap elsewhere but on
the popup; the dot the tap would leave is taken back. A stroke draws, even when it starts on the
element. A tablet paired as a drawing pad does the same: its taps open and close popups, its strokes draw,
and its picture of the slide shows the popup.

Popups open only on the slide the camera is on, while the player rests at a stop (not while a
stop plays, nor at a stop that loops, such as an element that trembles), and not while a talk is
played back or the whiteboard is shown. A click, or any move of the camera, closes the popup.
Pictures of slides, printing and videos made from the deck leave popups out; a talk recorded
while one opens keeps it, and its replay and its video show it at the same moments.

## The pen and the look of strokes

A stroke is a path of samples with pressure, drawn as a filled shape whose width varies along it,
the way drawing applications render ink. A pen with a pressure sensor (Apple Pencil, a Wacom
tablet, a pen-enabled laptop) shapes the line as you press; with a mouse or a basic stylus the width
follows the speed of the hand instead, so a quick flick ends thin. Samples are taken from the
browser's raw pointer stream, before the frame is painted, which keeps the line close to the tip.

The **Pen** section of the settings holds the look:

| Setting | Effect |
| --- | --- |
| Tip size | the width of a stroke at medium pressure: 1, 3, 6 or 10 px |
| Preset | Ballpoint (light pressure effect), Fountain pen (strong, tapered), Marker (constant width), Brush (strongest); moving a slider makes it Custom |
| Pencil width | width of a pencil stroke relative to the tip size, 0.2 to 1.5 (0.6 by default: a pencil draws finer than a mouse at the same tip); mouse strokes are not affected |
| Pencil pressure | how much a real pressure sensor counts, 0.2 to 1.5 (0.6 by default, so a pencil draws about as light as a mouse); mouse strokes are not affected |
| Pressure effect | how much pressure widens the line, from -1 (harder is thinner) to 1 |
| Smoothing | softening of the outline |
| Steadying | how far the line lags behind the hand, which irons out jitter |
| Taper the ends | thin the stroke in and out |
| Vary the width with speed | pressure simulated from speed when the device reports none |

Pencil strokes use half the steadying, since a pressure pen reports dense and precise positions,
the line is extended with the browser's prediction of the pen's next positions so it stays under
the tip, and fast strokes are drawn along a smooth curve through the samples, so quick handwriting
keeps round curves. Changing a setting redraws the strokes already on screen, so you can tune the look
against a line you just drew. The color stays in the footer.
The highlighter always has a constant width.

## The whiteboard

`W` (or the Whiteboard button in the footer) covers the slides with a blank page in the deck's
background color, dotted to show where it scrolls. Draw on it as on a slide. It is a single page
without edges: the **arrow keys** glide the view by a quarter of its width or height, the **mouse
wheel** or a **two-finger scroll** on a trackpad moves it directly, and on a touch screen two
fingers drag it. Space still moves the presentation underneath, so `W` again returns to the slides
where you left them.

The whiteboard keeps its content while you move through the deck, and its undo, redo and clear are
its own: nothing done there touches the strokes on slides.

### Saving the whiteboard

⌘S (Ctrl+S on Windows and Linux) saves the whiteboard beside the deck, in a file
named after it (`slides.whiteboard.json` for `slides.zd`), with the place it was scrolled to; marks
of the pointer gesture still waiting to fade are left out. When the deck opens again, the
whiteboard saved beside it comes back (a notice says so), as if it had just been drawn: undo takes
its strokes back one by one, a finger erases them, and a paired tablet gets them too. Saving again
replaces the file, and saving an empty whiteboard removes it. Saving and reading the file take the
preview server (`zoomdown serve`, or the desktop app), which writes it without reloading the deck.

## Measuring coordinates on a slide

While a slide is laid out, the player reads its coordinates and lengths off the screen. Hold
**Control** (the "Show coordinates while held" gesture of the [Pointer settings](#settings)):
the pointer becomes a crosshair, light gray guides cross the whole stage through it, and a label
beside it gives its `x` and `y` in the slide the camera is on, in that slide's own units, the ones
`x=`, `y=`, `width=` and `at=(x,y)` take (from its top-left corner, `y` downward), with the
slide's id above them. Press the main button and
drag, still holding the key: a light gray rectangle spans from where the drag started to the
pointer, and the label gives its top-left corner, its width and its height, as
`{x=… y=… width=… height=…}` would place a block over it. Released, the rectangle
stays until the pointer moves on; releasing the key hides it all. Nothing of it is recorded, printed or exported, and it is off while a recorded talk
plays. With [`debug`](slides.html#see-the-frame-and-the-units-of-a-slide) on, the dots of the grid show the same
coordinates.

On a Mac, a browser that makes Control + click a right click is measured all the same, and the slides
open no menu.

## A tablet as a drawing pad

A tablet on the same network can show the current slide and let you draw on it with a pencil,
mirroring the strokes on the presenting screen as they are drawn, in both directions. The tablet
runs none of the engine: it shows a picture of the presenting screen's view, which the presenter
sends again whenever a stop settles or the window is resized, and draws the strokes itself as
vector ink on top. The page therefore loads at once on any tablet, answers the pencil
immediately, and accepts no gesture other than drawing: a pencil or a finger never selects,
scrolls or zooms anything.

1. Serve the deck so that other devices can reach it: `zoomdown serve talk/slides.zd --host`, or
   `npm run dev -- --host` from the checkout. The desktop app does so from the start, unless it
   was started with `--local` ([Who can reach the app](desktop.html#who-can-reach-the-app)).
   Pairing needs this server; an exported HTML file
   opened from disk cannot pair. The server answers to its addresses, to any `.local` name and
   to the computer's own host name; a request under another name is refused, as a guard against
   DNS rebinding.
2. On the presenting computer, open the settings and, under **Tablet**, choose "Show the pairing
   code". A QR code and its address appear, one at a time: a toggle above it picks the computer's
   name on the network (`Name.local`, the default) or one of its network addresses (the Wi-Fi, the
   cable, another network). The name finds the computer whatever its address, but it is looked up
   with multicast DNS (Bonjour), which some networks do not pass between devices, eduroam for
   instance; there, choose an address, which works wherever the two devices share a network. If
   the tablet cannot open the page under the name, choose an address; if it cannot open it under
   any address either, the network keeps its devices apart, and a USB cable is the way
   ([Pairing over a USB cable](#pairing-over-a-usb-cable)). The toggle remembers the kind you chose. "Copy the link" puts the address on the clipboard, which
   reaches Safari on an iPad signed in to the same Apple Account (Universal Clipboard).
3. Scan the code with the tablet's camera (or type or paste the address): the pad page opens there, with the
   current slide and a toolbar for the tool (pen or highlighter), color swatches, tip size, undo,
   redo, clear and the whiteboard, and nothing else. A fingertip erases the stroke it touches. Adding it to the home screen gives it the whole
   screen.

### Strokes that go missing on an iPad

With Scribble on (Settings → Apple Pencil → Scribble),
iPadOS may take quick pencil strokes for handwriting and keep them from the page for a few
seconds: the pencil then draws nothing, and the strokes of that moment are lost. Turning Scribble
off while presenting avoids it.

### Trusting a tablet so that it comes back without the code

The code admits the tablet for the presenter's session: a
temporary connection, for a borrowed tablet, say. A tablet of your own is better trusted: when
it opens the pad page without a valid code, a small prompt on the deck says which tablet asks
to draw, and offers "Allow once" or "Always allow"; the Tablet section of the settings lists
the tablets connected, with a Trust button, and the trusted ones, with Forget. A trusted
tablet comes back on its own: the pad page, opened from a bookmark or the home-screen icon,
remembers the presenter and is let in without the code, for every deck shown in that browser.
The pairing survives a change of the computer's network address when the tablet reached it
by name; it needs the same port, so start the server with `--port` when the default one
can be busy. Safari may forget the pad page's memory after a week without a visit, in which
case the tablet scans the code once more and is recognized again.

### Pairing over a USB cable

The pairing needs a network between the two devices, not necessarily Wi-Fi: the
iPad's USB cable can carry one, which helps where the Wi-Fi keeps devices apart. On a Mac, plug the
iPad in, open System Settings → General → Sharing → Internet Sharing, share your connection "from"
the interface you use (Wi-Fi) "to" iPad USB, and turn it on; the computer gets an address on the
cable (192.168.2.1 as a rule). An iPad with a cellular plan can instead share its own connection
to the computer over USB (Personal Hotspot), which works the same way. The deck notices the cable:
when an iPad is plugged in and no tablet is connected, it offers to pair it, and "Show the code"
opens the pairing code for the cable's address, which the iPad scans; when the cable carries no
network yet, the offer says how to give it one. A computer cannot open a page on the iPad by
itself, so the iPad still scans the code (or pastes the copied link). The cable link is private and
steadier than a crowded Wi-Fi. When the cable is unplugged (or the Wi-Fi drops), the tablet's page
clears and says the connection is lost; the cable plugged in again is a new network, so plug it
back in and open the new address on the tablet, from the code the deck offers again (it forgets a
tablet it has not heard from for a few seconds) or from **Show the pairing code**. macOS Internet
Sharing often misses a tablet plugged in again: the deck then says so, and turning Internet Sharing
off and on again brings the cable back. Telling that an iPad is plugged in works on macOS;
elsewhere the offer appears once the cable carries a network.

### Presenter notes on the tablet

A slide's `::: notes` blocks ([Presenter notes](slides.html#presenter-notes))
appear on the tablet under the picture whenever a stop settles: the slide's own notes, then the
current step's, rendered from their Markdown. The Notes button on the tablet folds the panel
away and brings it back; it is absent while the stop has no notes. The presenter decides whether
notes go to the tablets at all, with a checkbox in the Tablet section of the settings, on by
default. The notes are part of the deck, so an export meant for the audience is made with
`zoomdown build --without-notes`.

The pad follows the presentation and cannot move it, so a stray touch never changes the slide.
Strokes, undo, redo, clear, and the whiteboard with its scrolling are shared both ways; each
page draws the shared strokes with its own pen style, so the presenting screen always shows them
in the style chosen there. An Apple Pencil hovering over the tablet
shows as a red dot on the presenting screen. A graphics tablet without a screen (a Wacom) needs no
pairing: plugged into the computer, it drives the pointer and draws with pressure directly.

The tour's chapter <a href="tour.html#slide=tablet">Pen, whiteboard and tablet</a> is a test page
for all of this: shapes to trace, a strip for the pressure, a box to write in with the palm resting,
and the checklist to go through once the tablet is paired.

The pad page needs almost no memory, since the deck itself stays on the computer. Opening the
deck itself on a tablet, as a viewer, is also possible when it is small enough: Safari closes a page
that uses too much memory ("A problem repeatedly occurred"), so text is rasterized at the same
base density on every screen and only the lines in view are sharpened to the screen's density.

## The camera

The camera is yours to turn on. **Camera** in the footer turns it on in a corner, or off again;
`C` steps through the three states: in a corner, full frame in place of the slides or the
whiteboard (a way to show a real blackboard, an object or yourself without leaving the deck),
and off. The first step asks the browser for the camera chosen in the settings (Recording). While
the deck has the focus the corner picture sits in its corner of the deck, exactly where playback
and the rendered video put it. When you leave the deck for another application, another
workspace, another tab or a live page, it becomes a small floating window, the size the settings
give it, which stays in view over every application. Coming back to the deck closes the window
and brings the corner picture back. **In the desktop app** the window opens every time you leave,
whether or not a talk is being recorded, on every workspace, at the usual corner of the deck's
screen: the corner and size the settings give the picture. Clicks pass through it to the program
underneath, and while the mouse is over it the picture steps aside, as it does on the slides, so
that what it covers shows; other programs that film the screen see it as you do. **In a browser**
it is a picture-in-picture window, which a page may open only at certain moments: after a click
into a live page of the deck, or, in Chrome, when you switch to another tab; switching to another
application may therefore leave the camera without a window. The browser places it, usually at
the bottom right, remembers where you drag it, and keeps a close button of its own on it, which
turns the camera off. The picture is mirrored like a mirror,
so that you can see yourself; the size and the mirroring are settings, and the corner setting
places the picture in playback and in videos. Full frame closes the floating window and pauses
the filming of the screen while it lasts.

### Seeing the slide under the camera picture

While the mouse is over the corner picture, the picture steps aside,
so that the part of the slide it covers shows, and comes back when the mouse leaves; drawing,
the spotlight and links work there as anywhere. A recording keeps those moments, so that
playback and the video leave the picture out exactly when you did. "Hide the camera picture
while the mouse is over it", under **Recording** in the settings, is on by default; the same
happens over a recorded talk's picture during playback. The pen never draws on the camera: strokes
belong to slides and to the whiteboard. A recording keeps the camera exactly while it is on, so
you can record a talk without it even with a camera attached, or bring it in for some moments
only. The camera is yours alone: filming the screen (see Filming the screen under
[Recording a talk](#recording-a-talk)) leaves it as you set it, the floating window keeps it in
view while you are away from the deck, and the recording keeps its picture all along.

## Recording a talk

### What a recording keeps

**Record** in the footer, or `R`, records the talk (a dialog first says what will be kept and where it goes, and offers to continue a saved talk instead of starting a new one): your voice through the microphone, the
camera while it is on (see [The camera](#the-camera); recording never turns it on by itself),
and everything you do on the deck, each on the same clock: the stops you move through and how
(played forwards, backwards or jumped to), every pen and highlighter stroke as it is drawn (and
the strokes already there when the recording starts), undo and clear, the whiteboard with its scrolling, the laser or spotlight while it is shown, the
playback speed and the camera switches. The slides themselves are not filmed.

- **Without the microphone.** When the browser is not allowed the microphone, or none is there,
  the talk is recorded all the same, without your voice: a silent track takes the microphone's
  place, so the camera, the filmed screen and the computer's sound are kept as usual, and the list
  of talks shows no microphone for it. "Hear a 3-second sample" ([Choosing the microphone and the
  camera](#choosing-the-microphone-and-the-camera)) checks the voice before a talk.

A recording is one *bundle*, a zip file `recordings/talk-2026-11-13-1030.zip` holding a few files: the
sound or video from the microphone and camera (WebM, or MP4 in Safari; a further file each time
the camera is turned on or off, since a picture cannot join a media file being written, and when
the talk is continued after a stop), and a small *timeline* of what happened, naming each stop by
its slide and step. The files are stored in the bundle as they are, not compressed, so any zip
tool opens it. A talk plays back on the deck itself, as sharp as the live deck at any window size,
and survives edits to the deck that leave its slides in place; the player warns when the deck
changed since the talk was recorded.

### Pausing, and where a recording is saved

The header shows the running time while recording. **Pause** stops both the microphone and the
clock, and resuming leaves the gap out of the talk. When the deck is served by `zoomdown serve`,
the desktop app or the development page, the bundle is written in the `recordings/` folder next
to the deck *while you talk*: each media file begins in it as its capture starts and receives its
chunks second by second, and **Stop** only adds the timeline and the archive's directory, a few
kilobytes, so that nothing is copied or compressed afterwards and the computer can be shut the
moment the talk is over.

- **After a crash.** A talk cut short by a crash, a dead battery or a closed laptop is closed from
  what reached the disk the next time the deck is opened on this computer, and listed with the
  other talks: the media up to the last second, and the timeline from its draft, kept every two
  seconds in the first ten and every ten seconds after, so the last few seconds of what you did
  on the deck may be missing. A talk that another ZoomDown on the same computer is still
  recording is left alone.
- **Without the server.** On a deck without the server (an exported deck, or one on a static
  host, such as the online tour) the same bundle is built in memory and downloaded at Stop, to
  put, as it is, into the deck's `recordings/` folder. It is the talk's only lasting copy,
  and it cannot be continued, not even once it is in `recordings/` and the deck is served again:
  a talk is continued only where it was recorded with the server.

 On such a deck, until the page closes, the talk also stays in the list of talks, to play back and
export, and a panel offers to make a video of it at once (**Make the video now**): the page
composes the recorded tracks into a WebM file while the talk plays once, in real time, and saves
it where you choose (Chrome and Edge) or in the downloads. The zip keeps the tracks apart for
ZoomDown; the video plays anywhere. The recording is named after the date and time,
`talk-2026-11-13-1030`.

### Filming the screen

Three things are easy to confuse: **holding a screen share** (the browser may capture a screen,
after you chose one), **filming** the screen (its picture goes into the talk), and **recording**
the talk. They combine as follows:

| State | How it starts | What shows it | What a recording keeps meanwhile |
| --- | --- | --- | --- |
| recording, no share | R | Record red, "Recording" and the time in the header | voice, camera, the deck; nothing outside the deck |
| recording, share held, on the deck | R, and S once | Record and Screen red; the system's sharing indicator | voice, camera, the deck, and the computer's sound if the share carries it |
| recording, share held, away from the deck | leaving the deck | as above, and "Screen" in the header | the filmed screen, voice, and the computer's sound |
| share held, no recording | S | Screen red; the system's sharing indicator | nothing is recorded |

A talk may leave the deck for a while: a demonstration in another
application, a terminal, a web page. **Screen** in the footer, or `S`, holds a screen share, or
lets it go: the browser asks which screen or window to share, with a picker of its own that a
page can neither skip, fill in nor confirm, though it opens on the kind of surface you chose
last time (the entire screen at first; choose that to follow yourself across applications). The
button is red exactly while the browser lets the page capture a screen, that is, while a share
is held, and the small arrow beside it opens the picker again for another screen or window;
ending the share from the browser's own bar (Chrome's "Stop sharing", Firefox's and Safari's
sharing indicators) lets it go as well. The filming itself needs no hand: while a share is held,
the screen is filmed exactly while you are away from the deck (see below), the header says
Screen meanwhile, the button looks the same, and the camera stays as you set it. The screen is a
lane of its own in the recording, overlapping the camera's files, so playback and the rendered
video show it full frame with the camera over it. The camera is recorded without a break, in its
own lane, and the video draws it from there, never from the filmed screen: while its floating
window is open, the recording notes where the window is, and the camera goes there. With the
entire screen filmed, it goes over the screen's picture exactly where the window was, covering
the window's own image, so that the camera never appears twice; with a window or a tab filmed,
which the floating window is not part of, it goes to the same place of the frame. Without a
floating window it sits in its corner. To know where the window is, the deck needs the places of
the screens: the desktop app has them; a browser on a computer with more than one screen asks
once, as the first recording starts, to let the deck "manage windows on all your displays" (the
Record dialog says so beforehand), and without that answer the place is estimated, possibly off
by the height of a menu bar. While the picture steps aside under the mouse, the video leaves the
camera out too, so that it shows what the picture covered. With the camera full frame the screen
is not filmed, and the filming takes up again when the camera leaves full frame.

**In the desktop app**, on macOS and Windows, Screen opens ZoomDown's own dialog: the entire
screens and the windows, each with a picture (ZoomDown's own windows left out), and a box
"Include the computer's sound", ticked when the setting asks for the sound. On Linux the app
films the screen its window is on, whole. The computer's sound comes with the share, taken from
the sound output where the platform allows it (Windows, macOS 13 and later, Linux with PulseAudio
or PipeWire), without a virtual audio device; elsewhere the share carries the picture alone. On
macOS the first recording asks for the microphone and the camera, filming the screen asks for
Screen Recording in System Settings, after which the app must be started again, and the
computer's sound may ask for System Audio Recording. As the app is not signed
by a registered developer, macOS may ask again after an update.

### Recording the computer's sound

The share can carry the computer's own sound besides the picture:
what a demonstration plays, a video inside a live page, another application's audio. Where the
browser offers it (Chrome, for a whole screen or a tab, with the "share system audio" box of its
dialog ticked; not for a window, and not in Firefox or Safari), the deck asks for it and records
it in a third lane, `talk.part3.webm` say, from the moment the share is held to the moment it is
let go, *all along*: unlike the screen, which is filmed only while you are away, the sound is
kept also while the deck has the focus, since the clock is the same. In playback and in the
flattened video it is mixed with your voice; the bundle keeps it apart. A slide's own videos
that played while the sound was recorded are heard through it, so the flattened video does not
add their sound from the files a second time. With headphones the microphone does not hear the
speakers; without, your voice lane carries an echo of the computer's sound, as in any call. The
Record dialog says when the share held carries no sound, and "Record the computer's sound with
the screen share", under **Recording**, turns the whole thing off. Where the browser offers no
system audio, a virtual loopback device (BlackHole on macOS, a "Stereo Mix" input on Windows)
chosen as the microphone is the usual way around, at the cost of mixing the two at the source.

### Leaving the deck during a recording

While a share is held, the deck films it whenever you leave: switching to another tab,
another application or another workspace starts the filming, and coming back to the deck stops
it; the camera is not touched. Without a share, nothing outside the window and nothing inside a
live page can be in the recording: the Record dialog says so when none is held, and the first
time you leave the deck during a recording without one, a panel offers to share the screen (the
browser's picker needs a click, so the deck cannot open it by itself); declining holds for the
rest of the session. A live page inside
a slide counts as leaving too: a click into it gives it the focus and starts the filming, a click
back on the slides ends it, so that what you do in the page is part of the talk, since the
timeline keeps the deck's own events only and no player could replay clicks made inside a page.
"Ask for the screen when recording starts", under **Recording**, makes a recording ask for the
share as it starts, so that the first leave is filmed without a press of `S`. A filmed
stretch is a further media file of the talk; in playback and in the exported
video it fills the frame, whole, and the deck stands still meanwhile. Your voice goes on through
the microphone, and the computer's sound through the share's own lane when it carries one. The
browser needs the system's permission to record the screen (macOS asks once), and screen files
are larger than camera files, about twenty megabytes a minute.

### Continuing a talk

A talk recorded with the server (`zoomdown serve`, the desktop app or the development page) can be
taken up again later, even after closing the browser; a talk downloaded from a deck without the
server cannot ([Pausing, and where a recording is saved](#pausing-and-where-a-recording-is-saved)).
The Record dialog offers every saved talk to continue, and so does the **Continue recording**
button in the list of talks. What follows is stamped after the end of the earlier part, with a cut
marking the seam, and is kept as a further media file in the same bundle (`talk.part2.webm`,
since a browser cannot append to a finished media file; the bundle itself only ever grows at its
end, the earlier files are not touched); playback and the export run through the parts as one
talk. The header counts from where the talk stood. Stop and Continue therefore
also serve as a pause that outlives the page, and the deck may be edited in between, as long as
the slides already visited stay.

### Choosing the microphone and the camera

Choose the devices first, in the settings under **Recording**: "Detect devices" asks the browser
once for the microphone and camera, after which both lists show the devices by name ("None" for
the camera leaves it out altogether). "Test the
devices" opens the chosen ones as a recording would and shows what they capture: the camera
picture, and a bar that follows the sound level as you speak; "Hear a 3-second sample" records
three seconds from the microphone and plays them back, so you hear what the recording will keep:
silence there means a talk without your voice, since a recording goes on without the microphone.
Changing a device while the test runs switches to it, and the test ends when the dialog closes.
The same section sets the corner (bottom right by default) and the size of the camera picture,
which is where it appears while you present and in the exported video, and whether your own
picture is mirrored while presenting (the recording is never mirrored).

### Playing a recorded talk

When the deck's folder holds recordings, the footer shows **Talk** (with
their number when there are several); it opens the recording, or the list of talks to choose
from. The list is a table, one row per talk: when it was recorded, how long it lasts, small icons
for the tracks it holds (the deck's own, always there: the stops, ink, pointer and camera switches
of the timeline; then your voice, the camera, a filmed screen and the computer's sound, each only
when the talk has it), and its
buttons on one line: **Play**; **Render video**, which makes the talk's video with the size and
proportions of the Recording settings (off the clock by the server where it has ffmpeg, as below,
the button following the progress; else in the page while the talk plays once), and which
becomes **Rendered video** once there is one, to play it in a window of its own with a
**Download** button; and **Continue recording** and **Delete** where the server keeps the talk. The same
list opens from **Talks…** in the playback bar, so one recording can be continued or deleted as
well. A talk opens at the moment
it first reached the stop the deck stands on, so that moving to a slide and pressing **Talk**
plays what was said there; from the first stop, or from a stop the talk never reached, it plays
from its start, and the scrubber goes anywhere. During playback the deck follows the recording:
stops play as they did, strokes appear as they were drawn, the whiteboard and the camera switch
when they did, and the laser or spotlight moves where the presenter pointed. The footer gives way
to a playback bar with play and pause (also Space or K), a scrubber (also `←` and `→`, five seconds
at a time, and Home for the start), the time, **Talks…** and a way out (also Esc); these
keys have their own group in the Keyboard settings. Seeking anywhere rebuilds the state at that
moment. The recording's own sound plays, and its camera picture sits in the corner it was
recorded with, or full frame where the presenter switched to it. Your keys, taps and clicks on the
deck, the pen, the whiteboard, the spotlight, links and the outline are off until you leave the
recording, so that nothing of yours gets mixed with what the timeline replays.

### Rendering a video of a talk

A talk is a bundle that only ZoomDown plays; a flat video file plays anywhere. Five choices make
the video, in the Export dialog with the talk chosen (or **Render video** in the list of talks,
with the choices of the settings):

- **MP4 or WebM.** Where the deck is served by `zoomdown serve`, the desktop app or the
  development page and the computer has [ffmpeg](https://ffmpeg.org), the video is made in the
  background as `recordings/<name>.video.mp4` (H.264 and AAC, which every player, phone and site
  reads), faster than the talk lasted. Elsewhere the page makes a WebM file while the talk plays
  once, in real time.
- **Where it goes.** The background render writes into `recordings/`; the page's own render saves
  where you choose (Chrome, Edge and the desktop app) or in the downloads.
- **Size.** 1080p by default, the size of lecture recordings everywhere: 1080 pixels tall for a
  16:9 frame, and for other proportions the frame of the same height, 1440 by 1080 for 4:3. The
  Export dialog offers 1440p and 2160p, for text-heavy decks watched full screen on sharp monitors
  or for an archive, at about twice and four times the encoding time and file size, and the
  display's own size for a frame exactly as the presenter's screen. The choices under
  **Recording** in the settings hold for every render.
- **Shape.** By default the frame has the proportions the deck was *presented* in: a recording
  keeps the shape of the stage, the area of the window between header and footer or the whole
  screen in fullscreen, at its start and after every resize, and the video takes the shape that
  held for longest, so that everything the presenter saw is in it, drawings made in the margin
  beyond the slides and the surroundings of a child slide included, as a window of that shape
  shows them. The deck's own proportions and 16:9 are the other choices, for sites and players
  that want a standard frame, with the warning that drawings made beyond the slides may then be
  cropped; a recording made before the stage's shape was kept takes the deck's.
- **Keeping a window open.** The desktop app renders in a hidden window of its own; a browser
  opens a tab for the background render, which closes itself when the video is done. The page's
  own render needs its window visible until the talk has played through.

By default a talk is rendered automatically when its recording stops, where ffmpeg is found: the
desktop app starts at once, in the background, while a browser, which may not open a tab without a
click, offers a button. Where ffmpeg is not found, the deck says so and offers to make the video
in the page instead, as described in [Making the video in the page](#making-the-video-in-the-page).
The setting "Make a video when recording stops", under **Recording**, turns this off. The list of talks shows the progress and then plays the video (**Rendered video**). A
render interrupted by quitting the desktop app is taken up again when the deck is opened next;
stopping the computer right after a talk is therefore safe at any time, since the bundle itself is
complete the moment the recording stops.

**How the background render works.** A page of its own replays the timeline on a virtual clock,
as fast as the machine draws rather than as long as the talk lasted, and sends the server a
picture of the deck (the slides or the whiteboard with their ink and the pointer, in the deck's
proportions) whenever it changes; the server then lays the camera, in its corner or full frame,
and the filmed screen, whole, over those pictures with the recorded sound, straight from the
bundle. A render takes a fraction of the talk's length, how small depending on how much moves in
it, since ffmpeg's encoding of the frames takes most of the time. A video inside a slide is
rendered frame by frame at the time it stood at, and one played with `muted=false` brings its
sound into the file at its place in the talk. A live page cannot be drawn by the renderer (a
browser never lets a page copy another page's pixels), so the rendered file shows its place as
the deck shows it before the page is live; what happened inside it is in the talk only if the
screen was filmed meanwhile, which a held share does by itself (see
[Leaving the deck during a recording](#leaving-the-deck-during-a-recording)).

### The Export dialog for a talk

**Export** in the footer (X) opens one dialog for everything the player
exports, with every choice: its first row, *What*, offers the deck as a web page
([Exporting a deck](#exporting-a-deck-as-a-web-page)) and each recorded talk as a video. For a
talk it asks, in separate rows, how the video is made and
where the file goes. *Made*: in the background with ffmpeg, as above, where it can;
or in this page, in real time. *Save to*: a place you choose through the browser's own save
dialog (Chrome and Edge; the first choice where it exists), the `recordings/` folder next to the
deck, or the browser's downloads. A video the server renders always lands in the `recordings/`
folder, where the list of talks opens it; chosen for a folder of yours or the downloads, it is
copied there by this page when the render ends, so the page must stay open until then. The *Size*
and *Shape* rows are the size and proportions described above.

### Making the video in the page

Without ffmpeg, the page itself renders the talk: the dialog opens
it, when another or none is played, and the recording plays from the start while the frames are
captured, so the export takes exactly as
long as the talk, and the window must stay visible meanwhile (a hidden tab draws nothing); the
playback controls and keys are off until it ends, so that nothing moves the talk while it is
being filmed. The result is a WebM file (VP9 and Opus), `<name>.video.webm`; `ffmpeg -i
talk.video.webm -c:v libx264 -c:a aac talk.mp4` turns it into an MP4 when a tool or a site wants
one.

### Recordings in an exported deck

The folder export (`zoomdown build … -o folder`) copies the `recordings/`
folder, unpacking each bundle into its plain files, which a static host streams best, so a deck
published that way shows its Talk button to viewers (a bundle copied as it is next to a deck
plays too: the player reads it by byte ranges, fetching each media file whole); the single-file
export leaves recordings out, since a talk's media would not fit in a page. Playback needs a browser that
can play the recorded file: a WebM from Chrome or Firefox plays in those two, an MP4 from Safari
plays everywhere.

## Printing to PDF

**Print** in the footer (or P, also ⌘P / Ctrl+P) writes the deck as a PDF file. The number of
pages follows one rule:

- **Every step** gives one page per stage: every stop the presentation passes through, in order,
  as the screen shows it at that stop, with the camera where it rests. Returns to a parent slide
  after its children, which show nothing new, and stops the presentation runs straight through
  (automatic advancement, as before a looping movie), seen only as the start of the next, are left
  out.
- **Each slide once** keeps, of those pages, the last one of each slide: every slide once, as it
  looks at its last step, in the order the slides are first shown. Anything hidden before a
  slide's last step is not on its page.

For a parent with one child that has two steps of its own, **Every step** prints four pages: the
parent, the child as the camera arrives, the child at its first step and at its second; the way
back to the parent is left out. **Each slide once** prints two: the parent as it last shows before
the visit, then the child at its second step. The dialog offers two choices:

- **Pages**: every step, or each slide once, as above. The page counts are shown next to each
  choice.
- **Sharpness**: the width of each page picture, 1920, 2560 or 3840 pixels; the height follows
  the deck's proportions. A 16:9 deck prints on a 960 × 540 pt page (the size of a widescreen
  slide), so 2560 pixels are about 190 dpi and 3840 about 290 dpi.

The pages are drawn by the deck's own renderer at the chosen resolution, with the text
rasterized at that density, so they are as sharp as the screen at rest, and stored losslessly
(deflated, as PDF readers decode natively; a browser that cannot deflate gets fine JPEG pages
instead). Formulas, shapes, images and code look as they do on screen; pen strokes, highlights,
the whiteboard, the spotlight and the camera picture are not part of a page, and an embedded
page (`iframe:`) prints as its frame with its poster or caption. The forest of slides becomes
the bookmarks of the file, so a PDF reader's outline lists the slides.

A stop whose animation leaves the picture as it was (an indication, a flash, a full turn along a path) prints as a page that looks like the one before it: it is a stage all the same.

While the pages are made the deck leafs through its stops in the window, at the pace of the
renderer (a page takes a fraction of a second; a long deck at 4K, a minute or two); closing the
dialog cancels, and the deck comes back to the stop you were at either way. The file is
downloaded by the browser, named after the deck's title. Printing is not available while a talk
is recorded or played back.

## Exporting a deck as a web page

**Export** in the footer, beside the settings gear (or X), opens the Export dialog. Its first
row, *What*, offers this deck as a web page and each recorded talk as a video (see
[Recording a talk](#recording-a-talk) for those); for the web page the rows are:

- **Name**: the file's or the folder's name: by default the deck's folder, and for a PDF the
  PDF's own name (`paper.pdf` becomes `paper.html`, or a folder `paper/`).
- **Form**: one HTML file, or a folder for a website, both described below.
- **Contents**: **Leave out the presenter notes**, for a deck handed to the audience
  (`--without-notes`), and **Leave out the recorded talks**, for the folder form only, which
  otherwise takes along the talks recorded with the deck (`--without-talks`).
- **Source**: **Include the markup the deck is written in** (`--with-source`), for others to
  study it. Without it the page holds the deck already parsed: the slides, but neither the markup
  nor its comments. A PDF or a deck written in code has no markup, and the box is off.
- **Outline**: **Open the list of slides when the deck starts** (`--show-outline`).
- **Save to**: a place you choose, through the browser's own dialog (Chrome, Edge and the
  desktop app; the first choice where it exists): the file is saved where you say, the folder
  form becomes a folder of that name inside the folder you pick. Or the deck's `build/` folder,
  as `build/<name>.html` or `build/<name>/`. Or the browser's downloads, the folder
  form as a zip.

The frames and dots of slides marked [`debug`](slides.html#see-the-frame-and-the-units-of-a-slide) stay out of every
export. The server builds the deck exactly as `zoomdown build` does, in some seconds for a small deck
(the tour takes about ten), while the dialog counts the time; closing it abandons the export.
An earlier export of the same name is replaced, at the place chosen or in `build/`, but a folder
holding anything else is never touched: the dialog asks for another name instead. The `build/`
folder is left out of later exports and does not make the preview reload. A deck opened from an
export, or from a static host, has no server behind it: its Export dialog offers the recorded
talks only.

## Rendering options

The stage draws on a WebGL canvas whose context is created once, so the first two rendering
options in the settings (Advanced) take effect when the page is loaded again; the dialog offers a
reload. **Smooth edges** (antialiasing) smooths the edges of shapes and lines with multisampling; it is on by default and
is the costliest option on Firefox, whose WebGL on macOS runs on an older graphics stack than
Chrome's. **Pixels** (the render resolution) is the number of device pixels per CSS pixel: the screen's own
(up to 2×) by default, 1× for fewer pixels and faster frames, or 2× to supersample a
low-resolution screen, which sharpens text and lines there at the price of four times the pixels.
The drawing buffer is not preserved between frames, which spares a copy per frame; printing and
the video export read the canvas right after a render, so they are unaffected.

The other two options apply at once, and both help a slow computer keep up while the camera
moves. **Fewer pixels while moving**, off by default, draws with half the pixels in each
direction during a camera move: the picture is a little blurred until the camera stops, then
sharp again. Printing and the videos always have every pixel.

**Distant slides as pictures**, on by default, draws the slides around the one shown from
pictures of themselves: one image per slide, with the slides inside it, instead of all their
shapes and texts. The pictures are made in the background while the camera rests, and each one
shows its slide as the talk shows it at that point, before or after its visit. At rest they
match the screen pixel for pixel; while the camera moves, their text can look a little softer
until it stops. The slide shown and the slides that hold it always draw themselves, as does a
slide with a video, an animated image or a PDF page, and every slide while the deck is printed
or a video is made. The pictures take at most about 200 MB of graphics memory.

## The preview while you edit

`zoomdown serve`, the desktop app and the dev page reload when the deck, or a file it loads, is
saved, and return to the slide and step you were on, using a bookmark saved just before the
reload; [what reloads](manual-command.html#what-reloads-the-preview) is under the command line. Parse and reference
errors are shown with the offending line. The editor and the player also follow each other:
`zoomdown jump <file> <line>` shows the stop of a source line, and `E` or ⇧⌘ + click opens the
source of a stop or of an element in the editor named by `--editor`; [Opening a source line from the player](manual-command.html#opening-a-source-line-from-the-player)
explains both and the ready-made setups. [Exporting: PDF, web pages and videos](exporting.html) makes the same
player a static folder or one self-contained HTML file, settings and deep links included.
