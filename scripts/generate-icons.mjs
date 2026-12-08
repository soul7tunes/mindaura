// Regenerates all PNG icons/splash screens from assets/icon-source.png
// (Naya Logo 1 "Navy M" (dark) + Logo 4 "Pearl Teal" (light), cropped edge-to-edge).
// CI runs this before building the APK; the same PNGs are committed for
// the Cloudflare website build.
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';

const SRC = 'assets/icon-source.png'; // Naya Logo 1 Navy M (dark)
const SRC_LIGHT = 'assets/icon-source-light.png'; // Naya Logo 4 Pearl Teal (light)
const SYMBOL_SRC = 'assets/symbol-source.png'; // transparent M + pearl
const NAVY = '#01061F'; // sampled from Logo 1 edge
const PEARL = '#E9DEC9'; // sampled from Logo 4 edge (seamless, not white)
const PNG_OPTS = { palette: true, quality: 92, compressionLevel: 9, effort: 10 };

// v1.2.3 white-sides fix: masters are a squircle on a WHITE canvas, so
// resizing them directly put white corners/sides in the installed icon.
// Installed icons are now full-bleed like Telegram/Firefox: solid brand
// background edge-to-edge + transparent M symbol centred on top.
async function onBackground(size, background, symbolScale) {
  const width = Math.round(size * symbolScale);
  const symbol = await sharp(SYMBOL_SRC).resize({ width }).png().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: symbol, gravity: 'centre' }]).png(PNG_OPTS);
}
// Adaptive foreground: transparent, symbol ~56dp of the 108dp canvas so it
// sits inside the 72dp safe zone yet fills the visible launcher area.
async function adaptiveForeground(size) {
  const width = Math.round(size * (56 / 108));
  const symbol = await sharp(SYMBOL_SRC).resize({ width }).png().toBuffer();
  return sharp({
    create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  }).composite([{ input: symbol, gravity: 'centre' }]).png(PNG_OPTS);
}

await (await onBackground(192, NAVY, 0.74)).toFile('public/pwa-192x192.png');
await (await onBackground(512, NAVY, 0.74)).toFile('public/pwa-512x512.png');
// Maskable: symbol inside the 80% safe circle, navy padding (never white).
await (await onBackground(512, NAVY, 0.58)).toFile('public/pwa-maskable-512x512.png');
await (await onBackground(180, NAVY, 0.74)).toFile('public/apple-touch-icon.png');
await (await onBackground(192, PEARL, 0.74)).toFile('public/favicon-light.png');
// Favicons: SYMBOL ONLY (M + pearl, transparent, no box/squircle) —
// user order v1.1.5, Infinall-style tab icon. Dark tab = plain symbol;
// light tab = same symbol with subtle dark outline (symbol-source-light)
// so pearl/cyan stay readable on a white tab bar.
// Versioned filenames (v115) bust stubborn browser favicon caches.
const SYMBOL = SYMBOL_SRC;
const SYMBOL_LIGHT = 'assets/symbol-source-light.png';
const favicon = (src, size) =>
  sharp(src)
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .sharpen({ sigma: 0.6 })
    .png(PNG_OPTS);
for (const size of [16, 32, 48]) {
  await favicon(SYMBOL, size).toFile(`public/favicon-v115-${size}x${size}.png`);
  await favicon(SYMBOL_LIGHT, size).toFile(`public/favicon-light-v115-${size}x${size}.png`);
}
// favicon.ico (16+32+48 transparent PNG frames) for /favicon.ico clients.
{
  const frames = [];
  for (const size of [16, 32, 48]) frames.push({ size, buf: await favicon(SYMBOL, size).toBuffer() });
  const header = Buffer.alloc(6 + frames.length * 16);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(frames.length, 4);
  let offset = header.length;
  frames.forEach(({ size, buf }, i) => {
    const e = 6 + i * 16;
    header[e] = size; header[e + 1] = size;
    header.writeUInt16LE(1, e + 4); header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(buf.length, e + 8); header.writeUInt32LE(offset, e + 12);
    offset += buf.length;
  });
  await writeFile('public/favicon.ico', Buffer.concat([header, ...frames.map((f) => f.buf)]));
}
// In-app sidebar/header logo: 96px (40px display, retina) theme pair,
// gentler 800 crop so the squircle reads premium at logo size.
for (const [src, name] of [[SRC, 'logo-dark-v114.png'], [SRC_LIGHT, 'logo-light-v114.png']]) {
  await sharp(src)
    .extract({ left: 112, top: 112, width: 800, height: 800 })
    .resize(96, 96)
    .png(PNG_OPTS)
    .toFile(`public/${name}`);
}

// Android launcher follows system theme: default (light) = Pearl Teal,
// night (dark) = Navy M via mipmap-night-* resources.
// Legacy launcher icons are 48dp; adaptive-icon foregrounds are 108dp.
const densities = {
  mdpi: { launcher: 48, foreground: 108 },
  hdpi: { launcher: 72, foreground: 162 },
  xhdpi: { launcher: 96, foreground: 216 },
  xxhdpi: { launcher: 144, foreground: 324 },
  xxxhdpi: { launcher: 192, foreground: 432 },
};
for (const [density, sizes] of Object.entries(densities)) {
  // default (light) = pearl background, night (dark) = navy background;
  // adaptive background colour XML matches these exactly.
  for (const [prefix, bg] of [['mipmap', PEARL], ['mipmap-night', NAVY]]) {
    const dir = `android/app/src/main/res/${prefix}-${density}`;
    await mkdir(dir, { recursive: true });
    await (await onBackground(sizes.launcher, bg, 0.74)).toFile(`${dir}/ic_launcher.png`);
    await (await onBackground(sizes.launcher, bg, 0.74)).toFile(`${dir}/ic_launcher_round.png`);
    await (await adaptiveForeground(sizes.foreground)).toFile(`${dir}/ic_launcher_foreground.png`);
  }
}

const splashes = {
  'drawable': [480, 800],
  'drawable-port-mdpi': [320, 480],
  'drawable-port-hdpi': [480, 800],
  'drawable-port-xhdpi': [720, 1280],
  'drawable-port-xxhdpi': [960, 1600],
  'drawable-port-xxxhdpi': [1280, 1920],
  'drawable-land-mdpi': [480, 320],
  'drawable-land-hdpi': [800, 480],
  'drawable-land-xhdpi': [1280, 720],
  'drawable-land-xxhdpi': [1600, 960],
  'drawable-land-xxxhdpi': [1920, 1280],
};
for (const [folder, [w, h]] of Object.entries(splashes)) {
  const dir = `android/app/src/main/res/${folder}`;
  await mkdir(dir, { recursive: true });
  const iconSize = Math.floor(Math.min(w, h) / 2);
  const icon = await sharp(SYMBOL_SRC).resize({ width: iconSize }).png().toBuffer();
  await sharp({ create: { width: w, height: h, channels: 4, background: NAVY } })
    .composite([{ input: icon, gravity: 'centre' }])
    .png(PNG_OPTS)
    .toFile(`${dir}/splash.png`);
}
console.log('Icons and splash screens generated from assets/icon-source.png (Navy M)');
