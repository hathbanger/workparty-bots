// Renders review PNGs from the running dev server with headless Chrome.
import { chromium } from 'playwright-core';
const BASE = process.env.BASE ?? 'http://127.0.0.1:5317';
const OUT = new URL('../shots/', import.meta.url).pathname;
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
await page.goto(`${BASE}/?id=basquiat&seed=7`, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: `${OUT}app-above-fold.png` });
await page.locator('#grid').screenshot({ path: `${OUT}grid-48.png` });
await page.locator('#crew').screenshot({ path: `${OUT}crew-3x4.png` });
await page.locator('#parts').screenshot({ path: `${OUT}parts-kit.png` });
await page.screenshot({ path: `${OUT}app-full.png`, fullPage: true });
await page.goto(`${BASE}/sheets.html?ids=datboi,quincy,agent-002`, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.locator('.wrap').screenshot({ path: `${OUT}size-ladder-3.png` });
// 1x ladder for an honest look at real 32px pixels
const p1 = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
await p1.goto(`${BASE}/sheets.html?ids=datboi,quincy,agent-002`, { waitUntil: 'networkidle' });
await p1.locator('.wrap').screenshot({ path: `${OUT}size-ladder-3-1x.png` });
await browser.close();
console.log('shots written to', OUT);
