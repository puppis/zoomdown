---
title: Recording a talk
description: Record your voice, the camera and everything you do on the deck, pause and continue later, play the talk back on the deck, film another program during the talk, and turn the talk into a video file.
---

ZoomDown can record a talk while you give it. A recording is not a film of the screen. It keeps
your voice, the camera if it is on, and a list of everything you did on the deck: each step, each
stroke of the pen, the laser, the whiteboard. Played back, the recording does all of it again on
the deck itself. So the slides stay as sharp as when you presented them, in a window of any size.
When you need a file to upload or to send, the talk can become an ordinary video.

## Record a talk

Press **R**, or the **Record** button in the footer. A short dialog says what will be recorded and
where it will be saved. Confirm, and the recording starts. Then present as usual. While it
records, the button is red and the header shows the time.

- **Pause** stops the recording for a while; the pause is left out of the talk.
- **R** again stops the recording.

The browser asks for the microphone the first time. To choose the microphone and the camera, open
the settings (the **,** key), choose **Recording** and then **Detect devices**. **Test the
devices** shows the camera and a sound level, so that you can check both before the talk.

## Where a recording is saved

With the desktop app or `zoomdown serve`, the talk is saved in a folder `recordings/` next to the
deck, as one file named after the date and time, such as `talk-2026-12-10-1030.zip`. In the
desktop app, **Reveal Deck Folder** opens the folder. The file is written while you talk. So the
computer can be shut down the moment you stop, and a talk cut short by a crash or a flat battery
is not lost.

A deck exported as a web page cannot write files, so there the talk is downloaded when you stop
recording. Put the file into a `recordings/` folder next to the deck to keep it with the deck.

A stopped recording can be continued later, even on another day: the Record dialog offers the
saved talks to continue. The new part is added at the end of the same talk.

## Play a talk back

Once a deck has recordings, the footer shows a **Talk** button. It plays the talk on the deck:
the steps move as they did, the strokes appear as they were drawn, and you hear your voice and see
the camera in its corner. The talk starts at the slide the deck is on, so you can go to a slide
and hear what was said there.

While a talk plays, **Space** pauses and resumes, **←** and **→** jump five seconds, and **Esc**
leaves. Your own pen, laser and keys are off meanwhile, so that nothing gets mixed with the
recording.

## Show another program during a talk

A talk may leave the deck for a while, to show a program or a web page. To have that in the
recording, press **S** (or the **Screen** button) once, and choose the screen to share in the
browser's dialog. From then on, whenever you switch to another program, the screen is filmed, and
filming stops when you come back to the deck. In Chrome, the share can also carry the computer's
sound, such as a video playing in another window.

## Turn a talk into a video

A recording plays only in ZoomDown. To get a video file that plays anywhere, open the list of
talks (the **Talk** button) and choose **Render video**:

- If the program [ffmpeg](https://ffmpeg.org) is installed on the computer and the deck is shown
  by the desktop app or `zoomdown serve`, the video is made in the background, faster than the
  talk lasted, as an MP4 file in `recordings/`. The desktop app even does this by itself as soon
  as a recording stops.
- Otherwise the page makes the video while the talk plays once, in real time, as a WebM file. Keep
  the window visible meanwhile.

The video shows the slides with your strokes and pointer, the camera in its corner, and the
filmed screen where you left the deck. It is 1080 pixels high unless the settings (under
**Recording**) or the Export dialog (the **X** key, explained on the next page) ask for more.

The [player manual](manual-player.html#recording-a-talk) has every detail: the files inside a
recording, the computer's sound, the size and shape of the video, and how recordings travel with
an exported deck.
