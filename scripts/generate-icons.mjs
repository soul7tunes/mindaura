// Regenerates all PNG icons/splash screens from assets/icon-source.png
// (Icon 13 "Sapphire Crystal", cropped edge-to-edge to the squircle).
// CI runs this before building the APK; the same PNGs are committed for
// the Cloudflare website build.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const SRC = 'assets/icon-source.png'; // Icon 13 Sapphire Crystal (dark)
const SRC_LIGHT = 'assets/icon-source-light.png'; // Icon 15 Champagne Pearl (light)
const NAVY = '#01061F';
const PNG_OPTS = { palette: true, quality: 92, compressionLevel: 9, effort: 10 };
const png = (size) => sharp(SRC).resize(size, size).png(PNG_OPTS);
const pngLight = (size) => sharp(SRC_LIGHT).resize(size, size).png(PNG_OPTS);

// Maskable: safe-zone padding (icon at 80%) on matching dark navy.
async function maskable(size) {
  const inner = Math.round(size * 0.8);
  const icon = await png(inner).toBuffer();
  return sharp({
    create: { width: size, height: size, channels: 4, background: NAVY },
  }).composite([{ input: icon, gravity: 'centre' }]).png(PNG_OPTS);
}

await png(192).toFile('public/pwa-192x192.png');
await png(512).toFile('public/pwa-512x512.png');
await (await maskable(512)).toFile('public/pwa-maskable-512x512.png');
await png(180).toFile('public/apple-touch-icon.png');
await pngLight(192).toFile('public/favicon-light.png');
// Exact-size favicons (browser tabs / bookmarks): dark + light variants.
await png(32).toFile('public/favicon-32x32.png');
await png(48).toFile('public/favicon-48x48.png');
await pngLight(32).toFile('public/favicon-light-32x32.png');
await pngLight(48).toFile('public/favicon-light-48x48.png');

// Android launcher follows system theme: default (light) = Champagne Pearl,
// night (dark) = Sapphire Crystal via mipmap-night-* resources.
// Legacy launcher icons are 48dp; adaptive-icon foregrounds are 108dp.
const densities = {
  mdpi: { launcher: 48, foreground: 108 },
  hdpi: { launcher: 72, foreground: 162 },
  xhdpi: { launcher: 96, foreground: 216 },
  xxhdpi: { launcher: 144, foreground: 324 },
  xxxhdpi: { launcher: 192, foreground: 432 },
};
for (const [density, sizes] of Object.entries(densities)) {
  for (const [prefix, make] of [['mipmap', pngLight], ['mipmap-night', png]]) {
    const dir = `android/app/src/main/res/${prefix}-${density}`;
    await mkdir(dir, { recursive: true });
    await make(sizes.launcher).toFile(`${dir}/ic_launcher.png`);
    await make(sizes.launcher).toFile(`${dir}/ic_launcher_round.png`);
    await make(sizes.foreground).toFile(`${dir}/ic_launcher_foreground.png`);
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
  const icon = await png(iconSize).toBuffer();
  await sharp({ create: { width: w, height: h, channels: 4, background: NAVY } })
    .composite([{ input: icon, gravity: 'centre' }])
    .png(PNG_OPTS)
    .toFile(`${dir}/splash.png`);
}
console.log('Icons and splash screens generated from assets/icon-source.png (Sapphire Crystal)');
