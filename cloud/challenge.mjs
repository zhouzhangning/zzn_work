import { Buffer } from 'node:buffer';
import { deflateSync, crc32 } from 'node:zlib';
// No third-party script or site secret needs to be provisioned. The client only
// receives a signed nonce and a drawing. Consumption is atomic in org-v2.
const utf8 = new TextEncoder();
export async function mac(key, value) {
  const k = await crypto.subtle.importKey(
    'raw',
    utf8.encode(key),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const bytes = await crypto.subtle.sign('HMAC', k, utf8.encode(value));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}
export async function answer(key, id) {
  const h = await mac(key, 'answer|' + id);
  return String(parseInt(h.slice(0, 12), 16) % 100000).padStart(5, '0');
}
// Draw the strokes into a small indexed PNG on the server. No per-digit
// SVG geometry, font identifiers, metadata or answer are sent to the browser.
const shapes = [
  [[10, 2, 5, 3, 2, 9, 2, 23, 5, 29, 10, 30, 16, 28, 18, 21, 18, 9, 15, 3, 10, 2]],
  [
    [4, 9, 11, 2, 11, 30],
    [4, 30, 18, 30],
  ],
  [[2, 9, 5, 4, 10, 2, 16, 4, 18, 9, 16, 14, 2, 30, 19, 30]],
  [[2, 6, 8, 2, 15, 3, 18, 9, 15, 14, 9, 15, 15, 16, 18, 20, 17, 26, 12, 30, 6, 29, 2, 26]],
  [[15, 30, 15, 2, 1, 21, 20, 21]],
  [[18, 3, 4, 3, 3, 15, 10, 13, 16, 15, 18, 21, 16, 27, 11, 30, 5, 29, 2, 26]],
  [[16, 3, 10, 2, 5, 6, 2, 14, 2, 23, 5, 29, 11, 30, 17, 27, 18, 20, 15, 15, 9, 14, 3, 17]],
  [[1, 3, 19, 3, 11, 17, 7, 30]],
  [
    [
      10, 15, 3, 11, 3, 6, 7, 2, 13, 2, 17, 6, 17, 11, 10, 15, 3, 19, 2, 25, 6, 30, 14, 30, 18, 25, 17,
      19, 10, 15,
    ],
  ],
  [[4, 29, 11, 29, 16, 24, 18, 16, 18, 9, 15, 3, 8, 2, 3, 5, 2, 11, 4, 16, 10, 18, 17, 15]],
];
function chunk(tag, bytes) {
  const out = Buffer.alloc(bytes.length + 12);
  out.writeUInt32BE(bytes.length);
  out.write(tag, 4);
  out.set(bytes, 8);
  out.writeUInt32BE(crc32(out.subarray(4, -4)), out.length - 4);
  return out;
}
function picture(code) {
  const w = 168,
    h = 52,
    pixels = Buffer.alloc((w + 1) * h);
  const noise = crypto.getRandomValues(new Uint8Array(2048));
  let pos = 0;
  const r = (n) => noise[pos++ % noise.length] % n;
  const dot = (x, y, c) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < w && y < h) pixels[y * (w + 1) + 1 + x] = c;
  };
  const line = (a, b, c, d, ink, size) => {
    const n = Math.max(1, Math.ceil(Math.hypot(a - c, b - d)));
    for (let i = 0; i <= n; i++)
      for (let dx = -size; dx <= size; dx++)
        for (let dy = -size; dy <= size; dy++) {
          if (dx * dx + dy * dy <= size * size)
            dot(a + ((c - a) * i) / n + dx, b + ((d - b) * i) / n + dy, ink);
        }
  };
  for (let j = 0; j < 180; j++) dot(r(w), r(h), 4);
  for (let i = 0; i < 5; i++) {
    const x0 = 10 + i * 31 + r(6),
      y0 = 5 + r(11),
      tilt = (r(11) - 5) / 24,
      ink = 1 + r(3);
    for (const path of shapes[Number(code[i])]) {
      let a, b;
      for (let j = 0; j < path.length; j += 2) {
        const x = x0 + path[j] + (path[j + 1] - 15) * tilt + r(3) - 1;
        const y = y0 + path[j + 1] + (10 - path[j]) * tilt + r(3) - 1;
        if (j) line(a, b, x, y, ink, 2);
        a = x;
        b = y;
      }
    }
  }
  for (let i = 0; i < 3; i++) {
    const phase = r(60) / 10,
      y = 10 + r(33);
    for (let x = 0; x < w; x++) dot(x, y + 7 * Math.sin(phase + x / 27), 4);
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', [0, 0, 0, w, 0, 0, 0, h, 8, 3, 0, 0, 0]),
    chunk('PLTE', [238, 239, 254, 54, 55, 109, 80, 54, 137, 35, 73, 106, 158, 156, 205]),
    chunk('IDAT', deflateSync(pixels, { level: 1 })),
    chunk('IEND', []),
  ]);
  return 'data:image/png;base64,' + png.toString('base64');
}
export async function challenge(key) {
  const id = Date.now() + '.' + crypto.randomUUID();
  const nonce = id + '.' + (await mac(key, 'captcha|' + id)).slice(0, 32);
  return { nonce, image: picture(await answer(key, id)) };
}
export async function verifyChallenge(key, form) {
  const nonce = form.get('nonce') || '';
  if (!/^\d{13}\.[a-f0-9-]{36}\.[a-f0-9]{32}$/.test(nonce)) return {};
  const [at, uuid, tag] = nonce.split('.'),
    id = at + '.' + uuid,
    age = Date.now() - Number(at);
  if (age < 0 || age > 150000 || (await mac(key, 'captcha|' + id)).slice(0, 32) !== tag) return {};
  return { id, correct: (await answer(key, id)) === form.get('captcha') };
}
