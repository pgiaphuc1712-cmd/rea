import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire('/tmp/render/package.json');
const { chromium: pw } = require('playwright-core');
const ARGS = ['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-gpu-sandbox','--hide-scrollbars','--mute-audio','--ignore-gpu-blocklist'];
const [url, evalFile] = process.argv.slice(2);
const b = await pw.launch({ executablePath: '/tmp/chromium', args: ARGS, timeout: 120000 });
const ctx = await b.newContext({ viewport: { width: 400, height: 300 } });
const page = await ctx.newPage();
const logs = [];
page.on('console', m => { if (m.type() === 'error') logs.push('[error] ' + m.text()); });
page.on('pageerror', e => logs.push('[pageerror] ' + e.message));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 240000, polling: 400 });
  const out = await page.evaluate(fs.readFileSync(evalFile, 'utf8'));
  console.log(JSON.stringify(out, null, 1));
} catch (e) { console.log('FAILED', e.message.slice(0, 300)); }
if (logs.length) console.log(logs.slice(0, 20).join('\n'));
await b.close();
