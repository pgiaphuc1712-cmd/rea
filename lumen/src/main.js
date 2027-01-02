import * as THREE from 'three';
import { createWorld, groundHeight, WATER_LEVEL } from './world.js';
import { Player } from './player.js';
import { HollowManager } from './enemies.js';
import { Effects } from './effects.js';
import { AudioEngine } from './audio.js';
import { UI } from './ui.js';
import { createPostFX } from './postfx.js';
import { clamp, damp, Emitter } from './util.js';

const params = new URLSearchParams(window.location.search);
const DEBUG = params.get('debug') === '1';

const tmpTarget = new THREE.Vector3();
const tmpDesired = new THREE.Vector3();
const tmpOffset = new THREE.Vector3();

function detectQuality() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return 'medium';
  } catch {
    return 'medium';
  }
  return 'high';
}

class Game {
  constructor() {
    this.canvas = document.getElementById('scene');
    this.state = {
      phase: 'title',
      paused: false,
      braziersLit: 0,
      dawn: 0,
      fades: 0,
      shadowsBanished: 0,
      runTime: 0,
      elapsed: 0,
      winTimer: 0,
    };
    this.keys = new Set();
    this.cameraRig = { yaw: 0, pitch: 0.38, distance: 12.5, titleYaw: 0.6, winYaw: 0.6 };
    this.shake = 0;
    this.damageFlash = 0;
    this.introBlend = 0;
    this.fps = 0;
    this.fpsFrames = 0;
    this.fpsTime = 0;
    this.dragging = false;
    this.ready = false;

    this.ui = new UI({
      onPlay: () => this.startRun(),
      onResume: () => this.togglePause(),
      onRestart: () => this.restartRun(),
      onTitle: () => this.returnToTitle(),
      onSettings: (settings) => this.applySettings(settings),
    });

    this.forcedQuality = params.get('quality');
    const requested = this.forcedQuality || this.ui.settings.quality;
    this.quality = requested === 'auto' ? detectQuality() : requested;
    this.init();
  }

