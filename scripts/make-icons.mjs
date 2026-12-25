// Renders the Stillwane icons (IM Fell on dark brown) into public/.
// Needs Playwright and Chrome. Run: node scripts/make-icons.mjs [folder that has @playwright/test]
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const { chromium } = createRequire(resolve(process.argv[2] ?? '.', 'package.json'))('@playwright/test');
const font = readFileSync(new URL('../public/fonts/im-fell-dw-pica-400-latin.woff2', import.meta.url)).toString('base64');
const browser = await chromium.launch({ channel: 'chrome' });
async function icon(file, size, { word = 'Still<br>wane', scale = 0.34, bg = '#2B1A10', ink = '#F7EEDA' } = {}) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>@font-face{font-family:F;src:url(data:font/woff2;base64,${font})}
body{margin:0;height:100vh;display:grid;place-items:center;background:${bg};color:${ink};text-align:center;font:${size * scale}px/.86 F}</style><div style="translate:0 -4%">${word}</div>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: new URL(`../${file}`, import.meta.url).pathname.replace(/^\/(\w:)/, '$1'), omitBackground: true });
  await page.close();
}
await icon('public/apple-touch-icon.png', 180);
await icon('public/icon-192.png', 192);
await icon('public/icon-512.png', 512);
await icon('public/icon-maskable-512.png', 512, { scale: 0.26 });
await icon('public/favicon.png', 48, { word: 'S', scale: 0.95 });
await browser.close();
