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
    this.envBuffer = null;
    this.envSource = null;
    this.envGain = null;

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

    this.clockChimeAudio = new Audio('/sounds/clocksound.mpeg');
    this.clockChimeAudio.volume = 1.0;
    this.clockChimeAudio.preload = 'auto';
    this.clockChimeBuffer = null;

    this.clockTickAudio = new Audio('/sounds/walltick.mp3');
    this.clockTickAudio.loop = true;
    this.clockTickAudio.volume = 0;
    this.clockTickAudio.preload = 'auto';

    this.screamAudio = new Audio('/sounds/scream.mp3.mpeg');
    this.screamAudio.volume = 1.0;
    this.screamAudio.preload = 'auto';

    this.ambulanceAudio = new Audio('/sounds/ambulance_sound.mp3');
    this.ambulanceAudio.loop = true;
    this.ambulanceAudio.volume = 0;
    this.ambulanceAudio.preload = 'auto';

    this.whisperAudio = new Audio('/sounds/whisper.mpeg');
    this.whisperAudio.loop = true;
    this.whisperAudio.volume = 0.92;
    this.whisperAudio.preload = 'auto';

    this.creepyMusicAudio = new Audio('/sounds/Creepy Music.mpeg');
    this.creepyMusicAudio.loop = true;
    this.creepyMusicAudio.volume = 0.55;
    this.creepyMusicAudio.preload = 'auto';

    this.heartbeatAudio = new Audio('/sounds/heartbeat.mpeg');
    this.heartbeatAudio.loop = true;
    this.heartbeatAudio.volume = 0;
    this.heartbeatAudio.preload = 'auto';

    this.pianoStrumAudio = new Audio('/sounds/pianostrum.mpeg');
    this.pianoStrumAudio.volume = 0.95;
    this.pianoStrumAudio.preload = 'auto';
    this.pianoStrumBuffer = null;

    this.cupboardThudAudio = new Audio('/sounds/cupbaord_door_close.mp3');
    this.cupboardThudAudio.volume = 0.95;
    this.cupboardThudAudio.preload = 'auto';
    this.cupboardThudBuffer = null;

    this.cryingAudio = new Audio('/sounds/crying_sound.mpeg');
    this.cryingAudio.loop = true;
    this.cryingAudio.volume = 0;
    this.cryingAudio.preload = 'auto';
    this.cryingBuffer = null;
    this.cryingSource = null;
    this.cryingGain = null;

    this.dollWalkAudio = new Audio('/sounds/doll_walk.mpeg');
    this.dollWalkAudio.loop = true;
    this.dollWalkAudio.volume = 0;
    this.dollWalkAudio.preload = 'auto';
    this.dollWalkBuffer = null;
    this.dollWalkSource = null;
    this.dollWalkGain = null;

    this.killAudio = new Audio('/sounds/kill.mpeg');
    this.killAudio.volume = 1.0;
    this.killAudio.preload = 'auto';
    this.killBuffer = null;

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

    if (this.ctx && !this.envBuffer) {
      fetch('/sounds/environment.mpeg')
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => (buf ? this.ctx.decodeAudioData(buf) : null))
        .then((decoded) => {
          if (decoded) {
            this.envBuffer = decoded;
            if (!this.envSource) {
              if (!this.envAudio.paused) {
                this.envAudio.pause();
              }
              const src = this.ctx.createBufferSource();
              src.buffer = decoded;
              src.loop = true;
              const gain = this.ctx.createGain();
              const initialVol = this.isInsideMansion ? 0.08 : 0.55;
              gain.gain.setValueAtTime(initialVol, this.ctx.currentTime);
              src.connect(gain);
              gain.connect(this.ctx.destination);
              src.start(0);
              this.envSource = src;
              this.envGain = gain;
            }
          }
        })
        .catch(() => {});
    }

    if (this.ctx && !this.clockChimeBuffer) {
      fetch('/sounds/clocksound.mpeg')
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => (buf ? this.ctx.decodeAudioData(buf) : null))
        .then((decoded) => {
          if (decoded) this.clockChimeBuffer = decoded;
        })
        .catch(() => {});
    }

    if (this.ctx && !this.pianoStrumBuffer) {
      fetch('/sounds/pianostrum.mpeg')
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => (buf ? this.ctx.decodeAudioData(buf) : null))
        .then((decoded) => {
          if (decoded) this.pianoStrumBuffer = decoded;
        })
        .catch(() => {});
    }

    if (this.ctx && !this.cupboardThudBuffer) {
      fetch('/sounds/cupbaord_door_close.mp3')
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => (buf ? this.ctx.decodeAudioData(buf) : null))
        .then((decoded) => {
          if (decoded) this.cupboardThudBuffer = decoded;
        })
        .catch(() => {});
    }

    if (this.ctx && !this.cryingBuffer) {
      fetch('/sounds/crying_sound.mpeg')
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => (buf ? this.ctx.decodeAudioData(buf) : null))
        .then((decoded) => {
          if (decoded) this.cryingBuffer = decoded;
        })
        .catch(() => {});
    }

    if (this.ctx && !this.dollWalkBuffer) {
      fetch('/sounds/doll_walk.mpeg')
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => (buf ? this.ctx.decodeAudioData(buf) : null))
        .then((decoded) => {
          if (decoded) this.dollWalkBuffer = decoded;
        })
        .catch(() => {});
    }

    if (this.ctx && !this.killBuffer) {
      fetch('/sounds/kill.mpeg')
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => (buf ? this.ctx.decodeAudioData(buf) : null))
        .then((decoded) => {
          if (decoded) this.killBuffer = decoded;
        })
        .catch(() => {});
    }
  }

  startScooterEngine() {
    this.bikeAudio.volume = 0.16;
    this.bikeAudio.playbackRate = 0.65;
    this.bikeAudio.play().catch(() => {});
  }

  updateScooterEngine(speedKmh) {
    if (this.bikeAudio.paused) return;
    // Smooth low-to-high volume & pitch ramp starting from 10 km/h
    const ratio = Math.max(0, Math.min(1, (speedKmh - 10) / 110));
    this.bikeAudio.volume = 0.16 + ratio * 0.66;
    this.bikeAudio.playbackRate = 0.65 + ratio * 1.15;
  }

  stopScooterEngine() {
    this.bikeAudio.pause();
    this.bikeAudio.currentTime = 0;
  }

  setAmbienceVolume(vol) {
    const v = Math.max(0, Math.min(1, vol));
    this.envAudio.volume = v;
    if (this.envGain && this.ctx) {
      this.envGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.08);
    }
  }

  setInsideMansion(isInside) {
    if (this.isInsideMansion === isInside) return;
    this.isInsideMansion = isInside;
    if (isInside) {
      this.setAmbienceVolume(0.08);
      this.mansionAudio.play().catch(() => {});
      this.clockTickAudio.play().catch(() => {});
    } else {
      this.mansionAudio.pause();
      this.clockTickAudio.volume = 0;
      this.clockTickAudio.pause();
      this.cryingAudio.volume = 0;
      this.cryingAudio.pause();
      this.setAmbienceVolume(0.55);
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

  playPianoStrum(distance = null) {
    let vol = 0.95;
    if (distance !== null) {
      vol = Math.max(0.65, Math.min(1.0, 1.0 - Math.max(0, distance - 4) / 36));
    }
    if (this.ctx && this.pianoStrumBuffer) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      const src = this.ctx.createBufferSource();
      src.buffer = this.pianoStrumBuffer;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, this.ctx.currentTime);
      src.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(0);
      return;
    }
    this.pianoStrumAudio.volume = vol;
    this.pianoStrumAudio.currentTime = 0;
    this.pianoStrumAudio.play().catch(() => {});
  }

  playCupboardThud() {
    if (this.ctx && this.cupboardThudBuffer) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      const src = this.ctx.createBufferSource();
      src.buffer = this.cupboardThudBuffer;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.95, this.ctx.currentTime);
      src.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(0);
      return;
    }
    this.cupboardThudAudio.currentTime = 0;
    this.cupboardThudAudio.play().catch(() => {});
  }

  updateBlockedRoomWeeping(inBlockedRoom, distToFigure = null) {
    if (!inBlockedRoom) {
      if (this.cryingSource) {
        try {
          this.cryingSource.stop();
        } catch {}
        this.cryingSource.disconnect();
        this.cryingSource = null;
        this.cryingGain = null;
      }
      if (!this.cryingAudio.paused) {
        this.cryingAudio.volume = 0;
        this.cryingAudio.pause();
      }
      return;
    }
    const targetVol =
      distToFigure !== null
        ? Math.max(0.42, Math.min(0.95, 1.0 - Math.max(0, distToFigure - 0.8) / 7.0))
        : 0.78;

    if (this.ctx && this.cryingBuffer) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.cryingSource) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.cryingBuffer;
        src.loop = true;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(targetVol, this.ctx.currentTime);
        src.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(0);
        this.cryingSource = src;
        this.cryingGain = gain;
      } else if (this.cryingGain) {
        this.cryingGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.08);
      }
      return;
    }

    this.cryingAudio.volume = targetVol;
    if (this.cryingAudio.paused) {
      this.cryingAudio.play().catch(() => {});
    }
  }

  updateDollWalk(isChasing, distance = null, playerSlowed = false) {
    if (!isChasing) {
      if (this.dollWalkSource) {
        try {
          this.dollWalkSource.stop();
        } catch {}
        this.dollWalkSource.disconnect();
        this.dollWalkSource = null;
        this.dollWalkGain = null;
      }
      if (!this.dollWalkAudio.paused) {
        this.dollWalkAudio.volume = 0;
        this.dollWalkAudio.pause();
      }
      return;
    }

    const baseDistVol =
      distance !== null
        ? Math.max(0.28, Math.min(0.95, 1.0 - Math.max(0, distance - 1.5) / 18))
        : 0.72;
    const targetVol = Math.min(1.0, baseDistVol + (playerSlowed ? 0.22 : 0));
    const rate = playerSlowed ? 1.48 : 1.0;

    if (this.ctx && this.dollWalkBuffer) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.dollWalkSource) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.dollWalkBuffer;
        src.loop = true;
        src.playbackRate.setValueAtTime(rate, this.ctx.currentTime);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(targetVol, this.ctx.currentTime);
        src.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(0);
        this.dollWalkSource = src;
        this.dollWalkGain = gain;
      } else {
        this.dollWalkSource.playbackRate.setTargetAtTime(rate, this.ctx.currentTime, 0.1);
        if (this.dollWalkGain) {
          this.dollWalkGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.1);
        }
      }
      return;
    }

    this.dollWalkAudio.volume = targetVol;
    this.dollWalkAudio.playbackRate = rate;
    if (this.dollWalkAudio.paused) {
      this.dollWalkAudio.play().catch(() => {});
    }
  }

  playKillSound() {
    if (this.ctx && this.killBuffer) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      const src = this.ctx.createBufferSource();
      src.buffer = this.killBuffer;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(1.0, this.ctx.currentTime);
      src.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(0);
      return;
    }
    this.killAudio.currentTime = 0;
    this.killAudio.play().catch(() => {});
  }

  stopAllChaseAudio() {
    this.updateBlockedRoomWeeping(false);
    this.updateDollWalk(false);
    this.stopFootsteps();
    this.stopWhisper();
    this.stopHeartbeat();
    this.stopCreepyChaseMusic();
  }

  playHeartbeat(volume = 0.92) {
    this.heartbeatAudio.volume = Math.max(0, Math.min(1, volume));
    if (this.heartbeatAudio.paused) {
      this.heartbeatAudio.currentTime = 0;
      this.heartbeatAudio.play().catch((err) => console.warn('Heartbeat play failed:', err));
    }
  }

  stopHeartbeat() {
    this.heartbeatAudio.volume = 0;
    if (!this.heartbeatAudio.paused) {
      this.heartbeatAudio.pause();
    }
  }

  playCreepyChaseMusic() {
    this.creepyMusicAudio.volume = 0.55;
    if (this.creepyMusicAudio.paused) {
      this.creepyMusicAudio.currentTime = 0;
      this.creepyMusicAudio.play().catch((err) => console.warn('Creepy chase music failed:', err));
    }
  }

  stopCreepyChaseMusic() {
    if (!this.creepyMusicAudio.paused) {
      this.creepyMusicAudio.pause();
    }
  }

  playWhisper(volume = 0.92) {
    this.whisperAudio.volume = Math.max(0, Math.min(1, volume));
    if (this.whisperAudio.paused || volume >= 0.8) {
      this.whisperAudio.currentTime = 0;
      this.whisperAudio.play().catch((err) => console.warn('Whisper play failed:', err));
    }
  }

  stopWhisper() {
    if (!this.whisperAudio.paused) {
      this.whisperAudio.pause();
    }
  }

  playTempleBell() {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    const t = this.ctx.currentTime;
    // Deep resonant bronze temple bell (ghanta) inharmonic partials
    const partials = [
      { freq: 392, gain: 0.34, decay: 4.2 },
      { freq: 784, gain: 0.22, decay: 3.1 },
      { freq: 1188, gain: 0.14, decay: 2.3 },
      { freq: 1645, gain: 0.08, decay: 1.6 },
      { freq: 2310, gain: 0.04, decay: 1.0 },
    ];
    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(p.gain, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0005, t + p.decay);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + p.decay + 0.05);
    }
  }

  playClockChime() {
    // Briefly duck mansion ambience & door creak so the grandfather clock ring stands out clearly
    const prevMansionVol = this.mansionAudio.volume;
    const prevDoorVol = this.doorAudio.volume;
    this.mansionAudio.volume = 0.15;
    this.doorAudio.volume = 0.35;

    const restore = () => {
      this.mansionAudio.volume = prevMansionVol;
      this.doorAudio.volume = prevDoorVol;
    };

    if (this.ctx && this.clockChimeBuffer) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      const src = this.ctx.createBufferSource();
      src.buffer = this.clockChimeBuffer;
      const gain = this.ctx.createGain();
      gain.gain.value = 1.85;
      src.connect(gain);
      gain.connect(this.ctx.destination);
      src.onended = restore;
      src.start(0);
      return;
    }

    this.clockChimeAudio.volume = 1.0;
    this.clockChimeAudio.currentTime = 0;
    this.clockChimeAudio.onended = restore;
    this.clockChimeAudio.play().catch((err) => {
      console.warn('Clock chime play failed:', err);
      restore();
    });
  }

  updateClockTick(isInside, distToClock, isGroundFloor = true) {
    if (!isInside || !isGroundFloor || distToClock === null || distToClock > 2.6) {
      this.clockTickAudio.volume = 0;
      return;
    }
    if (this.clockTickAudio.paused) {
      this.clockTickAudio.play().catch(() => {});
    }
    const proximity = Math.max(0, 1 - distToClock / 2.6);
    this.clockTickAudio.volume = Math.min(0.85, 0.25 + proximity * 0.6);
  }

  playScream() {
    this.screamAudio.volume = 1.0;
    this.screamAudio.currentTime = 0;
    this.screamAudio.play().catch((err) => console.warn('Scream play failed:', err));
  }

  playAmbulanceSiren(volume = 0.6) {
    this.ambulanceAudio.volume = Math.max(0, Math.min(1, volume));
    if (this.ambulanceAudio.paused) {
      this.ambulanceAudio.currentTime = 0;
      this.ambulanceAudio.play().catch((err) => console.warn('Ambulance siren play failed:', err));
    }
  }

  stopAmbulanceSiren() {
    this.ambulanceAudio.volume = 0;
    if (!this.ambulanceAudio.paused) {
      this.ambulanceAudio.pause();
    }
  }
}
