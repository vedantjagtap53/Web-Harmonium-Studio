# WebHarmonium Studio

A browser-based 39-key Indian harmonium, real acoustic tabla, and tuned tanpura studio powered by the Web Audio API — zero dependencies, zero build step, ready for static hosting on Firebase Hosting.

## Features

- **Authentic Harmonium Engine:** Three selectable built-in reed voicings (*Signature Concert*, *Classic Studio*, and *Soft Acoustic*), 2 ms reed response, phase-aligned seamless looping, brass pull-stops (`Bass`, `Male`, `Coupler`, `Jori`, `Action`), and `C#` / `D#` / `G#` Sur drone knobs.
- **Scale & Intonation:** Switch `Tonic (Sa)` across all 12 keys (`Safed 1–7`, `Kali 1–5`), toggle `On-Key (Sa Moves)` or `Scale Changer (Safed 1 = Sa)`, select `A4 = 440 / 442 / 432 Hz`, `12-TET` or `22-Shruti Just Intonation`, plus 3-band Tone EQ (`200 Hz`, `1 kHz`, `3.5 kHz`).
- **Real Acoustic Tabla & Tuned Tanpura:** Acoustic tabla strokes across 6 taals (*Teentaal*, *Keherwa*, *Dadra*, *Rupak*, *Jhaptal*, *Ektaal*) with `40–240 BPM` tempo control, paired with an acoustic `Pa–Sa` tanpura loop and physical Jawari `Ma–Sa` / `Ni–Sa` modes.
- **Interactive Input & Bellows:** Full QWERTY mapping, mouse/touch glissando, Web MIDI plug-and-play (including sustain pedal CC64), and Auto / Manual (`Space`) bellows physics.
- **Studio Mixer & Lossless WAV Recorder:** Per-channel mix faders, live harmonic spectrum/oscilloscope display, **Include Tabla in Recording** stem toggle, optional microphone mixing, and stereo 16-bit PCM `.WAV` export.

## Project Structure

```text
Web-Harmonium/
├── firebase.json          # Firebase Hosting configuration (serves app/)
├── .gitignore
├── LICENSE
├── README.md
└── app/
    ├── index.html
    ├── css/styles.css
    ├── js/                # config, audio-engine, tabla-engine, keyboard-mapping, ui, recording, main
    └── assets/
        ├── samples_indian/
        ├── samples_hq/
        ├── samples_tabla/
        ├── samples_tanpura/
        └── SAMPLES_README.md
```

## Run Locally

Serve the `app/` directory over HTTP (required for Web Audio `fetch()` and `decodeAudioData()`):

```bash
python -m http.server 8080 --directory app
```

Then open `http://localhost:8080`.

## Deploy to Firebase Hosting

1. Install the Firebase CLI and sign in:
   ```bash
   npm install -g firebase-tools
   firebase login
   ```
2. Link your Firebase project from the repository root (`Web-Harmonium/`):
   ```bash
   firebase use --add
   ```
3. Preview locally or deploy:
   ```bash
   firebase emulators:start --only hosting
   firebase deploy --only hosting
   ```

## Audio Attributions

Bundled audio recordings come from open-licensed third-party sources (`ISC`, `MIT`, and `CC0 Public Domain`). Full credits and sample licenses are listed in [`app/assets/SAMPLES_README.md`](app/assets/SAMPLES_README.md).

## Copyright

Copyright © 2026. All rights reserved (excluding third-party audio samples listed in [`app/assets/SAMPLES_README.md`](app/assets/SAMPLES_README.md)).
