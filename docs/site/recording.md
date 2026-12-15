---
title: Recording a talk
description: Record a talk, pause or continue it later, include a screen demonstration and save the result as a video.
---

ZoomDown records your voice, your camera feed if it’s on, and your actions on the deck. When you
play the **talk** back, ZoomDown repeats each step, pen stroke, pointer movement and whiteboard
action on the slides themselves. That keeps the slides sharp at any window size.

You need ZoomDown and the original deck to play a talk. To share a video that plays on its own,
**render** the recording.

Here’s how to record a lecture in the desktop app.

1. Open the deck, press **R** and confirm that you want to start recording.
2. Give the lecture. Press **R** again to save it in the deck’s `recordings/` folder.
3. If ffmpeg is installed, the app automatically creates an MP4 in the same folder. Otherwise, use
   the Export dialog to create a WebM video.
4. Upload the video or [publish the deck with its recordings](exporting.html).

## Record a talk

Press **R** or click **Record** in the footer. Check what the dialog says ZoomDown will record and
where it will save the talk. Confirm to start. While you present, the button turns red and the
header shows the elapsed time.

- **Pause** suspends recording. Playback skips the pause.
- Press **R** again to stop recording.

Only **R** (or the key you chose for it in the settings) and clicks on the buttons start, pause or
stop a recording. Space still moves to the next step, even right after you click Record.

The browser asks for microphone access the first time. If you decline or the microphone is
unavailable, ZoomDown still records your slides, pen strokes and camera, **without your voice**.

Before an important talk, press **,** and choose **Recording**. Click **Detect devices**, select
your microphone and camera, then choose **Test the devices**. Check the camera image and watch the
sound level as you speak. For a final check, record a few seconds and play them back with **Talk**.

## Where a recording is saved

The desktop app and `zoomdown serve` save each talk in the `recordings/` folder beside the deck.
The filename includes the date and time, as in `talk-2026-12-10-1030.zip`. In the app, choose
**Reveal Deck Folder** to find it.

ZoomDown writes to disk as you speak, so you can shut down as soon as recording stops. If the
computer crashes or runs out of power, the saved part appears in the list of talks next time you
open the deck. You may lose up to a second of audio and video and up to ten seconds of slide
actions.

To play a talk on another computer, copy the whole deck folder, including `recordings/`.

If you record from an exported web page, the browser downloads a `.zip` file when you stop. To play
it later, put the unopened zip in a `recordings/` folder beside the `.zd` file. Open the deck in
the desktop app or with `zoomdown serve` and click **Talk**.

## Continue a talk later

In the desktop app or `zoomdown serve`, open **Record** and choose a saved talk to continue.
ZoomDown appends the new recording to the same talk, even if you return another day. You can edit
the deck in between as long as you keep the slides you’ve already shown in place. You can’t
continue a talk downloaded from an exported deck.

## Play a talk back

When a deck has recordings, **Talk** appears in the footer. Go to a slide and choose a talk to hear
what you said there. Playback starts at that slide and reproduces your steps, pen strokes, voice
and camera feed.

Press **Space** to pause or resume, **←** or **→** to jump five seconds, and **Esc** to exit
playback. The player disables the live pen, laser and presentation shortcuts during playback.

You can still play a talk after editing the deck if the slides it used are still there. The player
warns you if the deck has changed.

## Show another program during a talk

To include another program or web page in the recording, press **S** or click **Screen**. Choose
what to share in the browser or desktop dialog.

- Share **the entire screen** to capture any program you switch to.
- Choose **a window** or **a browser tab** to keep everything else, such as email, out of the
  recording.

ZoomDown records the shared screen, window or tab each time you leave the deck. It stops capturing
it when you return to the slides.

If the **camera** is on, the desktop app shows it in a floating window whenever you leave the deck,
on any workspace. Move the pointer over the window to move it aside. In a browser, the floating
window appears only in some cases, such as when you switch tabs in Chrome. You can drag it.

The video shows the camera once, in the position you saw on screen. It disappears while the window
moves aside.

You can also record **the computer’s sound**, such as audio from a video, separately from your
microphone. In Chrome, share an entire screen or tab and select “share system audio”. In the
desktop app on Windows or macOS 13 and later, select “Include the computer’s sound”. See the
[player manual](manual-player.html#recording-the-computer-s-sound) for other cases. Make a short
test recording with a video playing and listen for both the video and your voice.

## Turn a talk into a video

Click **Talk** and choose **Render video**, or press **X** to open Export. ZoomDown uses the first
available method below.

- **MP4 in the background.** Install [ffmpeg](https://ffmpeg.org) and open the deck in the desktop
  app or with `zoomdown serve`. ZoomDown renders faster than real time and saves the video in
  `recordings/`. By default, the desktop app starts rendering when recording stops. To disable
  this, turn off “Make a video when recording stops” under **Recording**.
- **WebM in real time.** The browser creates the video as it plays the talk once. Keep the window
  visible until playback ends.

After installing ffmpeg, restart the app or `zoomdown serve`. To check that ZoomDown found it, open
Export for a talk and look for the MP4 option.

The video includes your slides, pen strokes, pointer, camera and any screen demonstrations. The
default height is 1080 pixels. Choose a higher resolution under **Recording** or in Export.

See the [player manual](manual-player.html#recording-a-talk) for recording files, computer audio,
video dimensions and how to include recordings in an exported deck.
