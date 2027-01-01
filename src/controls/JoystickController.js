/**
 * Unified input controller supporting:
 * - On-screen virtual joystick (mouse & touch)
 * - Physical Gamepad / Joystick (Gamepad API)
 * - Keyboard (WASD / Arrow keys + Shift to run)
 * - First-person eye look (Pointer Lock + Drag + Touch)
 */
export class JoystickController {
  constructor(canvas, joystickBase, joystickKnob, runHoldBtn) {
    this.canvas = canvas;
    this.joystickBase = joystickBase;
    this.joystickKnob = joystickKnob;
    this.runHoldBtn = runHoldBtn;

    this.keys = new Set();
    this.virtualVec = { x: 0, y: 0 };
    this.lookDelta = { x: 0, y: 0 };
    this.runButtonHeld = false;

    this.activePointerId = null;
    this.lookPointerId = null;
    this.lastLookPos = { x: 0, y: 0 };
    this.maxRadius = 42;
    this.isTouchDevice =
      window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;

    this.onToggleLight = null;
    this.onOpenDoor = null;
    this.onInteract = null;
    this.onToggleSwitch = null;
    this.onRingBell = null;
    this.onToggleDrawer = null;
    this.onToggleCupboard = null;
    this.onCollectArtifact = null;
    this.onToggleHide = null;
    this.onPryDoor = null;
    this.onThrowArtifact = null;
    this.onReadManuscript = null;

    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'KeyF' && !e.repeat && this.onToggleLight) {
        this.onToggleLight();
      }
      if (e.ctrlKey && e.code === 'KeyB' && !e.repeat) {
        e.preventDefault();
        if (this.onOpenDoor) this.onOpenDoor();
      }
      if (e.ctrlKey && (e.code === 'Digit1' || e.code === 'Numpad1') && !e.repeat) {
        e.preventDefault();
        if (this.onToggleSwitch) this.onToggleSwitch();
      }
      if (e.ctrlKey && (e.code === 'Digit2' || e.code === 'Numpad2') && !e.repeat) {
        e.preventDefault();
        if (this.onRingBell) this.onRingBell();
      }
      if (!e.ctrlKey && !e.repeat && this.onToggleDrawer) {
        if (e.code === 'Digit1' || e.code === 'Numpad1') this.onToggleDrawer(0);
        else if (e.code === 'Digit2' || e.code === 'Numpad2') this.onToggleDrawer(1);
        else if (e.code === 'Digit3' || e.code === 'Numpad3') this.onToggleDrawer(2);
      }
      if (e.code === 'KeyE' && !e.repeat && this.onInteract) {
        this.onInteract();
      }
      if (e.code === 'KeyO' && !e.repeat && this.onToggleCupboard) {
        this.onToggleCupboard();
      }
      if (e.code === 'KeyC' && !e.repeat && this.onCollectArtifact) {
        this.onCollectArtifact();
      }
      if (e.code === 'KeyH' && !e.repeat && this.onToggleHide) {
        this.onToggleHide();
      }
      if (e.code === 'KeyK' && !e.repeat && this.onPryDoor) {
        this.onPryDoor();
      }
      if ((e.code === 'KeyT' || e.key?.toLowerCase() === 't') && !e.repeat && this.onThrowArtifact) {
        e.preventDefault();
        this.onThrowArtifact();
      }
      if ((e.code === 'KeyR' || e.key?.toLowerCase() === 'r') && !e.repeat && this.onReadManuscript) {
        this.onReadManuscript();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    // Virtual Joystick pointer events
    this.joystickBase.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.activePointerId = e.pointerId;
      this.joystickBase.setPointerCapture(e.pointerId);
      this._updateVirtualStick(e.clientX, e.clientY);
    });

    this.joystickBase.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.activePointerId) return;
      this._updateVirtualStick(e.clientX, e.clientY);
    });

    const resetStick = (e) => {
      if (e.pointerId !== this.activePointerId) return;
      this.activePointerId = null;
      this.virtualVec.x = 0;
      this.virtualVec.y = 0;
      this.joystickKnob.style.transform = 'translate(0px, 0px)';
    };

    this.joystickBase.addEventListener('pointerup', resetStick);
    this.joystickBase.addEventListener('pointercancel', resetStick);

    // Run Hold button
    if (this.runHoldBtn) {
      this.runHoldBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.runButtonHeld = true;
        this.runHoldBtn.classList.add('active');
      });
      const releaseRun = () => {
        this.runButtonHeld = false;
        this.runHoldBtn.classList.remove('active');
      };
      this.runHoldBtn.addEventListener('pointerup', releaseRun);
      this.runHoldBtn.addEventListener('pointerleave', releaseRun);
      this.runHoldBtn.addEventListener('pointercancel', releaseRun);
    }

    // First-person look: pointer lock (desktop) + smooth multi-touch drag (mobile)
    this.canvas.addEventListener('click', () => {
      if (this.isTouchDevice) return;
      if (document.pointerLockElement !== this.canvas && this.canvas.requestPointerLock) {
        this.canvas.requestPointerLock();
      }
    });

    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === this.canvas) {
        this.lookDelta.x += e.movementX;
        this.lookDelta.y += e.movementY;
      }
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (document.pointerLockElement === this.canvas) return;
      if (e.pointerId === this.activePointerId) return;
      if (e.pointerType === 'touch') e.preventDefault();
      this.lookPointerId = e.pointerId;
      this.lastLookPos = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.lookPointerId) return;
      const dx = e.clientX - this.lastLookPos.x;
      const dy = e.clientY - this.lastLookPos.y;
      this.lastLookPos = { x: e.clientX, y: e.clientY };
      const sens = e.pointerType === 'touch' || this.isTouchDevice ? 2.8 : 1.4;
      this.lookDelta.x += dx * sens;
      this.lookDelta.y += dy * sens;
    });

    const endLook = (e) => {
      if (e.pointerId === this.lookPointerId) {
        this.lookPointerId = null;
      }
    };
    window.addEventListener('pointerup', endLook);
    window.addEventListener('pointercancel', endLook);
  }

  _updateVirtualStick(clientX, clientY) {
    const rect = this.joystickBase.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;

    const dist = Math.hypot(dx, dy);
    if (dist > this.maxRadius) {
      dx = (dx / dist) * this.maxRadius;
      dy = (dy / dist) * this.maxRadius;
    }

    this.joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    this.virtualVec.x = dx / this.maxRadius;
    this.virtualVec.y = -dy / this.maxRadius; // up is positive forward
  }

  _readGamepad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad) continue;
      const deadzone = 0.15;
      const lx = Math.abs(pad.axes[0] || 0) > deadzone ? pad.axes[0] : 0;
      const ly = Math.abs(pad.axes[1] || 0) > deadzone ? -(pad.axes[1]) : 0;
      const rx = Math.abs(pad.axes[2] || 0) > deadzone ? pad.axes[2] : 0;
      const ry = Math.abs(pad.axes[3] || 0) > deadzone ? pad.axes[3] : 0;
      const runBtn = Boolean(pad.buttons[0]?.pressed || pad.buttons[6]?.pressed || pad.buttons[10]?.pressed);
      return { lx, ly, rx, ry, runBtn };
    }
    return null;
  }

  consumeLookDelta() {
    const gp = this._readGamepad();
    const gpLookX = gp ? gp.rx * 14 : 0;
    const gpLookY = gp ? gp.ry * 10 : 0;

    const out = {
      x: this.lookDelta.x + gpLookX,
      y: this.lookDelta.y + gpLookY,
    };
    this.lookDelta.x = 0;
    this.lookDelta.y = 0;
    return out;
  }

  getMovement() {
    let kbX = 0;
    let kbY = 0;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) kbY += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) kbY -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kbX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kbX += 1;

    const kbLen = Math.hypot(kbX, kbY);
    if (kbLen > 1) {
      kbX /= kbLen;
      kbY /= kbLen;
    }

    const gp = this._readGamepad();
    const gpX = gp ? gp.lx : 0;
    const gpY = gp ? gp.ly : 0;

    const moveX = Math.max(-1, Math.min(1, kbX + this.virtualVec.x + gpX));
    const moveY = Math.max(-1, Math.min(1, kbY + this.virtualVec.y + gpY));
    const magnitude = Math.min(1, Math.hypot(moveX, moveY));

    const shiftHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const stickRun = Math.hypot(this.virtualVec.x, this.virtualVec.y) > 0.78 || (gp && Math.hypot(gpX, gpY) > 0.82);
    const isRunning = magnitude > 0.1 && (shiftHeld || this.runButtonHeld || (gp && gp.runBtn) || stickRun);

    return {
      moveX,
      moveY,
      magnitude,
      isRunning,
    };
  }
}
