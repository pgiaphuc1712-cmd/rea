#!/usr/bin/env node
/*
 * obscura-check.mjs — run the studio HTML through Obscura's CDP endpoint.
 *
 * Obscura (https://github.com/h4ckf0r0day/obscura) is a Rust headless browser
 * that speaks Chrome DevTools Protocol, so Playwright can drive it with
 * `chromium.connectOverCDP`. This adapter exists because the studios are
 * WebGL 2 applications and Obscura only provides a WebGL 1 subset: instead of
 * failing silently, it records exactly which capability is missing and captures
 * the studio's own fallback screen.
 *
 * Start the engine first (release binary, v0.2.9 or newer):
 *   ./obscura serve --port 9222
 *   # optional WebGL 1 preview build: OBSCURA_WEBGL_ENABLE=1 OBSCURA_WEBGL_HELPER=... ./obscura serve --port 9222
 *
 * Then:
 *   npm i playwright-core
 *   node tools/obscura-check.mjs /tmp/cds/x --out /tmp/obscura-renders
 *
 * Flags:
 *   --cdp URL        default ws://127.0.0.1:9222
 *   --bin PATH       spawn `PATH serve --port 9222` yourself and shut it down
 *   --only KEY[,KEY] subset of studios (substring match on the html basename)
 *   --out DIR        screenshots + report.json (default ./obscura-renders)
 *   --timeout MS     body.ready timeout (default 20000)
 *
 * Exit codes: 0 = every page was driven and reported, 1 = transport failure,
 *             2 = usage/dependency problem. A studio whose 3D renderer cannot
 *             start is a *recorded result*, not an error.
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const argv = process.argv.slice(2);
const arg = (n, d) => {
  const i = argv.indexOf('--' + n);
  return i >= 0 ? argv[i + 1] : d;
};
const ROOT = argv.find((a, i) => !a.startsWith('--') && (i === 0 || !argv[i - 1].startsWith('--')));
if (!ROOT) {
  console.error('usage: obscura-check.mjs <archive-root> [--cdp ws://127.0.0.1:9222] [--bin ./obscura] [--out DIR]');
  process.exit(2);
}
const OUT = arg('out', path.join(process.cwd(), 'obscura-renders'));
const CDP = arg('cdp', 'ws://127.0.0.1:9222');
const BIN = arg('bin');
const ONLY = arg('only', '').split(',').map((s) => s.trim()).filter(Boolean);
const TIMEOUT = Number(arg('timeout', 20000));
fs.mkdirSync(OUT, { recursive: true });

const loadPw = () => {
  const req = createRequire(import.meta.url);
  for (const spec of [process.env.PLAYWRIGHT_CORE, 'playwright-core', 'playwright']) {
    if (!spec) continue;
    try {
      return req(spec);
    } catch {}
  }
  return null;
};
const pw = loadPw();
if (!pw) {
  console.error('need playwright-core:  npm i playwright-core   (or PLAYWRIGHT_CORE=/path/to/playwright-core)');
  process.exit(2);
}

const studios = [];
const walk = (dir, depth) => {
  if (depth > 2) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!e.name.startsWith('__src')) walk(p, depth + 1);
    } else if (/-Studio\.html$/.test(e.name)) {
      const key = e.name.replace(/-Studio\.html$/, '');
      if (!ONLY.length || ONLY.some((k) => key.includes(k))) studios.push({ key, html: p });
    }
  }
};
walk(ROOT, 0);
studios.sort((a, b) => a.key.localeCompare(b.key));

let child = null;
if (BIN) {
  child = spawn(BIN, ['serve', '--port', String(new URL(CDP).port || 9222)], { stdio: 'inherit' });
  await new Promise((r) => setTimeout(r, 2500));
}

// Obscura accepts ws://host:port directly. Chromium only accepts its own
// /devtools/browser/<id> endpoint, so fall back to the /json/version discovery.
async function connectCdp(url) {
  try {
    return await pw.chromium.connectOverCDP(url);
  } catch (first) {
    const base = url.replace(/^ws:\/\//, 'http://').replace(/\/$/, '');
    try {
      const info = await (await fetch(base + '/json/version')).json();
      if (info.webSocketDebuggerUrl) return await pw.chromium.connectOverCDP(info.webSocketDebuggerUrl);
    } catch {}
    throw first;
  }
}

let browser;
try {
  browser = await connectCdp(CDP);
} catch (e) {
  console.error(`cannot reach a CDP endpoint at ${CDP}: ${e.message}\nStart it with:  obscura serve --port 9222`);
  child?.kill('SIGTERM');
  process.exit(1);
}

// The studio's public UI contract, identical across all 17 builds.
const PROBE = () => {
  const gl = {};
  for (const t of ['webgl2', 'webgl', 'experimental-webgl']) {
    const c = document.createElement('canvas');
    try {
      const ctx = c.getContext(t);
      gl[t] = ctx ? String(ctx.getParameter(ctx.VERSION)) : null;
    } catch (e) {
      gl[t] = 'throw: ' + e.message;
    }
  }
  return {
    gl,
    ua: navigator.userAgent,
    presets: [...document.querySelectorAll('.preset')].map((e) => e.textContent.trim()),
    swatches: document.querySelectorAll('.swatch').length,
    canvases: [...document.querySelectorAll('canvas')].map((c) => `${c.width}x${c.height}`),
    body: document.body.className,
    message: document.querySelector('#message')?.textContent || null,
    title: document.title,
  };
};

const report = { engine: 'obscura', cdp: CDP, started: new Date().toISOString(), results: [] };
for (const s of studios) {
  const r = { key: s.key, html: s.html };
  const ctx = browser.contexts()[0] || (await browser.newContext());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300));
  });
  const t0 = Date.now();
  try {
    await page.goto('file://' + path.resolve(s.html), { timeout: TIMEOUT * 3 });
    const probe = await page.evaluate(PROBE);
    r.gl = probe.gl;
    r.ua = probe.ua;
    r.dom = { title: probe.title, presets: probe.presets, swatches: probe.swatches, canvases: probe.canvases };
    try {
      await page.waitForSelector('body.ready', { timeout: TIMEOUT });
      r.ready = true;
    } catch {
      r.ready = false;
    }
    r.readyMs = Date.now() - t0;
    const after = await page.evaluate(PROBE);
    r.bodyClass = after.body;
    r.message = after.message;
    r.verdict = r.ready
      ? 'renders (WebGL 2 context created)'
      : after.gl.webgl2 === null
        ? 'no WebGL 2 — studio shows its own fallback screen (expected: Obscura exposes a WebGL 1 subset only)'
        : 'WebGL 2 advertised but the scene never reached body.ready';
    await page.waitForTimeout(500);
    r.shot = path.join(OUT, s.key + '-obscura.jpg');
    await page.screenshot({ path: r.shot, quality: 88 });
  } catch (e) {
    r.error = e.message.slice(0, 300);
  }
  r.errors = errs.slice(0, 6);
  report.results.push(r);
  console.log(`${s.key}: ${r.verdict || r.error}`);
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
  await page.close().catch(() => {});
}
await browser.close().catch(() => {});
child?.kill('SIGTERM');
console.log(`\n${report.results.length} studios -> ${path.join(OUT, 'report.json')}`);
