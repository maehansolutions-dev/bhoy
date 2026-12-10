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

    this.doorAudio = new Audio('/sounds/door.wav');
    this.doorAudio.volume = 0.88;
    this.doorAudio.preload = 'auto';

    this.footstepAudio = new Audio('/sounds/footstep.mpeg');
    this.footstepAudio.loop = true;
    this.footstepAudio.volume = 0.5;
    this.footstepAudio.preload = 'auto';

    this.mansionAudio = new Audio('/sounds/mansionsound.mpeg');
    this.mansionAudio.loop = true;
    this.mansionAudio.volume = 0.55;
    this.mansionAudio.preload = 'auto';

    this.chandelierAudio = new Audio('/sounds/chandelier.mpeg');
    this.chandelierAudio.volume = 0.92;
    this.chandelierAudio.preload = 'auto';

    this.isInsideMansion = false;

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

  setInsideMansion(isInside) {
    if (this.isInsideMansion === isInside) return;
    this.isInsideMansion = isInside;
    if (isInside) {
      this.envAudio.volume = 0.08;
      this.mansionAudio.play().catch(() => {});
    } else {
      this.mansionAudio.pause();
      this.envAudio.volume = 0.55;
    }
  }

  playFootstep(isRunning) {
    this.footstepAudio.playbackRate = isRunning ? 1.38 : 0.95;
    this.footstepAudio.volume = isRunning ? 0.72 : 0.48;
    if (this.footstepAudio.paused) {
      this.footstepAudio.play().catch(() => {});
    }
  }

  stopFootsteps() {
    if (!this.footstepAudio.paused) {
      this.footstepAudio.pause();
    }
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
    this.doorAudio.currentTime = 0;
    this.doorAudio.play().catch(() => {});
  }

  playChandelierCrash() {
    this.chandelierAudio.currentTime = 0;
    this.chandelierAudio.play().catch(() => {});
  }
}
