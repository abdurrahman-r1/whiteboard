# OpenReel Pro Video Studio — Exhaustive User Manual

**OpenReel Pro Video Studio** is a full-featured, browser-native non-linear video editor (NLE), node compositor, color grading suite, multitrack audio mixer, and export engine built directly alongside the Infinite Whiteboard.

---

## Table of Contents

1. [Workspace Architecture & Navigation](#1-workspace-architecture--navigation)
2. [NLE Themes, Layout Morphing & Custom Bars (`Bars`)](#2-nle-themes-layout-morphing--custom-bars-bars)
3. [Media Pool, Smart Bins & AI Transcription (`Media` & `Photo`)](#3-media-pool-smart-bins--ai-transcription-media--photo)
4. [Source & Program Monitors, On-Screen Transforms & Keyframing](#4-source--program-monitors-on-screen-transforms--keyframing)
5. [Multi-Track Timeline, Cut & Edit Workspaces (`Cut` & `Edit`)](#5-multi-track-timeline-cut--edit-workspaces-cut--edit)
6. [Clip Inspector & Retime / Compositing Controls](#6-clip-inspector--retime--compositing-controls)
7. [Node-Based VFX Compositor (`Nodes`)](#7-node-based-vfx-compositor-nodes)
8. [Primary, Log & Secondary Color Grading (`Colour`)](#8-primary-log--secondary-color-grading-colour)
9. [Multitrack Audio Mixer, Foley & WAV Bounce (`Audio`)](#9-multitrack-audio-mixer-foley--wav-bounce-audio)
10. [Deliver, Reference Monitor, WebMIDI & Render Queue (`Deliver`)](#10-deliver-reference-monitor-webmidi--render-queue-deliver)
11. [Whiteboard-to-Studio Bridge & Keyboard Shortcuts (`Keys`)](#11-whiteboard-to-studio-bridge--keyboard-shortcuts-keys)

---

## 1. Workspace Architecture & Navigation

OpenReel Pro Studio is divided into four persistent regions:

* **Top Header Bar:** Sequence switcher (`+` to create new timelines), clickable **Timecode** frame-jumper, shuttle speed indicator (`STOP` / `1x` / `2x` / `-1x`), NLE **Theme Dropdown**, **`Bars`** layout customizer, **`1-Up` / `2-Up`** monitor toggle, **Undo / Redo**, **Save** snapshot, **Reset** edits, **`Keys`** shortcut mapper, **Whiteboard** mode switch, and **Export**.
* **Media Pool Sidebar (Left or Right):** Project media bin with `+ Import`, `Clear All`, clip previews, and context-menu actions.
* **Viewer Deck (Center):** Houses the **Program Monitor** (and optional **Source Monitor** in `2-Up` mode) with interactive transform handles, safe-area crop guides, live annotation drawing, and full transport controls.
* **Active Workspace Deck (Bottom or Top-docked tabs):** Switches seamlessly between 8 specialized rooms: **Media**, **Photo**, **Cut**, **Edit**, **Nodes**, **Colour**, **Audio**, and **Deliver**.

> **[SCREENSHOT PLACEHOLDER 1.1: Full OpenReel Pro Studio Interface]**
> *Capture the entire Studio viewport showing the Header Bar, Media Pool, Program Monitor, Multi-Track Timeline, and Clip Inspector.*

---

## 2. NLE Themes, Layout Morphing & Custom Bars (`Bars`)

### 7 Industry NLE & Creative Suite Themes
Select any preset from the **Theme Dropdown** in the top header (live-synced across Studio, Whiteboard, and `Ctrl+K` Command Palette):

1. **DaVinci Resolve (`resolve`):** Neutral `#181818` charcoal panels, `#e5a93c` gold selection accents, `#d94848` crimson playhead, bottom workspace tabs, left Media Pool, compact `36px` bars.
2. **Premiere Pro (`premiere`):** Spectrum Dark `#1c1c1e` panels, `#2d8ceb` Adobe selection blue, top-docked workspace tabs, left Media Pool.
3. **After Effects (`aftereffects`):** `#161618` motion-graphics slate, `#9999ff` comp violet accents, `#ff4d4d` time-ruler playhead, monospace typography, top workspace tabs.
4. **Photoshop CC (`photoshop`):** Mid-dark `#262626` studio gray, `#2680eb` CC blue accents, right-docked Media Pool, top workspace tabs.
5. **CapCut Desktop (`capcut`):** `#0f0f11` dark surface, `#00d9e0` aqua accents, rounded cards, spacious `44px` bars, bottom workspace tabs.
6. **Final Cut Pro (`finalcut`):** `#19191c` macOS Pro graphite, `#ff3b30` red skimmer/playhead, `#3b82f6` primary storyline clips, top workspace tabs.
7. **Avid Media Composer (`avid`):** `#1e1f22` broadcast steel-gray, `#38bdf8` smart-tool cyan, `#f97316` orange timeline indicator, monospace timecodes.

### Customize Bars, Orientation & Typography (`Bars` Button)
Click **`Bars`** next to the Theme Dropdown to open the live layout customizer:

* **Auto-Morph Layout with NLE Theme:** Automatically switches bar density, tab orientation, pool side, and typography whenever you change themes (uncheck to lock your manual layout).
* **Bar Size / Density:** Choose **`Compact`**, **`Standard`**, or **`Spacious`**.
* **Typography:** Switch between **`Theme`**, **`Sans`**, **`Mono`**, or **`Serif`**.
* **Studio Workspace & Media Orientation:**
  * **Tabs:** Dock workspace tabs at the **`Top`** or **`Bottom`**.
  * **Pool:** Dock the Media Pool on the **`Left`** or **`Right`**.
* **Visible Header Items:** Check/uncheck and reorder (`↑` / `↓`) individual buttons on the bar, or click **`Reset`** to restore defaults.

> **[SCREENSHOT PLACEHOLDER 2.1: NLE Theme Dropdown & Customize Bars Modal]**
> *Capture the open Customize Bars modal showing density, typography, orientation toggles, and item checkboxes.*

---

## 3. Media Pool, Smart Bins & AI Transcription (`Media` & `Photo`)

### Media Pool Sidebar
* **`+ Import`:** Loads local video (`.mp4`, `.mov`, `.webm`), audio (`.mp3`, `.wav`, `.ogg`), and image (`.png`, `.jpg`, `.webp`) files into IndexedDB-backed project storage.
* **`Clear All`:** Revokes all `blob:` object URLs, empties `project.media`, and strips media-backed clips from all timeline tracks in one click (preserving standalone `S1` captions and adjustment layers).
* **Right-Click Context Menu:** Insert onto timeline, inspect metadata, or remove individual items from the Media Pool.

### `Media` & `Photo` Workspaces (`LibraryPhotoAIWorkspace`)
* **Smart Bins Filter:** Filter project assets dynamically (`All`, `Video`, `Audio`, `Images`, or duration/tag filters).
* **AI Speech-to-Text Transcription (`Transcribe`):** Select a video/audio asset and click **`Transcribe`** (with live progress percentage and **`Cancel`** abort button) to generate timestamped dialogue segments.
* **Assemble Rough Cut from Transcript:** Automatically builds a sequential timeline assembly directly from transcribed speech segments.
* **Photo AI Suite (`Photo` tab):** Dedicated still-image grading, cropping, and AI enhancement controls.

> **[SCREENSHOT PLACEHOLDER 3.1: Media Pool Sidebar + Library & AI Transcription Workspace]**
> *Capture the Media Pool with imported clips alongside the Smart Bins and Transcribe controls.*

---

## 4. Source & Program Monitors, On-Screen Transforms & Keyframing

### `1-Up` / `2-Up` Dual Viewer Mode
* Click **`1-Up` / `2-Up`** in the top header to toggle a side-by-side **Source Monitor** (for previewing raw Media Pool clips and marking `I` / `O` subclips) next to the **Program Monitor** (live composite timeline output).

### Interactive Program Monitor Overlay
* **Direct Drag-to-Reposition:** Click and drag any video/image layer directly on the Program Monitor canvas. Magnetic snap guides (`viewerGuides`) appear automatically at horizontal/vertical center and rule-of-thirds lines.
* **Transform Bounding Box (`Box` Toggle):** Displays an interactive bounding box around the selected clip with **4 corner scale handles** (`NW`, `NE`, `SW`, `SE`) and a **top rotation handle**.
* **Keyframe Recording (`◆ Key` & `● Auto-Key`):**
  * **`◆ Key`:** Drops a position/scale/rotation keyframe at the current playhead frame.
  * **`● Auto-Key`:** Arms automatic keyframing—any drag, scale, or rotation change at a different frame automatically creates/updates keyframes.
* **Freeze Frame (`Freeze`):** Captures the exact composited frame at the playhead as a new `.png` asset in the Media Pool and inserts a 3-second hold clip onto track `V2`.
* **Safe-Area Crop Guides & Zoom:** Overlay **`16:9`**, **`9:16`**, or **`1:1`** social framing guides, cycle viewer zoom (**`100%`** / **`150%`** / **`200%`**), and draw live review strokes directly on the monitor overlay.

### Transport Bar Controls
* **`|<` / `>|`:** Jump to frame `0` or the end of the timeline.
* **`-1f` / `+1f`:** Step backward or forward by 1 frame.
* **`Play / Pause` (`Space`):** Plays video and synchronized native `<video>` audio smoothly at `1x` (with automatic `0.35s` drift resync).
* **`Insert` / `Overwrite` / `Overlay V2`:** Three-point editing buttons to place the selected Media Pool item at the playhead.
* **`I` / `O` / `Clr I/O` & `Loop`:** Set In/Out range markers on the ruler, clear them, or loop playback continuously inside the marked range.

> **[SCREENSHOT PLACEHOLDER 4.1: Program Monitor with Transform Handles, Snap Guides & Safe-Area Overlay]**
> *Capture the Program Monitor showing the interactive bounding box, corner handles, and transport bar.*

---

## 5. Multi-Track Timeline, Cut & Edit Workspaces (`Cut` & `Edit`)

### Track Architecture
* **`V2` (Overlay / PiP Track):** Composites above `V1` using blend modes, opacity, crop, and transforms. Add additional video tracks anytime with **`+V Track`**.
* **`V1` (Primary Video Track):** Main video storyline.
* **`A1` & `A2` (Audio Tracks):** Displays real **WebAudio peak-sampled waveforms** (`AudioContext.decodeAudioData`) cached per media asset. Add more audio tracks with **`+A Track`**.
* **`S1` (Subtitles & Titles Track):** Dedicated track for timed captions, titles, and lower-thirds rendered live on the Program Monitor.

### Ruler, Markers, Trimming & Montage Tools
* **Draggable `TIMECODE` Ruler:** Scrub anywhere to move the aligned full-height playhead line, view `I`/`O` highlighted ranges, and click or right-click to add/delete timeline marker flags.
* **Magnetic Horizontal & Cross-Track Drag:** Drag clips smoothly along time with magnetic edge snapping, or drag vertically across tracks (`V1 ↔ V2`, `A1 ↔ A2`).
* **Clickable Keyframe Diamonds:** Amber keyframe markers appear directly on clips; click any diamond to jump the playhead straight to that keyframe.
* **Transitions & A/B Roll Trimmer:** Click or drag transition badges (`6f`–`90f`) between adjacent clips, or open the **A/B Cut Trimmer Modal** to roll edit points frame-by-frame.
* **Beat-Cut Montage Slicer (`Auto-Beats` & `Beat-Cut`):** Analyzes audio transients to detect musical beats and automatically slices selected clips on beat markers.
* **Subtitle Tools (`+ .SRT` & `Auto-Captions`):** Import standard `.srt` files directly onto `S1` or auto-generate timed subtitle blocks.
* **Timeline Navigation:** Toggle **`Follow`** auto-scroll during playback, or press **`Shift + Z`** (`Fit`) to zoom the entire sequence into view.

### Complete Timeline Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Space` | Play / Pause |
| `J` / `K` / `L` | Reverse Shuttle / Stop / Forward Shuttle |
| `B` | Blade Split clip at playhead |
| `Q` | Ripple Trim Start of clip to playhead |
| `W` | Ripple Trim End of clip to playhead |
| `Delete` | Lift Delete selected clip (leaves gap) |
| `Shift + Delete` | Ripple Delete selected clip (closes gap) |
| `Up Arrow` / `Down Arrow` | Jump playhead to previous / next cut point |
| `Shift + Z` | Fit entire timeline to window width |
| `I` / `O` | Mark In / Mark Out point |
| `Ctrl+Z` / `Ctrl+Shift+Z` | Undo / Redo project edit |

> **[SCREENSHOT PLACEHOLDER 5.1: Multi-Track Timeline with Waveforms, Keyframe Diamonds & Transitions]**
> *Capture the Edit workspace showing V2, V1, A1, A2, S1 tracks, WebAudio waveforms, and marker flags.*

---

## 6. Clip Inspector & Retime / Compositing Controls

Click **`Inspector`** in the timeline toolbar to show or hide the right-hand **Clip Inspector** panel for the selected clip:

* **Transform & Opacity:** Numeric X/Y position, scale, rotation, **Opacity** (`0%–100%`), and **Composite Blend Mode** (`normal`, `screen`, `multiply`, `overlay`, `lighten`, `darken`).
* **Live Crop (`L` / `R` / `T` / `B`):** Independent Left, Right, Top, and Bottom edge clipping sliders.
* **Retime & Speed Presets:** One-click **`0.25x`**, **`0.5x`**, **`1x`**, **`1.5x`**, **`2x`**, **`4x`** speed buttons plus **Reverse** playback toggle.
* **One-Click Motion & Audio FX:** **`Fade In/Out`**, **`Ken Burns`** (slow push-in zoom), **`Pop-In`**, **`Audio Fade`**, **`Normalize dB`**, **`Sync Track`** (cross-correlation audio sync), and **`Clear FX`**.
* **Audio Channel Controls:** **Gain (dB)** slider and **Stereo Pan** (`-100 L` to `+100 R`) slider.
* **Caption / Title Editor (`S1` Clips):** Inline text box with instant style presets (**`Subtitle`**, **`Title`**, **`Lower 3rd`**).

> **[SCREENSHOT PLACEHOLDER 6.1: Clip Inspector Panel]**
> *Capture the Clip Inspector showing Retime presets, Crop L/R/T/B sliders, Blend Mode, and Gain/Pan controls.*

---

## 7. Node-Based VFX Compositor (`Nodes`)

Switch to the **`Nodes`** tab (`EffectsWorkspace`) to build procedural visual effects chains:

* **Add Effect Nodes:**
  * **`+ Keyer` (`chroma-key`):** Green/blue-screen chroma keying with tolerance and spill suppression.
  * **`+ Roto` (`roto-mask`):** Bezier rotoscope garbage/isolation masking.
  * **`+ Tracker` (`tracker-2d`):** 2D planar motion tracking.
  * **`+ Blur` (`blur`):** Directional and Gaussian blur node.
  * Additional engine nodes supported in graph: **Optical Flow / Stabilisation**, **Lens Correction**, **Film Look**, and **Particle Emitter**.
* **Node Graph & Inspector:** Click any node in the graph to edit its numeric parameters or delete it (`Trash` icon).
* **Sandboxed Math Expression Driver (`Eval`):** Write mathematical driver expressions in the Node Inspector and click **`Eval`** to evaluate procedural parameter animations safely.

> **[SCREENSHOT PLACEHOLDER 7.1: Nodes VFX Compositor & Node Inspector]**
> *Capture the Nodes workspace showing connected Keyer, Roto, Tracker, and Blur nodes with the Expression Driver.*

---

## 8. Primary, Log & Secondary Color Grading (`Colour`)

Switch to the **`Colour`** tab (`ColourWorkspace`) for cinema color correction and grading:

* **Top Grading Toolbar:**
  * **`A` (Auto Color Balance):** One-click contrast (`1.08`), pivot (`0.435`), saturation (`1.12`), and color boost (`0.1`) balance.
  * **`Pipette` (White Balance Reset):** Resets `temperature` and `tint` to neutral.
  * **`Split Screen Wipe`:** Toggles a live before/after split wipe directly on the Program Monitor.
  * **`Bypass`:** Toggles the active color grade on/off for instant A/B comparison.
  * **`Reset` (`RotateCcw`):** Resets the clip grade to `DEFAULT_GRADE`.
* **Grading Modes:**
  * **Primary Wheels (`Lift`, `Gamma`, `Gain`, `Offset`):** Interactive radial color balance wheels with master luminance rings and per-wheel reset buttons.
  * **Primary Bars (`Lift`, `Gamma`, `Gain`, `Offset`):** Vertical RGB + Master fader bars for fine channel-by-channel control.
  * **Log Wheels (`Shadows`, `Midtones`, `Highlights`):** Log-space tonal wheels with Low/High Range pivots.
  * **RGB & Luma Curves:** Interactive spline curve editor (`Y`, `R`, `G`, `B` channel selectors).
  * **HSL Secondary Qualifier:** Isolate specific hues using **`Center`**, **`Width`**, and **`Soft`** numeric controls.
* **3D `.cube` LUT Import & Export:** Load industry `.cube` LUT files from disk or click **Export LUT** to download your current grade as `openreel.cube`.
* **Real-Time Scopes:** Live Waveform / Parade / Vectorscope / Histogram telemetry alongside the grade controls.

> **[SCREENSHOT PLACEHOLDER 8.1: Colour Workspace with Lift/Gamma/Gain Wheels, Scopes & Split-Screen Wipe]**
> *Capture the Colour workspace showing the 4 radial color wheels, scopes, and split-screen wipe active.*

---

## 9. Multitrack Audio Mixer, Foley & WAV Bounce (`Audio`)

Switch to the **`Audio`** tab (`AudioWorkspace`) for broadcast audio mixing and mastering:

* **Per-Track Channel Strips (`V1/A1`, `A2`, etc.):**
  * **`M` (Mute)**, **`S` (Solo)**, and **`R` (Record Arm)** toggles.
  * Per-track **Fader (dB)** and **Pan (`L`/`R`)** sliders with live peak level meters.
* **Master Bus & Loudness Metering:** Real-time **LUFS** integrated/short-term loudness meter and multi-bus routing (`Dialogue`, `Music`, `SFX`, `Master`).
* **Dialogue & Restoration Processors:** Built-in **Dialogue Ducking** (auto-lowers music under speech), **Noise Gate**, **Voice Isolation**, and **Surround Panner** engine support.
* **Built-In Foley Tone / SFX Generator:** Trigger synthesized foley cues directly from the Audio panel.
* **Bounce Normalized WAV (`Bounce Normalized WAV`):** Renders and normalizes the multitrack WebAudio mix offline and downloads a broadcast-ready `.wav` master file.

> **[SCREENSHOT PLACEHOLDER 9.1: Audio Workspace Mixer, LUFS Meter & Bounce Normalized WAV]**
> *Capture the Audio workspace showing channel strips (M/S/R), faders, LUFS meter, and Foley controls.*

---

## 10. Deliver, Reference Monitor, WebMIDI & Render Queue (`Deliver`)

Switch to the **`Deliver`** tab (or click **`Export`** in the top header) to finish and output your project:

* **Export Presets & Format Settings:** Configure output resolution (`720p`, `1080p`, `4K`), frame rate (`24`, `30`, `60 fps`), container/codec, and target bitrate.
* **External SDI / Reference Monitor (`External SDI/Reference Monitor`):** Pops out a clean, borderless secondary browser window synced live to the Program Monitor—ideal for dual-monitor editing or client review displays.
* **WebMIDI Hardware Controller Mapper:** Connect physical MIDI control surfaces (faders, jog wheels, transport buttons) and map MIDI CC/Note events directly to OpenReel transport and grading controls.
* **Batch Render Queue:** Queue multiple timelines or export presets and run them sequentially with real-time progress tracking.

> **[SCREENSHOT PLACEHOLDER 10.1: Deliver Workspace, External Reference Monitor & WebMIDI / Render Queue Panel]**
> *Capture the Deliver workspace showing export settings, External Reference Monitor button, and Render Queue.*

---

## 11. Whiteboard-to-Studio Bridge & Keyboard Shortcuts (`Keys`)

### Seamless Infinite Whiteboard Integration
* **One-Click Mode Switching:** Click **`Whiteboard`** in the Studio header (or **`Studio`** in the Whiteboard top bar) to switch modes while preserving your project state.
* **Frame-to-V2 Overlay Export:** Select any frame on the Infinite Whiteboard and send it straight to OpenReel Studio's **`V2` overlay track** as a crisp graphic overlay or title card.
* **Global Spotlight Command Palette (`Ctrl + K` / `Cmd + K`):** Search and trigger any Studio workspace, NLE theme, bar layout, or whiteboard command from the keyboard.

### Keyboard Mapping & Clash Check (`Keys` Button)
* Click **`Keys`** in the top header to inspect or customize every keyboard shortcut, check for keybinding conflicts (**Clash Check**), or export your custom keymap as `openreel-shortcuts.json`.

> **[SCREENSHOT PLACEHOLDER 11.1: Keyboard Mapping & Clash Check Modal + Global Command Palette (`Ctrl+K`)]**
> *Capture the Shortcut Mapper modal and the Ctrl+K Command Palette.*
