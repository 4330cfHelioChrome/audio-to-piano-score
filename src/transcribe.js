import {
  BasicPitch,
  noteFramesToTime,
  outputToNotesPoly,
} from '@spotify/basic-pitch';

const SAMPLE_RATE = 22050; // Basic Pitch requires 22.05 kHz mono

let model = null;

/** Decode any browser-supported audio file to 22.05 kHz mono Float32Array. */
export async function decodeAudio(file) {
  const raw = await file.arrayBuffer();
  const ctx = new AudioContext();
  const decoded = await ctx.decodeAudioData(raw);
  await ctx.close();
  const length = Math.ceil(decoded.duration * SAMPLE_RATE);
  const off = new OfflineAudioContext(1, length, SAMPLE_RATE); // downmixes to mono
  const src = off.createBufferSource();
  src.buffer = decoded;
  src.connect(off.destination);
  src.start();
  const out = await off.startRendering();
  return out.getChannelData(0);
}

/** Run the neural net once; thresholds are applied later via toNotes(). */
export async function infer(samples, onProgress) {
  model ??= new BasicPitch(`${import.meta.env.BASE_URL}model/model.json`);
  const frames = [];
  const onsets = [];
  await model.evaluateModel(
    samples,
    (f, o) => {
      frames.push(...f);
      onsets.push(...o);
    },
    onProgress,
  );
  return { frames, onsets };
}

/** sensitivity 0.1..0.9 — higher = more notes. Returns [{start,dur,pitch,amp}] in seconds. */
export function toNotes({ frames, onsets }, sensitivity) {
  const thresh = 1 - sensitivity; // e.g. 0.5 -> 0.5
  const ev = noteFramesToTime(
    outputToNotesPoly(frames, onsets, Math.max(0.1, thresh), Math.max(0.1, thresh - 0.2), 5),
  );
  return ev
    .map((n) => ({
      start: n.startTimeSeconds,
      dur: n.durationSeconds,
      pitch: n.pitchMidi,
      amp: n.amplitude,
    }))
    .sort((a, b) => a.start - b.start || a.pitch - b.pitch);
}
