import { Events } from '../events/EventBus.js';
import { randRange } from '../utils/math.js';

// All audio is synthesised at runtime with the Web Audio API, so the repo needs
// no sound files (keeping installs/builds bullet-proof). Provides a looping
// ambient wind/drone bed, randomised creaks, and short SFX for pickups, item
// use, damage and scares. Must be started from a user gesture (browser policy).
export default class AudioManager {
  constructor(settings, eventBus) {
    this.settings = settings;
    this.eventBus = eventBus;
    this.ctx = null;
    this.master = null;
    this.started = false;
    this._creakTimer = 0;
    this._footTimer = 0;

    eventBus.on(Events.ITEM_PICKUP, () => this.blip(660, 0.08));
    eventBus.on(Events.ITEM_USE, ({ consumed }) => {
      if (consumed) this.blip(440, 0.12, 'sine');
    });
    eventBus.on(Events.PLAYER_DAMAGE, () => this.thud());
    eventBus.on(Events.GAME_SAVED, () => this.blip(880, 0.06, 'triangle'));
    eventBus.on(Events.SCARE, () => this.scare());
    eventBus.on(Events.DOOR_TOGGLE, ({ opening }) => this.door(opening));
  }

  // Lazily create the context on first user gesture.
  start() {
    if (this.started) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.settings.get('masterVolume');
    this.master.connect(this.ctx.destination);
    this._startAmbient();
    this.started = true;
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  setVolume(v) {
    if (this.master) this.master.gain.value = v;
  }

  _noiseBuffer(seconds = 2) {
    const len = this.ctx.sampleRate * seconds;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // Brown-ish noise (integrated white noise) for a deep wind rumble.
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }
    return buffer;
  }

  _startAmbient() {
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(4);
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 280;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.25;

    // Slow LFO swelling the wind volume for unease.
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.12;
    lfo.connect(lfoGain).connect(gain.gain);

    src.connect(filter).connect(gain).connect(this.master);
    src.start();
    lfo.start();
    this._ambientGain = gain;
  }

  // Generic short tone.
  blip(freq = 600, dur = 0.1, type = 'square') {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.25, this.ctx.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + dur);
    osc.connect(g).connect(this.master);
    osc.start();
    osc.stop(this.ctx.currentTime + dur + 0.02);
  }

  thud() {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(40, this.ctx.currentTime + 0.25);
    g.gain.setValueAtTime(0.4, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.3);
    osc.connect(g).connect(this.master);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.32);
  }

  creak() {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    const base = randRange(90, 180);
    osc.frequency.setValueAtTime(base, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(base * 1.4, this.ctx.currentTime + 0.6);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 600;
    g.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.06, this.ctx.currentTime + 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.7);
    osc.connect(filter).connect(g).connect(this.master);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.72);
  }

  scare() {
    if (!this.ctx) return;
    // Rising dissonant stinger.
    [220, 233, 466].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(f * 2, this.ctx.currentTime + 0.5);
      g.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.18, this.ctx.currentTime + 0.05 + i * 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.6);
      osc.connect(g).connect(this.master);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.62);
    });
  }

  // Creaking door hinge: a short filtered-noise sweep with a soft latch knock.
  door(opening = true) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    const a = opening ? 70 : 130;
    const b = opening ? 150 : 60;
    osc.frequency.setValueAtTime(a, t0);
    osc.frequency.linearRampToValueAtTime(b, t0 + 0.7);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 700;
    filter.Q.value = 6;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.07, t0 + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.8);
    osc.connect(filter).connect(g).connect(this.master);
    osc.start();
    osc.stop(t0 + 0.82);
    // Latch knock at the end.
    const k = this.ctx.createOscillator();
    const kg = this.ctx.createGain();
    k.type = 'square';
    k.frequency.value = 90;
    kg.gain.setValueAtTime(0.12, t0 + 0.72);
    kg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.86);
    k.connect(kg).connect(this.master);
    k.start(t0 + 0.72);
    k.stop(t0 + 0.88);
  }

  footstep(sprinting) {
    if (!this.ctx) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.12);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = sprinting ? 420 : 300;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.12);
    src.connect(filter).connect(g).connect(this.master);
    src.start();
    src.stop(this.ctx.currentTime + 0.13);
  }

  update(dt, { moving, sprinting } = {}) {
    if (!this.ctx) return;
    // Randomised ambient creaks.
    this._creakTimer -= dt;
    if (this._creakTimer <= 0) {
      this.creak();
      this._creakTimer = randRange(6, 16);
    }
    // Footstep cadence tied to movement.
    if (moving) {
      this._footTimer -= dt;
      if (this._footTimer <= 0) {
        this.footstep(sprinting);
        this._footTimer = sprinting ? 0.32 : 0.5;
      }
    } else {
      this._footTimer = 0;
    }
  }
}
