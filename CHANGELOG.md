# Changelog

All notable changes, architectural upgrades, UI refinements, and bug fixes to **Whiteboard** and **OpenReel Studio** are documented in this file.

---

## - 2026-12-28 — Pro NLE Studio Redesign, Backprop + Bayesian Engine, Frames, Minimap, Context Menus & Persistence Fixes

### Added
* **Custom Backprop + Bayesian Inference Engine (`src/utils/bayesianNeuralEngine.ts`, `src/utils/neuralAgent.ts`, `src/components/AICopilot.tsx`):**
  * Built a zero-dependency, transient-RAM neural engine combining a 2-layer Adam-optimized MLP (`136 -> 48 -> 18` hashed trigram/bigram + live board-context features) with Dirichlet-Multinomial Bayesian posterior calibration and Shannon entropy $H(P)$ diagnostics.
  * Added **Bayesian Conjugate Linear Regression** (`bayesianLinearRegression`) with 95% credible interval forecasting for charts and numeric tables, safe math equation plotting (`evaluateSafeMathExpression`), color-coded sticky note clustering, and 👍/👎 live backprop reinforcement inside `AICopilot.tsx`.
  * Added an **Arc-Length Resampled Online Backprop Stroke Recognizer** (`OnlineStrokeBackpropNet`, `38 -> 28 -> 6`) with geometric invariants (`closureRatio`, `straightness`, `radialStd`, `boxErr`, `totalTurn`) that snaps clean closed shapes and lines while preserving freehand handwriting.
* **Miro & Excalidraw Whiteboard Upgrades (`src/components/Canvas.tsx`, `src/components/CanvasMinimap.tsx`, `src/utils/render.ts`, `src/components/WhiteboardToolbar.tsx`):**
  * Added **Frames / Artboards (`frame` tool)** with floating title pills, automatic child-containment dragging, integration with **Present Mode (`Alt+P`)** and **Multi-Page PDF Export**, and a one-click **Send Frame to OpenReel →** overlay bridge onto track `V2`.
  * Added **Smart Connector Ports** (`Top`, `Right`, `Bottom`, `Left` magnetic snap dots on hover/draw for arrows), a dedicated **Pan / Hand tool**, an interactive **Top-Right Minimap** toggleable via **`M`** or header button, double-click quick sticky note creation, and sticky note `+1` voting & emoji reaction pills.
* **Pro NLE Studio UI & Playback Upgrades (`src/ui/OpenReelShell.tsx`, `src/ui/EditAndQuickCutWorkspace.tsx`, `src/ui/ColourWorkspace.tsx`, `src/engine/nodeCompositor.ts`, `src/engine/audioSync.ts`):**
  * Redesigned OpenReel Studio with razor-sharp `1px` hairline panels, **1-Up / 2-Up Viewer toggle**, Source In/Out sub-clip range controls, Program scrub bar with broadcast Safe Guides, JKL + `-1f`/`+1f` transport controls, live Stereo dBFS/LUFS VU metering, one-click **Reset** button, and multi-track live compositing (`V1` base + `V2` overlay, keyframed transforms, transitions, and subtitle burn-in).
  * Added **CapCut-Style Audio Beat-Marker Detection** (`detectBeatFramesFromMedia`), live audio track waveform bars, pointer-drag clip edge trimming, multi-property motion keyframing (`Pos X`, `Pos Y`, `Scale`, `Alpha`), **Resolve-Style Serial/Parallel Color Nodes**, and full live Effects node compositing (`transform`, `blur`, `chroma-key`, `roto-mask`).
* **Context-Aware Custom Right-Click Menus (`src/utils/contextMenuBus.ts`, `src/components/GlobalContextMenu.tsx`, `src/App.tsx`):**
  * Suppressed the default browser context menu globally and replaced it with dynamic, zone-aware right-click menus across Media Pool clips, Program Monitor, Timeline clips/tracks, text inputs, and Whiteboard panels.

### Fixed
* **Instant Persistence Across Reloads (`src/utils/storage.ts`, `src/io/mediaStorageDB.ts`, `src/ui/OpenReelShell.tsx`):**
  * Added synchronous `localStorage` mirroring in `saveBoardToDB` (for boards <2 MB), immediate debounced + `beforeunload` snapshot flushing in `OpenReelShell`, and `deleteMediaBlob` IndexedDB purging when removing media so deleted items stay permanently deleted across immediate page reloads.
* **Single-Sample Pencil Redraw & Video Frame Seek Repaint (`src/ui/AudioSampleAndADR.tsx`, `src/ui/OpenReelShell.tsx`):**
  * Added `preserveAspectRatio="none"` and pointer-capture linear interpolation to the 48-sample SVG waveform pencil editor, auto-placed newly imported media onto `V1`/`A1` when `V1` is empty, and wired `<video onSeeked/onLoadedData>` repaints so paused edits update the Program Monitor immediately.
* **Default Landing View & Code-Splitting (`src/App.tsx`, `vite.config.ts`):**
  * Set default landing view to **Whiteboard Canvas** (`mode = 'whiteboard'`) and isolated `katex` into a dedicated `katex-vendor` chunk so every production JS bundle stays under 500 kB.

## - 2026-12-26 — Dual Source/Program Monitors, Vectorscope & CIE Scopes, Transitions Shelf & Viewer Annotations

### Added
- **Dual Source & Program Viewers:** Side-by-side Source Monitor for bin clip auditioning alongside the live-graded Program Monitor with freehand viewer annotation pen.
- **Pro Scopes Suite:** Added **Vectorscope**, **CIE 1931 Chromaticity**, **RGB Parade**, and **Luma Histogram** modes inside the Colour workspace.
- **Timeline Transitions Shelf:** Added Cross Dissolve, Linear Wipe, Iris, and Optical Smooth Cut transitions directly onto timeline cuts.

## - 2026-12-26 — Blade Split, Horizontal Clip Dragging, IndexedDB Media Persistence & Live Effects Node Compositor

### Added
- **Blade Split & Clip Dragging:** Split clips at the playhead and drag clip bodies horizontally along tracks with automatic non-overlap validation.
- **IndexedDB Media Persistence:** Imported video, audio, and still blobs persist in IndexedDB and rehydrate automatically across page reloads.
- **Live Effects Node Compositing:** Gaussian Blur and Chroma Keyer nodes now process the Program Viewer canvas in real time.

## - 2026-12-26 — Dialogue Ducking, Spectral Noise Reduction, Voice Isolation, Camera Card SHA-256 Backup & VR/3D Modes

### Added
- **Audio Dialogue Ducking, Noise Gate & Voice Isolation:** Added side-chain music ducking from dialogue tracks, spectral noise floor gating, and voice bandpass isolation (`audioProcessors.ts`) with unit tests.
- **Camera Card SHA-256 Backup & VR180/360/Stereoscopic 3D Selector:** Added multi-file SHA-256 checksum card verification and stereoscopic 3D / VR projection mode controls in the Library workspace.

