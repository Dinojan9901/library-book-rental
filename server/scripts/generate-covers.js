const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { books, coverFileFor } = require('../seed/books');

const WIDTH = 300;
const HEIGHT = 450;
const MARGIN = 30;
const WHITE = [255, 255, 255];
const OUTPUT_DIR = path.join(__dirname, '..', 'seed', 'covers');
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CATEGORY_COLORS = {
  Fiction: [31, 58, 96],
  'Non-Fiction': [27, 94, 32],
  Academic: [123, 31, 42],
  Comics: [191, 87, 0],
};

// 5x7 pixel letters: 7 rows of 5 pixels each, 1 = filled.
const FONT = {
  A: '01110 10001 10001 11111 10001 10001 10001',
  B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01110 10001 10000 10000 10000 10001 01110',
  D: '11100 10010 10001 10001 10001 10010 11100',
  E: '11111 10000 10000 11110 10000 10000 11111',
  F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01110 10001 10000 10111 10001 10001 01111',
  H: '10001 10001 10001 11111 10001 10001 10001',
  I: '01110 00100 00100 00100 00100 00100 01110',
  J: '00111 00010 00010 00010 00010 10010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001',
  L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001',
  N: '10001 10001 11001 10101 10011 10001 10001',
  O: '01110 10001 10001 10001 10001 10001 01110',
  P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101',
  R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110',
  T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110',
  V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 10101 01010',
  X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 10001 01010 00100 00100 00100',
  Z: '11111 00001 00010 00100 01000 10000 11111',
  0: '01110 10001 10011 10101 11001 10001 01110',
  1: '00100 01100 00100 00100 00100 00100 01110',
  2: '01110 10001 00001 00010 00100 01000 11111',
  3: '11111 00010 00100 00010 00001 10001 01110',
  4: '00010 00110 01010 10010 11111 00010 00010',
  5: '11111 10000 11110 00001 00001 10001 01110',
  6: '00110 01000 10000 11110 10001 10001 01110',
  7: '11111 00001 00010 00100 01000 01000 01000',
  8: '01110 10001 10001 01110 10001 10001 01110',
  9: '01110 10001 10001 01111 00001 00010 01100',
  ' ': '00000 00000 00000 00000 00000 00000 00000',
  '.': '00000 00000 00000 00000 00000 01100 01100',
  ',': '00000 00000 00000 00000 01100 00100 01000',
  "'": '01100 00100 01000 00000 00000 00000 00000',
  ':': '00000 01100 01100 00000 01100 01100 00000',
  '-': '00000 00000 00000 11111 00000 00000 00000',
  '&': '01100 10010 10100 01000 10101 10010 01101',
};

function lighten(color, amount) {
  return color.map((channel) => Math.round(channel + (255 - channel) * amount));
}

// Upper-case and strip accents, since the font only has A-Z, digits and a few marks.
function toFontText(text) {
  return text.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function createCanvas(background) {
  const pixels = Buffer.alloc(WIDTH * HEIGHT * 3);

  function fillRect(x, y, width, height, [r, g, b]) {
    for (let row = Math.max(0, y); row < Math.min(HEIGHT, y + height); row += 1) {
      for (let col = Math.max(0, x); col < Math.min(WIDTH, x + width); col += 1) {
        const i = (row * WIDTH + col) * 3;
        pixels[i] = r;
        pixels[i + 1] = g;
        pixels[i + 2] = b;
      }
    }
  }

  fillRect(0, 0, WIDTH, HEIGHT, background);
  return { pixels, fillRect };
}

function drawText(canvas, text, y, scale, color) {
  // Each letter is 5 pixels wide plus a 1-pixel gap; the last gap is not counted.
  const textWidth = text.length * 6 * scale - scale;
  let x = Math.round((WIDTH - textWidth) / 2);
  for (const char of text) {
    const rows = (FONT[char] ?? FONT[' ']).split(' ');
    rows.forEach((bits, row) => {
      [...bits].forEach((bit, col) => {
        if (bit === '1') canvas.fillRect(x + col * scale, y + row * scale, scale, scale, color);
      });
    });
    x += 6 * scale;
  }
}

function wrap(text, maxChars) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length <= maxChars || !line) {
      line = candidate;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function maxCharsFor(scale) {
  return Math.floor((WIDTH - 2 * MARGIN + scale) / (6 * scale));
}

function fitTitle(title) {
  for (const scale of [4, 3, 2]) {
    const maxChars = maxCharsFor(scale);
    const lines = wrap(title, maxChars);
    if (lines.every((line) => line.length <= maxChars) && lines.length <= 6) {
      return { scale, lines };
    }
  }
  return { scale: 2, lines: wrap(title, maxCharsFor(2)) };
}

// A PNG chunk is: data length (4 bytes), type (4 letters), data, then a CRC of type + data.
function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(zlib.crc32(typeAndData));
  return Buffer.concat([length, typeAndData, crc]);
}

function encodePng(pixels) {
  const rowLength = WIDTH * 3;
  // Every PNG row starts with a filter byte (0 = no filter), so each row is 1 byte longer.
  const raw = Buffer.alloc((rowLength + 1) * HEIGHT);
  for (let row = 0; row < HEIGHT; row += 1) {
    pixels.copy(raw, row * (rowLength + 1) + 1, row * rowLength, (row + 1) * rowLength);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(WIDTH, 0);
  header.writeUInt32BE(HEIGHT, 4);
  header[8] = 8; // 8 bits per colour channel
  header[9] = 2; // colour type 2 = RGB

  return Buffer.concat([
    PNG_SIGNATURE,
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function renderCover(book) {
  const base = CATEGORY_COLORS[book.category];
  const accent = lighten(base, 0.45);
  const canvas = createCanvas(base);

  canvas.fillRect(12, 12, WIDTH - 24, 3, accent);
  canvas.fillRect(12, HEIGHT - 15, WIDTH - 24, 3, accent);
  canvas.fillRect(12, 12, 3, HEIGHT - 24, accent);
  canvas.fillRect(WIDTH - 15, 12, 3, HEIGHT - 24, accent);

  drawText(canvas, toFontText(book.category), 32, 2, accent);
  canvas.fillRect(70, 56, WIDTH - 140, 2, accent);

  const title = fitTitle(toFontText(book.title));
  title.lines.forEach((line, i) => drawText(canvas, line, 84 + i * 9 * title.scale, title.scale, WHITE));

  const authorLines = wrap(toFontText(book.author), maxCharsFor(2));
  const authorTop = HEIGHT - 42 - authorLines.length * 18;
  canvas.fillRect(70, authorTop - 16, WIDTH - 140, 2, accent);
  authorLines.forEach((line, i) => drawText(canvas, line, authorTop + i * 18, 2, lighten(base, 0.8)));

  return encodePng(canvas.pixels);
}

function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  for (const book of books) {
    fs.writeFileSync(path.join(OUTPUT_DIR, coverFileFor(book)), renderCover(book));
  }
  console.log(`Wrote ${books.length} covers to ${OUTPUT_DIR}`);
}

main();
