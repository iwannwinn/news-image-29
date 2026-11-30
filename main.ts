// The World Today — Sunday 29 November 2026.
// Pure Node stdlib: draws a 1024x1024 newspaper front page and writes entry.png.
// No network, no clock, no randomness — two runs write identical bytes.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const W = 1024;
const H = 1024;
const PAPER: number[] = [247, 242, 229];
const INK: number[] = [22, 22, 22];
const RED: number[] = [178, 32, 40];
const BLUE: number[] = [28, 72, 150];
const GREEN: number[] = [86, 158, 28];
const PSOE_RED: number[] = [214, 22, 28];
const GOLD: number[] = [198, 158, 46];
const NIGHT: number[] = [22, 38, 78];
const GREY: number[] = [110, 108, 100];
const LIGHT: number[] = [233, 226, 208];
const WHITE: number[] = [252, 252, 248];
const ORANGE: number[] = [224, 110, 24];

const px = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) {
  px[i * 3] = PAPER[0]!;
  px[i * 3 + 1] = PAPER[1]!;
  px[i * 3 + 2] = PAPER[2]!;
}

function set(x: number, y: number, c: number[]): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 3;
  px[o] = c[0]!;
  px[o + 1] = c[1]!;
  px[o + 2] = c[2]!;
}

function rect(x: number, y: number, w: number, h: number, c: number[]): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) set(xx, yy, c);
  }
}

function hline(x: number, y: number, w: number, c: number[]): void {
  rect(x, y, w, 1, c);
}

function vline(x: number, y: number, h: number, c: number[]): void {
  rect(x, y, 1, h, c);
}

function line(x0: number, y0: number, x1: number, y1: number, c: number[]): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    set(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function circle(cx: number, cy: number, r: number, c: number[]): void {
  for (let y = cy - r; y <= cy + r; y++) {
    const dx = Math.floor(Math.sqrt(Math.max(0, r * r - (y - cy) * (y - cy))));
    for (let x = cx - dx; x <= cx + dx; x++) set(x, y, c);
  }
}

function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: number[]): void {
  const minX = Math.min(x0, x1, x2);
  const maxX = Math.max(x0, x1, x2);
  const minY = Math.min(y0, y1, y2);
  const maxY = Math.max(y0, y1, y2);
  const d = (ax: number, ay: number, bx: number, by: number, px0: number, py0: number): number =>
    (px0 - bx) * (ay - by) - (ax - bx) * (py0 - by);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const d0 = d(x0, y0, x1, y1, x, y);
      const d1 = d(x1, y1, x2, y2, x, y);
      const d2 = d(x2, y2, x0, y0, x, y);
      const neg = d0 < 0 || d1 < 0 || d2 < 0;
      const pos = d0 > 0 || d1 > 0 || d2 > 0;
      if (!(neg && pos)) set(x, y, c);
    }
  }
}

// ---- PNG encoding (deterministic: fixed filter 0, fixed zlib level) ----
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t.push(c >>> 0);
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  const crc = crc32(Buffer.concat([Buffer.from(type, 'ascii'), data]));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}

