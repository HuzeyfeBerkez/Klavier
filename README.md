<p align="center">
  <img src="./assets/logo.png" alt="Klavier Logo" width="112" height="112" />
</p>

<h1 align="center">Klavier</h1>

<p align="center">
  A minimalist, <strong>100% offline</strong> 88-key interactive piano app for Windows.
</p>

---

## Features

- **88-Key Multi-Velocity Grand Piano Audio**: Powered by 5 genuine dynamic velocity layers (`v2`, `v5`, `v8`, `v12`, `v15` — 150 untouched OGG recordings) from [`darosh/samples-piano`](https://github.com/darosh/samples-piano) (Salamander Grand Piano V3), delivering expressive velocity-sensitive dynamics and full Sustain Pedal (MIDI CC 64) support with zero artificial effects.
- **Web MIDI API Support**: Automatically detects USB-MIDI digital pianos across all 16 channels with a live note monitor and low-latency response.
- **Wait Mode & Hand Practice**: Pauses song playback until you hit the expected notes, with **Both Hands / Right Hand / Left Hand** selection and a single-hand auto-accompaniment toggle (`Auto / Mute`).
- **Waterfall & Grand Staff Views**: Switch seamlessly between falling notes with monochrome key-hit sparkles (**Waterfall**) and classic scrolling Treble/Bass clef sheet music (**Staff**).
- **Switchable Note Notation**: Toggle instantly between `C D E` and Solfege (`Do Re Mi`) across the live monitor, piano keys, falling notes, and staff labels.
- **Speed / BPM Control & Persistent MIDI Library**: Adjust tempo from `25%` to `150%` without pitch distortion, and drag-and-drop `.mid` / `.midi` files into a persistent IndexedDB library.
- **Audio Mode & Built-in Virtual Mic Output**: Switch between `App Audio` and `Piano Audio` (muting local MIDI synth while keeping single-hand accompaniment active), or route piano + microphone audio into **any app's microphone input** (Discord, Zoom, Teams, OBS, Meet, etc.) in one click — see the [**Virtual Mic Setup Guide**](./docs/virtual-mic-guide.md).
- **Serverless & 100% Offline**: [Klavier.exe](./Klavier.exe) launches directly via Microsoft Edge WebView2 with no local server, no background downloads, and no internet connection required.

## Download & Getting Started

1. Download the latest Windows release package:
   👉 [**Download Klavier.zip**](https://github.com/HuzeyfeBerkez/Klavier/releases/latest/download/Klavier.zip) *(or browse all versions on the [Releases](https://github.com/HuzeyfeBerkez/Klavier/releases) page)*
2. Extract **`Klavier.zip`** — you will get a clean **`Klavier/`** folder.
3. Double-click **`Klavier.exe`** inside the folder (requires Microsoft Edge WebView2 Runtime, pre-installed on Windows 10/11).

## Virtual Mic Output (Play Piano into Any Microphone Input)

Want friends or listeners on voice chat, video calls, or streams to hear your piano alongside your voice?
Follow our step-by-step tutorial: [**Virtual Mic Output — Setup Guide**](./docs/virtual-mic-guide.md).

## Security & Windows SmartScreen

When launching `Klavier.exe` for the first time after downloading from GitHub, Windows Defender SmartScreen may display *"Windows protected your PC"*. This happens because **Klavier** is a free, independent open-source project and is not signed with a paid commercial code-signing certificate.

You can verify that Klavier is completely safe:

- **100% Open Source & Auditable**: The entire desktop launcher is ~245 lines of plain C# in [`libs/desktop/KlavierApp.cs`](./libs/desktop/KlavierApp.cs). All it does is open the local `index.html` inside Microsoft Edge WebView2.
- **Zero Telemetry & Zero Network Access**: Klavier never connects to the internet, never collects data, and bundles all audio samples and libraries offline.
- **No Administrator Privileges**: [`libs/desktop/Klavier.manifest`](./libs/desktop/Klavier.manifest) explicitly sets `requestedExecutionLevel="asInvoker"` — Klavier runs strictly as a standard user.
- **Build `Klavier.exe` Yourself in 2 Seconds**: Don't trust prebuilt binaries? Delete `Klavier.exe`, inspect [`libs/desktop/KlavierApp.cs`](./libs/desktop/KlavierApp.cs), and run [`build.bat`](./build.bat) — it compiles a fresh `Klavier.exe` locally using Windows' built-in `.NET Framework` compiler with zero external dependencies.

To run the prebuilt `Klavier.exe` when SmartScreen appears, click **More info → Run anyway**.

## Keyboard Shortcuts

- `Space` — Play / Pause
- `R` — Restart song
- `N` — Skip expected note
- `A–K` / `W, E, T, Y, U` — Play piano keys from your computer keyboard
- `Z / X` — Shift keyboard octave down / up

## Project Structure

- `Klavier.exe` & `Klavier.exe.config` — Serverless Windows WebView2 launcher ([`libs/desktop/KlavierApp.cs`](./libs/desktop/KlavierApp.cs))
- `build.bat` — One-click local build script to compile `Klavier.exe` from source
- `index.html`, `style.css` — Main interface and monochrome styling
- `audio.js` — 5-layer 88-key Tone.js OGG piano engine and built-in Virtual Mic mixer
- `midi.js` — Standard MIDI (`.mid`) parser, built-in practice songs, and Web MIDI API controller
- `canvas.js` — 60 FPS Waterfall renderer with particle sparkles and interactive keyboard
- `sheet.js` — Scrolling Grand Staff sheet music renderer
- `storage.js` — IndexedDB MIDI library and `localStorage` preference persistence
- `docs/virtual-mic-guide.md` — Step-by-step Virtual Mic Output setup tutorial
- `assets/logo.png` — Klavier application logo
- `assets/piano/` — 5 dynamic velocity layers of Salamander Grand Piano V3 OGG samples (`CC BY 3.0`, Alexander Holm)
- `libs/` — Bundled `Tone.js`, `tailwind.js`, WebView2 assemblies, icon, manifest, and launcher source
