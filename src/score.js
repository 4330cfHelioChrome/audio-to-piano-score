import {
  Accidental, Beam, Dot, Formatter, Renderer, Stave, StaveConnector, StaveNote, StaveTie, Voice,
} from 'vexflow';

const NAMES = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
const keyOf = (m) => `${NAMES[m % 12]}/${Math.floor(m / 12) - 1}`;

const ROW_H = 230;
const TREBLE_Y = 30;
const BASS_Y = 120;
const PER_ROW = 4;

function makeNote(ev, clef) {
  const keys = ev.pitches ? ev.pitches.map(keyOf) : [clef === 'treble' ? 'b/4' : 'd/3'];
  const isRest = !ev.pitches;
  const duration = ev.dur.replace('d', '') + (isRest ? 'r' : '');
  const n = new StaveNote({ clef, keys, duration, dots: ev.dur.endsWith('d') ? 1 : 0 });
  if (ev.dur.endsWith('d')) Dot.buildAndAttach([n], { all: true });
  if (isRest && ev.units === 16) n.setCenterAlignment?.(true);
  return n;
}

/** Draws treble + bass measures into `el`. */
export function renderScore(el, treble, bass) {
  el.innerHTML = '';
  const total = Math.max(treble.length, bass.length);
  if (!total) return;
  const width = Math.max(el.clientWidth - 20, 600);
  const rows = Math.ceil(total / PER_ROW);

  const renderer = new Renderer(el, Renderer.Backends.SVG);
  renderer.resize(width, rows * ROW_H + 20);
  const ctx = renderer.getContext();

  // hand -> flat list of {note, tie}
  const seq = { treble: [], bass: [] };
  const systemOf = new Map();

  for (let r = 0; r < rows; r++) {
    const from = r * PER_ROW;
    const count = Math.min(PER_ROW, total - from);
    const lead = 55 + (r === 0 ? 30 : 0); // clef (+ time sig on first row)
    const mw = (width - 20 - lead) / count;
    const y = r * ROW_H;
    let x = 10;

    for (let i = 0; i < count; i++) {
      const m = from + i;
      const w = i === 0 ? mw + lead : mw;
      const st = new Stave(x, y + TREBLE_Y, w);
      const sb = new Stave(x, y + BASS_Y, w);
      if (i === 0) {
        st.addClef('treble');
        sb.addClef('bass');
        if (r === 0) {
          st.addTimeSignature('4/4');
          sb.addTimeSignature('4/4');
        }
      }
      st.setContext(ctx).draw();
      sb.setContext(ctx).draw();

      if (i === 0) {
        new StaveConnector(st, sb).setType('brace').setContext(ctx).draw();
        new StaveConnector(st, sb).setType('singleLeft').setContext(ctx).draw();
      }
      new StaveConnector(st, sb)
        .setType(i === count - 1 ? 'boldDoubleRight' : 'singleRight')
        .setContext(ctx)
        .draw();

      for (const [hand, stave, measures] of [['treble', st, treble], ['bass', sb, bass]]) {
        const evs = measures[m] ?? [{ pitches: null, dur: 'w', units: 16, tie: false }];
        const notes = evs.map((e) => makeNote(e, hand));
        const voice = new Voice({ numBeats: 4, beatValue: 4 }).setMode(Voice.Mode.SOFT);
        voice.addTickables(notes);
        Accidental.applyAccidentals([voice], 'C');
        new Formatter().joinVoices([voice]).formatToStave([voice], stave);
        const beams = Beam.generateBeams(notes);
        voice.draw(ctx, stave);
        beams.forEach((b) => b.setContext(ctx).draw());
        notes.forEach((n, k) => {
          seq[hand].push({ note: n, ev: evs[k] });
          systemOf.set(n, r);
        });
      }
      x += w;
    }
  }

  // ties (between consecutive entries; half-ties across system breaks)
  for (const hand of ['treble', 'bass']) {
    const s = seq[hand];
    s.forEach((cur, i) => {
      if (!cur.ev.tie || !s[i + 1]) return;
      const nxt = s[i + 1];
      const idx = cur.ev.pitches.map((_, k) => k);
      const same = systemOf.get(cur.note) === systemOf.get(nxt.note);
      const mk = (first, last) =>
        new StaveTie({ firstNote: first, lastNote: last, firstIndexes: idx, lastIndexes: idx })
          .setContext(ctx)
          .draw();
      if (same) mk(cur.note, nxt.note);
      else {
        mk(cur.note, null);
        mk(null, nxt.note);
      }
    });
  }
}