## - 2026-12-26 — Video Stabilisation, Radial Lens Correction, Film Grain & Vignette Engine

### Added
- **Video Stabilisation & Lens Distortion Correction:** Added smoothing, crop ratio, camera lock transform solver, and radial `k1` lens undistortion (`stabilizeAndRepair.ts`).
- **Film Grain & Vignette Repair/Look Controls:** Added interactive inspector controls and pixel-space vignette/grain processing with unit tests.

## - 2026-12-26 — Video Stabilisation, Radial Lens Correction, Film Grain & Vignette Engine

### Added
- **Video Stabilisation & Lens Distortion Correction:** Added smoothing, crop ratio, camera lock transform solver, and radial `k1` lens undistortion (`stabilizeAndRepair.ts`).
- **Film Grain & Vignette Repair/Look Controls:** Added interactive inspector controls and pixel-space vignette/grain processing with unit tests.

## - 2026-12-26 — Batch Render Queue, WebMIDI Control Surface Mapper & OGraf/Lottie Graphic Overlay

### Added
- **Batch Render Queue:** Enqueue multiple resolution/aspect presets (`1080p`, `Vertical 9:16`, `Square 1:1`) and render sequentially.
- **WebMIDI / HID Control Surface Mapper:** Decode CC messages to shuttle, fader, and primary colour wheel controls with unit tests.
- **OGraf / Lottie Graphic Layer Controls:** Live lower-third HTML/Lottie graphic overlay text configuration in the Export workspace.

## - 2026-12-26 — Continuous Source Tape Scrub Strip, Timeline Diff Compare & Collaboration Review Notes

### Added
- **Continuous Source Tape:** Scrub across all imported bin clips as one continuous strip in Edit & Quick Cut.
- **Timeline Compare & Shared Markers:** Compare active timeline clip additions/moves/removals against base timelines and post timestamped collaboration review notes.

## - 2026-12-26 — 5.1 Surround Panner, Particle Emitter Simulation & Shortcut Preset JSON Export

### Added
- **5.1 Surround Panner & Particle Emitter:** Interactive 2D X/Y surround panner (`L/R/C/Ls/Rs`) and physics particle emitter burst preview.
- **Shortcut Preset Export:** Added one-click JSON preset download inside the Keyboard Shortcuts & Clash Detector modal.

## - 2026-12-26 — Optical-Flow Frame Interpolation, HDR Zone Wheels, RGB Channel Mixer, Plug-in Registry & Smart Bins

### Added
- **Optical-Flow & Frame-Blend Engine:** Added block-matching motion estimation and sub-frame pixel interpolation (`opticalFlowEngine.ts`).
- **HDR Luminance Zone Wheels & RGB Mixer:** Added 5-zone HDR wheels (`Deep Black`, `Shadow`, `Midtone`, `Highlight`, `Specular`), RGB channel swap, Monochrome toggle, and Wipe/Difference compare modes.
- **Plug-in API Registry & Multi-Rule AND/OR Smart Bins:** Added extensible effect/exporter plug-in registry and compound metadata Smart Bin filter engine with unit tests.

## - 2026-12-26 — Adjustment Clips, Copy/Paste Clips, PiP Presets, Audio Cross-Correlation Sync & Sample Redraw

### Added
- **Adjustment Clips & Cross-Timeline Copy/Paste:** Add adjustment layers on `V2`, copy/paste clips at any playhead position, and apply one-click Picture-in-Picture presets.
- **Audio Cross-Correlation Sync Engine:** Added normalized sample-lag cross-correlation (`findAudioSyncOffsetSamples`) with unit test verification.
- **Single-Sample Waveform Redraw & ADR Cue List:** Interactive 48-sample pencil redraw canvas and dialogue replacement cue manager in the Audio workspace.

## - 2026-12-26 — Multi-Timeline Tabs, 3D .CUBE LUT Import, Bezier Roto/Tracker, JS Expressions & 48kHz WAV Bounce

### Added
- **Multi-Timeline Tabs:** Create and switch between multiple timelines directly from the top studio bar.
- **3D .CUBE LUT Parser & Auto-Balance:** Load external `.cube` LUT files, apply one-click Auto-Balance, and export 3D `.cube` LUTs.
- **Effects Roto, Planar Tracker & Sandboxed JS Expressions:** Added Bezier Roto, 2D Planar Tracker nodes, and live sandboxed JS parameter expression evaluation.
- **48 kHz Offline WAV Bounce, Peak Normaliser & Foley Sampler:** Added peak-normalized (`-1 dBFS`) PCM `.wav` bounce and 4-pad Foley sampler.

## - 2026-12-26 — 48kHz WebAudio Mixer Engine, A/B Cut Trimmer, Curves, HSL Qualifier, Power Windows & .CUBE LUT Export

### Added
- **48 kHz WebAudio Engine:** Live `BiquadFilterNode` 6-band parametric EQ, `StereoPannerNode`, master gain, and real-time ITU-R BS.1770 LUFS metering.
- **A/B Cut Trimmer Modal:** Double-clicking any adjacent cut opens side-by-side incoming/outgoing frame timecodes with `-5f / -1f / +1f / +5f` roll trim nudges.
- **Advanced Colour Suite:** Interactive `Custom Y`, `Hue vs Hue`, `Hue vs Sat`, `Hue vs Lum`, `Lum vs Sat`, and `Sat vs Sat` curves, HSL qualifier controls, power window selector, stills gallery, and 3D `.cube` LUT export.

## - 2026-12-26 — Real Video Frame WebM Renderer, Visual Keyframe Spline Editor & Unified Whiteboard Switcher

### Added
- **Real Media Compositing in WebM Exporter:** `renderTimelineToWebM` decodes and composites imported `<video>` and `<img>` layers with keyframed opacity, scale, rotation, 32-bit float colour grading, and subtitle burn-in.
- **Visual Bezier Keyframe Curve Editor:** Added interactive `KeyframeCurveEditor` inside the Edit Clip Inspector supporting Linear, Ease, Bezier, and Hold interpolation.
- **Unified Studio <-> Whiteboard Switcher:** Added a one-click toggle between **OpenReel Video Studio** and the **Infinite Whiteboard Canvas**.

## - 2026-12-26 — DaVinci Resolve Color Grading Suite (Primary Wheels, WRGB Bars, Log Wheels, Curves & HSL Qualifier)

### Added
- **DaVinci Resolve Color Page:** Added 4 interactive Primary Color Wheels (**Lift**, **Gamma**, **Gain**, **Offset**) with draggable pucks, WRGB numeric inputs, master horizontal jog wheels, top bar (**Temp**, **Tint**, **Contrast**, **Pivot**, **Mid/Detail**, Auto Color `A`, Eyedropper, Split-Screen Wipe), and bottom bar (**Color Boost**, **Shadows**, **Highlights**, **Saturation**, **Hue**, **Lum Mix**).
- **Primary WRGB Color Bars & Log Grading Wheels:** Added vertical WRGB faders for Lift/Gamma/Gain/Offset and separate **Shadows**, **Midtones**, and **Highlights** Log wheels with Low/High Range sliders.
- **Curves & HSL Qualifier:** Added interactive **Custom Curves** (`Y`, `R`, `G`, `B`) over a live histogram, **Hue vs Hue**, **Hue vs Sat**, **Hue vs Lum**, **Lum vs Sat**, **Sat vs Sat**, and **HSL Qualifier + Matte Finesse**.

