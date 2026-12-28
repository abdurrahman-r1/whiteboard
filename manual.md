# OpenReel Pro Video Studio — Complete User Manual

Welcome to **OpenReel Pro Video Studio**, a browser-based non-linear video editor (NLE) built into your workspace. This manual walks you through every panel, tool, keyboard shortcut, and workflow from importing raw footage to exporting your finished video.

---

## 1. Interface Overview

OpenReel Pro Studio is organized into four core zones:

1. **Top Header Bar:** Sequence tabs, live timecode readout, NLE Theme selector, **Bars** layout customizer, 1-Up / 2-Up viewer toggle, Undo/Redo, Save, Reset, Shortcuts (`Keys`), Whiteboard switch, and **Export**.
2. **Media Pool (Left or Right Dock):** Your project bin for imported video, audio, and image files.
3. **Program Monitor (Center):** Real-time canvas preview with interactive bounding-box transform handles, safe-area guides, and transport controls.
4. **Multi-Track Timeline & Clip Inspector (Bottom):** Your main editing workbench for arranging clips, keyframes, transitions, audio levels, and captions.

> **[SCREENSHOT PLACEHOLDER: Full OpenReel Pro Studio Workspace Overview]**
> *Insert full-screen capture showing Header, Media Pool, Program Monitor, Timeline, and Clip Inspector.*

---

## 2. Customizing Themes, Bar Sizes & Orientation

OpenReel adapts to the look and layout of industry-standard editors:

* **NLE Theme Dropdown:** Switch between **DaVinci Resolve**, **Premiere Pro**, **After Effects**, **Photoshop CC**, **CapCut Desktop**, **Final Cut Pro**, and **Avid Media Composer**. Each preset automatically updates colors, corner geometry, typography, and bar placement.
* **Bars Button:** Click **Bars** next to the theme dropdown to customize:
  * **Bar Size / Density:** `Compact`, `Standard`, or `Spacious`
  * **Typography:** `Theme`, `Sans`, `Mono`, or `Serif`
  * **Workspace Tabs Placement:** `Top` or `Bottom`
  * **Media Pool Dock Side:** `Left` or `Right`
  * **Visible Bar Items:** Show, hide, or reorder individual header controls

> **[SCREENSHOT PLACEHOLDER: NLE Theme Dropdown & Customize Bars Modal]**
> *Insert capture of the NLE Theme selector and the Customize Bars configuration panel.*

---

## 3. Importing & Managing Media (Media Pool)

* **Import Files (`+ Import`):** Click **`+ Import`** in the Media Pool header to load `.mp4`, `.mov`, `.webm`, `.png`, `.jpg`, `.mp3`, or `.wav` files.
* **Clear All (`Clear All`):** Click **`Clear All`** to remove all imported media files and wipe media-backed clips from the timeline in one click.
* **Adding Clips to the Timeline:**
  * Drag any item from the Media Pool directly onto a timeline track, **or**
  * Select an item and use the transport bar buttons: **Insert**, **Overwrite**, or **Overlay V2**.

> **[SCREENSHOT PLACEHOLDER: Media Pool with Imported Clips & Clear All / + Import Controls]**
> *Insert capture of the Media Pool sidebar showing thumbnails and import buttons.*

---

## 4. Program Monitor & On-Screen Transforms

The **Program Monitor** renders your composite video in real time:

* **Transport Controls:**
  * `|<` / `>|`: Jump to start or end of timeline
  * `-1f` / `+1f`: Step backward or forward one single frame
  * `Play / Pause` (`Space`): Real-time playback with synchronized native audio
  * `I` / `O` / `Clr I/O`: Mark In point, Mark Out point, or clear the range
  * `Loop`: Loop playback continuously between In and Out points
* **Interactive Transform Box (`Box` Toggle):**
  * Enable **`Box`** above the monitor to reveal bounding-box handles around the selected clip.
  * Drag the video directly on screen to reposition it (with center and rule-of-thirds magnetic snap guides).
  * Drag any **corner handle** to scale, or drag the **top handle** to rotate.
* **Keyframing (`◆ Key` & `● Auto-Key`):**
  * Click **`◆ Key`** to record a position/scale keyframe at the current playhead frame.
  * Toggle **`● Auto-Key`** on to automatically record keyframes whenever you drag or resize a clip at a new timestamp.
* **Freeze Frame (`Freeze`):** Captures the current Program Monitor frame as a PNG image in your Media Pool and places a 3-second hold clip onto track `V2`.
* **Safe-Area Guides & Zoom:** Toggle `16:9`, `9:16`, or `1:1` social crop overlays, cycle viewer zoom (`100%` / `150%` / `200%`), or click the **Timecode** in the top header to jump to an exact frame number.

