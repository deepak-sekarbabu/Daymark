import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(root, 'public');

const INK = '#1C1B2E';
const SUN = '#FFD43B';
const CORAL = '#FF8A75';

/** Builds the 27 mark. `scale` shrinks the foreground for maskable safe zones. */
function markSvg({ scale = 1, rounded = false } = {}) {
  const dots = [];
  for (let y = 24; y < 512; y += 32) {
    for (let x = 24; x < 512; x += 32) {
      dots.push(`<circle cx="${x}" cy="${y}" r="2.4" fill="${INK}" opacity="0.12"/>`);
    }
  }
  const fg = `
    <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
      <circle cx="404" cy="106" r="34" fill="#B49CFF" stroke="${INK}" stroke-width="10"/>
      <circle cx="104" cy="402" r="24" fill="#3DD9BC" stroke="${INK}" stroke-width="10"/>
      <text x="248" y="322" text-anchor="middle"
        font-family="Segoe UI, Arial Black, Arial, Helvetica, sans-serif"
        font-weight="900" font-size="252" letter-spacing="-12"
        fill="${INK}">27</text>
      <rect x="92" y="348" width="316" height="30" rx="15"
        fill="${CORAL}" stroke="${INK}" stroke-width="10"
        transform="rotate(-2.5 250 363)"/>
    </g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  ${rounded ? `<rect x="0" y="0" width="512" height="512" rx="112" fill="${SUN}"/>` : `<rect width="512" height="512" fill="${SUN}"/>`}
  ${dots.join('')}
  ${fg}
</svg>`;
}

async function renderPng(svg, size, filename) {
  await sharp(Buffer.from(svg), { density: 192 })
    .resize(size, size)
    .png()
    .toFile(path.join(publicDir, filename));
  console.log(`wrote public/${filename} (${size}x${size})`);
}

await mkdir(publicDir, { recursive: true });

const iconSvg = markSvg({ rounded: true });
const maskableSvg = markSvg({ scale: 0.72 });

await writeFile(path.join(publicDir, 'favicon.svg'), `${iconSvg}\n`, 'utf8');
await renderPng(markSvg(), 192, 'pwa-192x192.png');
await renderPng(markSvg(), 512, 'pwa-512x512.png');
await renderPng(maskableSvg, 512, 'maskable-512x512.png');
await renderPng(markSvg({ rounded: true }), 180, 'apple-touch-icon.png');
console.log('wrote public/favicon.svg');
