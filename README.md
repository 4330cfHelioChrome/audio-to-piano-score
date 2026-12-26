# audio-to-piano-score

Browser-only service that turns an audio file into a piano score (grand staff).
Nothing is uploaded; all processing runs client-side.

## How it works
1. **Decode**: Web Audio API → 22.05 kHz mono.
2. **Transcribe**: [Spotify Basic Pitch](https://github.com/spotify/basic-pitch) (TensorFlow.js) → polyphonic note events. Model files live in `public/model/`.
3. **Quantize** (`src/quantize.js`): notes snap to a 16th/8th grid at the chosen BPM, split into treble/bass at a chosen pitch, cut at barlines, tied when needed.
4. **Render** (`src/score.js`): [VexFlow](https://github.com/0xfe/vexflow) SVG, 4/4, C major (sharps only).
5. **Export**: MIDI download (`src/midi.js`), Print / PDF.
6. Favicon: `public/favicon.svg` (monochrome treble clef, matches the Ship Studio theme).
7. UI: Dark theme shared with [Starblast Ship Studio](https://github.com/4330cfHelioChrome/starblast-ship-studio): square panels, thin borders, IBM Plex Sans (served from `src/fonts/`, SIL OFL). The score stays black on white.

## Usage
Pick a file → Transcribe. Changing BPM, grid, sensitivity or split re-renders instantly without re-running the model. Set BPM manually to match the piece (no automatic tempo detection).

## Develop
```bash
npm install
npm run dev
```

## Deploy
`.github/workflows/deploy.yml` builds with Vite and deploys `dist/` to GitHub Pages on every push to `main`.
One-time setup: repo **Settings → Pages → Source: GitHub Actions**.

## Limitations
- Best on solo piano / clean recordings; dense mixes give noisy output.
- Fixed 4/4 and C major; each hand is a single voice (overlapping notes are truncated).
