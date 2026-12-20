import { decodeAudio, infer, toNotes } from './transcribe.js';
import { buildHand } from './quantize.js';
import { renderScore } from './score.js';
import { toMidiBlob } from './midi.js';

const $ = (id) => document.getElementById(id);
const el = { file: $('file'), run: $('run'), midi: $('midi'), print: $('print'), prog: $('prog'),
  status: $('status'), bpm: $('bpm'), grid: $('grid'), sens: $('sens'), split: $('split'), score: $('score') };

let raw = null; // network output, reused when only settings change
let file = null;

const status = (t) => (el.status.textContent = t);

function currentNotes() {
  return toNotes(raw, +el.sens.value);
}

function draw() {
  if (!raw) return;
  const bpm = +el.bpm.value || 120;
  const step = +el.grid.value === 8 ? 2 : 1;
  const split = +el.split.value;
  const notes = currentNotes();
  const hi = notes.filter((n) => n.pitch >= split);
  const lo = notes.filter((n) => n.pitch < split);
  const opts = { bpm, step };
  let t = buildHand(hi, opts);
  let b = buildHand(lo, opts);
  const len = Math.max(t.length, b.length);
  if (len > 120) {
    status(`Long piece (${len} bars) — showing first 120.`);
    t = t.slice(0, 120);
    b = b.slice(0, 120);
  } else status(`${notes.length} notes, ${len} bars.`);
  renderScore(el.score, t, b);
  el.midi.disabled = el.print.disabled = false;
}

el.file.addEventListener('change', () => {
  file = el.file.files[0] ?? null;
  raw = null;
  el.run.disabled = !file;
  el.midi.disabled = el.print.disabled = true;
  if (file) status(`Selected: ${file.name}`);
});

el.run.addEventListener('click', async () => {
  if (!file) return;
  el.run.disabled = true;
  el.prog.hidden = false;
  el.prog.value = 0;
  try {
    status('Decoding audio…');
    const samples = await decodeAudio(file);
    status('Transcribing (first run downloads the model)…');
    raw = await infer(samples, (p) => (el.prog.value = p));
    draw();
  } catch (e) {
    console.error(e);
    status(`Error: ${e.message}`);
  } finally {
    el.run.disabled = false;
    el.prog.hidden = true;
  }
});

for (const k of ['bpm', 'grid', 'sens', 'split']) el[k].addEventListener('change', draw);

el.midi.addEventListener('click', () => {
  const bpm = +el.bpm.value || 120;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(toMidiBlob(currentNotes(), bpm));
  a.download = 'transcription.mid';
  a.click();
  URL.revokeObjectURL(a.href);
});

el.print.addEventListener('click', () => window.print());
