---
title: Recording a talk
description: Record your voice, the camera and everything you do on the deck, pause and continue later, play the talk back on the deck, film another program during the talk, and turn the talk into a video file.
---

ZoomDown can record a talk while you give it. A **recording**, or **talk**, is not a film of the
screen. It keeps your voice, the camera if it is on, and a list of everything you did on the
deck: each step, each stroke of the pen, the laser, the whiteboard. Played back, the recording
does all of it again on the deck itself, so the slides stay as sharp as when you presented them,
in a window of any size. A talk plays only in ZoomDown, with its deck. When you need a file to
upload or to send, you **render** the talk: ZoomDown turns it into an ordinary video.

A typical lecture goes like this:

1. Open the deck in the desktop app, press **R**, and give the lecture.
2. Press **R** again to stop. The talk is saved in the deck's `recordings/` folder.
3. If the program ffmpeg is installed, the app automatically turns the talk into an MP4 video in
   the same folder. Otherwise, render it with the Export dialog, as a WebM video.
4. Upload the video, or publish the deck with its talks (see Exporting, the next page).

## Record a talk

Press **R**, or the **Record** button in the footer. A short dialog says what will be recorded and
where it will be saved. Confirm, and the recording starts. Then present as usual. While it
records, the button is red and the header shows the time.

- **Pause** stops the recording for a while; the pause is left out of the talk.
- **R** again stops the recording.

The browser asks for the microphone the first time. If you refuse, or the microphone is not
available, the talk is recorded all the same, **without your voice**: the steps, the strokes and
the camera are kept. So test the devices before an important talk: open the settings (the **,**
key), choose **Recording**, then **Detect devices** to choose the microphone and the camera, and
**Test the devices**, which shows the camera and a sound level that moves when you speak. A
recording of a few seconds, played back with the Talk button, is the surest test.

## Where a recording is saved

With the desktop app or `zoomdown serve`, the talk is saved in the folder `recordings/` next to
the deck, as one file named after the date and time, such as `talk-2026-12-10-1030.zip`. In the
desktop app, **Reveal Deck Folder** opens the folder. The file is written while you talk, so the
computer can be shut down the moment you stop. A talk cut short by a crash or a flat battery
keeps what reached the disk: the sound and video up to the last second, and the list of what you
did up to the last ten seconds. It is in the list of talks the next time you open the deck.

To take a deck and its talks to another computer, copy the deck's whole folder, with its
`recordings/` folder inside: a talk plays only with its deck.

A deck exported as a web page cannot write files, so there the talk is downloaded as a `.zip`
file when you stop recording. To play it later, put the file, as it is, into a `recordings/`
folder in the deck's folder, where its `.zd` file is, and open the deck in the desktop app or with
`zoomdown serve`: the Talk button lists it.

## Continue a talk later

A stopped recording can be continued later, even on another day: the Record dialog offers the
saved talks to continue, and the new part is added at the end of the same talk. You may edit the
deck in between, as long as the slides already shown stay where they were. Continuing needs the
desktop app or `zoomdown serve`, which keep the talk with the deck; a talk downloaded from an
exported deck cannot be continued.

## Play a talk back

Once a deck has recordings, the footer shows a **Talk** button. It plays the talk on the deck:
the steps move as they did, the strokes appear as they were drawn, and you hear your voice and see
the camera in its corner. The talk starts at the slide the deck is on, so you can go to a slide
and hear what was said there.

While a talk plays, **Space** pauses and resumes, **←** and **→** jump five seconds, and **Esc**
leaves. Your own pen, laser and keys are off meanwhile, so that nothing gets mixed with the
recording.

A talk still plays after you edit the deck, as long as the slides it showed are still there. If
the deck changed since the talk was recorded, the player says so.

## Show another program during a talk

A talk may leave the deck for a while, to show a program or a web page. To have that in the
recording, press **S** (or the **Screen** button) once, and choose what to share in the dialog
that opens (the browser's, or ZoomDown's own in the desktop app):

- **the entire screen**, to film whatever you switch to, in any program;
- **a window** or **a browser tab**, to film that one only, so that nothing else on the screen,
  such as your e-mail, can appear in the talk.

From then on, whenever you leave the deck, what you shared is filmed, and filming stops when you
come back to the deck.

If the **camera** is on, it follows you: when you leave the deck it becomes a small floating window
above every program. In the desktop app it opens every time you leave, on every workspace, in the
usual corner of the screen; move the mouse over it and it steps aside, so that you can show and
click what it covers. In a browser it opens only at some moments, such as when you switch tabs in
Chrome, and you can drag it. The video shows the camera where the window was, over the filmed
screen or window, leaves it out while it stepped aside, and never shows it twice.

The share can also carry the **computer's sound**, such as a video playing in another window.
This is a sound of its own, recorded beside your voice from the microphone. Chrome offers it for
an entire screen or a tab, with the "share system audio" box of its dialog ticked; the desktop app
takes it on Windows and on macOS 13 and later, with "Include the computer's sound" ticked in its
dialog. The
[player manual](manual-player.html#recording-the-computer-s-sound) lists the other cases. Before
the talk, record a few seconds while a video plays in another window, and play them back: you
should hear both your voice and the video.

## Turn a talk into a video

To get a video file that plays anywhere, open the list of talks (the **Talk** button) and choose
**Render video**, or use the Export dialog (the **X** key). There are two ways to make the video,
and ZoomDown chooses the first when it can:

- **In the background, as MP4.** This needs the free program [ffmpeg](https://ffmpeg.org)
  installed on the computer, and the deck shown by the desktop app or `zoomdown serve`. The video
  is made faster than the talk lasted, in `recordings/`. The desktop app does this automatically
  as soon as a recording stops; the setting "Make a video when recording stops", under
  **Recording**, turns that off.
- **In real time, as WebM.** Everywhere else, the page makes the video while the talk plays once.
  Keep the window visible meanwhile.

To know whether ffmpeg was found, open the Export dialog on a talk: its **Made** choice offers
"In the background, with ffmpeg (MP4)" only when it was. After installing ffmpeg, start the app
or `zoomdown serve` again.

The video shows the slides with your strokes and pointer, the camera in its corner, and the
filmed screen where you left the deck. It is 1080 pixels high unless the settings (under
**Recording**) or the Export dialog ask for more.

The [player manual](manual-player.html#recording-a-talk) has every detail: the files inside a
recording, the computer's sound, the size and shape of the video, and how recordings travel with
an exported deck.
