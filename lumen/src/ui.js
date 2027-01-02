const DEFAULT_SETTINGS = {
  master: 0.8,
  music: 0.55,
  sfx: 0.8,
  sensitivity: 1,
  quality: 'auto',
};

const STORAGE_KEY = 'lumen.settings.v1';

export class UI {
  constructor(handlers) {
    this.handlers = handlers;
    this.settings = this.loadSettings();
    this.settingsReturn = 'title';
    this.toastTimer = null;
    this.damage = 0;
    this.el = {
      hud: document.getElementById('hud'),
      title: document.getElementById('title-screen'),
      pause: document.getElementById('pause-screen'),
      win: document.getElementById('win-screen'),
      controls: document.getElementById('controls-screen'),
      settings: document.getElementById('settings-screen'),
      objective: document.getElementById('objective-text'),
      pips: [...document.querySelectorAll('.pip')],
      glowFill: document.getElementById('glow-fill'),
      dawnPanel: document.getElementById('dawn-panel'),
      dawnFill: document.getElementById('dawn-fill'),
      carry: document.getElementById('carry-indicator'),
      prompt: document.getElementById('prompt'),
      toast: document.getElementById('toast'),
      damage: document.getElementById('damage-flash'),
      fade: document.getElementById('fade-overlay'),
      statTime: document.getElementById('stat-time'),
      statBanished: document.getElementById('stat-banished'),
      statFades: document.getElementById('stat-fades'),
      settingsNote: document.getElementById('settings-note'),
    };
    this.bindButtons();
    this.bindSettings();
    this.syncSettingsInputs();
  }

  loadSettings() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return { ...DEFAULT_SETTINGS, ...stored };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      return;
    }
  }

  bindButtons() {
    const on = (id, event, fn) => {
      const element = document.getElementById(id);
      if (element) element.addEventListener(event, fn);
    };
    on('btn-play', 'click', () => this.handlers.onPlay());
    on('btn-controls', 'click', () => this.showControls('title'));
    on('btn-controls-back', 'click', () => this.closeControls());
    on('btn-settings-title', 'click', () => this.openSettings('title'));
    on('btn-settings-pause', 'click', () => this.openSettings('pause'));
    on('btn-settings-back', 'click', () => this.closeSettings());
    on('btn-resume', 'click', () => this.handlers.onResume());
    on('btn-restart-pause', 'click', () => this.handlers.onRestart());
    on('btn-title-pause', 'click', () => this.handlers.onTitle());
    on('btn-again', 'click', () => this.handlers.onRestart());
    on('btn-title-win', 'click', () => this.handlers.onTitle());
  }

  bindSettings() {
    const bind = (id, key) => {
      const input = document.getElementById(id);
      input.addEventListener('input', () => {
        this.settings[key] = key === 'quality' ? input.value : Number(input.value);
        this.saveSettings();
        this.handlers.onSettings(this.settings);
      });
    };
    bind('set-master', 'master');
    bind('set-music', 'music');
    bind('set-sfx', 'sfx');
    bind('set-sensitivity', 'sensitivity');
    bind('set-quality', 'quality');
  }

  syncSettingsInputs() {
    document.getElementById('set-master').value = this.settings.master;
    document.getElementById('set-music').value = this.settings.music;
    document.getElementById('set-sfx').value = this.settings.sfx;
    document.getElementById('set-sensitivity').value = this.settings.sensitivity;
    document.getElementById('set-quality').value = this.settings.quality;
  }

  showOnly(name) {
    for (const key of ['title', 'pause', 'win', 'controls', 'settings']) {
      this.el[key].classList.toggle('hidden', key !== name);
    }
  }

  showTitle() {
    this.showOnly('title');
    this.el.hud.classList.add('hidden');
  }

  showPause() {
    this.showOnly('pause');
  }

  showWin(stats) {
    this.el.statTime.textContent = stats.time;
    this.el.statBanished.textContent = String(stats.banished);
    this.el.statFades.textContent = String(stats.fades);
    this.showOnly('win');
    this.el.hud.classList.add('hidden');
  }

  hideOverlays() {
    this.showOnly(null);
    this.el.hud.classList.remove('hidden');
  }

  showControls(returnTo) {
    this.controlsReturn = returnTo;
    this.showOnly('controls');
  }

  closeControls() {
    this.showOnly(this.controlsReturn || 'title');
  }

  openSettings(returnTo) {
    this.settingsReturn = returnTo;
    this.syncSettingsInputs();
    this.el.settingsNote.textContent = returnTo === 'pause'
      ? 'Changes apply immediately. Quality changes may take a moment to rebuild.'
      : 'Settings are saved in this browser.';
    this.showOnly('settings');
  }

  closeSettings() {
    this.showOnly(this.settingsReturn || 'title');
  }

  setObjective(text) {
    if (this.el.objective.textContent !== text) this.el.objective.textContent = text;
  }

  setBraziers(count) {
    this.el.pips.forEach((pip, index) => pip.classList.toggle('lit', index < count));
  }

  setGlow(value) {
    const ratio = Math.max(0, Math.min(1, value / 100));
    this.el.glowFill.style.transform = `scaleX(${ratio})`;
    this.el.glowFill.classList.toggle('low', ratio < 0.25);
  }

  setDawn(value, visible) {
    this.el.dawnPanel.classList.toggle('hidden', !visible);
    this.el.dawnFill.style.transform = `scaleX(${Math.max(0, Math.min(1, value / 100))})`;
  }

  setCarrying(carrying) {
    this.el.carry.classList.toggle('hidden', !carrying);
  }

  setPrompt(text) {
    if (!text) {
      this.el.prompt.classList.add('hidden');
      return;
    }
    if (this.el.prompt.textContent !== text) this.el.prompt.textContent = text;
    this.el.prompt.classList.remove('hidden');
  }

  toast(text, duration = 2800) {
    if (!text) {
      this.el.toast.classList.add('hidden');
      return;
    }
    this.el.toast.textContent = text;
    this.el.toast.classList.remove('hidden');
    this.el.toast.style.opacity = '1';
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.el.toast.style.opacity = '0';
      this.toastTimer = setTimeout(() => this.el.toast.classList.add('hidden'), 650);
    }, duration);
  }

  setDamage(value) {
    this.el.damage.style.opacity = String(Math.max(0, Math.min(1, value)));
  }

  fadeTo(opacity, duration = 700) {
    this.el.fade.style.transition = `opacity ${duration}ms ease`;
    this.el.fade.style.opacity = String(opacity);
  }

  formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const minutes = Math.floor(total / 60);
    const rest = total % 60;
    return `${minutes}:${String(rest).padStart(2, '0')}`;
  }
}