## - 2026-12-26 — Pro NLE Live Monitor, Presentation Slide Capture, Alignment & Scene Export

### Added
- **Timeline Studio Pro Live Compositor:** Added real-time HTML5 Canvas monitor with live Chroma Key compositing, transport playback controls, scrubbable multi-track timeline, and a dedicated **Pro Suite** toolbar button in `TimelineStudio`.
- **Presentation Slide Deck Capture:** Added **+Frame** viewport capture so every saved slide transitions smoothly in Presentation Mode (`Alt+P`) and exports as its own page in Multi-Page PDF export.
- **Diagramming Alignment, Flip & Scene Backup:** Added one-click center alignment, horizontal flip, and `.json` scene backup export alongside object grouping (`Ctrl+G`) and Freehand Auto-Tidy (`Alt+T`).

# Changelog

All notable changes, architectural upgrades, UI refinements, and bug fixes to **Whiteboard** are documented in this file.

---

## - 2026-12-26 — Timeline Studio Draggable Split-Pane Resizers & Fast DevContainer Config

### Added
* **Interactive Split-Pane Drag Resizers (`src/components/TimelineStudio.tsx`):**
  * Added draggable horizontal (`cursor-col-resize`) and vertical (`cursor-row-resize`) split handles between the **Media Pool**, **Program Monitor**, **Inspector**, and **Multi-Track Timeline** so every bar and panel thickness can be resized smoothly by dragging (with double-click to reset default dimensions).
* **Lightweight TypeScript/Node DevContainer (`.devcontainer/devcontainer.json`):**
  * Configured a lean `typescript-node:1-20-bookworm` container image with automatic `npm ci` to eliminate heavy `universal` image startup overhead in GitHub Codespaces.

### Fixed
* **Timeline Studio Panel & Monitor Proportions (`src/components/TimelineStudio.tsx`):**
  * Replaced invalid `w-76` utility class with explicit pixel-controlled widths (`240px` Media Pool, `288px` Inspector, `224px` Timeline) and bounded monitor aspect containers so all panes align cleanly without overflowing or collapsing.

---

## - 2026-12-26 — Timeline Studio Pane Proportions & Draggable Split-Pane Resizers

### Added
* **Interactive Split-Pane Drag Resizers (`src/components/TimelineStudio.tsx`):**
  * Added draggable horizontal (`cursor-col-resize`) and vertical (`cursor-row-resize`) split handles between the **Media Pool**, **Program Monitor**, **Inspector**, and **Multi-Track Timeline** so every bar and panel thickness can be resized smoothly by dragging (with double-click to reset default dimensions).

### Fixed
* **Timeline Studio Panel & Monitor Proportions (`src/components/TimelineStudio.tsx`):**
  * Replaced invalid `w-76` utility class with explicit pixel-controlled widths (`240px` Media Pool, `288px` Inspector, `224px` Timeline) and bounded monitor aspect containers so all panes align cleanly without overflowing or collapsing.

---

## - 2026-12-26 — Multi-Device Responsive Layout & Crisp Plus Jakarta Sans / JetBrains Mono Typography

### Changed
* **Crisp Workstation Typography & Font Rendering (`index.html`, `src/index.css`, `tailwind.config.js`):**
  * Upgraded the global font stack to **Plus Jakarta Sans** (UI & geometric headings), **Inter** (body text), **Newsreader** (editorial serif), and **JetBrains Mono** (tabular timecodes, zoom badges, and shortcut keycaps) with subpixel antialiasing and `optimizeLegibility`.
  * Locked browser-level viewport pinch scaling (`maximum-scale=1.0, user-scalable=no, viewport-fit=cover`) so mobile and tablet touch gestures pan/zoom the infinite canvas smoothly without distorting UI chrome.
* **Responsive Whiteboard HUD & Bottom Toolbar Dock (`src/App.tsx`):**
  * Made the bottom tool dock horizontally scrollable (`overflow-x-auto no-scrollbar`) with `shrink-0` touch-friendly controls on phones and tablets.
  * Adapted the top-left HUD bar to collapse secondary text labels cleanly on compact screens while preserving one-tap access to **Gallery**, **Timeline Studio**, **Zoom**, and **Shortcuts**.
* **Responsive 3-Pane Timeline Studio (`src/components/TimelineStudio.tsx`):**
  * Added an adaptive mobile/tablet pane switcher (**Media Pool**, **Monitor**, **Inspector**) on viewports below `lg` (`1024px`) while preserving the full simultaneous 3-pane NLE workstation layout on laptops and desktops.

---

## - 2026-12-26 — Studio UI Overhaul, Photoshop Blend Modes, Smart Alignment Guides & Full NLE Suite

### Added
* **Photoshop Layer Blend Modes, Blur & Drop Shadows (`src/store/useBoardStore.ts`, `src/utils/render.ts`, `src/components/LayersPanel.tsx`):**
  * Added per-layer compositing blend modes (`Normal`, `Multiply`, `Screen`, `Overlay`, `Darken`, `Lighten`), Gaussian blur radius, and drop shadow toggles directly inside the Layers drawer.
* **Smart Alignment & Center Snap Guides (`src/utils/render.ts`, `src/components/Canvas.tsx`):**
  * Added live magenta center-alignment guide lines with magnetic snapping when dragging objects relative to other canvas elements.
* **CapCut, Premiere Pro & After Effects Suite in Timeline Studio (`src/utils/videoEngine.ts`, `src/components/TimelineStudio.tsx`, `src/utils/storage.ts`):**
  * Added real WebAudio peak waveform bars inside `A1`/`A2` audio clips, `16:9` / `9:16` / `1:1` social aspect-ratio framing, per-clip speed ramping (`0.25x`–`4x`), beat markers (`M`), Ripple Delete (`Shift+Del`), multi-keyframe diamond stops (`◆`) with Bezier/Spring easing, lower-third title overlays, one-click **Auto-Animate Whiteboard Layers**, and automatic IndexedDB timeline persistence.
* **Precision Brush Eraser & Right-Click Context Menus (`src/utils/render.ts`, `src/components/Canvas.tsx`, `src/App.tsx`):**
  * Added a drag-to-erase **Precision Brush Eraser (`9`)** alongside the **Object Eraser (`E`)**, suppressed the default browser right-click menu, and added context menus across tables, objects, and the blank canvas.

