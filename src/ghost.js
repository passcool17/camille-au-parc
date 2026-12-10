// Ghost run: samples at RATE Hz, each sample = [x, y, frame, flip, lane*100]. Stored as base64 Int16.
export const RATE = 15;
export const STRIDE = 5;

export function createRecorder() {
  const buf = [];
  let acc = 0;
  return {
    push(dt, x, y, frame, flip, laneT = 0) {
      acc += dt;
      if (buf.length && acc < 1 / RATE) return;
      acc = buf.length ? acc - 1 / RATE : 0;
      if (acc > 1 / RATE) acc = 0; // long stall: don't spray samples
      buf.push(Math.round(x), Math.round(y), frame | 0, flip ? 1 : 0, Math.round(laneT * 100));
    },
    get length() { return buf.length / STRIDE; },
    encode() { return encode(buf); },
  };
}

export function encode(arr) {
  const a = Int16Array.from(arr.map((v) => Math.max(-32768, Math.min(32767, v))));
  const bytes = new Uint8Array(a.buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function decode(str) {
  if (typeof str !== 'string' || !str) return null;
  try {
    const bin = atob(str);
    if (bin.length % (2 * STRIDE)) return null;
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Int16Array(bytes.buffer);
  } catch { return null; }
}

/** Interpolated sample at time t (s). Returns null past the end. */
export function sampleAt(data, t) {
  if (!data || data.length < STRIDE) return null;
  const n = data.length / STRIDE;
  const f = t * RATE;
  if (f >= n - 1) return null;
  const i = Math.max(0, Math.floor(f)), k = f - i;
  const a = i * STRIDE, b = a + STRIDE;
  return {
    x: data[a] + (data[b] - data[a]) * k,
    y: data[a + 1] + (data[b + 1] - data[a + 1]) * k,
    frame: data[a + 2],
    flip: data[a + 3] === 1,
    lane: (data[a + 4] + (data[b + 4] - data[a + 4]) * k) / 100,
  };
}
export function duration(data) { return data ? (data.length / STRIDE - 1) / RATE : 0; }
