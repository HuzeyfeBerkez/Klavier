# Klavier

A minimalist, monochrome, **100% offline** interactive piano trainer and native Windows desktop application.

## Features

- **88-Key Multi-Velocity Grand Piano Audio**: Powered by 5 genuine dynamic velocity layers (`v2`, `v5`, `v8`, `v12`, `v15` — 150 untouched OGG recordings) from [`darosh/samples-piano`](https://github.com/darosh/samples-piano) (Salamander Grand Piano V3), delivering expressive velocity-sensitive piano dynamics and full Sustain Pedal (MIDI CC 64) support with zero artificial effects.
- **Web MIDI API Support**: Automatically detects USB-MIDI digital pianos across all 16 channels with a live note monitor and low-latency response.
- **Wait Mode & Hand Practice**: Pauses song playback until you hit the expected notes, with **Both Hands / Right Hand / Left Hand** selection and a single-hand auto-accompaniment toggle (`Auto / Mute`).
- **Waterfall & Grand Staff Views**: Switch seamlessly between falling notes with monochrome key-hit sparkles (**Waterfall**) and classic scrolling Treble/Bass clef sheet music (**Staff**).
- **Switchable Note Notation**: Toggle instantly between `C D E` and Solfege (`Do Re Mi`) across the live monitor, piano keys, falling notes, and staff labels.
- **Speed / BPM Control & Persistent MIDI Library**: Adjust tempo from `25%` to `150%` without pitch distortion, and drag-and-drop `.mid` / `.midi` files into a persistent IndexedDB library.
- **Audio Mode & Built-in Discord Mixer**: Switch between `App Audio` and `Piano Audio` (muting local MIDI synth while keeping single-hand accompaniment active), and mix piano + microphone audio to Discord in one click via VB-Cable (`Discord Mix`).
- **Serverless Desktop App**: [Klavier.exe](./Klavier.exe) launches directly via Microsoft Edge WebView2 with no local server or internet connection required.

## Getting Started

On Windows, simply double-click `Klavier.exe` (requires Microsoft Edge WebView2 Runtime, pre-installed on Windows 10/11).

## Keyboard Shortcuts

- `Space` — Play / Pause
- `R` — Restart song
- `N` — Skip expected note
- `A–K` / `W, E, T, Y, U` — Play piano keys from your computer keyboard
- `Z / X` — Shift keyboard octave down / up

## Project Structure

- `Klavier.exe` — Serverless Windows WebView2 launcher ([`libs/desktop/KlavierApp.cs`](./libs/desktop/KlavierApp.cs))
- `index.html`, `style.css` — Main interface and monochrome styling
- `audio.js` — 5-layer 88-key Tone.js OGG piano engine and built-in Discord audio mixer
- `midi.js` — Standard MIDI (`.mid`) parser, built-in practice songs, and Web MIDI API controller
- `canvas.js` — 60 FPS Waterfall renderer with particle sparkles and interactive keyboard
- `sheet.js` — Scrolling Grand Staff sheet music renderer
- `storage.js` — IndexedDB MIDI library and `localStorage` preference persistence
- `assets/piano/` — 5 dynamic velocity layers of Salamander Grand Piano V3 OGG samples (`CC BY 3.0`, Alexander Holm)
- `libs/` — Bundled `Tone.js`, `tailwind.js`, WebView2 assemblies, and desktop wrapper source
