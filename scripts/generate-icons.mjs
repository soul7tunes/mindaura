// Regenerates all PNG icons/splash screens from public/icon.svg.
// Binary PNGs are not committed (snapshot-push limit); CI runs this before building.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const svg = 'public/icon.svg';
const png = (size) => sharp(svg, { density: 300 }).resize(size, size).png();

await png(192).toFile('public/pwa-192x192.png');
await png(512).toFile('public/pwa-512x512.png');
await png(512).toFile('public/pwa-maskable-512x512.png');
await png(180).toFile('public/apple-touch-icon.png');

const densities = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
for (const [density, size] of Object.entries(densities)) {
  const dir = `android/app/src/main/res/mipmap-${density}`;
  await mkdir(dir, { recursive: true });
  for (const name of ['ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png']) {
    await png(size).toFile(`${dir}/${name}`);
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
  await sharp({ create: { width: w, height: h, channels: 4, background: '#060913' } })
    .composite([{ input: icon, gravity: 'centre' }])
    .png()
    .toFile(`${dir}/splash.png`);
}
console.log('Icons and splash screens generated from public/icon.svg');