  init() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: this.quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.applyPixelRatio();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    this.renderer.shadowMap.enabled = this.quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 700);
    this.camera.position.set(0, 10, 27);
    this.camera.lookAt(0, 3.2, 0);

    this.world = createWorld(this.scene, this.quality);
    this.buildEnvironment();
    this.player = new Player(this.scene, this.world, this.quality);
    this.hollows = new HollowManager(this.scene, this.world, this.quality);
    this.hollows.events = new Emitter();
    this.effects = new Effects(this.scene, this.quality);
    this.audio = new AudioEngine();
    this.audio.setVolumes(this.ui.settings);
    this.audio.setMuted(false);
    this.postfx = createPostFX(this.renderer, this.scene, this.camera, this.quality);

    this.bindGameEvents();
    this.bindInput();
    this.ui.showTitle();
    this.ui.setBraziers(0);
    this.ui.setGlow(100);

    this.clock = new THREE.Clock();
    this.ready = true;
    this.exposeApi();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  buildEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    envScene.add(this.world.sky.clone());
    const groundDisk = new THREE.Mesh(
      new THREE.CircleGeometry(400, 32),
      new THREE.MeshBasicMaterial({ color: 0x0a1418, side: THREE.DoubleSide }),
    );
    groundDisk.rotation.x = -Math.PI / 2;
    groundDisk.position.y = -1;
    envScene.add(groundDisk);
    const target = pmrem.fromScene(envScene, 0.02, 0.1, 1000);
    for (const material of this.world.metalMaterials) {
      material.envMap = target.texture;
      material.envMapIntensity = 1.6;
      material.needsUpdate = true;
    }
    pmrem.dispose();
  }

  applyPixelRatio() {
    const cap = this.quality === 'high' ? 1.5 : this.quality === 'medium' ? 1 : 0.7;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
  }

  bindGameEvents() {
    this.player.events.on('dash', ({ position }) => {
      this.audio.dash();
      this.effects.ring(position, 0xffe0a8, 5.5, 0.5);
      this.effects.burst(position, 0xffe6b0, 20, 5, 0.5);
      this.shake = Math.min(1, this.shake + 0.18);
      const killed = this.hollows.burst(position, 5);
      if (killed > 0) this.shake = Math.min(1, this.shake + 0.35);
    });
    this.player.events.on('pickup', ({ mote }) => {
      this.audio.pickup();
      this.effects.burst(mote.group.position, 0xffe6a8, 34, 5, 0.9);
      this.ui.toast('Mote claimed — carry it to a cold brazier', 2600);
    });
    this.player.events.on('fade', () => {
      this.state.fades += 1;
      this.audio.fade();
      this.ui.fadeTo(1, 650);
      this.ui.toast('The light fades…', 1500);
    });
    this.player.events.on('respawn', ({ position }) => {
      this.audio.respawn();
      this.ui.fadeTo(0, 950);
      this.effects.burst(position, 0xffe6b0, 40, 6, 1);
    });
    this.hollows.events.on('banish', ({ position }) => {
      this.state.shadowsBanished += 1;
      this.audio.banish();
      this.effects.burst(position, 0x9a6cff, 26, 6, 0.8);
    });
    this.hollows.events.on('hit', () => {
      this.audio.hit();
      this.damageFlash = 0.85;
      this.shake = Math.min(1, this.shake + 0.4);
    });
  }

  bindInput() {
    window.addEventListener('keydown', (event) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
      this.keys.add(event.code);
      if (event.repeat) return;
      if (event.code === 'Enter') {
        if (this.state.phase === 'title') this.startRun();
        else if (this.state.paused) this.togglePause();
      }
      if (event.code === 'Escape') this.togglePause();
      if (event.code === 'KeyM') {
        this.audio.init();
        this.audio.setMuted(!this.audio.muted);
        this.ui.toast(this.audio.muted ? 'Sound muted' : 'Sound on', 1200);
      }
      if (event.code === 'KeyR' && (this.state.paused || this.state.phase === 'won')) this.restartRun();
      if ((event.code === 'Space' || event.code === 'ShiftLeft' || event.code === 'ShiftRight') && this.isPlaying()) {
        const move = this.readMoveVector();
        this.player.tryDash(move);
      }
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.keys.clear());

    this.canvas.addEventListener('pointerdown', (event) => {
      this.dragging = true;
      this.lastPointer = { x: event.clientX, y: event.clientY };
      this.canvas.setPointerCapture(event.pointerId);
      this.audio.init();
    });
    this.canvas.addEventListener('pointermove', (event) => {
      if (!this.dragging || !this.lastPointer) return;
      const dx = event.clientX - this.lastPointer.x;
      const dy = event.clientY - this.lastPointer.y;
      this.lastPointer = { x: event.clientX, y: event.clientY };
      const sensitivity = this.ui.settings.sensitivity;
      this.cameraRig.yaw -= dx * 0.005 * sensitivity;
      this.cameraRig.pitch = clamp(this.cameraRig.pitch + dy * 0.004 * sensitivity, -0.12, 1.15);
    });
    const endDrag = () => {
      this.dragging = false;
      this.lastPointer = null;
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
    this.canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.cameraRig.distance = clamp(this.cameraRig.distance + event.deltaY * 0.01, 6, 20);
    }, { passive: false });

    window.addEventListener('resize', () => this.onResize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.isPlaying() && !this.state.paused) this.togglePause();
    });
  }

  isPlaying() {
    return (this.state.phase === 'playing' || this.state.phase === 'surge') && !this.state.paused;
  }

  readMoveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    return new THREE.Vector3(x, 0, y);
  }

  readMove() {
    const vector = this.readMoveVector();
    if (vector.lengthSq() > 1) vector.normalize();
    return { x: vector.x, y: vector.z };
  }

  startRun() {
    this.audio.init();
    this.audio.setIntensity('calm');
    this.resetRun();
    this.state.phase = 'playing';
    this.introBlend = 1;
    this.hollows.spawnRing(2, 20);
    this.ui.hideOverlays();
    this.ui.setObjective('Rekindle the three braziers');
    this.ui.toast('The shrine has gone dark', 3200);
  }

  resetRun() {
    Object.assign(this.state, {
      paused: false,
      braziersLit: 0,
      dawn: 0,
      fades: 0,
      shadowsBanished: 0,
      runTime: 0,
      winTimer: 0,
    });
    for (const brazier of this.world.braziers) brazier.setLit(false);
    for (const mote of this.world.motes) {
      mote.active = true;
      mote.group.visible = true;
    }
    this.hollows.clear();
    this.effects.reset();
    this.player.reset();
    this.world.setMood(0);
    this.world.lightColumn.visible = false;
    this.world.lightColumn.material.uniforms.uOpacity.value = 0;
    this.world.shockwave.material.opacity = 0;
    this.world.bell.toll = 0;
    this.world.bell.group.rotation.z = 0;
    this.world.bell.material.emissiveIntensity = 0;
    this.world.bell.runes.material.emissiveIntensity = 0;
    this.cameraRig.yaw = 0;
    this.cameraRig.pitch = 0.38;
    this.cameraRig.distance = 12.5;
    this.damageFlash = 0;
    this.ui.setBraziers(0);
    this.ui.setGlow(100);
    this.ui.setDawn(0, false);
    this.ui.setCarrying(false);
    this.ui.setPrompt(null);
    this.ui.toast(null);
    this.ui.fadeTo(0, 200);
    if (this.postfx.setBloom) this.postfx.setBloom(0.38);
  }

  restartRun() {
    this.audio.init();
    this.audio.setIntensity('calm');
    this.resetRun();
    this.state.phase = 'playing';
    this.hollows.spawnRing(2, 20);
    this.ui.hideOverlays();
    this.ui.setObjective('Rekindle the three braziers');
    this.ui.toast('A new run begins', 2200);
  }

  returnToTitle() {
    this.resetRun();
    this.state.phase = 'title';
    this.audio.setIntensity('calm');
    this.ui.showTitle();
  }

  togglePause() {
    if (this.state.phase !== 'playing' && this.state.phase !== 'surge') return;
    this.state.paused = !this.state.paused;
    this.keys.clear();
    if (this.state.paused) this.ui.showPause();
    else this.ui.hideOverlays();
  }

  applySettings(settings) {
    this.audio.setVolumes(settings);
    const requested = this.forcedQuality || (settings.quality === 'auto' ? detectQuality() : settings.quality);
    if (requested !== this.quality) this.applyQuality(requested);
  }

  applyQuality(quality) {
    this.quality = quality;
    this.applyPixelRatio();
    this.renderer.shadowMap.enabled = quality !== 'low';
    this.world.moon.castShadow = quality !== 'low';
    this.scene.traverse((obj) => {
      if (obj.material) {
        const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const material of materials) material.needsUpdate = true;
      }
    });
    this.postfx.dispose();
    this.postfx = createPostFX(this.renderer, this.scene, this.camera, quality);
    this.onResize();
  }

  onResize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.postfx.setSize(width, height);
  }

  lightBrazier(brazier) {
    if (!brazier || brazier.lit) return;
    brazier.setLit(true);
    this.state.braziersLit += 1;
    this.player.dropCarried();
    this.ui.setBraziers(this.state.braziersLit);
    this.ui.setCarrying(false);
    this.audio.ignite();
    this.effects.burst(brazier.position, 0xffb060, 70, 10, 1.2);
    this.effects.ring(brazier.basePosition, 0xffa050, 14, 1.1);
    this.hollows.pushAway(brazier.basePosition, 18, 20);
    const checkpoint = brazier.basePosition.clone().multiplyScalar(0.8);
    checkpoint.y = Math.max(groundHeight(checkpoint.x, checkpoint.z), WATER_LEVEL) + 1.3;
    this.player.setCheckpoint(checkpoint);
    this.ui.toast(`Brazier ${this.state.braziersLit} of 3 rekindled`, 2600);
    if (this.state.braziersLit >= 3) this.startSurge();
    else this.spawnEscalation();
  }

  spawnEscalation() {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const angle = Math.random() * Math.PI * 2;
      const x = Math.cos(angle) * 22;
      const z = Math.sin(angle) * 22;
      if (Math.hypot(x - this.player.position.x, z - this.player.position.z) < 11) continue;
      this.hollows.spawn(new THREE.Vector3(x, 0, z));
      return;
    }
  }

  startSurge() {
    this.state.phase = 'surge';
    this.audio.setIntensity('surge');
    this.hollows.spawnRing(6, 24);
    this.world.bell.toll = 0.55;
    this.ui.setDawn(this.state.dawn, true);
    this.ui.setObjective('Hold the altar light until dawn');
    this.ui.toast('The bell stirs — hold the altar light', 3600);
  }

  updateDawn(dt) {
    const distance = Math.hypot(this.player.position.x, this.player.position.z);
    if (distance < 7) this.state.dawn = Math.min(100, this.state.dawn + dt * (100 / 14));
    else this.state.dawn = Math.max(0, this.state.dawn - dt * 6);
    if (this.state.dawn >= 100) this.startWin();
  }

  startWin() {
    if (this.state.phase === 'winning' || this.state.phase === 'won') return;
    this.state.phase = 'winning';
    this.state.winTimer = 0;
    this.audio.win();
    this.world.triggerFinale();
    this.player.invulnerability = 999;
    for (const hollow of this.hollows.hollows) {
      if (!hollow.active) continue;
      this.effects.burst(hollow.group.position, 0x9a6cff, 30, 7, 1.1);
    }
    this.hollows.clear();
    this.ui.setPrompt(null);
    this.ui.toast('Dawn breaks', 4200);
    if (this.postfx.setBloom) this.postfx.setBloom(0.7);
  }

  updateWinSequence(dt) {
    this.state.winTimer += dt;
    this.world.setMood(Math.min(1, this.state.winTimer / 5));
    if (this.state.winTimer > 6.5 && this.state.phase === 'winning') {
      this.state.phase = 'won';
      this.ui.showWin({
        time: this.ui.formatTime(this.state.runTime),
        banished: this.state.shadowsBanished,
        fades: this.state.fades,
      });
      if (this.postfx.setBloom) this.postfx.setBloom(0.38);
    }
  }

  updateObjectives() {
    for (const mote of this.world.motes) {
      if (!mote.active) continue;
      if (this.player.position.distanceTo(mote.group.position) < 1.8) this.player.pickUp(mote);
    }
    if (this.player.carrying) {
      for (const brazier of this.world.braziers) {
        if (brazier.lit) continue;
        if (this.player.position.distanceTo(brazier.position) < 2.9) {
          this.lightBrazier(brazier);
          break;
        }
      }
    }
    this.updatePrompt();
  }

  updatePrompt() {
    let prompt = null;
    if (this.state.phase === 'surge') {
      const distance = Math.hypot(this.player.position.x, this.player.position.z);
      prompt = distance < 7 ? 'Hold the light — dash to repel the shadows' : 'Return to the altar ring';
    } else if (this.player.carrying) {
      prompt = 'Carry the mote into a cold brazier';
    } else {
      let nearestMote = null;
      let moteDistance = Infinity;
      for (const mote of this.world.motes) {
        if (!mote.active) continue;
        const distance = mote.group.position.distanceTo(this.player.position);
        if (distance < moteDistance) {
          moteDistance = distance;
          nearestMote = mote;
        }
      }
      if (nearestMote && moteDistance < 6) prompt = 'Claim the mote';
      else {
        let nearestBrazier = null;
        let brazierDistance = Infinity;
        for (const brazier of this.world.braziers) {
          if (brazier.lit) continue;
          const distance = brazier.basePosition.distanceTo(this.player.position);
          if (distance < brazierDistance) {
            brazierDistance = distance;
            nearestBrazier = brazier;
          }
        }
        if (nearestBrazier && brazierDistance < 6) prompt = 'A cold brazier — find its mote';
      }
    }
    this.ui.setPrompt(prompt);
  }

  updateCamera(dt) {
    const rig = this.cameraRig;
    if (this.state.phase === 'title') {
      rig.titleYaw += dt * 0.07;
      tmpDesired.set(Math.sin(rig.titleYaw) * 27, 10 + Math.sin(this.state.elapsed * 0.25) * 1.2, Math.cos(rig.titleYaw) * 27);
      this.camera.position.lerp(tmpDesired, 1 - Math.exp(-2 * dt));
      this.camera.lookAt(0, 3.2, 0);
      this.camera.fov = damp(this.camera.fov, 55, 4, dt);
      this.camera.updateProjectionMatrix();
      return;
    }
    if (this.state.phase === 'winning' || this.state.phase === 'won') {
      rig.winYaw += dt * 0.22;
      tmpDesired.set(Math.sin(rig.winYaw) * 20, 9 + Math.sin(this.state.winTimer * 0.4) * 1.5, Math.cos(rig.winYaw) * 20);
      this.camera.position.lerp(tmpDesired, 1 - Math.exp(-1.6 * dt));
      this.camera.lookAt(0, 5.5, 0);
      return;
    }
    if (this.keys.has('KeyQ')) rig.yaw += dt * 1.9;
    if (this.keys.has('KeyE')) rig.yaw -= dt * 1.9;
    tmpTarget.copy(this.player.position);
    tmpTarget.y += 1.1;
    tmpOffset.set(
      Math.sin(rig.yaw) * Math.cos(rig.pitch),
      Math.sin(rig.pitch),
      Math.cos(rig.yaw) * Math.cos(rig.pitch),
    ).multiplyScalar(rig.distance);
    tmpDesired.copy(tmpTarget).add(tmpOffset);
    const offsetLength = tmpOffset.length();
    if (offsetLength > 0.001) {
      const dirX = tmpOffset.x / offsetLength;
      const dirZ = tmpOffset.z / offsetLength;
      let allowed = offsetLength;
      for (const collider of this.world.colliders) {
        const relX = collider.x - tmpTarget.x;
        const relZ = collider.z - tmpTarget.z;
        const along = relX * dirX + relZ * dirZ;
        if (along <= 0.5 || along >= allowed) continue;
        const perpendicular = Math.hypot(relX - dirX * along, relZ - dirZ * along);
        const clearance = collider.r + 0.7;
        if (perpendicular >= clearance) continue;
        const back = Math.sqrt(Math.max(0, clearance * clearance - perpendicular * perpendicular));
        const candidate = along - back;
        if (candidate >= 5.5) allowed = Math.min(allowed, candidate);
      }
      if (allowed < offsetLength) tmpDesired.copy(tmpTarget).addScaledVector(tmpOffset, allowed / offsetLength);
    }
    const cameraFloor = Math.max(groundHeight(tmpDesired.x, tmpDesired.z), WATER_LEVEL) + 1.1;
    if (tmpDesired.y < cameraFloor) tmpDesired.y = cameraFloor;
    const lambda = this.introBlend > 0 ? 2.2 : 7;
    this.introBlend = Math.max(0, this.introBlend - dt);
    this.camera.position.x = damp(this.camera.position.x, tmpDesired.x, lambda, dt);
    this.camera.position.y = damp(this.camera.position.y, tmpDesired.y, lambda, dt);
    this.camera.position.z = damp(this.camera.position.z, tmpDesired.z, lambda, dt);
    this.shake = Math.max(0, this.shake - dt * 2.2);
    if (this.shake > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake * 0.55;
      this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.55;
    }
    this.camera.lookAt(tmpTarget.x, tmpTarget.y + 1.2, tmpTarget.z);
    const targetFov = 55 + (this.player.isDashing ? 7 : 0);
    this.camera.fov = damp(this.camera.fov, targetFov, 8, dt);
    this.camera.updateProjectionMatrix();
  }

  updateHUD() {
    this.ui.setGlow(this.player.glow);
    this.ui.setDawn(this.state.dawn, this.state.phase === 'surge' || this.state.phase === 'winning');
    this.ui.setCarrying(Boolean(this.player.carrying));
  }

  update(dt) {
    this.state.elapsed += dt;
    this.audio.update();
    if (this.isPlaying()) {
      this.state.runTime += dt;
      const move = this.readMove();
      this.player.update(dt, move, this.cameraRig.yaw);
      this.hollows.update(dt, this.player, this.state.elapsed);
      this.updateObjectives();
      if (this.state.phase === 'surge') this.updateDawn(dt);
    } else if (this.state.phase === 'title') {
      this.player.update(dt, { x: 0, y: 0 }, this.cameraRig.yaw);
    }
    this.effects.update(dt);
    this.world.update(dt, this.state.elapsed, {
      surge: this.state.phase === 'surge' || this.state.phase === 'winning' || this.state.phase === 'won',
      finale: this.state.phase === 'winning',
    });
    if (this.state.phase === 'winning') this.updateWinSequence(dt);
    this.updateCamera(dt);
    this.updateHUD();
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);
    this.ui.setDamage(this.damageFlash);
    this.postfx.setDamage(this.damageFlash);
    this.postfx.render(dt);
  }

  loop() {
    requestAnimationFrame(this.loop);
    const now = performance.now();
    const realDt = this.lastFrameTime ? (now - this.lastFrameTime) / 1000 : 0.016;
    this.lastFrameTime = now;
    const dt = Math.min(this.clock.getDelta(), 0.1);
    this.fpsFrames += 1;
    this.fpsTime += realDt;
    if (this.fpsTime >= 0.5) {
      this.fps = this.fpsFrames / this.fpsTime;
      this.fpsFrames = 0;
      this.fpsTime = 0;
    }
    if (this.state.paused) {
      this.audio.update();
      this.postfx.render(0);
      return;
    }
    this.update(dt);
  }

  exposeApi() {
    const api = {
      state: () => ({
        ready: this.ready,
        phase: this.state.phase,
        paused: this.state.paused,
        glow: Math.round(this.player.glow * 10) / 10,
        carrying: Boolean(this.player.carrying),
        braziersLit: this.state.braziersLit,
        motesLeft: this.world.motes.filter((mote) => mote.active).length,
        enemies: this.hollows.activeCount,
        dawn: Math.round(this.state.dawn * 10) / 10,
        fades: this.state.fades,
        shadowsBanished: this.state.shadowsBanished,
        elapsed: Math.round(this.state.runTime * 100) / 100,
        player: {
          x: Math.round(this.player.position.x * 100) / 100,
          y: Math.round(this.player.position.y * 100) / 100,
          z: Math.round(this.player.position.z * 100) / 100,
        },
        camera: {
          x: Math.round(this.camera.position.x * 100) / 100,
          y: Math.round(this.camera.position.y * 100) / 100,
          z: Math.round(this.camera.position.z * 100) / 100,
          yaw: Math.round(this.cameraRig.yaw * 1000) / 1000,
          pitch: Math.round(this.cameraRig.pitch * 1000) / 1000,
          distance: Math.round(this.cameraRig.distance * 100) / 100,
        },
        dashing: this.player.isDashing,
        invulnerability: Math.round(this.player.invulnerability * 100) / 100,
        dashCooldown: Math.round(this.player.dashCooldown * 100) / 100,
        fps: Math.round(this.fps * 10) / 10,
        quality: this.quality,
        muted: this.audio.muted,
        audio: this.audio.ready ? this.audio.ctx.state : 'none',
      }),
    };
    if (DEBUG) {
      api.debug = {
        teleport: (x, z) => {
          this.player.position.set(x, Math.max(groundHeight(x, z), WATER_LEVEL) + 1.3, z);
          this.player.velocity.set(0, 0, 0);
        },
        giveMote: () => {
          const mote = this.world.motes.find((m) => m.active);
          if (mote) this.player.pickUp(mote);
        },
        lightBrazier: (index) => this.lightBrazier(this.world.braziers[index]),
        spawnHollow: (x, z) => this.hollows.spawn(new THREE.Vector3(x, 0, z)),
        setDawn: (value) => {
          this.state.dawn = value;
        },
        setGlow: (value) => {
          this.player.glow = value;
        },
        damage: (amount) => {
          this.player.glow = Math.max(0, this.player.glow - amount);
          if (this.player.glow <= 0) this.player.startFade();
        },
        win: () => {
          this.state.dawn = 100;
        },
        skipWin: () => {
          this.state.winTimer = 99;
        },
        setQuality: (quality) => this.applyQuality(quality),
        clearHollows: () => this.hollows.clear(),
        groundHeight: (x, z) => groundHeight(x, z),
        scene: this.scene,
        renderer: this.renderer,
        world: this.world,
        motePositions: () => this.world.motes.map((mote) => ({ x: mote.group.position.x, z: mote.group.position.z, active: mote.active })),
        brazierPositions: () => this.world.braziers.map((brazier) => ({ x: brazier.basePosition.x, z: brazier.basePosition.z, lit: brazier.lit })),
      };
    }
    window.__LUMEN__ = api;
  }
}

new Game();
