import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const gameRoot = path.resolve(here, '..');
const repoRoot = path.resolve(gameRoot, '..');
const artifacts = path.join(gameRoot, 'test-artifacts');
fs.mkdirSync(artifacts, { recursive: true });

function resolveModule(name) {
  const bases = [process.cwd(), repoRoot, path.join(repoRoot, '.cache', 'harness'), gameRoot];
  for (const base of bases) {
    try {
      return require.resolve(name, { paths: [base] });
    } catch {
      continue;
    }
  }
  throw new Error(`Unable to resolve ${name}; install puppeteer-core and @sparticuz/chromium`);
}

const chromium = (await import(pathToFileURL(resolveModule('@sparticuz/chromium')).href)).default;
const puppeteer = (await import(pathToFileURL(resolveModule('puppeteer-core')).href)).default;

const port = 3200 + Math.floor(Math.random() * 400);
const url = `http://127.0.0.1:${port}/?debug=1&quality=low`;
const results = [];
const consoleErrors = [];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function check(id, pass, detail = '') {
  results.push({ id, pass: Boolean(pass), detail: String(detail).slice(0, 300) });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${id}${detail ? ` — ${String(detail).slice(0, 160)}` : ''}`);
}

const server = spawn(process.execPath, [path.join(gameRoot, 'server.mjs'), '--port', String(port)], {
  cwd: gameRoot,
  stdio: ['ignore', 'pipe', 'pipe'],
});

async function waitForServer() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch(url.split('?')[0]);
      if (response.ok) return;
    } catch {
      await sleep(250);
    }
  }
  throw new Error('game server did not start');
}

let browser;
let page;
const state = () => page.evaluate(() => window.__LUMEN__.state());
const debug = (fn, ...args) => page.evaluate((name, params) => window.__LUMEN__.debug[name](...params), fn, args);
const shot = (name) => page.screenshot({ path: path.join(artifacts, `playtest-${name}.png`) });

async function waitForState(predicate, timeout = 30000) {
  const start = Date.now();
  let latest = null;
  while (Date.now() - start < timeout) {
    latest = await state();
    if (predicate(latest)) return latest;
    await sleep(150);
  }
  return null;
}

async function holdKeyUntil(key, predicate, timeout = 12000) {
  await page.keyboard.down(key);
  const result = await waitForState(predicate, timeout);
  await page.keyboard.up(key);
  return result;
}

async function dashWhenReady() {
  await waitForState((s) => s.dashCooldown === 0 && s.glow >= 18, 20000);
  await page.keyboard.press('ShiftLeft');
}

try {
  await waitForServer();
  browser = await puppeteer.launch({
    executablePath: await chromium.executablePath(),
    headless: chromium.headless,
    args: [
      ...chromium.args,
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
    ],
    env: { ...process.env, LD_LIBRARY_PATH: '/tmp/al2023/lib' },
  });
  page = await browser.newPage();
  await page.setViewport({ width: 800, height: 450 });
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));

  await page.goto(url, { waitUntil: 'load', timeout: 90000 });
  const booted = await page.waitForFunction(() => window.__LUMEN__ && window.__LUMEN__.state().ready, { timeout: 90000 }).then(() => true).catch(() => false);
  check('A1-boot', booted && consoleErrors.length === 0, `errors=${JSON.stringify(consoleErrors)}`);
  await sleep(2000);
  const titleVisible = await page.evaluate(() => !document.getElementById('title-screen').classList.contains('hidden'));
  const titleShotA = await page.screenshot();
  await sleep(1500);
  const titleShotB = await page.screenshot();
  check('A2-title', titleVisible && !titleShotA.equals(titleShotB), `visible=${titleVisible} animating=${!titleShotA.equals(titleShotB)}`);
  await shot('title');

  await page.click('#btn-play');
  const started = await waitForState((s) => s.phase === 'playing', 10000);
  const hudVisible = await page.evaluate(() => !document.getElementById('hud').classList.contains('hidden'));
  check('B1-start', Boolean(started) && hudVisible, `phase=${started ? started.phase : 'timeout'} hud=${hudVisible}`);

  const beforeMove = (await state()).player;
  const movedState = await holdKeyUntil('KeyW', (s) => Math.hypot(s.player.x - beforeMove.x, s.player.z - beforeMove.z) > 5, 15000);
  const moved = movedState ? Math.hypot(movedState.player.x - beforeMove.x, movedState.player.z - beforeMove.z) : 0;
  check('B2-move', moved > 4 && moved < 20, `displacement=${moved.toFixed(2)}`);

  await debug('teleport', 0, 25);
  await sleep(400);
  await holdKeyUntil('KeyS', (s) => Math.hypot(s.player.x, s.player.z) >= 25.9, 15000);
  const bounded = await state();
  const radius = Math.hypot(bounded.player.x, bounded.player.z);
  check('B3-bounds', radius <= 26.2, `radius=${radius.toFixed(2)}`);

  const groundSample = await debug('groundHeight', bounded.player.x, bounded.player.z);
  const hover = bounded.player.y - Math.max(groundSample, 0.15);
  check('B5-hover', hover > 1.0 && hover < 1.8, `hover=${hover.toFixed(2)}`);

  const yawBefore = (await state()).camera.yaw;
  await page.mouse.move(400, 225);
  await page.mouse.down();
  await page.mouse.move(520, 205, { steps: 6 });
  await page.mouse.up();
  await sleep(400);
  const afterDrag = await state();
  await page.mouse.wheel({ deltaY: 240 });
  await sleep(400);
  const afterWheel = await state();
  await holdKeyUntil('KeyQ', (s) => Math.abs(s.camera.yaw - afterWheel.camera.yaw) > 0.08, 8000);
  const afterQ = await state();
  check('B4-camera', Math.abs(afterDrag.camera.yaw - yawBefore) > 0.05
    && afterWheel.camera.distance !== afterDrag.camera.distance
    && afterWheel.camera.distance >= 6 && afterWheel.camera.distance <= 20
    && Math.abs(afterQ.camera.yaw - afterWheel.camera.yaw) > 0.05,
  `yaw ${yawBefore} -> ${afterDrag.camera.yaw} -> ${afterQ.camera.yaw}, zoom=${afterWheel.camera.distance}`);

  await debug('setGlow', 100);
  await waitForState((s) => s.dashCooldown === 0, 15000);
  const glowBeforeDash = (await state()).glow;
  await page.keyboard.press('ShiftLeft');
  const dashed = await waitForState((s) => s.glow <= glowBeforeDash - 15, 8000);
  const cooldownAfterDash = dashed ? dashed.dashCooldown : -1;
  await page.keyboard.press('ShiftLeft');
  await sleep(250);
  const afterSecondDash = await state();
  check('C1-dash', Boolean(dashed) && cooldownAfterDash > 0 && afterSecondDash.dashCooldown <= cooldownAfterDash + 0.02,
    `glow ${glowBeforeDash} -> ${dashed ? dashed.glow : 'n/a'}, cooldown ${cooldownAfterDash} -> ${afterSecondDash.dashCooldown}`);

  await debug('clearHollows');
  await debug('setGlow', 100);
  await waitForState((s) => s.dashCooldown === 0, 20000);
  const playerNow = (await state()).player;
  await debug('spawnHollow', playerNow.x, playerNow.z - 2);
  const banishedBefore = (await state()).shadowsBanished;
  await page.keyboard.press('ShiftLeft');
  const burst = await waitForState((s) => s.shadowsBanished > banishedBefore, 10000);
  check('C2-dash-burst', Boolean(burst) && burst.enemies === 0, `banished ${banishedBefore} -> ${burst ? burst.shadowsBanished : 'n/a'} enemies=${burst ? burst.enemies : 'n/a'}`);

  await debug('clearHollows');
  await debug('setGlow', 50);
  const regenerated = await waitForState((s) => s.glow > 52, 20000);
  await debug('setGlow', 10);
  await waitForState((s) => s.dashCooldown === 0, 15000);
  const lowGlowBefore = (await state()).glow;
  await page.keyboard.press('ShiftLeft');
  await sleep(400);
  const lowGlowAfter = await state();
  check('C3-glow', Boolean(regenerated) && lowGlowAfter.glow < 18 && lowGlowAfter.dashCooldown === 0,
    `regen->${regenerated ? regenerated.glow : 'n/a'}, low glow ${lowGlowBefore} -> ${lowGlowAfter.glow}, cooldown=${lowGlowAfter.dashCooldown}`);

  await debug('clearHollows');
  await debug('setGlow', 100);
  const damagedAt = (await state()).player;
  await debug('spawnHollow', damagedAt.x, damagedAt.z);
  const damaged = await waitForState((s) => s.glow < 95, 15000);
  check('C4-damage', Boolean(damaged), `glow after contact=${damaged ? damaged.glow : 'n/a'}`);

  const fadesBefore = (await state()).fades;
  await debug('damage', 500);
  const faded = await waitForState((s) => s.fades > fadesBefore, 10000);
  const respawned = await waitForState((s) => s.glow >= 59 && s.fades > fadesBefore, 30000);
  check('C5-fade', Boolean(faded) && Boolean(respawned), `fades=${respawned ? respawned.fades : 'n/a'} glow=${respawned ? respawned.glow : 'n/a'}`);

  await debug('clearHollows');
  const motes = await debug('motePositions');
  const braziers = await debug('brazierPositions');
  for (let index = 0; index < 3; index += 1) {
    await debug('clearHollows');
    await debug('setGlow', 100);
    await debug('teleport', motes[index].x, motes[index].z);
    const picked = await waitForState((s) => s.carrying, 10000);
    if (index === 0) {
      check('D1-mote-pickup', Boolean(picked) && picked.motesLeft === 2, `carrying=${picked ? picked.carrying : 'n/a'} motesLeft=${picked ? picked.motesLeft : 'n/a'}`);
      await debug('teleport', motes[1].x, motes[1].z);
      await sleep(800);
      const whileCarrying = await state();
      check('D2-carry-limit', whileCarrying.carrying && whileCarrying.motesLeft === 2, `motesLeft=${whileCarrying.motesLeft}`);
      await debug('teleport', motes[index].x, motes[index].z);
      await waitForState((s) => s.carrying, 8000);
    }
    await debug('setGlow', 100);
    await debug('teleport', braziers[index].x, braziers[index].z);
    const lit = await waitForState((s) => s.braziersLit === index + 1, 12000);
    check(`D3-brazier-${index + 1}`, Boolean(lit) && !lit.carrying, `braziersLit=${lit ? lit.braziersLit : 'n/a'}`);
    if (index < 2) {
      const escalated = await waitForState((s) => s.enemies >= 1, 8000);
      check(`D4-escalation-${index + 1}`, Boolean(escalated), `enemies=${escalated ? escalated.enemies : 'n/a'}`);
      await shot(`brazier-${index + 1}`);
    }
  }
  const surged = await waitForState((s) => s.phase === 'surge' && s.enemies > 0, 15000);
  check('D5-surge', Boolean(surged), `phase=${surged ? surged.phase : 'n/a'} enemies=${surged ? surged.enemies : 'n/a'}`);
  const dawnPanelVisible = await page.evaluate(() => !document.getElementById('dawn-panel').classList.contains('hidden'));
  check('D5-dawn-hud', dawnPanelVisible, `visible=${dawnPanelVisible}`);
  await shot('surge');

  await debug('teleport', 0, 0);
  const dawnRising = await waitForState((s) => s.dawn > 5, 30000);
  await debug('teleport', 0, 22);
  const dawnFalling = dawnRising ? await waitForState((s) => s.dawn < dawnRising.dawn - 1, 15000) : null;
  check('E1-dawn', Boolean(dawnRising) && Boolean(dawnFalling), `rose to ${dawnRising ? dawnRising.dawn : 'n/a'}, fell to ${dawnFalling ? dawnFalling.dawn : 'n/a'}`);

  await debug('teleport', 0, 0);
  await debug('setDawn', 96);
  const won = await waitForState((s) => s.phase === 'won', 90000);
  const winVisible = await page.evaluate(() => !document.getElementById('win-screen').classList.contains('hidden'));
  const winStats = await page.evaluate(() => ({
    time: document.getElementById('stat-time').textContent,
    banished: document.getElementById('stat-banished').textContent,
    fades: document.getElementById('stat-fades').textContent,
  }));
  check('E2-win', Boolean(won) && winVisible && winStats.time.length > 0, `phase=${won ? won.phase : 'timeout'} stats=${JSON.stringify(winStats)}`);
  await shot('win');

  await page.click('#btn-again');
  const restarted = await waitForState((s) => s.phase === 'playing' && s.braziersLit === 0 && s.motesLeft === 3, 10000);
  check('E3-restart', Boolean(restarted) && restarted.glow === 100 && restarted.dawn === 0,
    `phase=${restarted ? restarted.phase : 'n/a'} braziers=${restarted ? restarted.braziersLit : 'n/a'} motes=${restarted ? restarted.motesLeft : 'n/a'} glow=${restarted ? restarted.glow : 'n/a'}`);

  await page.keyboard.press('Escape');
  const pausedState = await waitForState((s) => s.paused, 8000);
  const pauseVisible = await page.evaluate(() => !document.getElementById('pause-screen').classList.contains('hidden'));
  const elapsedAtPause = pausedState ? pausedState.elapsed : -1;
  await sleep(1500);
  const stillPaused = await state();
  check('F1-pause', Boolean(pausedState) && pauseVisible && stillPaused.elapsed === elapsedAtPause,
    `paused=${pausedState ? pausedState.paused : 'n/a'} elapsed ${elapsedAtPause} -> ${stillPaused.elapsed}`);
  await shot('pause');

  await page.click('#btn-settings-pause');
  await sleep(400);
  await page.evaluate(() => {
    const input = document.getElementById('set-master');
    input.value = '0.3';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await sleep(300);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('lumen.settings.v1') || '{}'));
  await page.click('#btn-settings-back');
  await sleep(300);
  await page.keyboard.press('KeyM');
  await sleep(300);
  const mutedState = await state();
  await page.keyboard.press('KeyM');
  await sleep(300);
  const unmutedState = await state();
  check('F2-settings', Math.abs((stored.master ?? -1) - 0.3) < 0.001 && mutedState.muted && !unmutedState.muted,
    `stored=${JSON.stringify(stored)} muted=${mutedState.muted}`);
  check('F3-audio', unmutedState.audio === 'running', `audio=${unmutedState.audio}`);

  await page.click('#btn-resume');
  const resumed = await waitForState((s) => !s.paused, 8000);
  await page.keyboard.press('Escape');
  await waitForState((s) => s.paused, 8000);
  await page.click('#btn-title-pause');
  const titleState = await waitForState((s) => s.phase === 'title', 10000);
  const titleVisibleAgain = await page.evaluate(() => !document.getElementById('title-screen').classList.contains('hidden'));
  check('E4-title-return', Boolean(resumed) && Boolean(titleState) && titleVisibleAgain, `phase=${titleState ? titleState.phase : 'n/a'}`);

  const finalState = await state();
  check('G3-no-errors', consoleErrors.length === 0, JSON.stringify(consoleErrors).slice(0, 200));
  console.log(`INFO fps=${finalState.fps} quality=${finalState.quality} viewport=800x450 (SwiftShader software rendering)`);
} catch (error) {
  check('harness-error', false, error.message);
  console.log(error.stack);
} finally {
  const failed = results.filter((result) => !result.pass);
  const report = {
    url,
    results,
    consoleErrors,
    passed: results.length - failed.length,
    failed: failed.length,
  };
  fs.writeFileSync(path.join(artifacts, 'playtest-report.json'), JSON.stringify(report, null, 2));
  console.log(`\n${report.passed} passed, ${report.failed} failed`);
  if (browser) await browser.close();
  server.kill();
  process.exit(failed.length === 0 && consoleErrors.length === 0 ? 0 : 1);
}
