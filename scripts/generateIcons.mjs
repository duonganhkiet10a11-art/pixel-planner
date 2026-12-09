import fs from 'node:fs';
import path from 'node:path';
import pngToIco from 'png-to-ico';
import sharp from 'sharp';

const root = process.cwd();
const iconsDir = path.join(root, 'client', 'public', 'icons');
const assetsDir = path.join(root, 'assets');
const srcLogo = path.join(iconsDir, 'logo.png');
const CREAM_BG = { r: 250, g: 248, b: 245, alpha: 1 };

async function makeSquareIcon(size, outPath, paddingRatio = 0.08) {
  const inner = Math.max(12, Math.round(size * (1 - paddingRatio * 2)));
  const resized = await sharp(srcLogo)
    .resize(inner, inner, { fit: 'contain', background: CREAM_BG })
    .png()
    .toBuffer();

  await sharp({
    create: { width: size, height: size, channels: 4, background: CREAM_BG },
  })
    .composite([{ input: resized, gravity: 'center' }])
    .png()
    .toFile(outPath);
}

async function main() {
  if (!fs.existsSync(srcLogo)) throw new Error(`Missing source logo: ${srcLogo}`);
  fs.mkdirSync(assetsDir, { recursive: true });

  // Web / PWA & Electron Tray icons
  await makeSquareIcon(180, path.join(iconsDir, 'apple-touch-icon.png'), 0.06);
  await makeSquareIcon(192, path.join(iconsDir, 'icon-192.png'), 0.06);
  await makeSquareIcon(512, path.join(iconsDir, 'icon-512.png'), 0.06);
  await makeSquareIcon(32, path.join(iconsDir, 'tray-icon.png'), 0.04);

  // Multi-size Windows icon.ico (16 -> 256) and browser favicon.ico (16 -> 48)
  const winSizes = [16, 24, 32, 48, 64, 128, 256];
  const winPngBuffers = [];
  for (const s of winSizes) {
    const tmp = path.join(assetsDir, `_tmp-${s}.png`);
    await makeSquareIcon(s, tmp, 0.05);
    winPngBuffers.push(fs.readFileSync(tmp));
  }
  fs.writeFileSync(path.join(iconsDir, 'icon.ico'), await pngToIco(winPngBuffers));
  fs.writeFileSync(path.join(iconsDir, 'favicon.ico'), await pngToIco(winPngBuffers.slice(0, 4)));
  for (const s of winSizes) fs.rmSync(path.join(assetsDir, `_tmp-${s}.png`), { force: true });

  // Capacitor native source assets (Android Adaptive Icon + iOS AppIcon + Splash)
  await makeSquareIcon(1024, path.join(assetsDir, 'icon-only.png'), 0.06);
  await makeSquareIcon(1024, path.join(assetsDir, 'icon-foreground.png'), 0.22);
  await sharp({ create: { width: 1024, height: 1024, channels: 4, background: CREAM_BG } })
    .png()
    .toFile(path.join(assetsDir, 'icon-background.png'));

  const splashCenter = await sharp(srcLogo)
    .resize(520, 520, { fit: 'contain', background: CREAM_BG })
    .png()
    .toBuffer();
  await sharp({ create: { width: 2732, height: 2732, channels: 4, background: CREAM_BG } })
    .composite([{ input: splashCenter, gravity: 'center' }])
    .png()
    .toFile(path.join(assetsDir, 'splash.png'));

  console.log('Generated Windows icon.ico, tray-icon.png, PWA PNGs, and Capacitor 1024/2732 assets.');
}

void main();
