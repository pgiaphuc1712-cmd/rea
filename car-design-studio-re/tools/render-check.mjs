#!/usr/bin/env node
/*
 * render-check.mjs — drive a real browser over the studio HTML files and record
 * what actually happens, so the claims in this report are reproducible.
 *
 * Two transports:
 *   launch  Playwright launches a Chromium you already have (default).
 *   cdp     Playwright connects over Chrome DevTools Protocol to a browser that
 *           is already running (Chromium with --remote-debugging-port, or
 *           Obscura `serve --port 9222`, or any CDP-speaking engine).
 *
 * Usage:
 *   npm i playwright-core                     # no browser download
 *   node tools/render-check.mjs /tmp/cds/x --executable /path/to/chrome --out /tmp/renders
 *   node tools/render-check.mjs /tmp/cds/x --cdp ws://127.0.0.1:9222 --out /tmp/renders
 *
 * Options:
 *   --out DIR         where screenshots and results.json go (default ./renders)
 *   --only KEY[,KEY]  restrict to studios whose html basename matches KEY (substring)
 *   --shots LIST      comma list from: default,cam:<label>,spec,blueprint,offline,export
 *                     (default: default,export)
 *   --count-draws     hook WebGL draw calls and report triangles/frame
 *   --timeout MS      body.ready timeout (default 120000)
 *   --json PATH       results file (default <out>/results.json)
 *
 * Nothing here is studio-specific beyond the public UI contract that every one
 * of the 17 builds shares: `body.ready`, `.preset`, `.swatch`, `#info`,
 * `#exportRace`, `#blueprint`, `body.offline`.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const argv = process.argv.slice(2);
const arg = (name, dflt) => {
  const i = argv.indexOf('--' + name);
  return i >= 0 ? argv[i + 1] : dflt;
};
const flag = (name) => argv.includes('--' + name);

const ROOT = argv.find((a, i) => !a.startsWith('--') && (i === 0 || !argv[i - 1].startsWith('--')));
if (!ROOT) {
  console.error('usage: render-check.mjs <archive-root> [--executable PATH | --cdp URL] [--out DIR]');
  process.exit(2);
}
const OUT = arg('out', path.join(process.cwd(), 'renders'));
const JSON_OUT = arg('json', path.join(OUT, 'results.json'));
const TIMEOUT = Number(arg('timeout', 120000));
const SHOTS = arg('shots', 'default,export').split(',').map((s) => s.trim()).filter(Boolean);
const ONLY = arg('only', '').split(',').map((s) => s.trim()).filter(Boolean);
fs.mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------- playwright
// Resolved with require() so PLAYWRIGHT_CORE=/path/to/playwright-core works, which
// matters when the tool is run out of a checkout that has no node_modules.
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

// Software rasterisation flags: SwiftShader gives WebGL 2 without a GPU.
const SWIFTSHADER = [
  '--no-sandbox',
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--disable-gpu-sandbox',
  '--ignore-gpu-blocklist',
  '--disable-dev-shm-usage',
  '--hide-scrollbars',
  '--mute-audio',
];

async function connect() {
  const cdp = arg('cdp');
  if (cdp) {
    const browser = await pw.chromium.connectOverCDP(cdp);
    return { browser, engine: 'cdp:' + cdp, softwareGL: null };
  }
  const executablePath = arg('executable', process.env.RENDER_CHROMIUM || undefined);
  const browser = await pw.chromium.launch({ executablePath, args: SWIFTSHADER });
  return { browser, engine: 'launch:' + (executablePath || 'playwright-default'), softwareGL: true };
}

const sha256 = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

function findStudios(root) {
  const out = [];
  const walk = (dir, depth) => {
    if (depth > 2) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (!e.name.startsWith('__src')) walk(p, depth + 1);
      } else if (/-Studio\.html$/.test(e.name)) {
        out.push({ key: e.name.replace(/-Studio\.html$/, ''), dir, html: p });
      }
    }
  };
  walk(root, 0);
  out.sort((a, b) => a.key.localeCompare(b.key));
  return ONLY.length ? out.filter((s) => ONLY.some((k) => s.key.includes(k))) : out;
}

// Count triangles actually submitted to the GPU: proves the whole mesh is drawn
// and is not silently scaled down or skipped.
const DRAW_HOOK = () => {
  window.__gl = { calls: 0, tris: 0, frames: 0 };
  const hook = (proto, name, div) => {
    if (!proto || !proto[name]) return;
    const orig = proto[name];
    proto[name] = function (mode, ...rest) {
      try {
        const count = name === 'drawElements' ? rest[0] : rest[2];
        const prim = name === 'drawElements' ? rest[1] : rest[0];
        // 4 = TRIANGLES, 5 = TRIANGLE_STRIP, 6 = TRIANGLE_FAN
        if (prim === 4) window.__gl.tris += count / 3;
        else if (prim === 5 || prim === 6) window.__gl.tris += Math.max(0, count - 2);
      } catch {}
      window.__gl.calls++;
      return orig.apply(this, arguments);
    };
  };
  for (const g of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
    if (!g) continue;
    hook(g.prototype, 'drawElements', 3);
    hook(g.prototype, 'drawArrays', 3);
  }
  const tick = () => {
    window.__gl.frames++;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

const main = async () => {
  const { browser, engine, softwareGL } = await connect();
  const results = [];
  for (const s of findStudios(ROOT)) {
    const r = { key: s.key, html: s.html, engine };
    const context = (browser.contexts()[0] || (await browser.newContext()));
    const page = await context.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300));
    });
    if (flag('count-draws')) await page.addInitScript(DRAW_HOOK);
    await page.setViewportSize({ width: 1120, height: 700 }).catch(() => {});

    const t0 = Date.now();
    try {
      await page.goto('file://' + path.resolve(s.html), { timeout: TIMEOUT });
      // Capability probe first: a WebGL-2-less engine fails here, not in the UI.
      r.gl = await page.evaluate(() => {
        const c = document.createElement('canvas');
        const out = {};
        for (const t of ['webgl2', 'webgl', 'experimental-webgl']) {
          const c2 = document.createElement('canvas');
          try {
            const gl = c2.getContext(t);
            out[t] = gl ? gl.getParameter(gl.VERSION) : null;
          } catch (e) {
            out[t] = 'throw: ' + e.message;
          }
        }
        return out;
      });
      let ready = true;
      try {
        await page.waitForSelector('body.ready', { timeout: TIMEOUT });
      } catch {
        ready = false;
      }
      r.ready = ready;
      r.readyMs = Date.now() - t0;
      r.bodyClass = await page.evaluate(() => document.body.className);
      r.message = await page.evaluate(() => document.querySelector('#message')?.textContent || null);
      r.dom = await page.evaluate(() => ({
        title: document.title,
        presets: [...document.querySelectorAll('.preset')].map((e) => e.textContent.trim()),
        swatches: document.querySelectorAll('.swatch').length,
        canvas: (() => {
          const c = document.querySelector('canvas');
          return c ? c.width + 'x' + c.height : null;
        })(),
      }));
      if (ready) {
        r.frame = await page.evaluate(async () => {
          const ts = [];
          let last = performance.now();
          for (let i = 0; i < 31; i++) {
            await new Promise((x) => requestAnimationFrame(x));
            const n = performance.now();
            ts.push(n - last);
            last = n;
          }
          ts.sort((a, b) => a - b);
          return { medianMs: +ts[15].toFixed(1), p90Ms: +ts[27].toFixed(1) };
        });
        if (flag('count-draws')) {
          r.draws = await page.evaluate(() => {
            const g = window.__gl;
            return g ? { frames: g.frames, calls: g.calls, trisPerFrame: Math.round(g.tris / Math.max(1, g.frames)) } : null;
          });
        }
      }
      await page.waitForTimeout(400);

      for (const shot of SHOTS) {
        const [kind, label] = shot.split(':');
        if (kind === 'offline') continue; // produced by a separate WebGL-less run
        const file = path.join(OUT, `${s.key}-${kind}${label ? '-' + label.replace(/\W+/g, '') : ''}.jpg`);
        try {
          if (kind === 'cam') {
            const ok = await page.evaluate((l) => {
              const el = [...document.querySelectorAll('.preset')].find((e) => e.textContent.trim() === l);
              if (!el) return false;
              el.click();
              return true;
            }, label);
            if (!ok) continue;
            await page.waitForTimeout(900);
          } else if (kind === 'spec') {
            await page.click('#info', { timeout: 10000 });
            await page.waitForTimeout(500);
          } else if (kind === 'blueprint') {
            await page.click('#blueprint', { timeout: 10000 });
            await page.waitForTimeout(500);
          } else if (kind === 'export') {
            await page.click('#info', { timeout: 10000 });
            await page.waitForTimeout(300);
            const dlp = page.waitForEvent('download', { timeout: 60000 });
            await page.click('#exportRace', { timeout: 10000 });
            const dl = await dlp;
            const tmp = path.join(OUT, s.key + '-export.glb');
            await dl.saveAs(tmp);
            r.export = { name: dl.suggestedFilename(), bytes: fs.statSync(tmp).size, sha256: sha256(tmp) };
            fs.unlinkSync(tmp);
            await page.keyboard.press('Escape').catch(() => {});
            continue;
          }
          await page.screenshot({ path: file, quality: 88 });
          r.shots = [...(r.shots || []), file];
          if (kind !== 'default') {
            await page.keyboard.press('Escape').catch(() => {});
            await page.waitForTimeout(300);
          }
        } catch (e) {
          r.shotsErrors = [...(r.shotsErrors || []), `${shot}: ${e.message.slice(0, 160)}`];
        }
      }

      // Byte-for-byte comparison of the studio's own export against the shipped GLB.
      if (r.export) {
        const glb = fs.readdirSync(s.dir).find((f) => f.endsWith('.glb') && !f.includes('export'));
        if (glb) {
          const shipped = path.join(s.dir, glb);
          r.shippedGlb = { name: glb, bytes: fs.statSync(shipped).size, sha256: sha256(shipped) };
          r.glbIdentical = r.export.bytes === r.shippedGlb.bytes && r.export.sha256 === r.shippedGlb.sha256;
        }
      }
    } catch (e) {
      r.error = e.message.slice(0, 400);
    }
    r.errors = errs.slice(0, 8);
    results.push(r);
    console.log(
      JSON.stringify({
        key: s.key, ready: r.ready, ms: r.readyMs, ident: r.glbIdentical ?? null,
        fps: r.frame ? +(1000 / r.frame.medianMs).toFixed(1) : null, errs: r.errors.length,
      })
    );
    fs.writeFileSync(JSON_OUT, JSON.stringify({ engine, softwareGL, results }, null, 1));
    await page.close().catch(() => {});
  }
  await browser.close().catch(() => {});
  console.log(`\n${results.length} studios -> ${JSON_OUT}`);
};

await main();