### Changed
* **Sharper Workstation Chrome & Timeline Studio Aesthetic (`src/store/useBoardStore.ts`, `src/App.tsx`, `src/components/TimelineStudio.tsx`):**
  * Refined all four paper themes with deeper surface contrast, crisp `1px` hairline borders, inner specular highlights, structured vertical toolbar dividers, tabular timecode readouts, ruler tick marks, and top-lit NLE clip cards.

---

## - 2026-12-25 — Offline KaTeX Bundling, Full UI Theme Sync, Keycap Tooltips & Slim AI Sidebar

### Added
* **100% Offline KaTeX Math Rendering (`package.json`, `src/utils/render.ts`):**
  * Installed `katex` locally and bundled its stylesheet/fonts directly in the build so pasted LaTeX/KaTeX equations render formatted even when completely offline with Wi-Fi disabled.
* **Custom Hover Tooltips with Matching-Font `<kbd>` Keycaps (`src/components/TipBtn.tsx`, `src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Replaced plain browser `title` attributes across the bottom dock, top scaling pill, Typography Studio presets, Layers drawer, Save/Open buttons, and AI trigger with custom two-line floating tooltips.
  * Displays the active keyboard shortcut underneath the button name inside a `<kbd>` keycap styled at the exact same `11px` font size as the label.
* **Repository `README.md`:**
  * Added a clean GitHub landing page summarizing all canvas, transform, typography, table/chart, AI Mermaid, and offline IndexedDB/Service Worker capabilities with a link to `CHANGELOG.md`.

### Changed
* **Full Theme-Adaptive UI Chrome (`src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Synchronized the bottom toolbar dock, brush/shape flyout menus, top-left Whiteboard zoom pill, Typography Studio bar, Layers drawer, and Save/Open Project buttons with all four paper themes (`alabaster`, `white`, `blueprint`, `dark`).
* **Slimmer, Sharper AI Sidebar & Direct-to-Canvas Example Chips (`src/components/AICopilot.tsx`):**
  * Narrowed the AI sidebar (`w-72 sm:w-80`) with sharper `rounded-lg`/`rounded-xl` geometry and a compact prompt bar.
  * Styled `help` command chips into crisp, slim pills that execute directly onto the canvas when clicked.

---

## - 2026-12-25 — Interactive Tables, Professional Charts, Native Text Selection & Conversational AI

## - 2026-12-25 — Offline KaTeX Bundling, Full UI Theme Sync, Keycap Tooltips & Slim AI Sidebar

### Added
* **100% Offline KaTeX Math Rendering (`package.json`, `src/utils/render.ts`):**
  * Installed `katex` locally and bundled its stylesheet/fonts directly in the build so pasted LaTeX/KaTeX equations render formatted even when completely offline with Wi-Fi disabled.
* **Custom Hover Tooltips with Matching-Font `<kbd>` Keycaps (`src/components/TipBtn.tsx`, `src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Replaced plain browser `title` attributes across the bottom dock, top scaling pill, Typography Studio presets, Layers drawer, Save/Open buttons, and AI trigger with custom two-line floating tooltips.
  * Displays the active keyboard shortcut underneath the button name inside a `<kbd>` keycap styled at the exact same `11px` font size as the label.
* **Repository `README.md`:**
  * Added a clean GitHub landing page summarizing all canvas, transform, typography, table/chart, AI Mermaid, and offline IndexedDB/Service Worker capabilities with a link to `CHANGELOG.md`.

### Changed
* **Full Theme-Adaptive UI Chrome (`src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Synchronized the bottom toolbar dock, brush/shape flyout menus, top-left Whiteboard zoom pill, Typography Studio bar, Layers drawer, and Save/Open Project buttons with all four paper themes (`alabaster`, `white`, `blueprint`, `dark`).
* **Slimmer, Sharper AI Sidebar & Direct-to-Canvas Example Chips (`src/components/AICopilot.tsx`):**
  * Narrowed the AI sidebar (`w-72 sm:w-80`) with sharper `rounded-lg`/`rounded-xl` geometry and a compact prompt bar.
  * Styled `help` command chips into crisp, slim pills that execute directly onto the canvas when clicked.

---

### Added
* **Uniform Interactive Tables (`src/utils/render.ts`, `src/components/Canvas.tsx`, `src/App.tsx`):**
  * Removed all `"Header"` fill styling and placeholder header strings so every cell renders with uniform typography and borders (`3×3` default, configurable up to `12×10`).
  * Added **Bottom Dock Table Popover (`D`)** with row and column steppers for custom table insertion.
  * Added **Inline Cell Editing**: double-clicking any table cell activates a live cursor (`|`) with `Tab` / `Enter` cell-to-cell traversal and `Esc` exit.
  * Added **Hover Edge `+` Controls**: hovering over top, bottom, left, or right table borders displays a floating `#2563eb` `+` badge to insert a row above/below or column left/right in one click.
  * Added **Right-Click Table Context Menu**: right-clicking any cell opens a theme-adaptive menu with **Insert row above**, **Insert row below**, **Insert column left**, **Insert column right**, **Delete row**, and **Delete column** (automatically recalculating table dimensions).
* **Professional Charts & Interactive Chart Titles (`Bar`, `Pie`, `Line`, `Donut`, `Scatter`):**
  * Added **Bottom Dock Chart Popover (`N`)** with chart-type selector pills (`bar`, `pie`, `line`, `donut`, `scatter`), custom chart title input, and `Label: Value` data entry.
  * Support for **Empty Titled Charts**: specifying a chart name without numeric values renders a clean, empty chart frame ready for later data.
  * Upgraded chart rendering with `14px` rounded container cards, subtle horizontal gridlines, smooth line curves with white-filled data nodes, rounded bar caps, donut cutouts, and color-coded legends.
  * Added **Interactive Chart Titles**: hovering over a chart's title highlights it in classic blue (`#2563eb`) with a subtle highlight pill; double-clicking opens inline title renaming.
* **Native Selectable On-Canvas Text (`src/components/Canvas.tsx`):**
  * Replaced raw canvas key-capture during text editing with a transparent, zoom-and-font-synced `<textarea>` overlay positioned at exact world-to-screen coordinates.
  * Enabled full native browser text selection (drag-highlighting with mouse, `Ctrl/Cmd+A`, `Ctrl/Cmd+C`, `Ctrl/Cmd+V`, arrow keys), **`Enter`** to commit text and open the transform box, **`Shift + Enter`** for multi-line paragraphs, and **`Esc`** to cancel back to Cursor mode.
* **Conversational AI Sidebar & Categorized `help` Command (`src/components/AICopilot.tsx`, `src/utils/neuralAgent.ts`):**
  * Redesigned the right-hand AI panel into a sleek Copilot-style chat interface with sender labels (`You` / `AI`), message bubbles, native text selection, and subtle hover **Copy** (with checkmark feedback) and **Reuse Prompt** buttons.
  * Added **`clear chat`** (plus header trash button) to reset conversation history without wiping the canvas.
  * Added **Background-Contrast-Aware AI Styling**: AI-generated titles, text, tables, and charts automatically select `#f5f4ef` off-white on `dark`/`blueprint` themes and `#1f1e1d` charcoal on `alabaster`/`white` themes unless an explicit color is named.
  * Replaced the plain-text `help` dump with categorized cards (**Mermaid Diagrams**, **Tables & Charts**, **Mindmaps & Shapes**, **Typography & Notes**, **Canvas & Chat**) featuring one-click executable example chips.

## - 2026-12-25 — Offline KaTeX Bundling, Full UI Theme Sync, Keycap Tooltips & Slim AI Sidebar

### Added
* **100% Offline KaTeX Math Rendering (`package.json`, `src/utils/render.ts`):**
  * Installed `katex` locally and bundled its stylesheet/fonts directly in the build so pasted LaTeX/KaTeX equations render formatted even when completely offline with Wi-Fi disabled.
* **Custom Hover Tooltips with Matching-Font `<kbd>` Keycaps (`src/components/TipBtn.tsx`, `src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Replaced plain browser `title` attributes across the bottom dock, top scaling pill, Typography Studio presets, Layers drawer, Save/Open buttons, and AI trigger with custom two-line floating tooltips.
  * Displays the active keyboard shortcut underneath the button name inside a `<kbd>` keycap styled at the exact same `11px` font size as the label.
* **Repository `README.md`:**
  * Added a clean GitHub landing page summarizing all canvas, transform, typography, table/chart, AI Mermaid, and offline IndexedDB/Service Worker capabilities with a link to `CHANGELOG.md`.

### Changed
* **Full Theme-Adaptive UI Chrome (`src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Synchronized the bottom toolbar dock, brush/shape flyout menus, top-left Whiteboard zoom pill, Typography Studio bar, Layers drawer, and Save/Open Project buttons with all four paper themes (`alabaster`, `white`, `blueprint`, `dark`).
* **Slimmer, Sharper AI Sidebar & Direct-to-Canvas Example Chips (`src/components/AICopilot.tsx`):**
  * Narrowed the AI sidebar (`w-72 sm:w-80`) with sharper `rounded-lg`/`rounded-xl` geometry and a compact prompt bar.
  * Styled `help` command chips into crisp, slim pills that execute directly onto the canvas when clicked.

---

### Fixed
* Mapped table `hoverEdge` directions (`row-top` / `row-bottom`) cleanly to `mutateTable` actions (`row-above` / `row-below`) and removed unused loop variables in `src/App.tsx`.
* Removed duplicate helper declarations in `src/utils/neuralAgent.ts`.

---

## - 2026-12-25 — Offline KaTeX Bundling, Full UI Theme Sync, Keycap Tooltips & Slim AI Sidebar

### Added
* **100% Offline KaTeX Math Rendering (`package.json`, `src/utils/render.ts`):**
  * Installed `katex` locally and bundled its stylesheet/fonts directly in the build so pasted LaTeX/KaTeX equations render formatted even when completely offline with Wi-Fi disabled.
* **Custom Hover Tooltips with Matching-Font `<kbd>` Keycaps (`src/components/TipBtn.tsx`, `src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Replaced plain browser `title` attributes across the bottom dock, top scaling pill, Typography Studio presets, Layers drawer, Save/Open buttons, and AI trigger with custom two-line floating tooltips.
  * Displays the active keyboard shortcut underneath the button name inside a `<kbd>` keycap styled at the exact same `11px` font size as the label.
* **Repository `README.md`:**
  * Added a clean GitHub landing page summarizing all canvas, transform, typography, table/chart, AI Mermaid, and offline IndexedDB/Service Worker capabilities with a link to `CHANGELOG.md`.

### Changed
* **Full Theme-Adaptive UI Chrome (`src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Synchronized the bottom toolbar dock, brush/shape flyout menus, top-left Whiteboard zoom pill, Typography Studio bar, Layers drawer, and Save/Open Project buttons with all four paper themes (`alabaster`, `white`, `blueprint`, `dark`).
* **Slimmer, Sharper AI Sidebar & Direct-to-Canvas Example Chips (`src/components/AICopilot.tsx`):**
  * Narrowed the AI sidebar (`w-72 sm:w-80`) with sharper `rounded-lg`/`rounded-xl` geometry and a compact prompt bar.
  * Styled `help` command chips into crisp, slim pills that execute directly onto the canvas when clicked.

---

## - 2026-12-25 — Google Slides Transform Box, LaTeX/KaTeX Paste & Offline IndexedDB Persistence

## - 2026-12-25 — Offline KaTeX Bundling, Full UI Theme Sync, Keycap Tooltips & Slim AI Sidebar

### Added
* **100% Offline KaTeX Math Rendering (`package.json`, `src/utils/render.ts`):**
  * Installed `katex` locally and bundled its stylesheet/fonts directly in the build so pasted LaTeX/KaTeX equations render formatted even when completely offline with Wi-Fi disabled.
* **Custom Hover Tooltips with Matching-Font `<kbd>` Keycaps (`src/components/TipBtn.tsx`, `src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Replaced plain browser `title` attributes across the bottom dock, top scaling pill, Typography Studio presets, Layers drawer, Save/Open buttons, and AI trigger with custom two-line floating tooltips.
  * Displays the active keyboard shortcut underneath the button name inside a `<kbd>` keycap styled at the exact same `11px` font size as the label.
* **Repository `README.md`:**
  * Added a clean GitHub landing page summarizing all canvas, transform, typography, table/chart, AI Mermaid, and offline IndexedDB/Service Worker capabilities with a link to `CHANGELOG.md`.

### Changed
* **Full Theme-Adaptive UI Chrome (`src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Synchronized the bottom toolbar dock, brush/shape flyout menus, top-left Whiteboard zoom pill, Typography Studio bar, Layers drawer, and Save/Open Project buttons with all four paper themes (`alabaster`, `white`, `blueprint`, `dark`).
* **Slimmer, Sharper AI Sidebar & Direct-to-Canvas Example Chips (`src/components/AICopilot.tsx`):**
  * Narrowed the AI sidebar (`w-72 sm:w-80`) with sharper `rounded-lg`/`rounded-xl` geometry and a compact prompt bar.
  * Styled `help` command chips into crisp, slim pills that execute directly onto the canvas when clicked.

---

### Added
* **Google Slides–Style Blue Transform Box (`src/utils/render.ts`, `src/components/Canvas.tsx`):**
  * Added `#2563eb` bounding boxes with **8 white-filled square resize handles** (`nw`, `n`, `ne`, `e`, `se`, `s`, `sw`, `w`) and a **top circular rotation handle** (`26px` above top edge, supporting `Shift`-snap to `15°` increments).
  * Automatically activates around text, math blocks, images, tables, and charts immediately after creation, clipboard paste, or pressing `Enter`.
  * Clicking empty canvas dismisses the bounding box; clicking the element again (in either **Cursor** or **Text** mode) restores the transform box immediately.
  * Upgraded `getBounds()` to measure exact canvas font metrics (`measureText` + `letterSpacing` + `lineHeight`) so the bounding box fits text tightly.
* **Smart Clipboard Paste (`Images`, `LaTeX/KaTeX`, `Plain Text`):**
  * Pressing `Ctrl/Cmd + V` anywhere on the canvas detects images, LaTeX/KaTeX math expressions (`$...$`, `$$...$$`, `\frac`, `\sqrt`, `\sum`, `\int`, `\alpha`, matrices, etc.), or plain text.
  * Formatted math renders onto the canvas and automatically falls back to unformatted plain text if offline or if LaTeX syntax fails.
* **Permanent Offline Persistence (`src/utils/storage.ts`, `public/sw.js`):**
  * Migrated board state persistence from `localStorage` (5 MB limit, which previously caused silent `QuotaExceededError` drops on images/diagrams) to **IndexedDB** (`whiteboard-db`) with automatic legacy migration and saved camera `(x, y, zoom)` coordinates.
  * Added an offline **Service Worker (`public/sw.js`)** and removed blocking external CDN tags from `index.html` so the app loads instantaneously and works **100% offline** with Wi-Fi turned off.

## - 2026-12-25 — Offline KaTeX Bundling, Full UI Theme Sync, Keycap Tooltips & Slim AI Sidebar

### Added
* **100% Offline KaTeX Math Rendering (`package.json`, `src/utils/render.ts`):**
  * Installed `katex` locally and bundled its stylesheet/fonts directly in the build so pasted LaTeX/KaTeX equations render formatted even when completely offline with Wi-Fi disabled.
* **Custom Hover Tooltips with Matching-Font `<kbd>` Keycaps (`src/components/TipBtn.tsx`, `src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Replaced plain browser `title` attributes across the bottom dock, top scaling pill, Typography Studio presets, Layers drawer, Save/Open buttons, and AI trigger with custom two-line floating tooltips.
  * Displays the active keyboard shortcut underneath the button name inside a `<kbd>` keycap styled at the exact same `11px` font size as the label.
* **Repository `README.md`:**
  * Added a clean GitHub landing page summarizing all canvas, transform, typography, table/chart, AI Mermaid, and offline IndexedDB/Service Worker capabilities with a link to `CHANGELOG.md`.

### Changed
* **Full Theme-Adaptive UI Chrome (`src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Synchronized the bottom toolbar dock, brush/shape flyout menus, top-left Whiteboard zoom pill, Typography Studio bar, Layers drawer, and Save/Open Project buttons with all four paper themes (`alabaster`, `white`, `blueprint`, `dark`).
* **Slimmer, Sharper AI Sidebar & Direct-to-Canvas Example Chips (`src/components/AICopilot.tsx`):**
  * Narrowed the AI sidebar (`w-72 sm:w-80`) with sharper `rounded-lg`/`rounded-xl` geometry and a compact prompt bar.
  * Styled `help` command chips into crisp, slim pills that execute directly onto the canvas when clicked.

---

### Changed
* Set **`cursor` (`V`)** as the default tool on startup instead of `pen`.
* Global **`Esc`** now exits any active text/cell/title editor or modal and returns directly to Cursor mode.

---

## - 2026-12-25 — Offline KaTeX Bundling, Full UI Theme Sync, Keycap Tooltips & Slim AI Sidebar

### Added
* **100% Offline KaTeX Math Rendering (`package.json`, `src/utils/render.ts`):**
  * Installed `katex` locally and bundled its stylesheet/fonts directly in the build so pasted LaTeX/KaTeX equations render formatted even when completely offline with Wi-Fi disabled.
* **Custom Hover Tooltips with Matching-Font `<kbd>` Keycaps (`src/components/TipBtn.tsx`, `src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Replaced plain browser `title` attributes across the bottom dock, top scaling pill, Typography Studio presets, Layers drawer, Save/Open buttons, and AI trigger with custom two-line floating tooltips.
  * Displays the active keyboard shortcut underneath the button name inside a `<kbd>` keycap styled at the exact same `11px` font size as the label.
* **Repository `README.md`:**
  * Added a clean GitHub landing page summarizing all canvas, transform, typography, table/chart, AI Mermaid, and offline IndexedDB/Service Worker capabilities with a link to `CHANGELOG.md`.

### Changed
* **Full Theme-Adaptive UI Chrome (`src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Synchronized the bottom toolbar dock, brush/shape flyout menus, top-left Whiteboard zoom pill, Typography Studio bar, Layers drawer, and Save/Open Project buttons with all four paper themes (`alabaster`, `white`, `blueprint`, `dark`).
* **Slimmer, Sharper AI Sidebar & Direct-to-Canvas Example Chips (`src/components/AICopilot.tsx`):**
  * Narrowed the AI sidebar (`w-72 sm:w-80`) with sharper `rounded-lg`/`rounded-xl` geometry and a compact prompt bar.
  * Styled `help` command chips into crisp, slim pills that execute directly onto the canvas when clicked.

---

## - 2026-12-25 — Full Mermaid Flowchart Parser, Typography Studio & Theme-Adaptive UI

## - 2026-12-25 — Offline KaTeX Bundling, Full UI Theme Sync, Keycap Tooltips & Slim AI Sidebar

### Added
* **100% Offline KaTeX Math Rendering (`package.json`, `src/utils/render.ts`):**
  * Installed `katex` locally and bundled its stylesheet/fonts directly in the build so pasted LaTeX/KaTeX equations render formatted even when completely offline with Wi-Fi disabled.
* **Custom Hover Tooltips with Matching-Font `<kbd>` Keycaps (`src/components/TipBtn.tsx`, `src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Replaced plain browser `title` attributes across the bottom dock, top scaling pill, Typography Studio presets, Layers drawer, Save/Open buttons, and AI trigger with custom two-line floating tooltips.
  * Displays the active keyboard shortcut underneath the button name inside a `<kbd>` keycap styled at the exact same `11px` font size as the label.
* **Repository `README.md`:**
  * Added a clean GitHub landing page summarizing all canvas, transform, typography, table/chart, AI Mermaid, and offline IndexedDB/Service Worker capabilities with a link to `CHANGELOG.md`.

### Changed
* **Full Theme-Adaptive UI Chrome (`src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Synchronized the bottom toolbar dock, brush/shape flyout menus, top-left Whiteboard zoom pill, Typography Studio bar, Layers drawer, and Save/Open Project buttons with all four paper themes (`alabaster`, `white`, `blueprint`, `dark`).
* **Slimmer, Sharper AI Sidebar & Direct-to-Canvas Example Chips (`src/components/AICopilot.tsx`):**
  * Narrowed the AI sidebar (`w-72 sm:w-80`) with sharper `rounded-lg`/`rounded-xl` geometry and a compact prompt bar.
  * Styled `help` command chips into crisp, slim pills that execute directly onto the canvas when clicked.

---

### Added
* **Advanced Mermaid Diagram Engine (`src/utils/mermaidParser.ts`):**
  * Full parser supporting `mermaid` code fences/headers, `%%{init:...}%%` directives, `flowchart LR` / `graph TD` orientations, `subgraph ... end` containers with nested `direction TB`, node shapes (`[Rect]`, `(Round)`, `{Diamond}`, `((Circle))`), labeled connectors (`-- Yes -->`, `-->|Label|`), back-edge loops, `classDef` fill colors, and Unicode math labels (`Vᶜ`, `B′`, `δ`).
  * Multi-line `<textarea>` prompt input in the AI sidebar (`Enter` to run, `Shift + Enter` for newlines) so complex multi-line Mermaid blocks can be pasted intact.
* **Typography Studio Bar (`src/App.tsx`, `src/utils/render.ts`):**
  * Floating formatting bar when Text (`T`) is active with **Big Title (`1` — `72px` Display Serif)**, **Medium Title (`2` — `42px` Bold Sans)**, and **Text (`3` — `20px` Body Sans)** presets.
  * Added **6 Font Families** (`Sans`, `Editorial Serif`, `Display Title`, `Monospace`, `Handwriting`, `Condensed`), **Font Size (`10–120px`)**, **Letter Tracking (`-4px` to `20px`)**, **Line Height (`0.8–3.0`)**, **Bold (`B`)**, **Italic (`I`)**, **Underline (`U`)**, and **Text Alignment** (`Left`, `Center`, `Right`).
  * Enabled **live color & style mutation**: clicking any color swatch or custom color picker immediately updates both the active brush/text color and any currently selected or edited element.
* **Theme-Adaptive Overlays (`UI_THEMES` in `src/store/useBoardStore.ts`):**
  * Synchronized the **Shortcuts Modal** and **AI Sidebar** backgrounds, borders, cards, and text colors with all four paper themes (`alabaster`, `white`, `blueprint`, `dark`).

---

## - 2026-12-25 — Offline KaTeX Bundling, Full UI Theme Sync, Keycap Tooltips & Slim AI Sidebar

### Added
* **100% Offline KaTeX Math Rendering (`package.json`, `src/utils/render.ts`):**
  * Installed `katex` locally and bundled its stylesheet/fonts directly in the build so pasted LaTeX/KaTeX equations render formatted even when completely offline with Wi-Fi disabled.
* **Custom Hover Tooltips with Matching-Font `<kbd>` Keycaps (`src/components/TipBtn.tsx`, `src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Replaced plain browser `title` attributes across the bottom dock, top scaling pill, Typography Studio presets, Layers drawer, Save/Open buttons, and AI trigger with custom two-line floating tooltips.
  * Displays the active keyboard shortcut underneath the button name inside a `<kbd>` keycap styled at the exact same `11px` font size as the label.
* **Repository `README.md`:**
  * Added a clean GitHub landing page summarizing all canvas, transform, typography, table/chart, AI Mermaid, and offline IndexedDB/Service Worker capabilities with a link to `CHANGELOG.md`.

### Changed
* **Full Theme-Adaptive UI Chrome (`src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Synchronized the bottom toolbar dock, brush/shape flyout menus, top-left Whiteboard zoom pill, Typography Studio bar, Layers drawer, and Save/Open Project buttons with all four paper themes (`alabaster`, `white`, `blueprint`, `dark`).
* **Slimmer, Sharper AI Sidebar & Direct-to-Canvas Example Chips (`src/components/AICopilot.tsx`):**
  * Narrowed the AI sidebar (`w-72 sm:w-80`) with sharper `rounded-lg`/`rounded-xl` geometry and a compact prompt bar.
  * Styled `help` command chips into crisp, slim pills that execute directly onto the canvas when clicked.

---

## - 2026-12-25 — Custom Keyboard Shortcuts (`Alt + ?`) & In-Browser Neural AI

## - 2026-12-25 — Offline KaTeX Bundling, Full UI Theme Sync, Keycap Tooltips & Slim AI Sidebar

### Added
* **100% Offline KaTeX Math Rendering (`package.json`, `src/utils/render.ts`):**
  * Installed `katex` locally and bundled its stylesheet/fonts directly in the build so pasted LaTeX/KaTeX equations render formatted even when completely offline with Wi-Fi disabled.
* **Custom Hover Tooltips with Matching-Font `<kbd>` Keycaps (`src/components/TipBtn.tsx`, `src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Replaced plain browser `title` attributes across the bottom dock, top scaling pill, Typography Studio presets, Layers drawer, Save/Open buttons, and AI trigger with custom two-line floating tooltips.
  * Displays the active keyboard shortcut underneath the button name inside a `<kbd>` keycap styled at the exact same `11px` font size as the label.
* **Repository `README.md`:**
  * Added a clean GitHub landing page summarizing all canvas, transform, typography, table/chart, AI Mermaid, and offline IndexedDB/Service Worker capabilities with a link to `CHANGELOG.md`.

### Changed
* **Full Theme-Adaptive UI Chrome (`src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Synchronized the bottom toolbar dock, brush/shape flyout menus, top-left Whiteboard zoom pill, Typography Studio bar, Layers drawer, and Save/Open Project buttons with all four paper themes (`alabaster`, `white`, `blueprint`, `dark`).
* **Slimmer, Sharper AI Sidebar & Direct-to-Canvas Example Chips (`src/components/AICopilot.tsx`):**
  * Narrowed the AI sidebar (`w-72 sm:w-80`) with sharper `rounded-lg`/`rounded-xl` geometry and a compact prompt bar.
  * Styled `help` command chips into crisp, slim pills that execute directly onto the canvas when clicked.

---

### Added
* **Customizable Shortcuts Modal (`src/components/ShortcutsModal.tsx`):**
  * Toggleable via **`Alt + ?`** / **`Alt + /`** or the top-left `?` button.
  * Per-command enable/disable switches, click-to-rebind keycaps, **Reset Defaults**, and scrollable container (`max-h-[82vh]`).
  * **Strict Unique Key Enforcement**: blocks duplicate key assignments across all commands with an inline red warning banner.
  * Expanded rebindable shortcuts to cover **Select (`V`)**, **Pen (`P`)**, **Calligraphy (`C`)**, **Chalk (`K`)**, **Highlighter (`H`)**, **Laser (`L`)**, **Eraser (`E`)**, **Fill (`G`)**, **Sticky (`S`)**, **Text (`T`)**, **Big Title (`1`)**, **Med Title (`2`)**, **Body Text (`3`)**, **Eyedropper (`I`)**, **Snap (`M`)**, **Grid (`Q`)**, **Paper (`B`)**, **Layers (`Y`)**, **AI (`A`)**, **Table (`D`)**, **Chart (`N`)**, **Undo (`Z`)**, **Redo (`R`)**, **Save JSON (`J`)**, **Open JSON (`O`)**, **Export PNG (`X`)**, **Export SVG (`U`)**, and **Clear Board (`W`)**.
* **In-Browser Neural MLP & Spatial NLP Engine (`src/utils/neuralAgent.ts`):**
  * Lazy-loaded multi-layer perceptron (MLP) trained on intent vectors with spatial slot extraction (`top left`, `center`, `bottom right`, `radius`, `size`, colors) for shapes, mindmaps, flowcharts, titles, sticky notes, and theme/grid controls.

## - 2026-12-25 — Offline KaTeX Bundling, Full UI Theme Sync, Keycap Tooltips & Slim AI Sidebar

### Added
* **100% Offline KaTeX Math Rendering (`package.json`, `src/utils/render.ts`):**
  * Installed `katex` locally and bundled its stylesheet/fonts directly in the build so pasted LaTeX/KaTeX equations render formatted even when completely offline with Wi-Fi disabled.
* **Custom Hover Tooltips with Matching-Font `<kbd>` Keycaps (`src/components/TipBtn.tsx`, `src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Replaced plain browser `title` attributes across the bottom dock, top scaling pill, Typography Studio presets, Layers drawer, Save/Open buttons, and AI trigger with custom two-line floating tooltips.
  * Displays the active keyboard shortcut underneath the button name inside a `<kbd>` keycap styled at the exact same `11px` font size as the label.
* **Repository `README.md`:**
  * Added a clean GitHub landing page summarizing all canvas, transform, typography, table/chart, AI Mermaid, and offline IndexedDB/Service Worker capabilities with a link to `CHANGELOG.md`.

### Changed
* **Full Theme-Adaptive UI Chrome (`src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Synchronized the bottom toolbar dock, brush/shape flyout menus, top-left Whiteboard zoom pill, Typography Studio bar, Layers drawer, and Save/Open Project buttons with all four paper themes (`alabaster`, `white`, `blueprint`, `dark`).
* **Slimmer, Sharper AI Sidebar & Direct-to-Canvas Example Chips (`src/components/AICopilot.tsx`):**
  * Narrowed the AI sidebar (`w-72 sm:w-80`) with sharper `rounded-lg`/`rounded-xl` geometry and a compact prompt bar.
  * Styled `help` command chips into crisp, slim pills that execute directly onto the canvas when clicked.

---

### Fixed
* Isolated wheel-zoom listeners strictly to the `<canvas>` element so scrolling inside the Shortcuts Modal or AI Sidebar never zooms the background grid.

---

## - 2026-12-25 — Offline KaTeX Bundling, Full UI Theme Sync, Keycap Tooltips & Slim AI Sidebar

### Added
* **100% Offline KaTeX Math Rendering (`package.json`, `src/utils/render.ts`):**
  * Installed `katex` locally and bundled its stylesheet/fonts directly in the build so pasted LaTeX/KaTeX equations render formatted even when completely offline with Wi-Fi disabled.
* **Custom Hover Tooltips with Matching-Font `<kbd>` Keycaps (`src/components/TipBtn.tsx`, `src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Replaced plain browser `title` attributes across the bottom dock, top scaling pill, Typography Studio presets, Layers drawer, Save/Open buttons, and AI trigger with custom two-line floating tooltips.
  * Displays the active keyboard shortcut underneath the button name inside a `<kbd>` keycap styled at the exact same `11px` font size as the label.
* **Repository `README.md`:**
  * Added a clean GitHub landing page summarizing all canvas, transform, typography, table/chart, AI Mermaid, and offline IndexedDB/Service Worker capabilities with a link to `CHANGELOG.md`.

### Changed
* **Full Theme-Adaptive UI Chrome (`src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Synchronized the bottom toolbar dock, brush/shape flyout menus, top-left Whiteboard zoom pill, Typography Studio bar, Layers drawer, and Save/Open Project buttons with all four paper themes (`alabaster`, `white`, `blueprint`, `dark`).
* **Slimmer, Sharper AI Sidebar & Direct-to-Canvas Example Chips (`src/components/AICopilot.tsx`):**
  * Narrowed the AI sidebar (`w-72 sm:w-80`) with sharper `rounded-lg`/`rounded-xl` geometry and a compact prompt bar.
  * Styled `help` command chips into crisp, slim pills that execute directly onto the canvas when clicked.

---

## - 2026-12-25 — Core Infinite Canvas Whiteboard

## - 2026-12-25 — Offline KaTeX Bundling, Full UI Theme Sync, Keycap Tooltips & Slim AI Sidebar

### Added
* **100% Offline KaTeX Math Rendering (`package.json`, `src/utils/render.ts`):**
  * Installed `katex` locally and bundled its stylesheet/fonts directly in the build so pasted LaTeX/KaTeX equations render formatted even when completely offline with Wi-Fi disabled.
* **Custom Hover Tooltips with Matching-Font `<kbd>` Keycaps (`src/components/TipBtn.tsx`, `src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Replaced plain browser `title` attributes across the bottom dock, top scaling pill, Typography Studio presets, Layers drawer, Save/Open buttons, and AI trigger with custom two-line floating tooltips.
  * Displays the active keyboard shortcut underneath the button name inside a `<kbd>` keycap styled at the exact same `11px` font size as the label.
* **Repository `README.md`:**
  * Added a clean GitHub landing page summarizing all canvas, transform, typography, table/chart, AI Mermaid, and offline IndexedDB/Service Worker capabilities with a link to `CHANGELOG.md`.

### Changed
* **Full Theme-Adaptive UI Chrome (`src/App.tsx`, `src/components/LayersPanel.tsx`):**
  * Synchronized the bottom toolbar dock, brush/shape flyout menus, top-left Whiteboard zoom pill, Typography Studio bar, Layers drawer, and Save/Open Project buttons with all four paper themes (`alabaster`, `white`, `blueprint`, `dark`).
* **Slimmer, Sharper AI Sidebar & Direct-to-Canvas Example Chips (`src/components/AICopilot.tsx`):**
  * Narrowed the AI sidebar (`w-72 sm:w-80`) with sharper `rounded-lg`/`rounded-xl` geometry and a compact prompt bar.
  * Styled `help` command chips into crisp, slim pills that execute directly onto the canvas when clicked.

---

### Added
* **Infinite HTML5 Canvas (`src/components/Canvas.tsx`):** Pan, wheel/pinch zoom (`0.2x–5x`), `Shift + 1` Zoom to Fit, marquee multi-select, single-element resize, `Ctrl/Cmd + D` duplicate, and `Delete/Backspace` removal.
* **Drawing & Diagramming Tools:** Ink Pen, Calligraphy, Chalk, Highlighter, Stroke Eraser, **Laser Pointer (`L`)** with auto-fading trail, 6 Geometric Shapes with `Shift` aspect-ratio lock, Smart Connectors between shapes, Bucket Fill, Eyedropper, Sticky Notes, and Image Drop/Paste.
* **Layers, Themes & Export (`src/components/LayersPanel.tsx`, `src/utils/render.ts`):** Multi-layer drawer (visibility, opacity, reorder, delete), 4 Paper Themes (`alabaster`, `white`, `blueprint`, `dark`), 3 Grid Modes (`dots`, `grid`, `isometric`), `.json` project save/load, and PNG / Vector SVG export.
