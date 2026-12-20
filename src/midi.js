// Minimal Standard MIDI File (format 0) writer.
const vlq = (v) => {
  const out = [v & 0x7f];
  while ((v >>= 7)) out.unshift((v & 0x7f) | 0x80);
  return out;
};

export function toMidiBlob(notes, bpm) {
  const PPQ = 480;
  const tps = (PPQ * bpm) / 60; // ticks per second
  const ev = [];
  for (const n of notes) {
    const on = Math.round(n.start * tps);
    const off = Math.max(on + 1, Math.round((n.start + n.dur) * tps));
    const vel = Math.max(1, Math.min(127, Math.round((n.amp ?? 0.6) * 127)));
    ev.push([on, 1, [0x90, n.pitch, vel]], [off, 0, [0x80, n.pitch, 0]]);
  }
  ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const mpqn = Math.round(60000000 / bpm);
  const body = [0, 0xff, 0x51, 3, (mpqn >> 16) & 255, (mpqn >> 8) & 255, mpqn & 255];
  let last = 0;
  for (const [t, , data] of ev) {
    body.push(...vlq(t - last), ...data);
    last = t;
  }
  body.push(0, 0xff, 0x2f, 0);
  const u32 = (v) => [(v >> 24) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255];
  const bytes = [
    ...[0x4d, 0x54, 0x68, 0x64], ...u32(6), 0, 0, 0, 1, (PPQ >> 8) & 255, PPQ & 255,
    ...[0x4d, 0x54, 0x72, 0x6b], ...u32(body.length), ...body,
  ];
  return new Blob([new Uint8Array(bytes)], { type: 'audio/midi' });
}
