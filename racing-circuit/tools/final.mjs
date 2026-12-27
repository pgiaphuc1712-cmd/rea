// Final capture set for the circuit: one page load, several camera setups.
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire('/tmp/render/package.json');
const { chromium: pw } = require('playwright-core');

const ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  '--disable-dev-shm-usage', '--disable-gpu-sandbox', '--hide-scrollbars', '--mute-audio', '--ignore-gpu-blocklist'];
const OUT = '/home/user/rea/racing-circuit/shots';
const b = await pw.launch({ executablePath: '/tmp/chromium', args: ARGS, timeout: 120000 });
const ctx = await b.newContext({ viewport: { width: 1280, height: 700 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });

await page.goto('http://127.0.0.1:8080/dist/index.html?autostart=1&q=med&autodrive=1', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 240000, polling: 500 });
const cdp = await ctx.newCDPSession(page);

async function shot(name) {
  const s = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 93 });
  fs.writeFileSync(`${OUT}/${name}.jpg`, Buffer.from(s.data, 'base64'));
  console.log('saved', name);
}

// 1. chase cam mid-lap
console.log(await page.evaluate(() => {
  const a = window.__app;
  a.go();
  a.step(120 * 10.5, 60);
  a.pause(true);
  a.setCam('chase');
  a.rig.snap(a.player.veh);
  return { s: Math.round(a.player.veh.trackS), kmh: Math.round(a.player.veh.speed * 3.6) };
}));
await page.waitForTimeout(2500);
await shot('03-chase');

// 2. trackside TV camera
console.log(await page.evaluate(() => {
  const a = window.__app;
  a.setCam('tv');
  a.rig.tvIndex = -1;
  a.rig.look.copy(a.player.veh.pos);
  return a.player.veh.trackS;
}));
await page.waitForTimeout(3500);
await shot('04-trackside');

// 3. cockpit
console.log(await page.evaluate(() => { window.__app.setCam('cockpit'); return 1; }));
await page.waitForTimeout(3000);
await shot('05-cockpit');

// 4. aerial of the complex
console.log(await page.evaluate(() => {
  const a = window.__app;
  a.setCam('free');
  const c = a.camera, t = a.track;
  const p = t.posAt(150, -60, 0);
  c.fov = 45; c.updateProjectionMatrix();
  c.position.set(p.x - 90, p.y + 34, p.z + 95);
  const q = t.posAt(120, 0, 0);
  c.lookAt(q.x, q.y, q.z);
  return 1;
}));
await page.waitForTimeout(2500);
await shot('06-complex');

if (errs.length) console.log('errors:', errs.slice(0, 8));
await b.close();
