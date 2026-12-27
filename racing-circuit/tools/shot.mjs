// Headless capture for the circuit page: logs console errors and waits for __ready.
//   node shot.mjs <url> <out.jpg> [waitMs] [keys]
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire('/tmp/render/package.json');
const { chromium: pw } = require('playwright-core');

const ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  '--disable-dev-shm-usage', '--disable-gpu-sandbox', '--hide-scrollbars', '--mute-audio',
  '--ignore-gpu-blocklist', '--enable-webgl', '--disable-frame-rate-limit'];

const [url, out, waitMs = '25000', keys = '', evalFile = ''] = process.argv.slice(2);
const VW = Number(process.env.VW || 1600), VH = Number(process.env.VH || 900);
const b = await pw.launch({ executablePath: '/tmp/chromium', args: ARGS, timeout: 120000 });
const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const logs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));

const t0 = Date.now();
try {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  console.log('dom loaded', ((Date.now() - t0) / 1000).toFixed(1), 's');
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 240000, polling: 500 });
  console.log('app ready', ((Date.now() - t0) / 1000).toFixed(1), 's');
  for (const k of keys.split(',').filter(Boolean)) {
    await page.keyboard.press(k);
    await page.waitForTimeout(400);
  }
  if (evalFile) {
    const code = fs.readFileSync(evalFile, 'utf8');
    console.log('eval →', JSON.stringify(await page.evaluate(code)));
  }
  await page.waitForTimeout(Number(waitMs));
  const info = await page.evaluate(() => {
    const a = window.__app;
    if (!a) return { noApp: true };
    const p = a.player;
    return {
      state: a.race && a.race.state, cam: a.rig && a.rig.mode,
      speed: p && Math.round(p.veh.speed * 3.6), gear: p && p.veh.gear,
      lap: p && p.lap, s: p && Math.round(p.veh.trackS), lapTime: p && Math.round(p.lapTime),
      calls: a.renderer.info.render.calls, tris: a.renderer.info.render.triangles,
      pos: p && [p.veh.pos.x.toFixed(1), p.veh.pos.y.toFixed(1), p.veh.pos.z.toFixed(1)],
    };
  });
  console.log(JSON.stringify(info));
  const cdp = await ctx.newCDPSession(page);
  const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
  fs.writeFileSync(out, Buffer.from(shot.data, 'base64'));
  console.log('saved', out, ((Date.now() - t0) / 1000).toFixed(1), 's');
} catch (e) {
  console.log('FAILED', e.message.slice(0, 400));
  try {
    const cdp = await ctx.newCDPSession(page);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
    fs.writeFileSync(out, Buffer.from(shot.data, 'base64'));
    console.log('saved failure frame', out);
  } catch {}
}
if (logs.length) console.log('--- console ---\n' + logs.slice(0, 40).join('\n'));
await b.close();
