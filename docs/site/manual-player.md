---
title: Player manual
description: Find keyboard shortcuts, settings and instructions for drawing, pairing a tablet, using the camera, recording, printing and exporting.
---

Each section covers one player tool. Use the search box to find a control or shortcut. For a
walkthrough, see [Presenting a deck](player.html), [Recording a talk](recording.html) and
[Exporting: PDF, web pages and videos](exporting.html).

## Keys and the footer

| Default keys | Action |
| --- | --- |
| `→`, Space, Page Down | next stop (plays its animations) |
| `←`, Page Up | previous stop, playing the current stop backwards |
| Home | first stop |
| A | replay the current stop |
| ⌘Z / Ctrl+Z | undo the last pen or highlighter stroke |
| ⌘⇧Z / Ctrl+Shift+Z / Ctrl+Y | redo a stroke |
| Delete, Backspace | clear all strokes on this slide |
| D | toggle drawing. When drawing is on, drag to draw with the current pen color |
| 1 … 5 | draw in Default, Red, Blue, Green or Yellow. Press the active color again to turn drawing off |
| L | switch the pointer tool between laser and spotlight |
| W | show or hide the whiteboard. While it’s open, the arrow keys scroll it |
| ⌘S / Ctrl+S | save the whiteboard next to the deck and restore it next time you open the deck ([The whiteboard](#the-whiteboard)) |
| C | camera: in a corner, then full frame, then off |
| S | start or stop screen sharing. Choose a screen when prompted. During recording, ZoomDown captures it whenever you leave the deck |
| R | start a new recording, continue a saved talk or stop recording |
| T | start, pause or resume the talk timer, which the progress bar shows while it runs ([The talk timer](#the-talk-timer)) |
| ⇧T / Shift+T | reset the talk timer to zero |
| E | open the source line of this stop in the editor (preview server with `--editor`; see [Opening a source line from the player](manual-command.html#opening-a-source-line-from-the-player)) |
| P, ⌘P / Ctrl+P | print the deck to a PDF, one page per stage |
| X | export the deck as a web page, or a recorded talk as a video ([Exporting a deck](#exporting-a-deck-as-a-web-page)) |
| F, F5, Shift+F5 | toggle fullscreen; Esc leaves it |
| O | toggle the slide outline |
| , | open the settings |

During [playback](#recording-a-talk), press Space or K to pause or resume. Use `←` or `→` to go
back or ahead five seconds, Home to return to the start and Esc to exit playback.

The footer groups the controls for navigation, drawing, recording and output. On the left, the
previous and next buttons flank the stop counter. Click the counter's number, type another and
press Enter to go to that stop; a number past the end goes to the last stop, and Esc leaves it as
it was. Next come the pen colors and Whiteboard, then
Camera, Screen, Record, Pause and Talk. On the right you’ll find Print, Fullscreen, Export and the
settings gear. A progress bar runs along the top of the footer. It shows how many stops you have
played, or, while the [talk timer](#the-talk-timer) runs, how much of the talk's time has gone by.

Camera, Screen and Record turn red when the camera is on, a screen is shared or a recording is in
progress. The header shows the path to the current slide, the playback state (Playing, Paused or
Rewinding) and any active tools, for example “Paused | Whiteboard | Camera | Recording”.

In full screen, the player hides the header and footer. Check your system’s indicators to see
whether the camera, microphone or screen sharing is active.

## Settings

Click the gear or press `,` to open Settings. Use the arrow keys to move through the seven
categories on the left. The dialog remembers the last category you opened.

- **Pointer** lets you choose the laser or spotlight, set how long marks last and configure five
  gestures. Use these to draw, point, advance, open an element’s source or [measure
  coordinates](#measuring-coordinates-on-a-slide).
- **Pen** controls how pressure and movement affect a stroke. See [The
  pen](#the-pen-and-the-look-of-strokes).
- **Recording** lets you choose a microphone and camera, place the camera image, request screen
  sharing at the start and render a video when recording ends. You can also set the size and aspect
  ratio of rendered and exported videos. See [Recording a talk](#recording-a-talk).
- **Timer** sets the length of a talk in minutes, 50 by default. See [The talk
  timer](#the-talk-timer).
- **Tablet** lets you pair a tablet and manage connected and trusted devices. See [A tablet as a
  drawing pad](#a-tablet-as-a-drawing-pad).
- **Keyboard** lists shortcuts for presenting, scrolling the whiteboard and playing a recording.
  The whiteboard takes priority over slide navigation while it’s open. During playback, only
  playback and full screen shortcuts work.
- **Advanced** controls animation speed (0.5× to 2×), four [rendering options](#rendering-options)
  and reverse playback, which is on by default.

**To set a gesture**, click **Set gesture**, hold any combination of Shift, Control, Alt and ⌘/Win,
then click. To use a plain click, click **Set gesture** again. Press Esc or click elsewhere without
holding any keys to cancel. You can assign a middle or right click to advance or open the source,
with or without keys. A right click assigned here won’t open a menu on slides. Drawing, pointing
and measuring use the main button only.

Click a gesture to turn it off. Assigning an existing gesture to a new action removes it from the
previous one. To change a keyboard shortcut, click a key to remove it or choose **Add key** and
press the new combination. A shortcut already assigned in the same group moves to the new action.

Settings take effect immediately. Click **Close** or **×**, or press Esc to return to the deck.

Use **Restore default gestures**, **Restore the default pen** or **Restore default keys** to reset
just that section. The browser remembers your settings for every deck you open in it, the length of
a talk included.

## Moving through a deck

### The outline and links to a step

Click a slide in the outline to jump to its first stop. The address bar shows the current stop as
`#step=N`. Share or bookmark that address to return to the same point. Use `#slide=id` to open a
slide at its first stop by ID or name. You can also type a new fragment into the address bar while
the deck is open.

An address without a fragment opens at the beginning. When the preview server reloads the deck
after a save, it returns to the stop you were viewing.

### Going back plays the animations in reverse

Going back reverses fades, property animations, effects, morphs and camera moves. You can even zoom
back into a child you just left. The player skips videos, loops and waits driven by updaters
because they can’t run backward. Press `←` again during a reverse animation to finish it
immediately and step back once more. For instant jumps, put `presenter: { reverse-playback: false
}` in the front matter.

### Cuts instead of zooms

Set `presenter: { transition: cut }` in the front matter to switch slides instantly, like turning
pages in a PDF. Fragments and animations within each slide still play. Set `transition=` on a slide
to choose how the camera enters it. See [Cuts instead of
zooms](slides.html#arrive-at-a-slide-without-zooming).

### Steps that repeat or go on by themselves

A loop (`play=loop` or `stop({ loop: true })`) repeats until the next click. Stops marked `next` or
`autoNext` advance automatically when they finish. Going backward never triggers automatic advance.

### A presenter remote

A presenter remote with a USB receiver works as a keyboard: each button sends a key. Most remotes
send Page Down and Page Up for their two arrows, which move to the next and the previous stop. Their
start button sends F5 or Shift+F5, then Esc the next time, which turns full screen on and off. In a
browser F5 would reload the page, so the deck keeps it; Ctrl+R or ⌘R still reload.

If you changed your keys before ZoomDown knew these, it adds them where you haven't given the same
key to another action. A key you remove afterwards stays removed.

Keys go to the window in front. If another window has the focus, a video call for example, click
the deck first. After a click on the step counter, Page Down and Page Up still move the deck.

**To see what your remote sends**, open the Keyboard settings and choose **Test your remote**, or
in the desktop app choose **Help ▸ Test a Presenter Remote…**. Press each button once: the page
lists the key it sends and what ZoomDown does with it, with your own keys. To give a button another
use, choose **Add key** in the Keyboard settings and press the button. A blank-screen button (B or
a period on most remotes) does nothing in ZoomDown.

The page is the file `remote.html` in the ZoomDown folder. Opened by itself in any browser, it shows
what each button sends, though not what ZoomDown does with it, so someone without ZoomDown can test a
remote too.

## Laser, spotlight and the other pointer gestures

The following gestures are the defaults.

- **Drag** to draw or click to leave a dot. Press **D** to turn drawing on or off. While drawing is
  on, the header says Pen and the cursor shows a pencil in the current color. You can draw across
  links and live pages without activating them. Turn drawing off to use them again. A stylus always
  draws. Opening the whiteboard turns drawing on until you close it.
- **Choose a color** in the footer or press **1** through **5**, even in full screen. The choices
  are Default (the deck’s text color), Red, Blue, Green and Yellow. Choosing a color turns drawing
  on. Choose another to switch colors, or select the active color again to turn drawing off. A
  pencil marks the active color. Adjust tip size in Pen settings.
- **Hold Shift** to use the red laser dot or the spotlight. Switch with **L** or in Pointer
  settings. Use **Shift + scroll** to resize the tool. **Shift + drag** leaves a red mark half the
  width of the laser dot or a yellow mark with the spotlight.
- **Release Shift** to let all the marks fade together after three seconds. Hold Shift again before
  they fade to keep them with your new marks. In Pointer settings, set the delay to one to ten
  seconds or keep marks like pen strokes. Undo can’t restore a faded mark.
- **Click to advance** is off by default. To give a click the same effect as `→`, assign a gesture
  in Settings. You can use a key with a click or another mouse button.
- **Hold Control** to [measure](#measuring-coordinates-on-a-slide). A crosshair and guides show the
  pointer’s coordinates. **Control + drag** draws a rectangle and shows its corner coordinates,
  width and height.

- **⇧⌘ + click** (Shift + Ctrl + click on Windows and Linux) opens the nearest element’s source
  line in your editor. Text inside a tile takes priority over the tile itself. Press **E** for the
  current stop. To name the editor from a terminal, use `zoomdown open --editor …`. See [Opening a
  source line from the player](manual-command.html#opening-a-source-line-from-the-player).
- **Click** a Markdown link or any element with `href=` without moving the pointer. Links within
  the deck (`#slide=`, `#step=`) jump to a stop. Other links open a new tab. A double-click also
  follows an internal link. The pointer turns into a hand over a link unless drawing is on. While
  drawing, the pencil stays visible and links are inactive. An include alone doesn’t create a link.
  The tour makes its tiles clickable by placing an invisible rectangle with `href=` over each one.

Strokes clear when you change slides. Undo, redo and clear apply to the current slide or, when
open, the whiteboard. With drawing off, you can still draw across an active link or live page with
a stylus.

On a touch screen, use a pen, stylus or mouse to draw. Resting your palm won’t leave marks. **Rub a
fingertip over a stroke to erase it.** Undo restores the stroke. Use two fingers to scroll the
whiteboard.

## Popups

Hover over words or an element with `hover=` to open a [popup](manual-markup.html#popups). The
pointer changes to a question mark. The popup stays open until you leave both it and the element.
If several elements use the same popup, it follows you between them. While you hold a mouse button
down, for instance to draw, popups stay as they are.

On a touch screen, tap with a finger or pen to open a popup. Tap the same element again or tap
outside the popup to close it. A tap lasts at most half a second and moves less than 6 pixels. The
player removes any dot left by the tap. A stroke still draws, even if it starts on the element. The
same gestures work on a paired tablet, which also shows the popup.

Popups work only on the current slide, when the player is at rest. They’re unavailable during
animations, looping steps such as a trembling element, playback and whiteboard use. A click or
camera movement closes the popup.

Slide images, printouts and videos generated directly from a deck omit popups. If you open a popup
while recording a talk, it appears at the same time in the replay and the video of that talk.

## The pen and the look of strokes

The player samples position and pressure directly from the browser before drawing each frame. It
draws a filled shape of varying width so the ink stays close to the tip. With an Apple Pencil,
Wacom tablet or pressure-sensitive laptop pen, pressing harder changes the stroke width. With a
mouse or basic stylus, speed controls the width. A quick flick ends in a fine tip.

Adjust the stroke in the **Pen** section of Settings.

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

A pressure-sensitive pencil reports precise positions in quick succession, so the player applies
half as much smoothing. It uses the browser’s predictions to keep the line under the tip and fits
smooth curves through fast strokes.

Draw a line and adjust the settings to see existing strokes change immediately. Choose the color in
the footer. The highlighter always draws at a constant width.

## The whiteboard

Press **W** or click **Whiteboard** to cover the slides with a blank, dotted page in the deck’s
background color. Draw just as you would on a slide. The dots help you track movement on the
endless page.

Use the **arrow keys** to scroll a quarter of the visible width or height. You can also use the
**mouse wheel**, scroll with **two fingers** on a trackpad or drag with two fingers on a touch
screen. Space still advances the deck underneath. Press **W** again to return to the slides.

The board keeps its contents as you move through the deck. Undo, redo and clear on the board leave
slide annotations alone.

### Saving the whiteboard

Press ⌘S (Ctrl+S on Windows and Linux) to save the whiteboard and its scroll position next to the
deck. For `slides.zd`, the file is `slides.whiteboard.json`. Temporary pointer marks are omitted.
Saving again replaces the file. Saving an empty board removes it.

When you reopen the deck, a notice confirms that the player restored the board. You can undo
strokes individually, erase them with a finger and see them on a paired tablet. To save and restore
the board, use the desktop app. Saving the board leaves the deck open at the current step.

## Measuring coordinates on a slide

Hold **Control** to see a crosshair and guides. The label shows the current slide ID and the
pointer’s `x` and `y` coordinates, measured from the top-left corner with `y` increasing downward.
These are the units you use for `x=`, `y=`, `width=` and `at=(x,y)`. You can change the gesture in
[Pointer settings](#settings).

Keep holding Control and drag with the main button. The label gives the top-left corner, width and
height of the rectangle. Use `{x=… y=… width=… height=…}` to place a block there. Release the
button to keep the rectangle visible until the pointer moves. Release Control to hide all guides.

Measurements are unavailable during playback and never appear in recordings, printouts or exports.
The [debug grid](slides.html#see-the-frame-and-the-units-of-a-slide) uses the same coordinates.

On a Mac, Control + click still measures, even in browsers that normally open a context menu.

## A tablet as a drawing pad

Use a tablet on the same network to draw on the current slide. Strokes appear on both screens as
you draw. The computer sends a new image of the slide when a step finishes or the window changes
size. The tablet draws the ink on top as vector graphics. It loads quickly because the computer
runs the presentation. Touching the slide won’t select text, scroll the page or zoom in.

1. **Open the deck in the app.** The app accepts network connections unless you opened the deck
   with `zoomdown open --local`. See [Who can reach the app](desktop.html#who-can-reach-the-app).
   The development page of a full copy does too with `npm run dev -- --host`. You can’t pair with
   an exported HTML file opened from disk. To guard against DNS rebinding, the app accepts only its
   own addresses, its host name and `.local` names.
2. **Show the code.** On the computer, open **Settings ▸ Tablet** and choose **Show the pairing
   code**. The player displays one QR code and address at a time. Use the switch above it to choose
   the computer’s name (`Name.local` by default) or a Wi-Fi, cable or other network address. The
   player remembers your choice.
3. **Open the pad.** Scan the code with the tablet camera or enter the address. **Copy the link**
   puts the address on the clipboard. With Universal Clipboard, you can paste it into Safari on an
   iPad signed in to the same Apple Account. The tablet shows the slide and controls for the pen,
   highlighter, colors, tip size, undo, redo, clear and whiteboard. Erase a stroke with a
   fingertip. Add the page to the home screen to use the whole screen.

A computer name keeps working when the IP address changes. Some networks, including eduroam, block
the multicast DNS (Bonjour) requests that resolve names. If the page won’t open by name, try a
numeric address. If none works, the network may isolate devices. Try [pairing over
USB](#pairing-over-a-usb-cable).

### Strokes that go missing on an iPad

If iPadOS mistakes quick pencil strokes for handwriting, you may lose several seconds of drawing.
Turn off **Settings → Apple Pencil → Scribble** while presenting to prevent this.

### Trusting a tablet so that it comes back without the code

A code grants access for the current presentation session, which is useful for a borrowed tablet.
If a tablet opens the pad without a valid code, the player identifies the device and offers **Allow
once** or **Always allow**. Under **Settings ▸ Tablet**, use **Trust** for a connected tablet or
**Forget** to remove a trusted one.

A trusted tablet can reconnect from a bookmark or home-screen icon without scanning a code. This
works for every deck you present in the same browser. If you paired by name, the computer’s address
can change, but the port must stay the same. Specify it with `--port` if the default port may be
busy. Safari may clear the page’s data after a week without a visit. If that happens, scan the
pairing code again.

### Pairing over a USB cable

A USB cable can connect an iPad to a computer when Wi-Fi isolates devices. The connection is
private and can be steadier than busy Wi-Fi.

1. Connect the iPad to the Mac. Open **System Settings → General → Sharing → Internet Sharing**.
   Share your current connection (for example Wi-Fi) with **iPad USB** and turn on sharing. The Mac
   usually gets the address `192.168.2.1`. An iPad with a cellular plan can also share its own
   connection over USB using Personal Hotspot.
2. If no tablet is connected to the player, ZoomDown offers to pair the iPad. Choose **Show the
   code**. Scan the code on the iPad or paste the link there. The computer can’t open the page for
   you. On macOS, ZoomDown detects the cable and can explain how to enable sharing. On other
   systems, the offer appears once the cable has a network connection.

If you unplug the cable or lose Wi-Fi, the tablet clears the page and reports the lost connection.
Plugging the cable back in creates a new network. Open the **new address** on the tablet. After a
few seconds without a response, the player offers to pair again. You can also choose **Show the
pairing code**. If macOS fails to resume sharing, turn Internet Sharing off and back on.

### Presenter notes on the tablet

When a step finishes, the tablet displays the slide’s `::: notes` followed by the current step’s
notes, formatted as Markdown. Tap **Notes** to hide or show the panel. The button appears only when
there are notes. See [Presenter notes](slides.html#presenter-notes).

To stop sending notes to tablets, clear the checkbox in Tablet settings. It’s on by default. Notes
remain part of the deck. For an audience copy, use `zoomdown build --without-notes`.

The tablet follows the presentation. A stray touch can’t advance the slides. Drawing, undo, redo,
clear and whiteboard scrolling work in both directions. Each screen uses its own pen style for all
strokes. Hovering an Apple Pencil above the tablet shows a red dot on the presentation screen.

A graphics tablet without a screen, such as a Wacom, needs no pairing. Connect it directly to the
computer to control the pointer and draw with pressure.

Try [Pen, whiteboard and tablet](tour.html#slide=tablet) in the tour. Trace the shapes, vary the
pressure along the strip and write in the box with your palm resting on the screen. Use the
checklist after pairing.

The pad uses very little memory because the deck runs on the computer. You can also open a small
deck directly on the tablet as a viewer. Safari may close large decks with “A problem repeatedly
occurred”. To limit memory use, ZoomDown draws text at the same base resolution on all screens and
sharpens only the visible lines to match the screen.

## The camera

Use **Camera** in the footer to turn the corner picture on or off. Press **C** to cycle through a
corner view, a full-frame view and off. Full frame replaces the slides or whiteboard, which is
useful for showing a physical object or a blackboard. On first use, the browser requests access to
the camera selected under **Settings ▸ Recording**.

While you’re on the deck, the corner picture sits where it will appear in playback and video. When
you switch to another app, workspace, tab or live page, a floating window can keep you in view.
Returning to the deck closes that window and restores the corner picture.

**In the desktop app**, the window opens whenever you leave the deck, even if you aren’t recording.
It appears on every workspace, on the same display as the deck, in the corner and size you chose.
Clicks pass through to the app underneath. By default, the picture hides when you point at it.
Other screen recorders see these changes too.

**In a browser**, the picture-in-picture window can open only at certain times. Clicking a live
page inside a slide can open it. Chrome can also open it when you switch tabs. Switching to another
app may leave the camera on without a floating window. The browser usually places the window at the
bottom right and remembers where you drag it. Closing it turns the camera off.

You can adjust the size and mirror your own view in Recording settings. The corner you choose also
applies to playback and exported videos. Full frame closes the floating window and pauses screen
capture until you leave full frame.

### Seeing the slide under the camera picture

By default, moving the pointer over the corner picture hides it. Move away to bring it back. You
can draw, use the spotlight or follow a link underneath. To change this behavior, go to **Settings
▸ Recording ▸ Hide under the pointer**.

The picture also hides under the pointer during playback. If you hid it during the original
recording, the replay and exported video hide it at the same moments. Strokes always belong to the
slides or whiteboard.

You decide when to show the camera. Turn it on for part of a talk or leave it off for the entire
recording. [Screen capture](#recording-a-talk) leaves the camera settings alone. The recording
keeps the camera feed while it’s on, even when you leave the deck.

## The talk timer

The timer shows how much of your talk has gone by, in a way the audience is unlikely to notice.
Press **T** to start it. The progress bar along the top of the footer, which otherwise follows the
stops, then follows the time: it fills from left to right and reaches the right edge when the
talk's time is up. After that it stays full. Point at the bar to see the minutes left.

In full screen the footer is hidden, and so is the progress bar, except while the timer runs: then
the bar alone stays along the bottom edge of the screen, in the same look.

Press **T** again to pause the timer. The bar follows the stops again, and in full screen it goes
away. Press **T** once more to resume the timer where it stopped. **Shift+T** resets it to zero.
Each time, a line of small text appears in the bottom left corner of the slides for about two
seconds and fades out:

| You press | The text says, for example |
| --- | --- |
| T, the first time | Timer started (50 minutes) |
| T, while it runs | Timer paused (32 minutes left) |
| T, while it is paused | Timer resumed (32 minutes left) |
| T, after the end | Timer paused (3 minutes over) |
| Shift+T | Timer reset |

The bar keeps the look of the progress bar, 2 pixels high in the deck's text color. The text is a
half gray, which reads on a white deck and on a black one. Nothing else on the stage changes, and
no dialog opens.

**The length of the talk** is 50 minutes unless you change it under **Settings ▸ Timer**. Changing it
while the timer runs keeps the time already counted, and the bar jumps to the new share. The
browser remembers the length for every deck.

**Reloading the page** keeps the timer, running or paused: saving the deck while you present does
not reset it. Closing the window or the tab does. In a page that embeds decks, the timer lasts as
long as the page.

**What the audience can see.** The timer is not part of a recording, a rendered or exported video,
or a PDF. A video call that shares your screen or the deck's window shows it, as the projector
does.

To use other keys, change **Start or pause the talk timer** and **Reset the talk timer** under
**Settings ▸ Keyboard**.

## Recording a talk

### What a recording keeps

Click **Record** or press **R**. The dialog explains what ZoomDown will save and where, and lets
you start a new talk or continue a saved one. ZoomDown records your microphone and, when you turn
it on, [your camera](#the-camera). Recording never turns on the camera for you.

ZoomDown records the actions needed to replay the slides. It keeps track of which stops you visit
and how you get there, including jumps and backward moves. It also records existing ink, new pen
and highlighter strokes, undo and clear, whiteboard scrolling, the laser or spotlight, playback
speed and camera changes. All tracks use the same clock. ZoomDown can then replay the slides
without filming them.

**Without a microphone**, or if you deny microphone access, the talk still records. A silent track
replaces your voice. The camera, screen and computer audio work as usual. The list of talks shows
no microphone for that recording. To check your voice before you start, choose [Hear a 3-second
sample](#choosing-the-microphone-and-the-camera).

Each recording is a single ZIP file, or *bundle*, such as `recordings/talk-2026-11-13-1030.zip`. It
contains microphone and camera media (WebM, or MP4 in Safari) and a small *timeline* that
identifies each stop by slide and step. Turning the camera on or off starts a new media file
because the browser can’t add a video track to a file already in progress. Continuing a stopped
recording also starts a new file.

Any ZIP tool can open the bundle. The media files are stored without further compression. ZoomDown
replays the talk on the original deck, so slides stay sharp at any window size. You can edit the
deck as long as the slides remain in place. The player warns you if the deck has changed since the
recording.

### Pausing, and where a recording is saved

The header shows the elapsed time. **Pause** pauses the microphone and the clock. When you resume,
the talk skips the gap.

Only the record shortcut (**R** unless you changed it) or a click starts, pauses or stops a
recording. Space and Enter never press the Record or Pause button, even when it has the focus:
Space keeps moving to the next step.

In the desktop app or the development page, ZoomDown writes the bundle to
`recordings/` next to the deck as you speak. Each media file grows second by second. **Stop** adds
only a few kilobytes for the timeline and ZIP directory. You can shut down as soon as the recording
stops, without waiting for a copy or compression step.

- **After a crash**, power loss or unexpected shutdown, reopen the deck on the same computer.
  ZoomDown recovers the media saved to disk and lists the talk with your other recordings. It saves
  a draft timeline every two seconds for the first ten seconds, then every ten seconds. The last
  few seconds of slide actions may be missing. ZoomDown leaves recordings in progress in other
  instances alone.
- **Without a server**, for example in an exported deck or the online tour, ZoomDown builds the
  bundle in memory and downloads it when you press Stop. Keep that ZIP file. It’s your only
  permanent copy. To play it later, put it intact in the deck’s `recordings/` folder. Only
  recordings originally made with the server can be continued, even if you move a downloaded
  recording into that folder.

Until you close the page, the talk stays in the list for playback and export. Choose **Make the
video now** to play it once in real time and combine its tracks into a WebM video. Chrome and Edge
let you pick a location. Other browsers use Downloads. Keep the ZIP to retain separate tracks for
ZoomDown. Use the video to play the talk in other players. Recordings take their names from the
date and time, for example `talk-2026-11-13-1030`.

### Filming the screen

**Sharing** gives ZoomDown access to a screen or window you choose. **Recording** saves your talk.
While both are active, ZoomDown **captures the screen** when you leave the deck. The table shows
what each combination records.

| State | How it starts | What shows it | What a recording keeps meanwhile |
| --- | --- | --- | --- |
| recording, no share | R | Record red, "Recording" and the time in the header | voice, camera, the deck; nothing outside the deck |
| recording, share held, on the deck | R, and S once | Record and Screen red; the system's sharing indicator | voice, camera, the deck, and the computer's sound if the share carries it |
| recording, share held, away from the deck | leaving the deck | as above, and "Screen" in the header | the filmed screen, voice, and the computer's sound |
| share held, no recording | S | Screen red; the system's sharing indicator | nothing is recorded |

To show another app, a terminal or a web page during a talk, click **Screen** or press **S**.
Choose what to share in the app’s picker, or the browser’s when the deck is open in a browser. Only
you can select and confirm a source. The picker opens on the type you last used, initially the
entire screen. Choose the entire screen to follow your work across apps.

The Screen button stays red while sharing is active. Click the arrow beside it to choose another
source. To stop sharing, click Screen, press **S** or use the browser’s sharing controls.

During recording, ZoomDown captures the shared screen automatically when you leave the deck. The
header says **Screen** during capture. Coming back stops capture and leaves sharing active. The
camera keeps its own settings. Switching the camera to full frame pauses screen capture until you
leave full frame.

The screen and camera have separate tracks. Playback and exported videos show the screen at full
size and place the camera over it. If the camera floats in a window, ZoomDown records its position.
When you share the whole screen, the camera track covers the window’s image so you see the camera
only once. When you share a window or tab, the camera appears in the corresponding position in the
frame. Without a floating window, it appears in the chosen corner. When the picture hides under the
pointer, it also disappears from the video.

To place the camera accurately, ZoomDown needs the arrangement of your displays. The desktop app
already has it. If you use multiple displays in a browser, the browser may ask to “manage windows
on all your displays” when you first record. The Record dialog tells you in advance. Without
permission, ZoomDown estimates the position, which may be off by the height of a menu bar.

**In the desktop app on macOS and Windows**, choose **Screen** to see previews of available screens
and windows. ZoomDown omits its own windows. The **Include the computer’s sound** checkbox follows
your recording settings. On Linux, the app captures the whole screen containing its window.

Windows, macOS 13 or later and Linux with PulseAudio or PipeWire can capture computer audio
directly. On other platforms the shared screen carries only video.

On macOS, the first recording requests microphone and camera access. For screen capture, allow
Screen Recording in System Settings, then restart ZoomDown. You may also need to allow System Audio
Recording. Since the app is unsigned, macOS may ask again after an update.

### Recording the computer's sound

You can include sound from other apps, a demonstration or a video inside a live page. In Chrome,
share an entire screen or tab and check the option to share system audio. Chrome doesn’t offer it
for a single window. Firefox and Safari don’t offer it either.

During a recording, ZoomDown saves computer audio for the entire time you share, even when the deck
has focus. Screen video is captured only when you leave the deck. The bundle keeps computer audio
on a separate track such as `talk.part3.webm`. Playback and exported video mix it with your voice.
If the audio already includes sound from a slide’s video, the export avoids adding it twice.

Use headphones to keep your microphone from picking up an echo from the speakers. The Record dialog
warns you if the current share has no sound. To turn off computer audio, clear **Record the
computer's sound** under **Recording**. If your browser can’t share system audio, you can select a
loopback device such as BlackHole on macOS or Stereo Mix on Windows as your microphone. This mixes
the audio sources before ZoomDown records them.

### Leaving the deck during a recording

With screen sharing on, switching to another tab, app or workspace starts screen capture. Returning
to the deck stops it. The same applies to a live page inside a slide. Click inside the page to
start capture and back on the slides to stop it. The timeline alone can’t replay your interactions
inside a web page.

Without a shared screen, the recording misses those interactions and anything outside the deck. The
Record dialog warns you. The first time you leave during a recording, ZoomDown offers to share the
screen. The browser requires a click to open the picker. If you decline, ZoomDown won’t ask again
in that session. To capture the first switch without pressing **S**, enable **Ask to share the
screen when recording starts** under **Recording**.

Each stretch of screen video becomes a separate file. During playback and export it fills the frame
while the slide stays still. Your microphone and any shared computer audio continue throughout.
Screen capture requires system permission, which macOS requests on first use. Expect about 20 MB
per minute for screen video, more than for the camera.

### Continuing a talk

You can continue a talk recorded in the desktop app or the development page, even after closing
the deck. [Downloaded recordings](#pausing-and-where-a-recording-is-saved)
made without the server can’t be continued.

Choose a saved talk in the Record dialog or select **Continue recording** in the list of talks. The
timer resumes where you stopped. ZoomDown appends a new media file such as `talk.part2.webm` to the
same bundle because browsers can’t append to a finished media file. It leaves earlier files intact
and marks the join with a cut. Playback and export treat the parts as one talk.

Use Stop and Continue for a break that lasts beyond the current session. You can edit the deck in
between as long as you keep the slides you’ve already visited.

### Choosing the microphone and the camera

Open **Settings ▸ Recording** and choose **Detect devices**. After you grant access, the lists show
your microphones and cameras by name. Choose **None** to leave out the camera.

Choose **Test the devices** to see the picture and watch the sound level as you speak. **Hear a
3-second sample** records and plays back your voice. If you hear silence, check your microphone
before recording. ZoomDown will still record a talk without your voice. You can switch devices
during the test. Close the dialog to end it.

Set the size and corner of the camera picture for the presentation and exported video. The default
corner is bottom right. Mirroring affects only your own view during the talk. Recordings keep the
original image.

### Playing a recorded talk

When recordings are available, the footer shows **Talk** and, if there’s more than one, a count.
Click it to open the recording or choose one from the list. You can also open the list with
**Talks…** in the playback bar, even for a single recording.

Each row shows the date, duration and tracks. Every talk has a timeline for slides, ink, the
pointer and camera changes. Icons show which other tracks are present, including voice, camera,
screen and computer audio.

- **Play** opens the talk.
- **Render video** uses the size and shape in Recording settings. With ffmpeg, the server renders
  in the background and the button shows progress. Otherwise the page plays the talk once while
  making the video.
- **Rendered video** opens the finished video in a separate window with a **Download** button.
- **Continue recording** and **Delete** are available for talks the server stores.

To hear what you said at a particular stop, go there and choose **Talk**. Playback starts at the
first time the recording reached that stop. From the first stop or a stop you never visited,
playback starts at the beginning.

The playback bar replaces the footer. Press Space or K to pause or resume, `←` or `→` to move by
five seconds, Home to return to the start and Esc to exit. You can also drag the scrubber to any
time. The bar shows the playback time. You can change these shortcuts in the playback group under
Keyboard settings.

As you play or seek, ZoomDown reconstructs the slides, ink, whiteboard, pointer and camera at that
moment. It plays the recorded sound and shows the camera in its original corner or full frame.
During playback, slide navigation, drawing tools, links and the outline are disabled so your
actions can’t interfere with the recording.

### Rendering a video of a talk

A recording bundle needs ZoomDown for playback. To share the talk with people who use other
players, export a video. Choose the talk in **Export** or click **Render video** in the list of
talks to use your saved settings.

- **MP4 or WebM.** With [ffmpeg](https://ffmpeg.org) and the desktop app or the development page,
  ZoomDown renders `recordings/<name>.video.mp4` in the background. MP4 with
  H.264 video and AAC audio works on most devices and websites. Otherwise the page creates a WebM
  video as the talk plays once in real time.
- **Location.** Background renders go in `recordings/`. When the page renders the video, Chrome,
  Edge and the desktop app let you choose a destination. Other browsers use Downloads.
- **Size.** The default is 1080p, or 1080 pixels tall at any aspect ratio. A 4:3 video measures
  1440 × 1080 pixels. For dense text or an archive, choose 1440p or 2160p. Expect roughly twice or
  four times the encoding time and file size, respectively. You can also match the presenter’s
  display. The choices in **Recording** settings apply to every render.
- **Shape.** By default, the video uses the aspect ratio you presented in. ZoomDown records the
  size of the stage at the start and after each resize, then uses the proportions you kept longest.
  The stage is the area between the header and footer, or the whole screen in full screen mode.
  This preserves the view at that shape, including ink in the margins and the area around a child
  slide. You can choose the deck’s shape or 16:9 instead, but either may crop drawings outside the
  slides. Older recordings without stage sizes use the deck’s shape.
- **Window.** The desktop app uses a hidden window for background rendering. A browser opens a tab
  that closes when the video is ready. If the page renders the video itself, keep it visible until
  playback ends.

By default, ZoomDown offers to make a video when recording ends. With ffmpeg, the desktop app
starts in the background automatically. A browser offers a button because opening a new tab may
require a click. Without ffmpeg, you can [make the video in the
page](#making-the-video-in-the-page). Turn off **Make a video when recording stops** in
**Recording** settings to disable this behavior.

The list of talks shows progress. Click **Rendered video** to watch the result. If you quit the
desktop app during a render, it resumes when you reopen the deck. The recording bundle is complete
as soon as recording stops, so you can shut down before the video is ready.

**How background rendering works.** A separate page replays the timeline on a virtual clock, as
fast as the computer can draw it. Whenever the view changes, the page sends the server an image of
the slides or whiteboard with the ink and pointer, using the deck’s proportions. The server
combines these images with camera, screen and audio tracks from the bundle. The camera appears in
its corner or full frame. Screen video fills the frame.

A render usually takes a fraction of the talk’s duration. Most of the time goes into encoding with
ffmpeg, so the amount of motion matters. ZoomDown renders slide videos frame by frame and includes
audio from videos played with `muted=false` at the right moment.

A browser prevents the renderer from copying another page’s pixels. For an embedded page, the video
shows the preview you see before the page goes live. To include your interactions, [share your
screen while recording](#leaving-the-deck-during-a-recording).

### The Export dialog for a talk

Press **X** or click **Export**. Under **What**, choose a recorded talk to make a video or [export
the deck as a web page](#exporting-a-deck-as-a-web-page). For a video, use **Format** to choose
background rendering with ffmpeg, when available, or real-time rendering in this page. Choose
**Size** and **Shape** as described above.

Under **Save to**, choose the deck’s `recordings/` folder, your browser’s downloads or a location
you select in the save dialog (the default in Chrome and Edge). Server renders always go to
`recordings/` first, where you can open them from the list of talks. If you choose another
destination, leave this page open until it copies the finished video there.

### Making the video in the page

Without ffmpeg, the page opens the selected recording and plays it from the start while capturing
frames. The export takes as long as the talk. Keep the window visible because hidden tabs stop
drawing. Playback controls and shortcuts are disabled until the export ends.

The result is `<name>.video.webm` with VP9 video and Opus audio. If you need MP4 later, run `ffmpeg
-i talk.video.webm -c:v libx264 -c:a aac talk.mp4`.

### Recordings in an exported deck

A folder export (`zoomdown build … -o folder`) copies `recordings/` and unpacks each bundle so a
static web server can stream the files. Viewers can use the Talk button. An intact bundle next to a
deck also works. The player reads byte ranges to fetch each media file in full. Single-file exports
omit recordings because the media would make the page too large.

Viewers need a browser that supports the recording format. Chrome and Firefox can play each other’s
WebM files. Safari’s MP4 files work across browsers.

## Printing to PDF

Click **Print** or press **P**, ⌘P or Ctrl+P to save the deck as a PDF. Choose how many stages to
include.

- **Every step** prints each stop in order, with the camera at rest. It skips returns to a parent
  that show nothing new. It also skips stops that lead straight into the next step automatically,
  such as the start of a looping movie.
- **Each slide once** keeps the last of those pages for each slide, in the order you first see the
  slides. Anything hidden before that final step won’t appear in the PDF.

Suppose a parent has one child with two steps. **Every step** prints four pages. You see the
parent, the child on arrival, then the child at steps one and two. The return to the parent adds no
page. **Each slide once** prints just the parent before the visit and the child at step two.

- **Pages** shows the page count for each option.
- **Sharpness** sets the width of the page image to 1920, 2560 or 3840 pixels. The height follows
  the deck’s proportions. A 16:9 deck prints on a 960 × 540 pt page, so 2560 pixels gives about 190
  dpi and 3840 gives about 290 dpi.

ZoomDown draws each page and its text at the selected resolution. It uses lossless compression
where available and high-quality JPEG otherwise. Formulas, shapes, images and code look as they do
on screen. The PDF omits pen strokes, highlights, the whiteboard, spotlight and camera. Embedded
pages (`iframe:`) print as a frame with a poster or caption. PDF bookmarks follow the slide
hierarchy.

A flash, an emphasis effect or a full turn can end where it began. The stop still gets a page, even
if it looks exactly like the previous one.

The player steps through the deck as it creates the PDF. Each page takes a fraction of a second. A
long deck at 4K may take a minute or two. Close the dialog to cancel. Either way, the player
returns to your original stop. The browser uses the deck title for the downloaded file. Printing is
unavailable during recording and playback.

## Exporting a deck as a web page

Click **Export** beside the settings gear or press **X**. Under **What**, choose the deck to create
a web page. You can also choose a [recorded talk](#recording-a-talk) to make a video. For a web
page, use the following options.

- **Name** defaults to the deck folder’s name or the PDF’s file name. For example, `paper.pdf`
  becomes `paper.html` or a folder named `paper/`.
- **Format** lets you choose a single HTML file or a folder for a website.
- **Contents** lets you **Leave out the presenter notes** (`--without-notes`) for an audience copy.
  For a folder export, you can also **Leave out the recorded talks** (`--without-talks`) or **Add
  the unused files of the deck’s folder** (`--all-files`).
- **Source** lets you **Include the source markup** (`--with-source`) for others to read. By
  default, the page includes the parsed slides and omits the markup and comments. The option is
  unavailable for PDFs and decks written in code.
- **Outline** lets you **Open the outline at the start** (`--show-outline`).
- **Save to** lets you choose a destination in Chrome, Edge and the desktop app. A folder export
  creates a named subfolder there. You can also save to `build/<name>.html` or `build/<name>/` in
  the deck folder, or use Downloads. A folder sent to Downloads arrives as a ZIP file.

The server runs the equivalent of `zoomdown build` and omits the [debug frames and
dots](slides.html#see-the-frame-and-the-units-of-a-slide). A small deck takes a few seconds. The
tour takes about ten. The dialog shows the elapsed time. Close it to cancel.

An export replaces a previous export of the same name at your chosen destination or in `build/`. If
a folder contains anything else, the dialog asks for another name. Changes in `build/` don’t
trigger a reload, and later exports omit that folder. When you open an exported deck or a deck on a
static host, the Export dialog offers only recorded talks because no preview server is available.

## Rendering options

Open **Settings ▸ Advanced** to change how the player draws the slides. The first two options
require a reload because the player creates the WebGL context once. The dialog offers to reload the
page.

- **Smooth edges** uses multisampling to smooth shapes and lines. It’s on by default and can be
  especially expensive in Firefox on macOS, where WebGL uses an older graphics system than
  Chrome’s.
- **Pixels** sets the number of device pixels per CSS pixel. By default, the player matches your
  display up to 2×. Choose 1× for speed. On low-resolution screens, 2× sharpens text and lines by
  drawing four times as many pixels.

The player avoids copying the drawing buffer between frames. Printing and video export read the
canvas immediately after drawing, so they’re unaffected.

The other two options take effect immediately and help slower computers during camera moves.
**Fewer pixels while moving** halves the resolution in each direction during a move. The picture
may soften until the camera stops. This option is off by default. Printing and video always use
full resolution.

**Distant slides as pictures** is on by default. While the camera rests, ZoomDown prepares an image
of each surrounding slide, including its children. The image reflects whether you’ve already
visited that slide. It matches the screen at rest, though text may look softer while the camera
moves.

ZoomDown always draws the current slide and its ancestors directly. It also draws any slide
containing a video, animated image or PDF page directly. Printing and video export draw every slide
in full. Cached images use up to about 200 MB of graphics memory.

## The preview while you edit

When you save a deck or a file it uses, the desktop app and the development page bookmark your
position, reload and return to the same slide and step. See [What reloads a
deck](manual-command.html#what-reloads-a-deck). The player shows syntax and reference
errors with the source line.

Use `zoomdown jump <file> <line>` to show the corresponding stop. Press **E** or use **⇧⌘ + click**
to open a stop or element in the editor specified by `--editor`. See [Opening a source line from
the player](manual-command.html#opening-a-source-line-from-the-player) for setup instructions.
[Export the presentation](exporting.html) as a static folder or a single HTML file to share the
same player, including settings and links to specific stops.
