# WebHarmonium Studio

A browser-based 39-key Indian harmonium (`C2–D5`), real acoustic tabla, and tuned tanpura studio powered by the Web Audio API — zero dependencies, zero build step, ready for static deployment on Firebase Hosting.

**Live App:** [https://webharmoniumstudio.web.app](https://webharmoniumstudio.web.app)

## Features

- **Authentic Multi-Reed Engine:** Three built-in reed voicings (*Signature Concert*, *Classic Studio*, and *Soft Acoustic*), 2 ms reed response, phase-aligned seamless sustain looping, brass pull-stops (`Bass`, `Male`, `Coupler`, `Jori`, `Action`), and `C#`, `D#`, `G#` Sur drone knobs.
- **Scale, Intonation & Tone EQ:** Switch `Tonic (Sa)` across all 12 keys (`Safed 1–7`, `Kali 1–5`), toggle **On-Key (`Sa` Moves)** or **Scale Changer (`Safed 1 = Sa`)**, choose `A4 = 440 / 442 / 432 Hz` or natural pitch, switch between `12-TET` and `22-Shruti Just Intonation`, and shape attack, release, and 3-band EQ (`200 Hz`, `1 kHz`, `3.5 kHz`).
- **Raga Manuscript & Chord Switches:** Interactive swara highlighting, Vadi/Samvadi indicators, Aroha–Avroha demo playback across 13 classical ragas/thaats, plus quick tonic chord pads.
- **Real Acoustic Tabla & Tuned Tanpura:** Acoustic tabla strokes across 6 taals (*Teentaal*, *Keherwa*, *Dadra*, *Rupak*, *Jhaptal*, *Ektaal*) with `40–240 BPM` tempo control and live matra LED grid, paired with an acoustic `Pa–Sa` tanpura loop and Jawari `Ma–Sa` / `Ni–Sa` modes.
- **Expressive Input & Bellows:** Complete QWERTY mapping (`S–W` Mandra, `E–P` Madhya, `-–;` Taar, plus extended keys), mouse/touch glissando, Web MIDI plug-and-play (with sustain pedal CC64), Auto/Manual (`Space`) bellows physics, and 3 wood finishes (*Burma Teak*, *Rosewood*, *Mahogany*) with *Sargam*, *Devanagari*, and *Western* labels.
- **Studio Mixer & Lossless WAV Recorder:** Per-channel faders, live harmonic spectrum/oscilloscope display, **Include Tabla in Recording** stem toggle, optional microphone mixing, key-event replay, and stereo 16-bit PCM `.WAV` export (`webharmoniumstudio_*.wav`).

## Project Structure

```text
Web-Harmonium/
├── firebase.json          # Firebase Hosting configuration (serves app/)
├── .gitignore
├── README.md
└── app/
    ├── index.html
    ├── css/
    │   └── styles.css
    ├── js/
    │   ├── config.js
    │   ├── audio-engine.js
    │   ├── tabla-engine.js
    │   ├── keyboard-mapping.js
    │   ├── ui.js
    │   ├── recording.js
    │   └── main.js
    └── assets/
        ├── samples_indian/
        ├── samples_hq/
        ├── samples_tabla/
        ├── samples_tanpura/
        └── SAMPLES_README.md
```

## Run Locally

Serve `app/` over a local HTTP server (required for Web Audio `fetch()` and `decodeAudioData()`):

```bash
python -m http.server 8080 --directory app
```

Then open `http://localhost:8080`.

## Deploy to Firebase Hosting

1. Install the Firebase CLI and authenticate:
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

Bundled audio recordings come from open-licensed third-party sources (`ISC`, `MIT`, and `CC0 Public Domain`). Full credits and upstream licenses are documented in [`app/assets/SAMPLES_README.md`](app/assets/SAMPLES_README.md).

## Copyright

Copyright ©. All rights reserved (excluding third-party audio samples listed in [`app/assets/SAMPLES_README.md`](app/assets/SAMPLES_README.md)).