function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- 5x7 bitmap font (each glyph: 7 rows, 5 bits each) ----
const FONT: Record<string, number[]> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  '0': [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  '1': [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  '2': [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f],
  '3': [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  '4': [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  '5': [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  '6': [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  '7': [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  '8': [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  '9': [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  ' ': [0, 0, 0, 0, 0, 0, 0],
  '.': [0, 0, 0, 0, 0, 0x0c, 0x0c],
  ',': [0, 0, 0, 0, 0x0c, 0x04, 0x08],
  ':': [0, 0x0c, 0x0c, 0, 0x0c, 0x0c, 0],
  ';': [0, 0x0c, 0x0c, 0, 0x0c, 0x04, 0x08],
  '-': [0, 0, 0, 0x0e, 0, 0, 0],
  '!': [0x04, 0x04, 0x04, 0x04, 0x04, 0, 0x04],
  '?': [0x0e, 0x11, 0x01, 0x06, 0x04, 0, 0x04],
  '%': [0x19, 0x1a, 0x02, 0x04, 0x08, 0x0b, 0x13],
  '(': [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ')': [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  '/': [0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10],
  '&': [0x0c, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0d],
  '+': [0, 0x04, 0x04, 0x1f, 0x04, 0x04, 0],
  '=': [0, 0, 0x1f, 0, 0x1f, 0, 0],
  "'": [0x04, 0x04, 0x08, 0, 0, 0, 0],
  '"': [0x0a, 0x0a, 0, 0, 0, 0, 0],
  $: [0x04, 0x0f, 0x14, 0x0e, 0x05, 0x1e, 0x04],
  '|': [0x04, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  _: [0, 0, 0, 0, 0, 0, 0x1f],
  '<': [0x02, 0x04, 0x08, 0x10, 0x08, 0x04, 0x02],
  '>': [0x08, 0x04, 0x02, 0x01, 0x02, 0x04, 0x08],
};

function drawChar(x: number, y: number, ch: string, s: number, c: number[]): void {
  const g = FONT[ch.toUpperCase()] ?? FONT['?']!;
  for (let r = 0; r < 7; r++) {
    const row = g[r]!;
    for (let col = 0; col < 5; col++) {
      if (row & (1 << (4 - col))) rect(x + col * s, y + r * s, s, s, c);
    }
  }
}

function textWidth(s: string, sc: number): number {
  return s.length * 6 * sc - sc;
}

function drawText(x: number, y: number, s: string, sc: number, c: number[]): void {
  for (let i = 0; i < s.length; i++) drawChar(x + i * 6 * sc, y, s[i]!, sc, c);
}

function drawTextCenter(cx: number, y: number, s: string, sc: number, c: number[]): void {
  drawText(cx - Math.floor(textWidth(s, sc) / 2), y, s, sc, c);
}

function wrapText(s: string, sc: number, maxW: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const trial = cur ? cur + ' ' + w : w;
    if (textWidth(trial, sc) <= maxW) {
      cur = trial;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawWrapped(x: number, y: number, s: string, sc: number, maxW: number, c: number[], lh: number): number {
  const lines = wrapText(s, sc, maxW);
  lines.forEach((ln, i) => drawText(x, y + i * lh, ln, sc, c));
  return lines.length;
}

// ---- Scenes ----

// Spanish flag on a pole + ballot box with a checked ballot, in a box (x, y, w, h).
function drawBallotScene(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, LIGHT);
  // sun
  circle(x + w - 52, y + 42, 26, GOLD);
  // flag pole
  vline(x + 42, y + 26, h - 60, INK);
  // flag: red-yellow-red stripes, waving (two segments)
  rect(x + 46, y + 26, 118, 14, RED);
  rect(x + 46, y + 40, 118, 26, GOLD);
  rect(x + 46, y + 66, 118, 14, RED);
  rect(x + 164, y + 26, 26, 14, RED);
  rect(x + 164, y + 40, 26, 26, GOLD);
  rect(x + 164, y + 66, 26, 14, RED);
  // ground
  rect(x, y + h - 34, w, 6, INK);
  // ballot box
  const bx = x + 190;
  const by = y + h - 118;
  rect(bx, by, 190, 84, BLUE);
  rect(bx, by, 190, 10, INK);
  rect(bx + 62, by + 2, 66, 6, PAPER);
  // ballot paper sliding in
  rect(bx + 66, by - 52, 58, 56, WHITE);
  rect(bx + 66, by - 52, 58, 4, INK);
  line(bx + 76, by - 28, bx + 88, by - 14, RED);
  line(bx + 88, by - 14, bx + 112, by - 42, RED);
  line(bx + 74, by - 28, bx + 88, by - 14, RED);
  line(bx + 88, by - 14, bx + 112, by - 42, RED);
  // box label
  drawTextCenter(bx + 95, by + 34, 'VOTE', 4, WHITE);
  // small crowd ticks (voters)
  for (let i = 0; i < 5; i++) {
    const vx = x + 30 + i * 26;
    circle(vx, y + h - 52, 7, INK);
    rect(vx - 6, y + h - 44, 12, 12, INK);
  }
}

// Seat bars for PP / PSOE / VOX, scaled to 200 seats, with a 176 majority line.
function drawSeatChart(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, WHITE);
  rect(x, y, w, 3, INK);
  rect(x, y + h - 3, w, 3, INK);
  drawTextCenter(x + Math.floor(w / 2), y + 14, 'SEATS IN THE 350-SEAT CONGRESS', 2, INK);
  const rows: { label: string; seats: number; c: number[] }[] = [
    { label: 'PP', seats: 134, c: BLUE },
    { label: 'PSOE', seats: 116, c: PSOE_RED },
    { label: 'VOX', seats: 52, c: GREEN },
  ];
  const barX = x + 74;
  const barMax = w - 74 - 58;
  const scale = barMax / 200;
  const majX = barX + Math.floor(176 * scale);
  rows.forEach((r, i) => {
    const ry = y + 58 + i * 44;
    drawText(x + 14, ry + 4, r.label, 2, INK);
    rect(barX, ry, Math.floor(r.seats * scale), 26, r.c);
    drawText(barX + Math.floor(r.seats * scale) + 8, ry + 4, String(r.seats), 3, INK);
  });
  // majority marker
  for (let yy = y + 52; yy < y + 58 + 3 * 44 - 22; yy += 8) vline(majX, yy, 5, RED);
  drawText(majX - 164, y + 38, '176 MAJORITY', 2, RED);
  drawTextCenter(x + Math.floor(w / 2), y + h - 34, 'PP + VOX + UPN = 186', 3, INK);
}

// Night sky, interceptor burst and city skyline.
function drawMissileScene(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, NIGHT);
  const stars: [number, number][] = [
    [18, 14], [70, 30], [130, 10], [190, 26], [240, 12], [280, 34], [40, 52], [160, 44], [220, 56],
  ];
  for (const [sx, sy] of stars) rect(x + sx, y + sy, 3, 3, WHITE);
  // missile arc trail (white dashes rising to the burst)
  const arc: [number, number][] = [
    [30, 96], [60, 88], [92, 76], [124, 62], [156, 48], [188, 36], [214, 26],
  ];
  for (let i = 0; i < arc.length - 1; i++) {
    line(x + arc[i]![0], y + arc[i]![1], x + arc[i + 1]![0], y + arc[i + 1]![1], GOLD);
    line(x + arc[i]![0], y + arc[i]![1] + 2, x + arc[i + 1]![0], y + arc[i + 1]![1] + 2, GOLD);
  }
  // interceptor burst
  const bx = x + 228;
  const by = y + 22;
  circle(bx, by, 10, GOLD);
  circle(bx, by, 5, WHITE);
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 4;
    line(bx, by, bx + Math.round(Math.cos(ang) * 20), by + Math.round(Math.sin(ang) * 20), GOLD);
  }
  // city skyline
  const heights = [26, 40, 32, 48, 22, 38, 30, 44];
  let cx = x;
  for (const hh of heights) {
    const bw = Math.floor((w - 8) / heights.length);
    rect(cx + 2, y + h - hh, bw - 4, hh, INK);
    cx += bw;
  }
  for (let i = 0; i < 10; i++) rect(x + 14 + i * 28, y + h - 18, 4, 4, GOLD);
}

// Apartment block hit by a strike: smoke and flames.
function drawBuildingScene(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [168, 178, 192]);
  // block
  const bx = x + 66;
  const by = y + 26;
  rect(bx, by, 180, h - 26, [96, 94, 88]);
  // windows
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      rect(bx + 18 + c * 40, by + 14 + r * 26, 22, 16, [30, 30, 34]);
    }
  }
  // damaged top floor: flames
  tri(bx + 20, by + 16, bx + 46, by - 6, bx + 72, by + 16, ORANGE);
  tri(bx + 90, by + 16, bx + 116, by - 2, bx + 142, by + 16, RED);
  rect(bx, by, 180, 8, INK);
  // smoke
  circle(bx + 60, by + 2, 12, [220, 220, 214]);
  circle(bx + 96, by - 6, 14, [220, 220, 214]);
  circle(bx + 140, by + 2, 12, [220, 220, 214]);
  // ground + rubble
  rect(x, y + h - 8, w, 8, INK);
  tri(x + 20, y + h - 8, x + 44, y + h - 26, x + 68, y + h - 8, GREY);
  tri(x + 240, y + h - 8, x + 258, y + h - 22, x + 276, y + h - 8, GREY);
}

// Swiss flag on a pole + ballot slip.
function drawSwissScene(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, WHITE);
  // flag pole
  vline(x + 36, y + 16, h - 40, INK);
  // Swiss flag: red square, white cross
  const fx = x + 40;
  const fy = y + 16;
  rect(fx, fy, 92, 92, RED);
  rect(fx + 38, fy + 16, 16, 60, WHITE);
  rect(fx + 16, fy + 38, 60, 16, WHITE);
  // ballot slip with a check
  const sx = x + 168;
  const sy = y + 30;
  rect(sx, sy, 110, 62, LIGHT);
  rect(sx, sy, 110, 62, INK);
  line(sx + 14, sy + 34, sx + 28, sy + 48, RED);
  line(sx + 28, sy + 48, sx + 52, sy + 16, RED);
  line(sx + 12, sy + 34, sx + 28, sy + 48, RED);
  line(sx + 28, sy + 48, sx + 52, sy + 16, RED);
  drawText(sx + 62, sy + 24, 'YES', 3, RED);
  drawText(sx + 62, sy + 40, '54.3%', 2, INK);
}

// Seismograph zigzag on a white panel.
function drawSeismo(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, WHITE);
  rect(x, y, w, 2, INK);
  rect(x, y + h - 2, w, 2, INK);
  const mid = y + Math.floor(h / 2);
  hline(x, mid, w, [190, 186, 176]);
  const pts: [number, number][] = [
    [0, 0], [14, -4], [26, 6], [38, -14], [50, 22], [62, -30], [76, 34], [90, -10], [104, 8],
    [118, -4], [132, 16], [146, -22], [160, 10], [174, -6], [188, 4], [202, -12], [216, 18],
    [230, -8], [244, 6], [258, -4], [272, 10], [286, -14], [300, 8], [314, 0],
  ];
  for (let i = 0; i < pts.length - 1; i++) {
    line(x + pts[i]![0], mid + pts[i]![1], x + pts[i + 1]![0], mid + pts[i + 1]![1], RED);
    line(x + pts[i]![0], mid + pts[i]![1] + 1, x + pts[i + 1]![0], mid + pts[i + 1]![1] + 1, RED);
  }
  drawText(x + 8, y + 6, 'M 5.0', 2, INK);
}

// ---- Page composition ----
function compose(): void {
  const M = 28; // margin
  const RW = W - 2 * M; // 968

  // Masthead
  drawTextCenter(512, 26, 'THE WORLD TODAY', 10, INK);
  drawTextCenter(512, 108, 'SUNDAY 29 NOVEMBER 2026', 3, INK);
  rect(M, 140, RW, 5, INK);
  rect(M, 149, RW, 2, INK);

  // Lead kicker + headline + subhead
  drawText(M, 166, 'SPAIN DECIDES', 3, RED);
  drawText(M, 192, 'SPAIN TURNS RIGHT', 6, INK);
  drawWrapped(
    M, 244,
    "Feijoo's PP wins 134 seats as Vox doubles to 52; Sanchez concedes after eight years of Socialist rule.",
    3, RW, INK, 30,
  );

  // Lead visuals: ballot scene left, seat chart right
  const ly = 312;
  const lh = 232;
  drawBallotScene(M, ly, 470, lh);
  drawSeatChart(M + 478, ly, RW - 478, lh);
  drawTextCenter(M + 235, ly + lh - 24, 'SPANIARDS VOTE IN RECORD NUMBERS', 2, INK);
  drawTextCenter(M + 478 + Math.floor((RW - 478) / 2), ly + lh - 58, 'TURNOUT 79% - HIGHEST SINCE 1982', 2, RED);

  // Divider
  rect(M, 566, RW, 3, INK);

  // Three supporting panels
  const py = 582;
  const ph = 288;
  const pw = 312;
  const gap = 16;
  const panels: { x: number; draw: (x: number, y: number, w: number, h: number) => void; head: string; body: string }[] = [
    {
      x: M,
      draw: drawMissileScene,
      head: 'MISSILES STOPPED OVER RIYADH',
      body: 'Three Houthi ballistic missiles intercepted before dawn, one aimed at the capital and two at the Eastern Province.',
    },
    {
      x: M + pw + gap,
      draw: drawBuildingScene,
      head: 'UKRAINE STRIKES KILL THREE',
      body: 'Russian strikes kill at least three; a girl pulled alive from rubble in Zaporizhzhia. Moscow claims 1,000 drones downed.',
    },
    {
      x: M + 2 * (pw + gap),
      draw: drawSwissScene,
      head: 'SWISS EASE ARMS EXPORTS',
      body: 'Voters back looser rules, 54.3% to 45.7%, for sales to 36 Western states. Ukraine still excluded.',
    },
  ];
  for (const p of panels) {
    p.draw(p.x, py, pw, 122);
    const headLines = wrapText(p.head, 3, pw);
    headLines.forEach((ln, i) => drawText(p.x, py + 134 + i * 26, ln, 3, INK));
    drawWrapped(p.x, py + 134 + headLines.length * 26 + 6, p.body, 2, pw, INK, 17);
    rect(p.x, py + ph - 2, pw, 2, INK);
  }

  // Divider + bottom strip: LA aftershocks
  rect(M, 886, RW, 3, INK);
  drawText(M, 904, 'L.A. COUNTS 100+ AFTERSHOCKS', 3, INK);
  drawWrapped(
    M, 934,
    "No injuries after Saturday's 5.0 quake off Manhattan Beach; the pier has reopened.",
    2, 600, INK, 17,
  );
  drawSeismo(M + 640, 900, RW - 640, 58);

  // Footer ticker
  rect(M, 972, RW, 2, INK);
  drawTextCenter(
    512, 984,
    'ALSO: PERU CONFIRMS 8 DEAD IN HELICOPTER CRASH | THE WORLD TODAY',
    2, INK,
  );
}

function main(): void {
  compose();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'entry.png'), encodePNG());
}

main();
