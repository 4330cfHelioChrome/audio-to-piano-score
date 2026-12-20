// Converts note events (seconds) into per-hand measures of rests/chords on a 16th-note grid.
// Unit = one 16th note. One measure (4/4) = 16 units.

export const MEASURE = 16;
// legal durations in 16th units -> VexFlow duration strings
const DURS = [
  [16, 'w'], [12, 'hd'], [8, 'h'], [6, 'qd'], [4, 'q'], [3, '8d'], [2, '8'], [1, '16'],
];

function splitLen(len) {
  const parts = [];
  while (len > 0) {
    const d = DURS.find(([u]) => u <= len);
    parts.push(d);
    len -= d[0];
  }
  return parts;
}

/**
 * @param notes [{start,dur,pitch}] seconds
 * @param opts {bpm, step (1=16th,2=8th)}
 * @returns measures: [[{pitches:number[]|null, dur:'q', units:4, tie:boolean}]]
 */
export function buildHand(notes, { bpm, step }) {
  const unit = 60 / bpm / 4; // seconds per 16th
  // 1) quantize and group by start
  const groups = new Map();
  for (const n of notes) {
    const s = Math.round(n.start / unit / step) * step;
    let e = Math.round((n.start + n.dur) / unit / step) * step;
    if (e <= s) e = s + step;
    const g = groups.get(s) ?? { start: s, end: e, pitches: new Set() };
    g.end = Math.max(g.end, e);
    g.pitches.add(n.pitch);
    groups.set(s, g);
  }
  const chords = [...groups.values()].sort((a, b) => a.start - b.start);

  // 2) make one sequential voice: truncate each chord at the next onset, fill gaps with rests
  const segs = [];
  let pos = 0;
  chords.forEach((c, i) => {
    const next = chords[i + 1];
    const end = next ? Math.min(c.end, next.start) : c.end;
    if (c.start > pos) segs.push({ pitches: null, len: c.start - pos });
    segs.push({ pitches: [...c.pitches].sort((a, b) => a - b), len: end - c.start });
    pos = end;
  });
  if (pos % MEASURE !== 0 || pos === 0) segs.push({ pitches: null, len: MEASURE - (pos % MEASURE) });

  // 3) cut at barlines, then into legal durations (tied when a note is split)
  const measures = [[]];
  let inMeasure = 0;
  for (const seg of segs) {
    let left = seg.len;
    while (left > 0) {
      const take = Math.min(left, MEASURE - inMeasure);
      const parts = splitLen(take);
      parts.forEach(([units, dur], idx) => {
        const last = idx === parts.length - 1 && take === left;
        measures.at(-1).push({
          pitches: seg.pitches,
          dur,
          units,
          tie: !!seg.pitches && !last,
        });
      });
      left -= take;
      inMeasure += take;
      if (inMeasure === MEASURE) {
        measures.push([]);
        inMeasure = 0;
      }
    }
  }
  if (!measures.at(-1).length) measures.pop();
  return measures;
}
