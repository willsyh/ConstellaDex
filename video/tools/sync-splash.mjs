// Copies the film's space scene into the portrait splash project at 1080x1920.
// Usage: node tools/sync-splash.mjs   (then render video/splash). The app no longer uses this video: its intro is live WebGL, app/src/vfx/.
import { readFileSync, writeFileSync } from 'node:fs';

const src = readFileSync(new URL('../film/compositions/space.html', import.meta.url), 'utf8');
const swap = (s, a, b) => {
  if (!s.includes(a)) throw new Error(`not found: ${a}`);
  return s.replace(a, b);
};
let out = swap(
  src,
  '<div id="space" data-composition-id="space" data-width="1920" data-height="1080">',
  '<div id="space" data-composition-id="space" data-width="1080" data-height="1920">',
);
// Phones taller than 9:16 crop the sides (object-fit: cover), so keep captions well inside.
out = swap(out, 'bottom: 140px;', 'bottom: 220px;');
out = swap(out, 'padding: 0 60px;', 'padding: 0 150px;');
writeFileSync(new URL('../splash/compositions/space.html', import.meta.url), out);
console.log('splash/compositions/space.html updated');
