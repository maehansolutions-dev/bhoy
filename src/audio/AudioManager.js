/**
 * Manages nighttime ambience (crickets/cicadas), Vespa engine audio,
 * and procedural Web Audio effects (footsteps, cutscene thunder sting).
 */
export class AudioManager {
  constructor() {
    this.ctx = null;
    this.envAudio = new Audio('/sounds/environment.mpeg');
    this.envAudio.loop = true;
    this.envAudio.volume = 0.55;
    this.envAudio.preload = 'auto';

    this.bikeAudio = new Audio('/sounds/bikesound.mpeg');
    this.bikeAudio.loop = true;
    this.bikeAudio.volume = 0.0;
    this.bikeAudio.preload = 'auto';

    this.isStarted = false;
    this.lastStepTime = 0;
  }

  async unlockAndStartAmbience() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume().catch(() => {});
    }

    if (!this.isStarted) {
      this.isStarted = true;
      this.envAudio.play().catch(() => {});
    }
  }

  startScooterEngine() {
    this.bikeAudio.volume = 0.28;
    this.bikeAudio.playbackRate = 0.85;
    this.bikeAudio.play().catch(() => {});
  }

  updateScooterEngine(speedRatio) {
    if (this.bikeAudio.paused) return;
    const clamped = Math.max(0, Math.min(1.2, speedRatio));
    this.bikeAudio.volume = 0.18 + clamped * 0.42;
    this.bikeAudio.playbackRate = 0.78 + clamped * 0.58;
  }

  stopScooterEngine() {
    this.bikeAudio.pause();
    this.bikeAudio.currentTime = 0;
  }

  setAmbienceVolume(vol) {
    this.envAudio.volume = Math.max(0, Math.min(1, vol));
  }

  playFootstep(isRunning) {
    if (!this.ctx) return;
    const now = performance.now();
    const interval = isRunning ? 310 : 500;
    if (now - this.lastStepTime < interval) return;
    this.lastStepTime = now;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isRunning ? 115 : 85, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + 0.09);

    gain.gain.setValueAtTime(isRunning ? 0.14 : 0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  playArrivalSting() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    // Low ominous drone + subtle dissonant high shimmer
    const low = this.ctx.createOscillator();
    const lowGain = this.ctx.createGain();
    low.type = 'sawtooth';
    low.frequency.setValueAtTime(55, t);
    low.frequency.exponentialRampToValueAtTime(38, t + 3.2);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220, t);

    lowGain.gain.setValueAtTime(0.001, t);
    lowGain.gain.linearRampToValueAtTime(0.22, t + 0.35);
    lowGain.gain.exponentialRampToValueAtTime(0.001, t + 3.4);

    low.connect(filter);
    filter.connect(lowGain);
    lowGain.connect(this.ctx.destination);

    low.start(t);
    low.stop(t + 3.5);
  }

  playDoorCreak() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.linearRampToValueAtTime(240, t + 0.35);
    osc.frequency.linearRampToValueAtTime(135, t + 0.85);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, t);
    filter.Q.value = 4;

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.9);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.95);
  }
}
