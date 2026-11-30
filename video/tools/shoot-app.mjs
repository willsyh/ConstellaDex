// Captures real ConstellaDex screens (dev server on :5173) for the video's ending.
// Usage: node tools/shoot-app.mjs assets
import puppeteer from 'puppeteer-core';

const out = process.argv[2] ?? 'assets';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const page = await browser.newPage();
await page.setViewport({ width: 430, height: 932, deviceScaleFactor: 2 });
await page.evaluateOnNewDocument(() =>
  localStorage.setItem('loc', JSON.stringify({ lat: -6.2, lon: 106.82, name: 'Jakarta' })),
);
await page.goto('http://localhost:5173', { waitUntil: 'networkidle0' });
await wait(1500);
await page.screenshot({ path: `${out}/app-sky.png` });
const tabs = await page.$$('nav.tabbar button');
for (const [i, name] of [
  [1, 'tonight'],
  [3, 'collection'],
]) {
  await tabs[i].click();
  await wait(1200);
  await page.screenshot({ path: `${out}/app-${name}.png` });
}
await browser.close();