> **[SCREENSHOT PLACEHOLDER: Program Monitor with Interactive Bounding Box, Snap Guides & Transport Bar]**
> *Insert capture showing a selected clip with transform handles and safe-area guides active.*

---

## 5. Multi-Track Timeline Editing

Your timeline layers tracks vertically from top to bottom:

* **`V2` (Overlay / Picture-in-Picture Video):** Renders on top of `V1` (ideal for webcam overlays, B-roll, logos, and freeze frames).
* **`V1` (Primary Video Track):** Your main video sequence.
* **`A1` & `A2` (Audio Tracks):** Dialogue, sound effects, and background music with real WebAudio peak waveforms.
* **`S1` (Subtitles & Titles Track):** Captions, lower-thirds, and title overlays.

### Essential Timeline Tools & Shortcuts

| Action | Shortcut / Button | What It Does |
| :--- | :--- | :--- |
| **Blade Split** | `B` | Slices the clip under the playhead into two independent clips |
| **Ripple Trim Start** | `Q` | Trims the start of the selected clip to the playhead and closes the gap |
| **Ripple Trim End** | `W` | Trims the end of the selected clip to the playhead and pulls later clips left |
| **Delete / Ripple Delete** | `Delete` / `Shift + Delete` | Removes selected clip (`Shift + Delete` also closes the empty gap) |
| **Fit Timeline** | `Shift + Z` | Zooms the timeline so your entire edit fits on screen |
| **Jump Between Cuts** | `Up Arrow` / `Down Arrow` | Moves the playhead to the previous or next edit point |
| **Close Gaps** | `Close Gaps` | Removes all blank gaps across unlocked tracks automatically |
| **Beat-Cut Montage** | `Auto-Beats` / `Beat-Cut` | Detects audio beats and slices clips automatically on the beat |
| **Captions** | `+ .SRT` / `Auto-Captions` | Imports `.srt` subtitle files or generates timed caption blocks on `S1` |

> **[SCREENSHOT PLACEHOLDER: Multi-Track Timeline with Waveforms, Keyframe Diamonds & Transitions]**
> *Insert capture of the timeline showing V2, V1, A1, A2, S1 tracks, timecode ruler, and playhead.*

---

## 6. Clip Inspector & Effects

Select any clip on the timeline to adjust its properties in the **Inspector** (toggle visibility anytime with the **`Inspector`** button in the timeline toolbar):

* **Transform & Compositing:** Position X/Y, Scale, Rotation, **Opacity** slider, and **Composite Blend Mode** (`Normal`, `Screen`, `Multiply`, `Overlay`, `Lighten`, `Darken`).
* **Crop:** Independent **Left / Right / Top / Bottom** edge cropping sliders.
* **Retime & Speed:** Speed presets (`0.25x` to `4x`), **Reverse** playback toggle, and **Ken Burns** slow zoom preset.
* **Transitions & Fades:** Click or drag transition badges between clips (`6f`–`90f`), or apply one-click **Fade In/Out** and **Pop-In** presets.
* **Audio Controls:** **Gain (dB)** slider, **Stereo Pan** (`L` / `R`), **Normalize dB**, and **Audio Fade**.
* **Caption / Title Editor (`S1`):** Edit caption text inline and switch between **Subtitle**, **Title**, and **Lower 3rd** presets.

> **[SCREENSHOT PLACEHOLDER: Clip Inspector Panel]**
> *Insert capture of the right-hand Clip Inspector showing Speed, Crop, Opacity, Blend Mode, and Audio sliders.*

---

## 7. Studio Workspaces (Bottom / Top Bar)

Switch specialized views at any time using the workspace tabs:

* **Media:** Full-screen media browser and clip organization.
* **Photo:** Image adjustment and AI photo tools.
* **Cut:** Streamlined fast-assembly timeline view.
* **Edit:** Full multi-track timeline and precision Clip Inspector.
* **Nodes:** Node-based visual effects compositor.
* **Colour:** Color wheels, scopes, LUTs, and split-screen grade comparison.
* **Audio:** Multi-track mixer, LUFS loudness meter, noise gate, and dialogue ducking.
* **Deliver:** Export presets, resolution/bitrate settings, and render queue.

> **[SCREENSHOT PLACEHOLDER: Colour & Nodes Workspaces]**
> *Insert side-by-side or full capture of the Colour grading scopes and Nodes compositor.*

---

## 8. Exporting Your Finished Video

1. Click **`Deliver`** in the workspace switcher (or **`Export`** in the top-right header).
2. Select your output resolution, frame rate, and format.
3. Click **Start Render / Export** to render your timeline and download the finished video file.

> **[SCREENSHOT PLACEHOLDER: Deliver / Export Workspace & Render Queue]**
> *Insert capture of the Deliver tab with export settings and render progress.*
