/**
 * Handles the arrival video / cutscene after Sneha stops in front of the Plot No 6 gate.
 * Plays `/videos/arrival.mp4` if present; otherwise frames the real 3D mansion
 * on her left with letterbox bars and Sneha's arrival dialogue (no drawn 2D animations).
 */
export class CutscenePlayer {
  constructor(overlayEl, videoEl, canvasEl, subtitleEl, skipBtn) {
    this.overlay = overlayEl;
    this.video = videoEl;
    this.canvas = canvasEl;
    this.subtitleEl = subtitleEl;
    this.skipBtn = skipBtn;
    this._timerId = null;
    this._finishCallback = null;
  }

  async playArrivalCutscene(onComplete) {
    this._finishCallback = onComplete;
    this.overlay.classList.add('active');

    const cleanup = () => {
      if (this._timerId) clearInterval(this._timerId);
      this.video.pause();
      this.overlay.classList.remove('active');
      if (this._finishCallback) {
        const cb = this._finishCallback;
        this._finishCallback = null;
        cb();
      }
    };

    this.skipBtn.onclick = cleanup;

    // Check if user placed a custom arrival video at /videos/arrival.mp4
    try {
      const res = await fetch('/videos/arrival.mp4', { method: 'HEAD' });
      if (res.ok) {
        this.overlay.style.background = '#000';
        this.canvas.style.display = 'none';
        this.video.style.display = 'block';
        this.video.src = '/videos/arrival.mp4';
        this.subtitleEl.textContent = 'Plot No 6, Mirzapur... The mansion awaits.';
        this.video.onended = cleanup;
        await this.video.play();
        return;
      }
    } catch {
      // Fallback to live 3D scene letterbox cutscene
    }

    // Live 3D scene visible behind transparent overlay with letterbox bars
    this.overlay.style.background = 'transparent';
    this.video.style.display = 'none';
    this.canvas.style.display = 'none';

    const subtitles = [
      { t: 0, text: 'Plot No 6, Mirzapur... Right here on the left.' },
      { t: 2800, text: 'The gate is unlocked. Not a single soul in sight.' },
      { t: 5600, text: 'Time to park the Scooter and step onto the property.' },
    ];

    const startTime = performance.now();
    const duration = 8200;
    this.subtitleEl.textContent = subtitles[0].text;

    this._timerId = setInterval(() => {
      const elapsed = performance.now() - startTime;
      for (const s of subtitles) {
        if (elapsed >= s.t) this.subtitleEl.textContent = s.text;
      }
      if (elapsed >= duration) {
        cleanup();
      }
    }, 150);
  }
}
