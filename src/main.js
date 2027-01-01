import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { AudioManager } from './audio/AudioManager.js';
import { JoystickController } from './controls/JoystickController.js';
import {
  NightForestWorld,
  ROAD_LENGTH,
  GATE_Z,
  MANSION_Z,
  MANSION_OFFSET_X,
  getRoadCenterX,
} from './scenes/NightForestWorld.js';
import { CutscenePlayer } from './ui/CutscenePlayer.js';
import { HospitalEndingScene } from './scenes/HospitalEndingScene.js';

const STATE = {
  LOADING: 'LOADING',
  INTRO: 'INTRO',
  DRIVING: 'DRIVING',
  CUTSCENE: 'CUTSCENE',
  ON_FOOT: 'ON_FOOT',
};

class HorrorGame {
  constructor() {
    this.state = STATE.LOADING;

    // DOM references
    this.canvas = document.getElementById('game-canvas');
    this.loadingOverlay = document.getElementById('loading-overlay');
    this.loadingStatus = document.getElementById('loading-status');
    this.loadingBarFill = document.getElementById('loading-bar-fill');

    this.introLogoOverlay = document.getElementById('intro-logo-overlay');
    this.introBhoyOverlay = document.getElementById('intro-bhoy-overlay');
    this.introVideoOverlay = document.getElementById('intro-video-overlay');
    this.introVideo = document.getElementById('intro-video');
    this.skipIntroVideoBtn = document.getElementById('skip-intro-video-btn');

    this.hud = document.getElementById('hud');
    this.hudDefaultTop = document.getElementById('hud-default-top');
    this.hudPhaseLabel = document.getElementById('hud-phase-label');
    this.hudObjective = document.getElementById('hud-objective');
    this.hudChecklist = document.getElementById('hud-checklist');
    this.checklistTitle = document.getElementById('checklist-title');
    this.checklistCount = document.getElementById('checklist-count');
    this.checklistItems = document.getElementById('checklist-items');
    this.dollChecklist = document.getElementById('doll-checklist');
    this.hudChecklistHint = document.getElementById('hud-checklist-hint');
    this.manuscriptOverlay = document.getElementById('manuscript-overlay');
    this.manuscriptImg = document.getElementById('manuscript-img');
    this.blinkOverlay = document.getElementById('blink-overlay');
    this.glitchFlashOverlay = document.getElementById('glitch-flash-overlay');
    this.killSwishOverlay = document.getElementById('kill-swish-overlay');
    this.deathScreen = document.getElementById('death-screen');
    this.respawnBtn = document.getElementById('respawn-btn');
    this.startAgainBtn = document.getElementById('start-again-btn');
    this.catchAnim = null;
    this.deathSpot = null;
    this.hasReadManuscript = false;
    this.hasDiscoveredManuscript3 = false;
    this.manuscriptOpen = false;
    this.studyPortraitBlinkState = 'idle';
    this.studyPortraitWatchTimer = 0;
    this.portraitWhisperActive = false;
    this.crowbarGlitchTriggered = false;
    this.crowbarGlitchTimer = 0;
    this.savedFlashlightBeforeGlitch = true;
    this.dollHauntStage = 0;
    this.hallExitX = null;
    this.blockedRoomStayTimer = 0;
    this.chasePhase = 'idle';
    this.puppetAwakened = false;
    this.chaseStandTimer = 0;
    this.chaseWalkPhase = 0;
    this.playerBreadcrumbs = [];
    this.collectedArtifacts = new Set();
    this.collectedKeys = new Set();
    this.dollHiddenInManor = false;
    this.dollDeliveryTimer = 0;
    this.dollDeliveredToPuja = false;
    this.dollNoticeTimer = 0;
    this.dollNoticeMsg = '';
    this.raycaster = new THREE.Raycaster();
    this.hideState = null;
    this.arrivalAuto = false;
    this.arrivalStoppedTimer = 0;
    this.rideTelemetry = document.getElementById('ride-telemetry');
    this.footTelemetry = document.getElementById('foot-telemetry');
    this.hudSpeed = document.getElementById('hud-speed');
    this.hudEta = document.getElementById('hud-eta');
    this.hudDist = document.getElementById('hud-dist');
    this.hudStance = document.getElementById('hud-stance');
    this.staminaFill = document.getElementById('stamina-fill');
    this.joystickLabel = document.getElementById('joystick-label');
    this.controlsHint = document.getElementById('controls-hint');

    this.fastForwardBtn = document.getElementById('fast-forward-btn');
    this.headlightBtn = document.getElementById('headlight-btn');
    this.flashlightBtn = document.getElementById('flashlight-btn');
    this.runHoldBtn = document.getElementById('run-hold-btn');
    this.openDoorBtn = document.getElementById('open-door-btn');
    this.hideBtn = document.getElementById('hide-btn');
    this.cupboardBtn = document.getElementById('cupboard-btn');
    this.pryBtn = document.getElementById('pry-btn');
    this.readBtn = document.getElementById('read-btn');
    this.collectBtn = document.getElementById('collect-btn');
    this.throwBtn = document.getElementById('throw-btn');
    this.crowbarPryOverlay = document.getElementById('crowbar-pry-overlay');
    this.climaxFlashOverlay = document.getElementById('climax-flash-overlay');
    this.climaxThrowHud = document.getElementById('climax-throw-hud');
    this.climaxThrowCountEl = document.getElementById('climax-throw-count');
    this.climaxThrowTimerEl = document.getElementById('climax-throw-timer');
    this.endingHudOverlay = document.getElementById('ending-hud-overlay');
    this.endingSubtitle = document.getElementById('ending-subtitle');
    this.endingActions = document.getElementById('ending-actions');
    this.dreamGifOverlay = document.getElementById('dream-gif-overlay');
    this.endingTheEnd = document.getElementById('ending-the-end');
    this.victoryPlayAgainBtn = document.getElementById('victory-play-again-btn');
    this.hasCrowbar = false;
    this.isPryingDoor = false;
    this.climaxState = null;
    this.drawerBtns = document.getElementById('drawer-btns');
    this.drawerBtn0 = document.getElementById('drawer-btn-0');
    this.drawerBtn1 = document.getElementById('drawer-btn-1');
    this.drawerBtn2 = document.getElementById('drawer-btn-2');
    this.scooterCockpit = document.getElementById('scooter-cockpit');
    this.dashNeedle = document.getElementById('dash-needle');
    this.dashOdo = document.getElementById('dash-odo');
    this.accelPedal = document.getElementById('accel-pedal');
    this.throttleGrip = document.getElementById('throttle-grip');
    this.joystickZone = document.getElementById('joystick-zone');
    this.pedalHeld = false;
    this.gripHeld = false;

    // Three.js core (mobile-optimized renderer profile)
    this.isMobile =
      window.matchMedia?.('(pointer: coarse)').matches ||
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: !this.isMobile,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(
      this.isMobile ? 1 : Math.min(window.devicePixelRatio, 1.15)
    );
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.06, 1400);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.42,
      0.35,
      1.0
    );
    this.composer.addPass(this.bloomPass);

    this.audio = new AudioManager();
    this.controls = new JoystickController(
      this.canvas,
      document.getElementById('joystick-base'),
      document.getElementById('joystick-knob'),
      this.runHoldBtn
    );

    this.cutscene = new CutscenePlayer(
      document.getElementById('cutscene-overlay'),
      document.getElementById('cutscene-video'),
      document.getElementById('cutscene-canvas'),
      document.getElementById('cutscene-subtitle'),
      document.getElementById('skip-cutscene-btn')
    );

    this.world = new NightForestWorld(
      this.scene,
      (pct) => {
        this.loadingBarFill.style.width = `${pct}%`;
      },
      { isMobile: this.isMobile }
    );
    this.hospitalEnding = new HospitalEndingScene();

    // Gameplay state
    this.scooterPos = new THREE.Vector3(0, 0, 0);
    this.scooterSpeed = 0; // m/s (~20 m/s = 120s for 2400m)
    this.scooterYaw = 0;
    this.scooterSteerOffset = 0;
    this.headlightOn = true;

    this.playerPos = new THREE.Vector3(0, 1.65, GATE_Z - 4);
    this.playerYaw = 0;
    this.playerPitch = 0;
    this.lookYawOffset = 0;
    this.lookPitchOffset = 0;
    this.stamina = 100;
    this.bobTimer = 0;
    this.flashlightOn = true;
    this.interiorFloorY = 0.92;
    this.chandelierTriggered = false;
    this.openedRoomCount = 0;
    this.clockChimeTriggered = false;
    this.clockChimeNoticeTimer = 0;
    this.cupboardRevealed = false;

    this.lastTime = performance.now();

    this._bindUI();
    this._init();
  }

  _bindUI() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.composer?.setSize(window.innerWidth, window.innerHeight);
      this.hospitalEnding?.resize(window.innerWidth, window.innerHeight);
    });

    const unlockOnGesture = () => {
      this.audio.unlockAndStartAmbience().catch(() => {});
      if (this.introVideo && !this.introVideo.paused && this.introVideo.muted) {
        this.introVideo.muted = false;
      }
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
    };
    window.addEventListener('pointerdown', unlockOnGesture);
    window.addEventListener('keydown', unlockOnGesture);

    this.fastForwardBtn.addEventListener('click', () => {
      if (this.state !== STATE.DRIVING) return;
      this.scooterPos.z = GATE_Z + 95;
      this.scooterPos.x = getRoadCenterX(this.scooterPos.z);
      this.scooterSteerOffset = 0;
    });

    const toggleLight = () => {
      if (this.state === STATE.DRIVING) {
        return;
      } else if (this.state === STATE.ON_FOOT) {
        this.flashlightOn = !this.flashlightOn;
        this.world.setFlashlightEnabled(this.flashlightOn);

    // Pre-compile standing demon puppet shaders/textures so activation has zero frame hitch
    const demonGrp = this.world.weepingRig?.standingDemonGroup;
    if (demonGrp && !this._puppetShadersWarmed) {
      this._puppetShadersWarmed = true;
      const prevVis = demonGrp.visible;
      demonGrp.visible = true;
      this.renderer.compile(this.scene, this.camera);
      demonGrp.visible = prevVis;
    }
        this.flashlightBtn.textContent = `Flashlight [F]: ${this.flashlightOn ? 'ON' : 'OFF'}`;
        this.headlightBtn.textContent = `LIGHT [F]: ${this.flashlightOn ? 'ON' : 'OFF'}`;
      }
    };

    if (this.accelPedal) {
      this.accelPedal.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.pedalHeld = true;
      });
    }
    if (this.throttleGrip) {
      this.throttleGrip.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.gripHeld = true;
      });
    }
    const releaseAccel = () => {
      this.pedalHeld = false;
      this.gripHeld = false;
    };
    window.addEventListener('pointerup', releaseAccel);
    window.addEventListener('pointercancel', releaseAccel);
    window.addEventListener('blur', releaseAccel);

    this.controls.onToggleLight = toggleLight;
    this.headlightBtn.addEventListener('click', toggleLight);
    this.flashlightBtn.addEventListener('click', toggleLight);

    const tryOpenDoor = () => {
      if (this.state !== STATE.ON_FOOT) return;

      // 1. Check front door when outside
      if (!this.world.doorOpened && !this.world.frontDoorLocked) {
        const cx = getRoadCenterX(GATE_Z);
        const nearFrontDoor =
          Math.abs(this.playerPos.z - MANSION_Z) < 3.4 &&
          this.playerPos.x <= cx + MANSION_OFFSET_X + 10.5;
        if (nearFrontDoor && this.world.openFrontDoor()) {
          this.audio.playDoorCreak();
          this.openDoorBtn.classList.add('hidden');
          this.hudPhaseLabel.textContent = 'Inside Plot No 6 Manor';
          this.hudObjective.textContent = 'Step inside the manor foyer — Phase 1 Complete!';
        }
        return;
      }

      // 2. Check nearest closed room door inside the manor
      const roomDoor = this.world.getNearestClosedDoor(
        this.playerPos.x,
        this.playerPos.z,
        this.interiorFloorY
      );
      if (roomDoor && roomDoor.locked) {
        this.hudObjective.textContent = 'This door is locked.';
        return;
      }
      if (roomDoor && this.world.openRoomDoor(roomDoor)) {
        this.audio.playDoorCreak();
        this.openDoorBtn.classList.add('hidden');
        if (!roomDoor.isUpper) {
          this.openedRoomCount += 1;
          if (this.openedRoomCount === 2 && !this.clockChimeTriggered) {
            this.clockChimeTriggered = true;
            this.clockChimeNoticeTimer = 6.0;
            this.audio.playClockChime();
            this.world.pushClockPendulum();
          }
        }
      }
    };

    this.controls.onOpenDoor = tryOpenDoor;
    this.openDoorBtn.addEventListener('click', tryOpenDoor);

    this.controls.onInteract = () => {
      if (this.state !== STATE.ON_FOOT || (!this.world.doorOpened && !this.world.frontDoorLocked)) return;
      const clockPos = this.world.getClockWorldPosition();
      if (clockPos && Math.hypot(this.playerPos.x - clockPos.x, this.playerPos.z - clockPos.z) < 3.4) {
        this.world.pushClockPendulum();
      }
    };

    this.controls.onToggleSwitch = () => {
      if (this.state !== STATE.ON_FOOT || (!this.world.doorOpened && !this.world.frontDoorLocked)) return;
      if (this.interiorFloorY < 3.5) return;
      const mansionBaseX = getRoadCenterX(GATE_Z) + MANSION_OFFSET_X;
      const lx = this.playerPos.x - mansionBaseX;
      const lz = this.playerPos.z - MANSION_Z;
      if (Math.hypot(lx - -7.15, lz - 9.25) < 2.6) {
        this.world.toggleUpperInnerLight();
      }
    };

    this.controls.onRingBell = () => {
      if (this.state !== STATE.ON_FOOT || (!this.world.doorOpened && !this.world.frontDoorLocked)) return;
      if (this.interiorFloorY >= 3.5) return;
      const mansionBaseX = getRoadCenterX(GATE_Z) + MANSION_OFFSET_X;
      const lx = this.playerPos.x - mansionBaseX;
      const lz = this.playerPos.z - MANSION_Z;
      if (Math.hypot(lx - -22.5, lz - -2.5) < 3.6) {
        this.world.ringPujaBell();
        this.audio.playTempleBell();
      }
    };

    this.controls.onToggleDrawer = (drawerIndex) => {
      if (this.state !== STATE.ON_FOOT || (!this.world.doorOpened && !this.world.frontDoorLocked)) return;
      const shelf = this.world.getNearestDrawerShelf(
        this.playerPos.x,
        this.playerPos.z,
        this.interiorFloorY
      );
      if (shelf) {
        const res = this.world.toggleShelfDrawer(shelf, drawerIndex, (keyId) =>
          this.collectedKeys.has(keyId)
        );
        if (res?.locked) {
          const label = res.requiredKey === 'silver' ? 'Silver Key' : 'Gold Key';
          this.dollNoticeTimer = 3.5;
          this.dollNoticeMsg = `Drawer is locked — find the ${label}!`;
          this.hudObjective.textContent = this.dollNoticeMsg;
        } else if (res?.unlockedNow) {
          this.audio.playDoorCreak();
          this.dollNoticeTimer = 3.0;
          this.dollNoticeMsg = 'Unlocked the drawer!';
        }
      }
    };

    this.controls.onToggleHide = () => {
      if (
        this.state !== STATE.ON_FOOT ||
        (!this.world.doorOpened && !this.world.frontDoorLocked) ||
        this.manuscriptOpen
      ) {
        return;
      }
      if (this.hideState) {
        if (this.hideState.phase === 'hiding') {
          const spot = this.hideState.spot;
          if (spot.type === 'almirah') {
            this.world.setAlmirahDoorState(spot, 1);
          }
          this.hideState = {
            spot,
            phase: 'exiting',
            timer: 0,
            startX: this.playerPos.x,
            startZ: this.playerPos.z,
            startEyeY: spot.insideEyeY,
            startYaw: this.playerYaw,
          };
        }
        return;
      }
      const spot = this.world.getNearestHideSpot(
        this.playerPos.x,
        this.playerPos.z,
        this.interiorFloorY
      );
      if (!spot) return;
      if (spot.type === 'almirah') {
        this.world.setAlmirahDoorState(spot, 1);
      }
      this.hideState = {
        spot,
        phase: 'entering',
        timer: 0,
        startX: this.playerPos.x,
        startZ: this.playerPos.z,
        startEyeY: this.interiorFloorY + 1.68,
        startYaw: this.playerYaw,
      };
    };

    if (this.hideBtn) {
      this.hideBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.controls.onToggleHide?.();
      });
    }
    if (this.cupboardBtn) {
      this.cupboardBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.controls.onToggleCupboard?.();
      });
    }
    this.controls.onPryDoor = () => {
      if (
        this.state !== STATE.ON_FOOT ||
        this.manuscriptOpen ||
        this.hideState ||
        this.isPryingDoor
      ) {
        return;
      }
      if (
        !this.hasCrowbar ||
        !this.world.isNearBlockedEscapeDoor(
          this.playerPos.x,
          this.playerPos.z,
          this.interiorFloorY
        )
      ) {
        return;
      }
      this.isPryingDoor = true;
      this.pryBtn?.classList.add('hidden');
      this.crowbarPryOverlay?.classList.remove('hidden');
      this.audio.playCupboardThud();
      setTimeout(() => {
        this.crowbarPryOverlay?.classList.add('hidden');
        if (this.world.pryOpenBlockedDoor()) {
          this.audio.playDoorCreak();
          this.dollNoticeTimer = 4.0;
          this.dollNoticeMsg = 'Pried open the Blocked Room door!';
        }
        this.isPryingDoor = false;
      }, 1450);
    };
    if (this.pryBtn) {
      this.pryBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.controls.onPryDoor?.();
      });
    }

    this.controls.onCollectArtifact = () => {
      if (
        this.state !== STATE.ON_FOOT ||
        (!this.world.doorOpened && !this.world.frontDoorLocked) ||
        this.manuscriptOpen ||
        this.hideState
      ) {
        return;
      }
      // Exception: Crowbar can be collected with C even before reading Manuscript 3 or awakening the puppet
      if (
        !this.hasCrowbar &&
        this.world.isNearCrowbar(this.playerPos.x, this.playerPos.z, this.interiorFloorY)
      ) {
        if (this.world.collectCrowbar()) {
          this.hasCrowbar = true;
          this.dollNoticeTimer = 5.0;
          this.dollNoticeMsg =
            'Picked up the Crowbar! Use [K] inside the Blocked Room to pry open the locked door.';
        }
        return;
      }
      // Silver / Gold keys can be collected with C only after reading the Puja Room manuscript
      const nearKey = this.hasDiscoveredManuscript3
        ? this.world.getNearestCollectibleKey(
            this.playerPos.x,
            this.playerPos.z,
            this.interiorFloorY
          )
        : null;
      if (nearKey && this.world.collectRitualKey(nearKey)) {
        this.collectedKeys.add(nearKey.id);
        this.dollNoticeTimer = 4.0;
        this.dollNoticeMsg = `Picked up the ${nearKey.label}!`;
        return;
      }
      if (!this.hasDiscoveredManuscript3 || !this.puppetAwakened) {
        return;
      }
      const canCollectDoll = this._hasAllFiveArtifacts() && !this.dollDeliveredToPuja;
      const target =
        this.world.getCollectibleArtifactInOpenDrawer(
          this.playerPos.x,
          this.playerPos.z,
          this.interiorFloorY
        ) ||
        (canCollectDoll
          ? this.world.getCollectibleSmallDoll(
              this.playerPos.x,
              this.playerPos.z,
              this.interiorFloorY
            )
          : null);
      if (!target || !this.world.collectArtifact(target)) return;

      this.collectedArtifacts.add(target.id);
      if (target.id === 'small_doll') {
        this.dollDeliveryTimer = 40.0;
        this.dollNoticeTimer = 3.5;
        this.dollNoticeMsg = 'Take the doll to the Puja Room within 40s!';
      } else if (this._hasAllFiveArtifacts()) {
        if (!this.dollHiddenInManor) {
          this.dollHiddenInManor = true;
          this.world.hideSmallDollRandomly();
        }
        this.dollNoticeTimer = 4.5;
        this.dollNoticeMsg = 'All 5 artifacts collected! Now find and collect the doll!';
      }
      this._refreshChecklistUI();
    };
    if (this.collectBtn) {
      this.collectBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.controls.onCollectArtifact?.();
      });
    }

    this.controls.onReadManuscript = () => {
      if (this.state !== STATE.ON_FOOT || (!this.world.doorOpened && !this.world.frontDoorLocked)) {
        return;
      }
      if (this.manuscriptOpen) {
        this._closeManuscript();
        return;
      }
      if (this.hideState) return;
      const ms = this.world.getNearestOpenManuscript(
        this.playerPos.x,
        this.playerPos.z,
        this.interiorFloorY
      );
      if (ms) {
        const src = ms.src || ms.mesh?.userData?.manuscriptSrc;
        const id = ms.id || ms.mesh?.userData?.manuscriptId || '';
        if (src) {
          this._openManuscript(src, id);
        }
      }
    };
    if (this.readBtn) {
      this.readBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.controls.onReadManuscript?.();
      });
    }

    this.controls.onThrowArtifact = () => {
      if (!this.climaxState || this.climaxState.phase !== 'throw_artifacts') return;
      if (this.climaxState.thrownCount >= 6) return;
      this.climaxState.thrownCount += 1;
      const mansionBaseX = getRoadCenterX(GATE_Z) + MANSION_OFFSET_X;
      this._spawnThrownArtifactProjectile(mansionBaseX);
      if (this.climaxThrowCountEl) {
        this.climaxThrowCountEl.textContent = `${this.climaxState.thrownCount} / 6 Thrown`;
      }
      if (this.climaxState.thrownCount >= 6) {
        this._triggerClimaxFlashAndBurn();
      }
    };
    if (this.throwBtn) {
      this.throwBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.controls.onThrowArtifact?.();
      });
    }
    if (this.victoryPlayAgainBtn) {
      this.victoryPlayAgainBtn.addEventListener('click', () => {
        window.location.reload();
      });
    }
    [this.drawerBtn0, this.drawerBtn1, this.drawerBtn2].forEach((btn, idx) => {
      btn?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.controls.onToggleDrawer?.(idx);
      });
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.climaxState?.phase === 'throw_artifacts') {
        this.controls.onThrowArtifact?.();
        return;
      }
      if (
        this.state !== STATE.ON_FOOT ||
        (!this.world.doorOpened && !this.world.frontDoorLocked) ||
        this.manuscriptOpen
      ) {
        return;
      }
      const ndc =
        document.pointerLockElement === this.canvas
          ? new THREE.Vector2(0, 0)
          : new THREE.Vector2(
              (e.clientX / window.innerWidth) * 2 - 1,
              -(e.clientY / window.innerHeight) * 2 + 1
            );
      this.raycaster.setFromCamera(ndc, this.camera);

      // 1. Check manuscripts in open drawers
      const msTargets = this.world.getManuscriptRayTargets();
      if (msTargets.length > 0) {
        const hits = this.raycaster.intersectObjects(msTargets, false);
        if (hits.length > 0 && hits[0].distance < 3.8) {
          const { manuscriptSrc, manuscriptId } = hits[0].object?.userData || {};
          if (manuscriptSrc) {
            this._openManuscript(manuscriptSrc, manuscriptId);
            return;
          }
        }
      }

      // 1b. Check crowbar pickup on the opposite upper corridor
      const crowbarTarget = this.world.getCrowbarRayTarget();
      if (crowbarTarget) {
        const cbHits = this.raycaster.intersectObject(crowbarTarget, true);
        if (cbHits.length > 0 && cbHits[0].distance < 4.2) {
          if (this.world.collectCrowbar()) {
            this.hasCrowbar = true;
            this.dollNoticeTimer = 5.0;
            this.dollNoticeMsg = 'Picked up the Crowbar! Use [K] inside the Blocked Room to pry open the locked door.';
            return;
          }
        }
      }
    });

    if (this.manuscriptOverlay) {
      this.manuscriptOverlay.addEventListener('click', () => this._closeManuscript());
    }
    if (this.respawnBtn) {
      this.respawnBtn.addEventListener('click', () => this._respawnAtDeathSpot());
    }
    if (this.startAgainBtn) {
      this.startAgainBtn.addEventListener('click', () => this._restartFromManorEntrance());
    }

    this.controls.onToggleCupboard = () => {
      if (this.state !== STATE.ON_FOOT || (!this.world.doorOpened && !this.world.frontDoorLocked)) return;
      if (this.interiorFloorY >= 3.5) return;
      const mansionBaseX = getRoadCenterX(GATE_Z) + MANSION_OFFSET_X;
      const lx = this.playerPos.x - mansionBaseX;
      const lz = this.playerPos.z - MANSION_Z;
      if (lz < -5.0 && Math.hypot(lx - -13.9, lz - -11.0) < 6.5) {
        const opened = this.world.toggleStudyCupboard();
        this.audio.playDoorCreak();
        if (opened) {
          this.cupboardRevealed = true;
          if (this.dollHauntStage === 0) {
            this.dollHauntStage = 1;
          }
          const pianoPos = this.world.getPianoWorldPosition();
          const pianoDist = pianoPos
            ? Math.hypot(this.playerPos.x - pianoPos.x, this.playerPos.z - pianoPos.z)
            : null;
          this.audio.playPianoStrum(pianoDist);
        }
      }
    };
  }

  async _init() {
    this.state = STATE.INTRO;
    const showBhoyThenLoad = () => {
      if (this.introBhoyOverlay) {
        this.introBhoyOverlay.classList.remove('hidden');
        setTimeout(() => {
          this.introBhoyOverlay?.classList.add('hidden');
          this._startLoadingAndVideo();
        }, 3500);
      } else {
        this._startLoadingAndVideo();
      }
    };

    if (this.introLogoOverlay) {
      this.introLogoOverlay.classList.remove('hidden');
      setTimeout(() => {
        this.introLogoOverlay?.classList.add('hidden');
        showBhoyThenLoad();
      }, 3500);
    } else {
      showBhoyThenLoad();
    }
  }

  async _startLoadingAndVideo() {
    try {
      this.loadingOverlay.classList.add('active');
      await this.world.build();
      this.world.attachFlashlightToCamera(this.camera);
      this.world.setFlashlightEnabled(false);

      this.loadingOverlay.classList.remove('active');

      // Position camera for subtle background preview behind intro video fade
      this.camera.position.set(0, 1.5, 2.2);
      this.camera.lookAt(0, 1.2, -30);

      requestAnimationFrame((t) => this._loop(t));
      this._playIntroVideoThenStart();
    } catch (err) {
      console.error(err);
      this.loadingStatus.textContent = `Error loading assets: ${err.message}`;
    }
  }

  _playIntroVideoThenStart() {
    if (!this.introVideoOverlay || !this.introVideo) {
      this._enterDrivingPhase();
      return;
    }
    let finished = false;
    const finishVideo = () => {
      if (finished) return;
      finished = true;
      this.introVideo.pause();
      this.introVideoOverlay.classList.add('fading-out');
      setTimeout(() => {
        this.introVideoOverlay?.classList.add('hidden');
        this.introVideoOverlay?.classList.remove('fading-out');
        this._enterDrivingPhase();
      }, 900);
    };

    if (this.skipIntroVideoBtn) {
      this.skipIntroVideoBtn.onclick = finishVideo;
    }
    this.introVideo.onended = finishVideo;
    this.introVideo.onerror = finishVideo;

    this.introVideoOverlay.classList.remove('hidden', 'fading-out');
    this.introVideo.currentTime = 0;
    this.introVideo.muted = false;
    this.introVideo.play().catch(() => {
      // Browser autoplay policy fallback: start muted and unmute on first user gesture
      this.introVideo.muted = true;
      this.introVideo.play().catch(() => finishVideo());
    });
  }

  _enterDrivingPhase() {
    this.state = STATE.DRIVING;
    this.scooterPos.set(getRoadCenterX(0), 0, 0);
    this.scooterSpeed = 10 / 3.6; // Starts at 10 km/h
    this.scooterSteerOffset = 0;
    this.lookYawOffset = 0;
    this.lookPitchOffset = 0;
    this.pedalHeld = false;
    this.gripHeld = false;

    this.hud.classList.remove('hidden');
    this.rideTelemetry.classList.remove('hidden');
    this.footTelemetry.classList.add('hidden');
    this.runHoldBtn.classList.add('hidden');
    this.headlightBtn.classList.add('hidden');
    if (this.joystickZone) this.joystickZone.classList.add('hidden');
    if (this.accelPedal) this.accelPedal.classList.remove('hidden');
    this.scooterCockpit.classList.remove('hidden');

    this.hudPhaseLabel.textContent = 'Riding Scooter to Plot No 6';
    this.hudObjective.textContent = 'Hold the Accelerator Pedal (or W / ↑) to ride faster to Plot No 6';
    this.controlsHint.textContent = 'Hold ACCEL Pedal / Right Grip / W / ↑: Accelerate • S / ↓: Slow';

    this.world.setHeadlightEnabled(true);
    this.world.setFlashlightEnabled(false);
    if (this.world.scooterMesh) this.world.scooterMesh.visible = false;
    this.audio.startScooterEngine();
  }

  _enterCutscenePhase() {
    this.state = STATE.CUTSCENE;
    this.hud.classList.add('hidden');
    this.scooterCockpit.classList.add('hidden');
    if (this.accelPedal) this.accelPedal.classList.add('hidden');
    this.pedalHeld = false;
    this.gripHeld = false;
    this.audio.stopScooterEngine();
    this.audio.playArrivalSting();

    if (document.pointerLockElement) {
      document.exitPointerLock();
    }

    // Frame the real 3D mansion & gate on Sneha's left from her stopped Vespa position
    const gateCx = getRoadCenterX(GATE_Z);
    this.camera.position.set(gateCx - 2.5, 1.65, this.scooterPos.z);
    this.camera.lookAt(gateCx + MANSION_OFFSET_X, 6.5, MANSION_Z);

    this.cutscene.playArrivalCutscene(() => {
      this._enterOnFootPhase();
    });
  }

  _enterOnFootPhase() {
    this.state = STATE.ON_FOOT;
    if (!this.isMobile) {
      this.canvas.classList.add('playing-locked');
      try {
        this.canvas.requestPointerLock?.();
      } catch {
        // Browser may require a user click to lock pointer
      }
    }

    // Park the Vespa at the corner where the village road branches left off the main road
    const gateCx = getRoadCenterX(GATE_Z);
    this.world.scooterGroup.position.set(gateCx - 4.0, 0, MANSION_Z + 4.8);
    this.world.scooterGroup.rotation.set(0, 0.4, 0);
    if (this.world.scooterMesh) this.world.scooterMesh.visible = true;
    this.world.setHeadlightEnabled(false);

    // Place Sneha at the start of the village road facing left toward the gate & front of the manor
    this.playerPos.set(gateCx - 5.8, 1.65, MANSION_Z);
    this.playerYaw = Math.PI / 2;
    this.playerPitch = 0.04;
    this.stamina = 100;

    this.world.setFlashlightEnabled(this.flashlightOn);

    // Pre-compile standing demon puppet shaders/textures so activation has zero frame hitch
    const demonGrp = this.world.weepingRig?.standingDemonGroup;
    if (demonGrp && !this._puppetShadersWarmed) {
      this._puppetShadersWarmed = true;
      const prevVis = demonGrp.visible;
      demonGrp.visible = true;
      this.renderer.compile(this.scene, this.camera);
      demonGrp.visible = prevVis;
    }

    this.hud.classList.remove('hidden');
    this.rideTelemetry.classList.add('hidden');
    this.footTelemetry.classList.remove('hidden');
    this.runHoldBtn.classList.remove('hidden');
    this.headlightBtn.classList.remove('hidden');
    if (this.joystickZone) this.joystickZone.classList.remove('hidden');
    if (this.accelPedal) this.accelPedal.classList.add('hidden');
    this.scooterCockpit.classList.add('hidden');

    this.hudPhaseLabel.textContent = 'On Foot — Village Lane to Plot No 6';
    this.hudObjective.textContent = 'Walk down the village road through the Plot No 6 gate to the manor';
    this.joystickLabel.textContent = 'JOYSTICK: WALK (INNER) / RUN (OUTER)';
    this.controlsHint.textContent = 'Joystick / WASD: Walk • Outer Ring / Shift: Run • Mouse: Look • F: Flashlight';
  }

  _updateDriving(dt) {
    const input = this.controls.getMovement();
    const look = this.controls.consumeLookDelta();

    // Speed-only controls: starts at 10 km/h, pedal/W/Up accelerates, release coasts back to 10 km/h
    const nearGateZone = this.scooterPos.z <= MANSION_Z + 28;
    const accelActive = this.pedalHeld || this.gripHeld || input.moveY > 0.15;
    if (this.accelPedal) {
      this.accelPedal.classList.toggle('pressed', accelActive);
    }

    const stopZ = MANSION_Z + 1.5;
    if (!this.arrivalAuto && this.scooterPos.z <= MANSION_Z + 28) {
      this.arrivalAuto = true;
      this.arrivalStoppedTimer = 0;
      this.hudObjective.textContent = 'Arriving at Plot No 6, Mirzapur...';
    }

    const baseSpeedMs = 10 / 3.6;
    const maxSpeedMs = 160 / 3.6;
    if (this.arrivalAuto) {
      const distToStop = Math.max(0, this.scooterPos.z - stopZ);
      const targetSpeed = distToStop > 0.6 ? Math.min(this.scooterSpeed, Math.max(1.2, distToStop * 0.65)) : 0;
      this.scooterSpeed += (targetSpeed - this.scooterSpeed) * Math.min(1, dt * 3.8);
      if (distToStop <= 0.6) {
        this.scooterSpeed = Math.max(0, this.scooterSpeed - 4.5 * dt);
      }

      const turnProgress = Math.max(0, Math.min(1, 1 - distToStop / 16));
      const desiredYaw = turnProgress * (Math.PI * 0.42);
      this.scooterYaw += (desiredYaw - this.scooterYaw) * Math.min(1, dt * 4.5);

      this.scooterPos.z = Math.max(
        stopZ,
        this.scooterPos.z - Math.max(0.25, Math.cos(this.scooterYaw)) * this.scooterSpeed * dt
      );
      this.scooterPos.x = getRoadCenterX(this.scooterPos.z) - turnProgress * 3.8;
    } else {
      if (nearGateZone && input.moveY < -0.15) {
        this.scooterSpeed = Math.max(0, this.scooterSpeed - (45 / 3.6) * dt);
      } else if (accelActive) {
        this.scooterSpeed = Math.min(maxSpeedMs, this.scooterSpeed + (34 / 3.6) * dt);
      } else {
        const decelMs = (22 / 3.6) * dt;
        if (this.scooterSpeed > baseSpeedMs) {
          this.scooterSpeed = Math.max(baseSpeedMs, this.scooterSpeed - decelMs);
        } else {
          this.scooterSpeed = Math.min(baseSpeedMs, this.scooterSpeed + decelMs);
        }
      }

      if (this.scooterPos.z <= GATE_Z + 45 && this.scooterPos.z > MANSION_Z + 12) {
        this.hudObjective.textContent = 'Plot No 6 is on your left — Hold S / ↓ to stop in front of the gate';
      }

      // Automatic road-following (no lateral steering controls)
      this.scooterSteerOffset = 0;

      // Advance along -Z
      const prevZ = this.scooterPos.z;
      this.scooterPos.z -= this.scooterSpeed * dt;
      const roadX = getRoadCenterX(this.scooterPos.z);
      const prevRoadX = getRoadCenterX(prevZ);
      const roadSlopeX = (roadX - prevRoadX) / Math.min(-0.001, this.scooterPos.z - prevZ);

      this.scooterPos.x = roadX;
      const targetYaw = Math.atan(roadSlopeX);
      this.scooterYaw += (targetYaw - this.scooterYaw) * Math.min(1, dt * 6);
    }

    // Position scooter in world
    this.world.scooterGroup.position.copy(this.scooterPos);
    this.world.scooterGroup.rotation.set(0, this.scooterYaw, 0);

    // First-person eye view on the Vespa
    this.lookYawOffset = Math.max(-1.0, Math.min(1.0, this.lookYawOffset - look.x * 0.0022));
    this.lookPitchOffset = Math.max(-0.45, Math.min(0.45, this.lookPitchOffset - look.y * 0.0022));
    this.lookYawOffset *= 1 - Math.min(1, dt * 0.6);

    const vib = Math.sin(performance.now() * 0.045) * 0.006 * (this.scooterSpeed / 20);
    const eyeLocal = new THREE.Vector3(0, 1.46 + vib, 0.22);
    eyeLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.scooterYaw);

    this.camera.position.copy(this.scooterPos).add(eyeLocal);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.scooterYaw + this.lookYawOffset;
    this.camera.rotation.x = -0.05 + this.lookPitchOffset;
    this.camera.rotation.z = 0;

    // Audio & HUD telemetry
    const speedKmh = Math.round(this.scooterSpeed * 3.6);
    this.audio.updateScooterEngine(speedKmh);
    const remaining = Math.max(0, Math.round(this.scooterPos.z - MANSION_Z));
    const etaSec = Math.ceil(remaining / Math.max(1, this.scooterSpeed));
    const mins = String(Math.floor(etaSec / 60)).padStart(2, '0');
    const secs = String(etaSec % 60).padStart(2, '0');

    this.hudSpeed.textContent = String(speedKmh);
    this.hudDist.textContent = String(remaining);
    this.hudEta.textContent = `${mins}:${secs}`;

    // Animate scooter dashboard, speedometer needle & live odometer
    if (this.scooterCockpit) {
      const bumpY = vib * 260;
      const accelShift = accelActive ? 3 : 0;
      this.scooterCockpit.style.transform = `translateX(-50%) translateY(${bumpY + accelShift}px)`;
    }
    if (this.dashNeedle) {
      const needleDeg = 160 + (Math.min(160, Math.max(0, speedKmh)) / 160) * 220;
      this.dashNeedle.style.transform = `rotate(${needleDeg}deg)`;
    }
    if (this.dashOdo) {
      const riddenKm = Math.max(0, -this.scooterPos.z) / 1000;
      this.dashOdo.textContent = String(Math.floor(12567 + riddenKm)).padStart(6, '0');
    }

    if (this.arrivalAuto && this.scooterSpeed <= 0.15 && this.scooterPos.z <= stopZ + 0.8) {
      this.scooterSpeed = 0;
      this.audio.updateScooterEngine(0);
      this.hudSpeed.textContent = '0';
      if (this.dashNeedle) {
        this.dashNeedle.style.transform = 'rotate(160deg)';
      }
      this.arrivalStoppedTimer += dt;
      if (this.arrivalStoppedTimer >= 0.5) {
        this._enterCutscenePhase();
      }
    }
  }

  _updateOnFoot(dt) {
    if (this.climaxState) {
      const mansionBaseX = getRoadCenterX(GATE_Z) + MANSION_OFFSET_X;
      this._updateClimax(dt, mansionBaseX);
      return;
    }

    const input = this.controls.getMovement();
    const look = this.controls.consumeLookDelta();

    this.playerYaw -= look.x * 0.0026;
    this.playerPitch = Math.max(-1.15, Math.min(1.15, this.playerPitch - look.y * 0.0024));

    const isMoving = !this.hideState && input.magnitude > 0.08;
    const wantsRun = input.isRunning && this.stamina > 2;
    const speed = !isMoving ? 0 : wantsRun ? 7.2 : 3.6;

    if (wantsRun && isMoving) {
      this.stamina = Math.max(0, this.stamina - 22 * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + 16 * dt);
    }

    if (isMoving) {
      const forward = new THREE.Vector3(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
      const right = new THREE.Vector3(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));

      const moveDir = new THREE.Vector3()
        .addScaledVector(forward, input.moveY)
        .addScaledVector(right, input.moveX);

      if (moveDir.lengthSq() > 0.001) {
        moveDir.normalize();
        this.playerPos.addScaledVector(moveDir, speed * dt);
      }

      this.bobTimer += dt * (wantsRun ? 13 : 7.8);
      this.audio.playFootstep(wantsRun);
    } else {
      this.bobTimer = 0;
      this.audio.stopFootsteps();
    }

    // Keep Sneha within the left-side Plot No 6 courtyard; allow walking up the front steps & inside when door is open
    const cx = getRoadCenterX(GATE_Z);
    const mansionBaseX = cx + MANSION_OFFSET_X;

    if (this.hideState) {
      this.audio.stopFootsteps();
      const hs = this.hideState;
      const spot = hs.spot;
      const targetX = mansionBaseX + (hs.phase === 'exiting' ? spot.exitX : spot.insideX);
      const targetZ = MANSION_Z + (hs.phase === 'exiting' ? spot.exitZ : spot.insideZ);
      const targetEyeY = hs.phase === 'exiting' ? this.interiorFloorY + 1.68 : spot.insideEyeY;

      if (hs.phase === 'entering' || hs.phase === 'exiting') {
        hs.timer = Math.min(1, hs.timer + dt / 0.55);
        const t = hs.timer * hs.timer * (3 - 2 * hs.timer);
        this.playerPos.x = hs.startX + (targetX - hs.startX) * t;
        this.playerPos.z = hs.startZ + (targetZ - hs.startZ) * t;
        const eyeY = hs.startEyeY + (targetEyeY - hs.startEyeY) * t;
        if (hs.phase === 'entering') {
          let diff = ((spot.insideYaw - hs.startYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (diff < -Math.PI) diff += Math.PI * 2;
          this.playerYaw = hs.startYaw + diff * t;
          this.playerPitch *= 1 - t;
        }
        this.camera.position.set(this.playerPos.x, eyeY, this.playerPos.z);
        if (hs.timer >= 1) {
          if (hs.phase === 'entering') {
            hs.phase = 'hiding';
            if (spot.type === 'almirah') {
              this.world.setAlmirahDoorState(spot, 0.085);
            }
          } else {
            if (spot.type === 'almirah') {
              this.world.setAlmirahDoorState(spot, 0);
            }
            this.hideState = null;
            this.audio.stopHeartbeat();
          }
        }
      } else {
        this.playerPos.x = targetX;
        this.playerPos.z = targetZ;
        let yawDelta = ((this.playerYaw - spot.insideYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
        yawDelta = Math.max(-0.45, Math.min(0.45, yawDelta));
        this.playerYaw = spot.insideYaw + yawDelta;
        this.playerPitch = Math.max(-0.25, Math.min(0.25, this.playerPitch));
        this.camera.position.set(targetX, spot.insideEyeY, targetZ);
      }

      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.playerYaw;
      this.camera.rotation.x = this.playerPitch;
      this.camera.rotation.z = 0;
      const hideMsg = hs?.phase === 'hiding' ? 'Press H to come out' : 'Hiding...';
      this.hudObjective.textContent = hideMsg;
      if (this.hasReadManuscript && this.hudChecklistHint) {
        this.hudChecklistHint.textContent = hideMsg;
        this.hudChecklistHint.classList.remove('hidden');
      }
      if (this.hideBtn) {
        this.hideBtn.textContent = hs?.phase === 'hiding' ? 'COME OUT [H]' : 'HIDING...';
        this.hideBtn.classList.remove('hidden');
      }
      this.cupboardBtn?.classList.add('hidden');
      this.pryBtn?.classList.add('hidden');
      this.readBtn?.classList.add('hidden');
      this.collectBtn?.classList.add('hidden');
      this.throwBtn?.classList.add('hidden');
      this.drawerBtns?.classList.add('hidden');
      this.openDoorBtn.classList.add('hidden');
      this.hudStance.textContent = 'HIDING';
      if (this.chasePhase === 'chasing' && this.world.weepingFigureGroup) {
        this.audio.playHeartbeat(0.92);
        const mbx = getRoadCenterX(GATE_Z) + MANSION_OFFSET_X;
        this._updatePuppetChase(dt, mbx, this.playerPos.x - mbx, this.playerPos.z - MANSION_Z, false, false);
      }
      return;
    }

    const onStairsCorridor = Math.abs(this.playerPos.z - MANSION_Z) < 3.2;
    const insideManor =
      this.world.frontDoorLocked ||
      (this.world.doorOpened &&
        this.world.doorAnimProgress >= 0.25 &&
        (this.playerPos.x < mansionBaseX + 7.0 ||
          (this.playerPos.z > MANSION_Z + 5.2 && this.playerPos.x < mansionBaseX + 7.5)));

    this.world.setInteriorMode(insideManor);
    this.audio.setInsideMansion(insideManor);

    let minX = mansionBaseX + 11.5;
    let maxX = cx + 4;
    if (insideManor) {
      const lx = this.playerPos.x - mansionBaseX;
      const lz = this.playerPos.z - MANSION_Z;
      if (this.interiorFloorY >= 4.45) {
        // First-Floor U-shaped Wrap-Around Gallery bounds & open upper room
        if (lz > 5.2) {
          const inAdjoining = lx < -7.2;
          const nearInnerDoor = this.world.isRoomOpen('upper_inner_right') && lz > 7.1 && lz < 8.9;
          minX = inAdjoining || nearInnerDoor ? mansionBaseX - 11.6 : mansionBaseX - 6.75;
          maxX = inAdjoining && !nearInnerDoor ? mansionBaseX - 7.75 : mansionBaseX - 1.75;
        } else {
          const inWing = Math.abs(lz) >= 3.3;
          const onSplitLanding = Math.abs(lz) < 3.3 && lx >= -16.25;
          minX = mansionBaseX - 18.3;
          maxX = inWing ? mansionBaseX + 1.55 : onSplitLanding ? mansionBaseX - 14.4 : mansionBaseX - 16.25;
        }
      } else if (this.interiorFloorY >= 3.5) {
        // On central split staircase — prevent stepping off split arms (|lz|>1.35) into mid-air
        const onSplitArms = Math.abs(lz) > 1.38;
        minX = mansionBaseX - 16.05;
        maxX = onSplitArms ? mansionBaseX - 14.55 : mansionBaseX - 9.8;
      } else if (lz > 5.2 && lx > 0) {
        // Inside Colonial Kitchen (x: +0.2 to +7.2)
        minX = mansionBaseX + 0.6;
        maxX = mansionBaseX + 6.65;
      } else if (lz > 5.2 && lx > -7.7 && lx < -3.2) {
        // Inside Room 1 (Child's Bedroom)
        minX = mansionBaseX - 7.1;
        maxX = mansionBaseX - 3.8;
      } else if (lz > 5.2 && lx <= -7.7) {
        // Inside Room 2 (Wide Master Bedroom)
        minX = mansionBaseX - 14.8;
        maxX = mansionBaseX - 8.2;
      } else if (lz < -5.2) {
        // Inside Room 3 (Enlarged Haunted Colonial Study)
        minX = mansionBaseX - 16.6;
        maxX = mansionBaseX - 10.3;
      } else if (
        (lx < -18.5 && lz >= -5.0 && lz <= 0.1) ||
        (lz >= -3.6 && lz <= -1.4 && this.world.isRoomOpen('room4'))
      ) {
        // Inside Room 4 (Haunted Puja Room) & doorway
        minX = mansionBaseX - 22.8;
      } else {
        minX = mansionBaseX - 18.2;
        if (this.world.frontDoorLocked || Math.abs(lz) >= 1.55) {
          maxX = mansionBaseX + 4.35;
        }
      }
    } else if (onStairsCorridor) {
      minX =
        this.world.doorOpened && this.world.doorAnimProgress >= 0.25
          ? mansionBaseX - 18.2
          : mansionBaseX + 7.4;
    }

    this.playerPos.x = Math.max(minX, Math.min(maxX, this.playerPos.x));
    if (insideManor) {
      const lx = this.playerPos.x - mansionBaseX;
      const lz = this.playerPos.z - MANSION_Z;
      if (this.interiorFloorY >= 4.45) {
        let minZ = MANSION_Z - 4.85;
        const nearUpperDoor =
          (this.world.isRoomOpen('upper_1_-4.2') && lx > -5.1 && lx < -3.3) ||
          (this.world.isRoomOpen('upper_1_-10.4') && lx > -11.3 && lx < -9.5);
        const inUpperRoom = this.playerPos.z > MANSION_Z + 5.2;
        let maxZ = nearUpperDoor || inUpperRoom ? MANSION_Z + 9.9 : MANSION_Z + 4.85;
        if (lx > -16.05) {
          if (lx <= -14.35 && Math.abs(lz) < 4.95) {
            minZ = MANSION_Z - 4.85;
            maxZ = MANSION_Z + 4.85;
          } else if (this.playerPos.z >= MANSION_Z) {
            minZ = MANSION_Z + 3.85;
            if (inUpperRoom && !nearUpperDoor) {
              minZ = MANSION_Z + 5.85;
            }
          } else {
            maxZ = MANSION_Z - 3.85;
          }
        }
        this.playerPos.z = Math.max(minZ, Math.min(maxZ, this.playerPos.z));
      } else if (this.interiorFloorY >= 3.5) {
        const spanZ = lx <= -14.55 ? 3.45 : 1.35;
        this.playerPos.z = Math.max(MANSION_Z - spanZ, Math.min(MANSION_Z + spanZ, this.playerPos.z));
      } else {
        const nearKitchenArch = lx > 0.5 && lx < 6.9;
        const nearRoom1Door = this.world.isRoomOpen('room1') && lx > -6.3 && lx < -4.7;
        const nearRoom2Door = this.world.isRoomOpen('room2') && lx > -10.3 && lx < -8.7;
        const nearRoom3Door = this.world.isRoomOpen('room3') && lx > -14.3 && lx < -12.7;
        const inSideRoomPosZ = this.playerPos.z > MANSION_Z + 5.2;
        const inSideRoomNegZ = this.playerPos.z < MANSION_Z - 5.2;

        const inPujaRoom = lx < -18.5;
        const maxZ = nearKitchenArch
          ? MANSION_Z + 12.6
          : inPujaRoom
            ? MANSION_Z - 0.55
            : nearRoom1Door || nearRoom2Door || inSideRoomPosZ
              ? MANSION_Z + (lx <= -7.7 ? 11.1 : 10.5)
              : MANSION_Z + 5.0;
        const minZ = inPujaRoom
          ? MANSION_Z - 4.7
          : nearRoom3Door || inSideRoomNegZ
            ? MANSION_Z - 11.8
            : MANSION_Z - 5.0;
        this.playerPos.z = Math.max(minZ, Math.min(maxZ, this.playerPos.z));
      }
    } else {
      this.playerPos.z = Math.max(MANSION_Z - 24, Math.min(MANSION_Z + 24, this.playerPos.z));
    }

    // Step up onto the porch stairs, interior ground floor, or climbable 2nd-floor staircase
    let eyeHeight = 1.65;
    const stairStart = mansionBaseX + 11.2;
    if (insideManor) {
      const targetFloorY = this.world.getInteriorFloorY(
        this.playerPos.x,
        this.playerPos.z,
        this.interiorFloorY
      );
      this.interiorFloorY += (targetFloorY - this.interiorFloorY) * Math.min(1, dt * 14);
      eyeHeight = this.interiorFloorY + 1.68;

      if (this.interiorFloorY >= 4.1) {
        this.hudPhaseLabel.textContent = 'First Floor Gallery — Plot No 6';
      } else {
        this.hudPhaseLabel.textContent = 'Inside Plot No 6 Manor';
      }

      // Twist: walking in front of the upper door above the kitchen triggers the chandelier crash!
      if (insideManor && this.interiorFloorY >= 3.5 && !this.chandelierTriggered) {
        const lx = this.playerPos.x - mansionBaseX;
        const lz = this.playerPos.z - MANSION_Z;
        if (Math.hypot(lx - -4.2, lz - 4.4) < 2.2) {
          this.chandelierTriggered = true;
          this.world.triggerChandelierFall();
        }
      }

      const clockPos = this.world.getClockWorldPosition();
      const distToClock = clockPos
        ? Math.hypot(this.playerPos.x - clockPos.x, this.playerPos.z - clockPos.z)
        : null;
      this.audio.updateClockTick(insideManor, distToClock, this.interiorFloorY < 3.5);

      const blx = this.playerPos.x - mansionBaseX;
      const blz = this.playerPos.z - MANSION_Z;
      if (
        !this.crowbarGlitchTriggered &&
        this.interiorFloorY >= 4.45 &&
        blz <= -3.3 &&
        Math.abs(blx - this.world.getCrowbarLocalX()) < 2.4
      ) {
        this.crowbarGlitchTriggered = true;
        this.crowbarGlitchTimer = 5.5;
        this.savedFlashlightBeforeGlitch = this.flashlightOn;
        this.world.setFlashlightEnabled(false);
        this.audio.playCupboardThud();
        const pianoPos = this.world.getPianoWorldPosition();
        const pianoDist = pianoPos
          ? Math.hypot(this.playerPos.x - pianoPos.x, this.playerPos.z - pianoPos.z)
          : null;
        this.audio.playPianoStrum(pianoDist);
        this.world.startCorridorDollLimelight(this.playerPos.x, this.playerPos.z, this.interiorFloorY);
        if (this.glitchFlashOverlay) {
          this.glitchFlashOverlay.classList.remove('hidden');
          setTimeout(() => this.glitchFlashOverlay?.classList.add('hidden'), 380);
        }
      }
      if (this.crowbarGlitchTimer > 0) {
        this.crowbarGlitchTimer -= dt;
        if (this.crowbarGlitchTimer <= 0) {
          this.crowbarGlitchTimer = 0;
          this.world.stopCorridorDollLimelight();
          this.world.setFlashlightEnabled(this.savedFlashlightBeforeGlitch ?? this.flashlightOn);
          if (this.glitchFlashOverlay) {
            this.glitchFlashOverlay.classList.remove('hidden');
            setTimeout(() => this.glitchFlashOverlay?.classList.add('hidden'), 380);
          }
        }
      }
      const inBlockedRoom =
        this.interiorFloorY >= 3.5 &&
        this.world.isRoomOpen('upper_inner_right') &&
        blx < -6.4 &&
        blz >= 5.2 &&
        blz <= 10.8;
      const nearChandelierDoor =
        this.interiorFloorY >= 3.5 && Math.hypot(blx - -4.2, blz - 4.4) < 2.6;
      const weepPos = this.world.getWeepingFigureWorldPosition();
      const distToWeep = weepPos
        ? Math.hypot(this.playerPos.x - weepPos.x, this.playerPos.z - weepPos.z)
        : null;
      this.audio.updateBlockedRoomWeeping(
        this.chasePhase === 'idle' && (inBlockedRoom || nearChandelierDoor),
        distToWeep
      );

      if (this.chasePhase === 'idle') {
        if (inBlockedRoom) {
          this.blockedRoomStayTimer += dt;
          if (this.blockedRoomStayTimer >= 10.0) {
            this.chasePhase = 'standing';
            this.puppetAwakened = true;
            this.chaseStandTimer = 0;
            this.audio.updateBlockedRoomWeeping(false);
            this.world.relocateKeysRandomly();
            this.playerBreadcrumbs = [{ x: blx, y: this.interiorFloorY, z: blz }];
          }
        } else {
          this.blockedRoomStayTimer = Math.max(0, this.blockedRoomStayTimer - dt * 0.5);
        }
      } else if (this.chasePhase === 'standing' && this.world.weepingFigureGroup) {
        this.chaseStandTimer += dt;
        const p = Math.min(1, this.chaseStandTimer / 2.2);
        const smoothP = p * p * (3 - 2 * p);
        this.world.setWeepingFigurePose(smoothP, 0);

        const fg = this.world.weepingFigureGroup;
        if (smoothP >= 0.3) {
          const targetYaw = Math.atan2(-(blx - fg.position.x), -(blz - fg.position.z));
          let diff = ((targetYaw - fg.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (diff < -Math.PI) diff += Math.PI * 2;
          fg.rotation.y += diff * Math.min(1, dt * 4.2);
        }

        if (p >= 1) {
          this.chasePhase = 'chasing';
          this.audio.playCreepyChaseMusic();
          if (!this.world.frontDoorLocked) {
            this.world.lockFrontDoor();
            this.audio.playCupboardThud();
          }
        }
      } else if (this.chasePhase === 'chasing' && this.world.weepingFigureGroup) {
        this._updatePuppetChase(dt, mansionBaseX, blx, blz, isMoving, wantsRun);
      }

      if (this.clockChimeNoticeTimer > 0) {
        this.clockChimeNoticeTimer = Math.max(0, this.clockChimeNoticeTimer - dt);
      }

      if (this.studyPortraitBlinkState === 'idle') {
        if (this.world.isLookingAtStudyDollPortrait(this.camera, this.playerPos, this.interiorFloorY)) {
          this.studyPortraitWatchTimer += dt;
          if (this.studyPortraitWatchTimer >= 0.75) {
            this._triggerEyeBlinkPortraitSwap();
          }
        } else {
          this.studyPortraitWatchTimer = Math.max(0, this.studyPortraitWatchTimer - dt * 0.5);
        }
      } else if (this.portraitWhisperActive && this.chasePhase !== 'caught') {
        const slx = this.playerPos.x - mansionBaseX;
        const slz = this.playerPos.z - MANSION_Z;
        const nearPortrait =
          this.interiorFloorY < 3.5 &&
          slz < -5.2 &&
          Math.hypot(slx - -13.5, slz - -10.8) < 3.8;
        if (!nearPortrait) {
          this.portraitWhisperActive = false;
          this.audio.stopWhisper();
        }
      }

      if (this.interiorFloorY < 3.5) {
        const hlx = this.playerPos.x - mansionBaseX;
        const hlz = this.playerPos.z - MANSION_Z;
        if (this.dollHauntStage === 1 && hlz < -5.5 && hlz >= -7.8) {
          this.dollHauntStage = 2;
          this.audio.playCupboardThud();
          this.world.moveStudyDollToFloor();
        } else if (this.dollHauntStage === 2 && hlz > -4.8) {
          if (this.hallExitX === null) {
            this.hallExitX = hlx;
          } else if (Math.abs(hlx - this.hallExitX) >= 1.15) {
            this.dollHauntStage = 3;
            this.audio.playDoorCreak();
            this.world.moveStudyDollToDoorpost();
          }
        } else if (
          this.dollHauntStage === 3 &&
          this.world.isLookingAtDoorpostDoll(this.camera, this.playerPos, this.interiorFloorY)
        ) {
          this.dollHauntStage = 4;
          const pianoPos = this.world.getPianoWorldPosition();
          const pianoDist = pianoPos
            ? Math.hypot(this.playerPos.x - pianoPos.x, this.playerPos.z - pianoPos.z)
            : null;
          this.audio.playPianoStrum(pianoDist);
        } else if (
          this.dollHauntStage === 4 &&
          !this.dollHiddenInManor &&
          Math.hypot(hlx - -12.95, hlz - -5.32) > 4.2
        ) {
          // Doll does not stay at the doorpost — she hides randomly in the manor
          this.dollHiddenInManor = true;
          this.world.hideSmallDollRandomly();
        }

        // 40-second countdown to deliver the collected doll to the Puja Room
        if (this.dollNoticeTimer > 0) {
          this.dollNoticeTimer = Math.max(0, this.dollNoticeTimer - dt);
        }
        if (this.dollDeliveryTimer > 0 && !this.dollDeliveredToPuja) {
          const inPuja =
            this.interiorFloorY < 3.5 && hlx < -18.5 && hlz >= -5.2 && hlz <= 0.2;
          if (inPuja) {
            this.dollDeliveredToPuja = true;
            this.dollDeliveryTimer = 0;
            this.dollNoticeTimer = 6.0;
            this.dollNoticeMsg = 'You brought the doll to the Puja Room! The main front door is now open — escape outside!';
            this.world.unlockAndOpenFrontDoor();
            this.audio.playDoorCreak();
            this.audio.stopCreepyChaseMusic();
          } else {
            this.dollDeliveryTimer -= dt;
            if (this.dollDeliveryTimer <= 0) {
              this.dollDeliveryTimer = 0;
              this.collectedArtifacts.delete('small_doll');
              this.world.hideSmallDollRandomly();
              this._refreshChecklistUI();
              this.dollNoticeTimer = 4.5;
              this.dollNoticeMsg = 'Time up! The doll vanished back into the manor!';
            }
          }
        }
      }

      const nearestRoomDoor = this.world.getNearestClosedDoor(
        this.playerPos.x,
        this.playerPos.z,
        this.interiorFloorY
      );
      const nearStudyCupboard =
        this.interiorFloorY < 3.5 &&
        this.playerPos.z - MANSION_Z < -5.0 &&
        Math.hypot(this.playerPos.x - mansionBaseX - -13.9, this.playerPos.z - MANSION_Z - -11.0) < 6.5;
      const nearbyHideSpot = this.world.getNearestHideSpot(
        this.playerPos.x,
        this.playerPos.z,
        this.interiorFloorY
      );

      if (this.hideBtn) {
        if (!nearestRoomDoor && nearbyHideSpot) {
          this.hideBtn.textContent =
            nearbyHideSpot.type === 'almirah' ? 'HIDE IN ALMIRAH [H]' : 'HIDE UNDER BED [H]';
          this.hideBtn.classList.remove('hidden');
        } else {
          this.hideBtn.classList.add('hidden');
        }
      }
      if (this.cupboardBtn) {
        if (!nearestRoomDoor && nearStudyCupboard) {
          this.cupboardBtn.textContent = this.world.studyCupboardOpen
            ? 'CLOSE ALMIRAH [O]'
            : 'OPEN ALMIRAH [O]';
          this.cupboardBtn.classList.remove('hidden');
        } else {
          this.cupboardBtn.classList.add('hidden');
        }
      }
      const nearBlockedEscapeDoor = this.world.isNearBlockedEscapeDoor(
        this.playerPos.x,
        this.playerPos.z,
        this.interiorFloorY
      );
      if (this.pryBtn) {
        if (!nearestRoomDoor && this.hasCrowbar && nearBlockedEscapeDoor && !this.isPryingDoor) {
          this.pryBtn.classList.remove('hidden');
        } else {
          this.pryBtn.classList.add('hidden');
        }
      }

      const nearbyShelf = this.world.getNearestDrawerShelf(
        this.playerPos.x,
        this.playerPos.z,
        this.interiorFloorY
      );
      if (this.drawerBtns) {
        if (!nearestRoomDoor && nearbyShelf) {
          this.drawerBtns.classList.remove('hidden');
        } else {
          this.drawerBtns.classList.add('hidden');
        }
      }

      if (nearestRoomDoor && nearestRoomDoor.locked) {
        this.openDoorBtn.classList.add('hidden');
        this.hudObjective.textContent = 'This door is locked.';
      } else if (nearestRoomDoor) {
        this.openDoorBtn.classList.remove('hidden');
        this.hudObjective.textContent = 'Press Ctrl+B (or click Open Door) to open this room';
      } else {
        this.openDoorBtn.classList.add('hidden');
        if (this.world.chandFalling) {
          this.hudObjective.textContent = 'What was that?! The chandelier just crashed!';
        } else if (this.clockChimeNoticeTimer > 0) {
          this.hudObjective.textContent = 'The Grandfather Clock is ringing...';
        } else if (
          this.interiorFloorY >= 3.5 &&
          Math.hypot(this.playerPos.x - mansionBaseX - -7.15, this.playerPos.z - MANSION_Z - 9.25) < 2.6
        ) {
          this.hudObjective.textContent = this.world.upperInnerLightOn
            ? 'Press Ctrl+1 to turn off the light switch'
            : 'Press Ctrl+1 to flip the light switch';
        } else if (
          this.interiorFloorY < 3.5 &&
          this.playerPos.z - MANSION_Z < -5.0 &&
          Math.hypot(this.playerPos.x - mansionBaseX - -13.9, this.playerPos.z - MANSION_Z - -11.0) < 6.5
        ) {
          this.hudObjective.textContent = this.world.studyCupboardOpen
            ? 'Press O to close the cupboard'
            : 'Press O to open the cupboard';
        } else {
          const canCollectDollPrompt = this._hasAllFiveArtifacts() && !this.dollDeliveredToPuja;
          const openArt =
            this.world.getCollectibleArtifactInOpenDrawer(
              this.playerPos.x,
              this.playerPos.z,
              this.interiorFloorY
            ) ||
            (canCollectDollPrompt
              ? this.world.getCollectibleSmallDoll(
                  this.playerPos.x,
                  this.playerPos.z,
                  this.interiorFloorY
                )
              : null);
          const openMs = this.world.getNearestOpenManuscript(
            this.playerPos.x,
            this.playerPos.z,
            this.interiorFloorY
          );
          const hideSpot = this.world.getNearestHideSpot(
            this.playerPos.x,
            this.playerPos.z,
            this.interiorFloorY
          );
          const nearCrowbar =
            !this.hasCrowbar &&
            this.world.isNearCrowbar(this.playerPos.x, this.playerPos.z, this.interiorFloorY);
          const nearKey = this.hasDiscoveredManuscript3
            ? this.world.getNearestCollectibleKey(
                this.playerPos.x,
                this.playerPos.z,
                this.interiorFloorY
              )
            : null;
          if (nearCrowbar) {
            this.hudObjective.textContent = 'Press C to collect the crowbar';
            this.collectBtn?.classList.remove('hidden');
            this.readBtn?.classList.add('hidden');
          } else if (nearKey) {
            this.hudObjective.textContent = `Press C to collect the ${nearKey.label}`;
            this.collectBtn?.classList.remove('hidden');
            this.readBtn?.classList.add('hidden');
          } else if (openArt && this.hasDiscoveredManuscript3 && this.puppetAwakened) {
            this.hudObjective.textContent = openArt.isSmallDoll
              ? 'Press C to collect the doll'
              : 'Press C to collect the artifact';
            this.collectBtn?.classList.remove('hidden');
            this.readBtn?.classList.add('hidden');
          } else if (openArt && this.hasDiscoveredManuscript3 && !this.puppetAwakened) {
            this.collectBtn?.classList.add('hidden');
            this.readBtn?.classList.add('hidden');
            this.hudObjective.textContent = 'Awaken the puppet in the upper Blocked Room before collecting';
          } else if (openMs) {
            this.collectBtn?.classList.add('hidden');
            this.readBtn?.classList.remove('hidden');
            this.hudObjective.textContent = 'Press R or click on the manuscript to read';
          } else if (nearBlockedEscapeDoor) {
            this.collectBtn?.classList.add('hidden');
            this.readBtn?.classList.add('hidden');
            this.hudObjective.textContent = this.hasCrowbar
              ? 'Press K to pry open the door with the crowbar'
              : 'Locked from inside — find the crowbar on the opposite upper corridor';
          } else if (hideSpot) {
            this.collectBtn?.classList.add('hidden');
            this.readBtn?.classList.add('hidden');
            this.hudObjective.textContent =
              hideSpot.type === 'almirah'
                ? 'Press H to hide inside the almirah'
                : `Press H to hide under ${hideSpot.label}`;
          } else if (
            this.interiorFloorY < 3.5 &&
            this.playerPos.x - mansionBaseX < -18.5 &&
            this.playerPos.z - MANSION_Z >= -5.2 &&
            this.playerPos.z - MANSION_Z <= 0.2 &&
            !this.hasDiscoveredManuscript3
          ) {
            this.collectBtn?.classList.add('hidden');
            this.readBtn?.classList.add('hidden');
            this.hudObjective.textContent =
              'Open the Puja shelf drawers (1, 2, 3) and read the manuscript';
          } else if (this.world.getNearestDrawerShelf(this.playerPos.x, this.playerPos.z, this.interiorFloorY)) {
            this.hudObjective.textContent = 'Press 1, 2, or 3 to open/close the 3 shelf drawers';
          } else if (
            this.interiorFloorY < 3.5 &&
            Math.hypot(this.playerPos.x - mansionBaseX - -22.5, this.playerPos.z - MANSION_Z - -2.5) < 3.6
          ) {
            this.hudObjective.textContent = 'Press Ctrl+2 to ring the bronze temple bell';
          } else if (distToClock !== null && distToClock < 3.2 && this.interiorFloorY < 3.5) {
            this.hudObjective.textContent = 'Press E to move the Grandfather Clock pendulum';
          } else if (
            this.world.frontDoorLocked &&
            this.interiorFloorY < 3.5 &&
            this.playerPos.x - mansionBaseX > 3.0 &&
            Math.abs(this.playerPos.z - MANSION_Z) < 2.4
          ) {
            this.hudObjective.textContent = 'The front door is locked! You cannot escape!';
          } else {
            this.hudObjective.textContent = 'Explore the ground floor, kitchen, rooms, and 1st-floor gallery';
          }
        }
      }

      if (this.hasReadManuscript && this.hudChecklistHint) {
        const msg = this.hudObjective.textContent;
        const isIdle = msg === 'Explore the ground floor, kitchen, rooms, and 1st-floor gallery';
        if (this.dollDeliveryTimer > 0 && !this.dollDeliveredToPuja) {
          this.hudChecklistHint.textContent = `Take the doll to the Puja Room: ${Math.ceil(this.dollDeliveryTimer)}s`;
          this.hudChecklistHint.classList.remove('hidden');
        } else if (this.dollNoticeTimer > 0 && this.dollNoticeMsg) {
          this.hudChecklistHint.textContent = this.dollNoticeMsg;
          this.hudChecklistHint.classList.remove('hidden');
        } else if (isIdle) {
          this.hudChecklistHint.classList.add('hidden');
        } else {
          this.hudChecklistHint.textContent = msg;
          this.hudChecklistHint.classList.remove('hidden');
        }
      }
    } else if (onStairsCorridor && this.playerPos.x < stairStart) {
      this.interiorFloorY = 0.92;
      const climb = Math.min(0.95, (stairStart - this.playerPos.x) * 0.28);
      eyeHeight += climb;
      this.audio.updateBlockedRoomWeeping(false);
      this.hideBtn?.classList.add('hidden');
      this.cupboardBtn?.classList.add('hidden');
      this.pryBtn?.classList.add('hidden');
      this.readBtn?.classList.add('hidden');
      this.collectBtn?.classList.add('hidden');
      this.drawerBtns?.classList.add('hidden');
    } else {
      this.interiorFloorY = 0.92;
      this.audio.updateBlockedRoomWeeping(false);
      this.hideBtn?.classList.add('hidden');
      this.cupboardBtn?.classList.add('hidden');
      this.pryBtn?.classList.add('hidden');
      this.readBtn?.classList.add('hidden');
      this.collectBtn?.classList.add('hidden');
      this.drawerBtns?.classList.add('hidden');
      if (this.dollDeliveredToPuja && !this.climaxState) {
        this._startClimaxOutsideFollow(mansionBaseX);
        return;
      }
    }

    const nearDoor = onStairsCorridor && this.playerPos.x <= cx + MANSION_OFFSET_X + 9.5;
    if (!this.world.doorOpened && !this.world.frontDoorLocked && nearDoor) {
      this.openDoorBtn.classList.remove('hidden');
      this.hudObjective.textContent = 'Press Ctrl+B (or click Open Door) to open the front door';
    } else if (!this.world.doorOpened && !this.world.frontDoorLocked) {
      this.openDoorBtn.classList.add('hidden');
    }

    const bobY = isMoving ? Math.sin(this.bobTimer) * (wantsRun ? 0.075 : 0.04) : 0;
    this.camera.position.set(this.playerPos.x, eyeHeight + bobY, this.playerPos.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.playerYaw;
    this.camera.rotation.x = this.playerPitch;
    this.camera.rotation.z = 0;

    // Update foot HUD
    this.hudStance.textContent = !isMoving ? 'IDLE' : wantsRun ? 'RUNNING' : 'WALKING';
    this.staminaFill.style.width = `${this.stamina}%`;
    this.staminaFill.style.background = this.stamina < 25 ? '#ef4444' : '#22c55e';
  }

  _startClimaxOutsideFollow(mansionBaseX) {
    this.hideBtn?.classList.add('hidden');
    this.cupboardBtn?.classList.add('hidden');
    this.pryBtn?.classList.add('hidden');
    this.collectBtn?.classList.add('hidden');
    this.openDoorBtn?.classList.add('hidden');
    this.drawerBtns?.classList.add('hidden');
    this.puppetChasing = true;
    this.world.weepingIsStanding = true;
    this.world.setWeepingFigurePose?.(1, 0);
    const fg = this.world.weepingFigureGroup;
    if (fg) {
      fg.visible = true;
      fg.position.set(5.8, 0.92, 0);
      fg.scale.setScalar(1.0);
    }
    const redLight = new THREE.PointLight(0xff2200, 2.5, 28, 1.4);
    redLight.position.set(mansionBaseX + 11.2, 2.5, MANSION_Z);
    this.scene.add(redLight);
    this.climaxState = {
      phase: 'outside_follow',
      timer: 0,
      throwRemaining: 10.0,
      thrownCount: 0,
      projectiles: [],
      flames: [],
      fireLight: null,
      redLight,
    };
    this.hudObjective.textContent = 'Run outside — something is following you!';
  }

  _spawnThrownArtifactProjectile(mansionBaseX) {
    const fg = this.world.weepingFigureGroup;
    const target = fg
      ? fg.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 4.5, 0))
      : new THREE.Vector3(mansionBaseX + 11.2, 4.8, MANSION_Z);
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.26, 0),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    orb.position.copy(this.camera.position).add(new THREE.Vector3(-0.3, -0.2, 0));
    this.scene.add(orb);
    this.climaxState.projectiles.push({
      mesh: orb,
      start: orb.position.clone(),
      target,
      t: 0,
    });
    this.audio.playCupboardThud();
  }

  _createRadialParticleTexture(stops) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    for (const [offset, color] of stops) {
      grad.addColorStop(offset, color);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  _spawnClimaxFireEffect(mansionBaseX) {
    const cs = this.climaxState;
    if (!cs) return;
    const fireLight = new THREE.PointLight(0xff7b24, 16, 48, 1.15);
    fireLight.position.set(mansionBaseX + 12.2, 4.2, MANSION_Z);
    this.scene.add(fireLight);
    cs.fireLight = fireLight;

    const flameTex = this._createRadialParticleTexture([
      [0.0, 'rgba(255, 250, 215, 1.0)'],
      [0.25, 'rgba(255, 165, 45, 0.92)'],
      [0.58, 'rgba(220, 48, 8, 0.48)'],
      [1.0, 'rgba(0, 0, 0, 0.0)'],
    ]);
    const emberTex = this._createRadialParticleTexture([
      [0.0, 'rgba(255, 248, 200, 1.0)'],
      [0.35, 'rgba(255, 140, 25, 0.85)'],
      [1.0, 'rgba(0, 0, 0, 0.0)'],
    ]);
    const smokeTex = this._createRadialParticleTexture([
      [0.0, 'rgba(38, 36, 40, 0.55)'],
      [0.5, 'rgba(28, 26, 30, 0.25)'],
      [1.0, 'rgba(0, 0, 0, 0.0)'],
    ]);

    const resetParticle = (p, randomAge = false) => {
      p.age = randomAge ? Math.random() * p.life : 0;
      if (p.kind === 'flame') {
        // Wrap around shoulders, sides, and back so the puppet's front face/saree stay readable
        const sideAngle = (Math.random() - 0.5) * Math.PI * 1.45 + Math.PI; // biased behind/sides (-X..±Z)
        const rad = 0.85 + Math.random() * 1.55;
        p.x = mansionBaseX + 11.2 + Math.cos(sideAngle) * rad * 0.75;
        p.z = MANSION_Z + Math.sin(sideAngle) * rad;
        p.y = 0.6 + Math.random() * 4.2;
        p.vx = (Math.random() - 0.5) * 0.45;
        p.vz = (Math.random() - 0.5) * 0.45;
        p.vy = 2.4 + Math.random() * 2.2;
        p.baseScale = 1.8 + Math.random() * 1.7;
      } else if (p.kind === 'ember') {
        p.x = mansionBaseX + 11.2 + (Math.random() - 0.5) * 3.4;
        p.z = MANSION_Z + (Math.random() - 0.5) * 3.6;
        p.y = 0.8 + Math.random() * 3.5;
        p.vx = 0.35 + (Math.random() - 0.3) * 0.9;
        p.vz = (Math.random() - 0.5) * 1.0;
        p.vy = 4.6 + Math.random() * 3.4;
        p.baseScale = 0.16 + Math.random() * 0.14;
      } else {
        p.x = mansionBaseX + 11.2 + (Math.random() - 0.5) * 2.8;
        p.z = MANSION_Z + (Math.random() - 0.5) * 2.8;
        p.y = 4.8 + Math.random() * 2.0;
        p.vx = 0.25 + (Math.random() - 0.4) * 0.6;
        p.vz = (Math.random() - 0.5) * 0.6;
        p.vy = 1.5 + Math.random() * 1.1;
        p.baseScale = 2.8 + Math.random() * 1.8;
      }
    };

    // 1. Soft additive flame billboards
    for (let i = 0; i < 34; i++) {
      const mat = new THREE.SpriteMaterial({
        map: flameTex,
        color: new THREE.Color(1.45, 0.82, 0.36), // >1.0 HDR values trigger selective bloom
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      this.scene.add(sprite);
      const p = {
        mesh: sprite,
        kind: 'flame',
        life: 0.65 + Math.random() * 0.55,
        rotSpeed: (Math.random() - 0.5) * 2.0,
        maxOpacity: 0.52 + Math.random() * 0.25,
      };
      resetParticle(p, true);
      cs.flames.push(p);
    }

    // 2. Fast-rising wind-drifted embers/sparks
    for (let i = 0; i < 28; i++) {
      const mat = new THREE.SpriteMaterial({
        map: emberTex,
        color: new THREE.Color(1.8, 1.0, 0.4),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      this.scene.add(sprite);
      const p = {
        mesh: sprite,
        kind: 'ember',
        life: 1.1 + Math.random() * 0.9,
        rotSpeed: 0,
        maxOpacity: 0.95,
      };
      resetParticle(p, true);
      cs.flames.push(p);
    }

    // 3. Low-opacity dark charcoal smoke above the flames
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.SpriteMaterial({
        map: smokeTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.NormalBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      this.scene.add(sprite);
      const p = {
        mesh: sprite,
        kind: 'smoke',
        life: 1.8 + Math.random() * 1.1,
        rotSpeed: (Math.random() - 0.5) * 0.6,
        maxOpacity: 0.3,
      };
      resetParticle(p, true);
      cs.flames.push(p);
    }
    cs.resetParticle = resetParticle;
  }

  _clearClimaxEffects() {
    const cs = this.climaxState;
    if (!cs) return;
    for (const p of cs.projectiles) this.scene.remove(p.mesh);
    for (const f of cs.flames) this.scene.remove(f.mesh);
    if (cs.fireLight) this.scene.remove(cs.fireLight);
    if (cs.redLight) this.scene.remove(cs.redLight);
    cs.projectiles = [];
    cs.flames = [];
    cs.fireLight = null;
    cs.redLight = null;
  }

  _triggerClimaxFlashAndBurn() {
    if (!this.climaxState) return;
    this.climaxState.phase = 'flash_scream';
    this.climaxState.timer = 0;
    this.climaxThrowHud?.classList.add('hidden');
    this.throwBtn?.classList.add('hidden');
    if (this.climaxFlashOverlay) {
      this.climaxFlashOverlay.classList.remove('hidden');
    }
    this.audio.updateDollWalk(false);
    const mansionBaseX = getRoadCenterX(GATE_Z) + MANSION_OFFSET_X;
    this._spawnClimaxFireEffect(mansionBaseX);
  }

  _updateClimax(dt, mansionBaseX) {
    const cs = this.climaxState;
    if (!cs) return;
    cs.timer += dt;

    // Animate any in-flight thrown artifact projectiles
    for (let i = cs.projectiles.length - 1; i >= 0; i--) {
      const p = cs.projectiles[i];
      p.t += dt * 3.0;
      if (p.t >= 1) {
        this.scene.remove(p.mesh);
        cs.projectiles.splice(i, 1);
      } else {
        p.mesh.position.lerpVectors(p.start, p.target, p.t);
        p.mesh.rotation.x += dt * 10;
        p.mesh.rotation.y += dt * 12;
      }
    }

    // Animate 3D billboarded fire, embers, and dark smoke
    if (cs.flames.length > 0) {
      const now = performance.now() * 0.008;
      for (const f of cs.flames) {
        f.age += dt;
        if (f.age >= f.life && cs.resetParticle) {
          cs.resetParticle(f, false);
        }
        const t = Math.min(1, f.age / f.life);
        const fade = Math.sin(t * Math.PI); // Smooth 0 -> 1 -> 0 alpha
        f.x += f.vx * dt;
        f.z += f.vz * dt;
        f.y += f.vy * dt;
        if (f.kind === 'ember') {
          f.x += Math.sin(now + f.y) * 0.6 * dt;
        }
        f.mesh.position.set(f.x, f.y, f.z);
        f.mesh.material.opacity = f.maxOpacity * fade;
        f.mesh.material.rotation += f.rotSpeed * dt;
        const scale =
          f.kind === 'smoke'
            ? f.baseScale * (0.75 + t * 0.95)
            : f.kind === 'flame'
              ? f.baseScale * (0.7 + Math.sin(t * Math.PI) * 0.5)
              : f.baseScale * (1.0 - t * 0.45);
        f.mesh.scale.set(scale, f.kind === 'flame' ? scale * 1.45 : scale, 1);
      }
      if (cs.fireLight) {
        cs.fireLight.intensity = 15 + Math.sin(now * 2.6) * 4.5 + Math.cos(now * 5.8) * 2.2;
      }
    }

    const fg = this.world.weepingFigureGroup;
    if (cs.phase === 'outside_follow') {
      if (fg) {
        fg.position.x = Math.min(11.2, fg.position.x + 2.6 * dt);
        fg.position.y = Math.max(0.15, fg.position.y - 0.35 * dt);
        fg.position.z += (0 - fg.position.z) * Math.min(1, dt * 4);
        fg.rotation.y = -Math.PI / 2;
        this.world.setWeepingFigurePose?.(1, Math.sin(cs.timer * 7) * 0.5);
      }
      this.audio.updateDollWalk(true, 1.0);
      this.playerPos.x = Math.max(mansionBaseX + 19.5, this.playerPos.x);
      this.camera.position.set(this.playerPos.x, 1.65, this.playerPos.z);
      this.camera.lookAt(mansionBaseX + 11.2, 2.0, MANSION_Z);
      if ((fg && fg.position.x >= 11.1) || cs.timer >= 2.2) {
        cs.phase = 'growth_cutscene';
        cs.timer = 0;
        this.audio.updateDollWalk(false);
        this.hudObjective.textContent = 'She is growing...';
      }
      return;
    }

    if (cs.phase === 'growth_cutscene') {
      const p = Math.min(1, cs.timer / 3.8);
      const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      if (fg) {
        fg.scale.setScalar(1.0 + eased * 3.6);
        fg.position.set(11.2, 0.15, 0);
        fg.rotation.y = -Math.PI / 2;
        this.world.setWeepingFigurePose?.(1, Math.sin(cs.timer * 5) * 0.25);
      }
      if (cs.redLight) {
        cs.redLight.intensity = 2.5 + eased * 8.0;
        cs.redLight.position.y = 2.5 + eased * 4.0;
      }
      const levY = 1.65 + eased * 5.15;
      this.camera.position.set(mansionBaseX + 20.5, levY, MANSION_Z);
      this.camera.lookAt(mansionBaseX + 11.2, 2.0 + eased * 3.2, MANSION_Z);
      if (cs.timer >= 3.8) {
        cs.phase = 'throw_artifacts';
        cs.timer = 0;
        cs.throwRemaining = 10.0;
        this.climaxThrowHud?.classList.remove('hidden');
        this.throwBtn?.classList.remove('hidden');
        this.hudObjective.textContent = 'Press [T] or click to throw all 6 artifacts!';
        if (this.climaxThrowCountEl) {
          this.climaxThrowCountEl.textContent = `${cs.thrownCount} / 6 Thrown`;
        }
      }
      return;
    }

    if (cs.phase === 'throw_artifacts') {
      cs.throwRemaining = Math.max(0, cs.throwRemaining - dt);
      if (this.climaxThrowTimerEl) {
        this.climaxThrowTimerEl.textContent = `${cs.throwRemaining.toFixed(1)}s`;
      }
      this.camera.position.set(
        mansionBaseX + 20.5,
        6.8 + Math.sin(performance.now() * 0.003) * 0.14,
        MANSION_Z
      );
      this.camera.lookAt(mansionBaseX + 11.2, 5.2, MANSION_Z);
      if (cs.throwRemaining <= 0 && cs.thrownCount < 6) {
        this.climaxThrowHud?.classList.add('hidden');
        this.throwBtn?.classList.add('hidden');
        this._clearClimaxEffects();
        this.climaxState = null;
        this._triggerPuppetCatchSequence();
      }
      return;
    }

    if (cs.phase === 'flash_scream') {
      if (cs.timer >= 0.85) {
        this.climaxFlashOverlay?.classList.add('hidden');
        cs.phase = 'burn_cutscene';
        cs.timer = 0;
        this.audio.playScream();
        this.hudObjective.textContent = 'The giant puppet is burning in flames!';
      }
      return;
    }

    if (cs.phase === 'burn_cutscene') {
      const p = Math.min(1, cs.timer / 3.8);
      if (fg) {
        const shake = Math.sin(cs.timer * 32) * 0.12 * (1 - p * 0.5);
        fg.position.set(11.2 + shake, 0.15 - p * 0.6, shake * 0.6);
        const collapseScale = p > 0.65 ? Math.max(0.2, 4.6 * (1 - (p - 0.65) / 0.35)) : 4.6;
        fg.scale.setScalar(collapseScale);
      }
      this.camera.position.set(mansionBaseX + 21.0, 6.8 - p * 2.2, MANSION_Z);
      this.camera.lookAt(mansionBaseX + 11.2, 4.8 - p * 2.0, MANSION_Z);
      if (cs.timer >= 3.8) {
        if (fg) fg.visible = false;
        this._clearClimaxEffects();
        cs.phase = 'shutter_close';
        cs.timer = 0;
        this.audio.playAmbulanceSiren(0.65);
        this.blinkOverlay?.classList.add('closing', 'closed');
        this.hudObjective.textContent = 'Distant ambulance sirens...';
      }
      return;
    }

    if (cs.phase === 'shutter_close') {
      this.audio.updateDollWalk(false);
      // 1. Wait 5-6 seconds with eyes closed and ambulance sirens playing
      if (cs.timer >= 5.5) {
        cs.phase = 'hospital_ending';
        cs.timer = 0;
        cs.subStage = 'stretcher';
        this.hospitalEnding.build();
        this.hospitalEnding.setStage('stretcher');
        this.canvas.classList.remove('playing-locked');
        this.hud?.classList.add('hidden');
        this.endingActions?.classList.add('hidden');
        this.endingHudOverlay?.classList.remove('hidden');
        this.blinkOverlay?.classList.remove('closing', 'closed');
        if (this.endingSubtitle) {
          this.endingSubtitle.textContent = 'Paramedics carry you out on a stretcher...';
        }
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
      }
      return;
    }

    if (cs.phase === 'hospital_ending') {
      this.hospitalEnding.update(dt, cs.timer);

      // 2. Stretcher open for ~3.6s -> close eyes (2.2s) -> open inside Ambulance
      if (cs.subStage === 'stretcher' && cs.timer >= 3.6) {
        cs.subStage = 'ambulance_black';
        cs.timer = 0;
        this.blinkOverlay?.classList.add('closing', 'closed');
        if (this.endingSubtitle) this.endingSubtitle.textContent = '';
      } else if (cs.subStage === 'ambulance_black' && cs.timer >= 2.2) {
        cs.subStage = 'ambulance';
        cs.timer = 0;
        this.hospitalEnding.setStage('ambulance');
        this.blinkOverlay?.classList.remove('closing', 'closed');
        if (this.endingSubtitle) {
          this.endingSubtitle.textContent = 'Inside the ambulance...';
        }
      } else if (cs.subStage === 'ambulance' && cs.timer >= 4.0) {
        // 3. Ambulance eyes close for 5-6 seconds (5.5s) -> open in Hospital Room
        cs.subStage = 'hospital_black';
        cs.timer = 0;
        this.audio.stopAmbulanceSiren();
        this.blinkOverlay?.classList.add('closing', 'closed');
        if (this.endingSubtitle) this.endingSubtitle.textContent = '';
      } else if (cs.subStage === 'hospital_black' && cs.timer >= 5.5) {
        cs.subStage = 'hospital';
        cs.timer = 0;
        this.hospitalEnding.setStage('hospital');
        this.blinkOverlay?.classList.remove('closing', 'closed');
        if (this.endingSubtitle) {
          this.endingSubtitle.textContent = 'Your family is beside you. You survived Plot No 6.';
        }
      } else if (cs.subStage === 'hospital' && cs.timer >= 4.2) {
        cs.subStage = 'dream_black';
        cs.timer = 0;
        this.blinkOverlay?.classList.add('closing', 'closed');
        if (this.endingSubtitle) this.endingSubtitle.textContent = '';
      } else if (cs.subStage === 'dream_black' && cs.timer >= 1.8) {
        cs.subStage = 'dream_gif';
        cs.timer = 0;
        this.dreamGifOverlay?.classList.remove('hidden');
        this.blinkOverlay?.classList.remove('closing', 'closed');
      } else if (cs.subStage === 'dream_gif' && cs.timer >= 2.2) {
        cs.subStage = 'done';
        this.endingTheEnd?.classList.remove('hidden');
        this.endingActions?.classList.remove('hidden');
      }
    }
  }

  _openManuscript(src, id = '') {
    if (!this.manuscriptOverlay || !this.manuscriptImg) return;
    this.manuscriptOpen = true;
    this.manuscriptImg.src = src;
    this.manuscriptOverlay.classList.remove('hidden', 'minimizing');
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    if (id === 'manuscript_3' || src.includes('manuscript_3')) {
      this.hasDiscoveredManuscript3 = true;
      if (!this.hasReadManuscript) {
        this.hasReadManuscript = true;
        this.hudDefaultTop?.classList.add('hidden');
        this.hudChecklist?.classList.remove('hidden');
        this._refreshChecklistUI();
      }
    }
  }

  _closeManuscript() {
    if (!this.manuscriptOpen || !this.manuscriptOverlay) return;
    this.manuscriptOverlay.classList.add('minimizing');
    setTimeout(() => {
      this.manuscriptOverlay.classList.add('hidden');
      this.manuscriptOverlay.classList.remove('minimizing');
      this.manuscriptOpen = false;
    }, 230);
  }

  _hasAllFiveArtifacts() {
    return ['amulet', 'ash_bowl', 'bronze_lighter', 'sindoor_box', 'puppet_cross'].every((id) =>
      this.collectedArtifacts.has(id)
    );
  }

  _refreshChecklistUI() {
    if (!this.checklistItems || !this.checklistCount) return;
    const allFive = this._hasAllFiveArtifacts();
    if (allFive) {
      const hasDoll = this.collectedArtifacts.has('small_doll');
      if (this.checklistTitle) {
        this.checklistTitle.innerHTML = `FINAL RITUAL (<span id="checklist-count">${hasDoll ? 1 : 0}</span>/1)`;
        this.checklistCount = document.getElementById('checklist-count');
      }
      this.checklistItems.classList.add('hidden');
      if (this.dollChecklist) {
        this.dollChecklist.classList.remove('hidden');
        const li = this.dollChecklist.querySelector('li[data-artifact="small_doll"]');
        li?.classList.toggle('collected', hasDoll);
      }
    } else {
      const countFive = ['amulet', 'ash_bowl', 'bronze_lighter', 'sindoor_box', 'puppet_cross'].filter((id) =>
        this.collectedArtifacts.has(id)
      ).length;
      if (this.checklistTitle) {
        this.checklistTitle.innerHTML = `RITUAL ARTIFACTS (<span id="checklist-count">${countFive}</span>/5)`;
        this.checklistCount = document.getElementById('checklist-count');
      }
      this.checklistItems.classList.remove('hidden');
      this.dollChecklist?.classList.add('hidden');
      const items = this.checklistItems.querySelectorAll('li[data-artifact]');
      items.forEach((li) => {
        const id = li.getAttribute('data-artifact');
        li.classList.toggle('collected', this.collectedArtifacts.has(id));
      });
    }
  }

  _getManorZone(x, y, z) {
    if (y >= 4.45) {
      if (z > 5.5) return x < -7.2 ? 'blocked' : 'upper_room';
      if (x <= -16.05) return 'back_gal';
      if (z >= 3.3) return 'wing_l';
      if (z <= -3.3) return 'wing_r';
      return 'stair_top';
    }
    if (y >= 3.5) return 'stair_mid';
    if (x < -18.5) return 'puja';
    if (z > 5.5) {
      if (x > 0.2) return 'kitchen';
      return x > -7.5 ? 'room1' : 'room2';
    }
    if (z < -5.5) return 'room3';
    return 'hall';
  }

  _getShortestChaseTarget(fx, fy, fz, px, py, pz) {
    const groundY = 0.92;
    const midY = 0.92 + 2.86;
    const topY = 0.92 + 3.74;

    const fZone = this._getManorZone(fx, fy, fz);
    const pZone = this._getManorZone(px, py, pz);
    if (fZone === pZone && fZone !== 'stair_top' && fZone !== 'stair_mid' && Math.abs(fy - py) < 1.25) {
      return { x: px, y: py, z: pz };
    }
    if (
      fZone === 'stair_mid' &&
      pZone === 'stair_mid' &&
      Math.abs(fz) <= 1.35 &&
      Math.abs(pz) <= 1.35
    ) {
      return { x: px, y: py, z: pz };
    }

    const nodes = [
      { id: 'blocked', x: -9.5, y: topY, z: 8.0 },
      { id: 'upper_inner_door', x: -7.2, y: topY, z: 8.0, gate: 'upper_inner_right' },
      { id: 'upper_room', x: -4.2, y: topY, z: 8.0 },
      { id: 'upper_door_r_in', x: -4.2, y: topY, z: 6.0, gate: 'upper_1_-4.2' },
      { id: 'upper_door_r_out', x: -4.2, y: topY, z: 4.5, gate: 'upper_1_-4.2' },
      { id: 'upper_door_l_in', x: -10.4, y: topY, z: 6.0, gate: 'upper_1_-10.4' },
      { id: 'upper_door_l_out', x: -10.4, y: topY, z: 4.5, gate: 'upper_1_-10.4' },
      { id: 'wing_l', x: -15.3, y: topY, z: 4.2 },
      { id: 'wing_r', x: -15.3, y: topY, z: -4.2 },
      { id: 'gal_corner_l', x: -17.2, y: topY, z: 4.2 },
      { id: 'gal_corner_r', x: -17.2, y: topY, z: -4.2 },
      { id: 'back_gal', x: -17.2, y: topY, z: 0.0 },
      { id: 'split_l', x: -15.3, y: (midY + topY) * 0.5, z: 2.4 },
      { id: 'split_r', x: -15.3, y: (midY + topY) * 0.5, z: -2.4 },
      { id: 'stair_mid', x: -15.3, y: midY, z: 0.0 },
      { id: 'stair_bot', x: -10.2, y: groundY, z: 0.0 },
      { id: 'hall_w', x: -16.5, y: groundY, z: -2.5 },
      { id: 'hall_mid', x: -9.5, y: groundY, z: 0.0 },
      { id: 'hall_e', x: -3.5, y: groundY, z: 0.0 },
      { id: 'kitchen_door', x: 3.5, y: groundY, z: 4.6 },
      { id: 'kitchen', x: 3.5, y: groundY, z: 7.8 },
      { id: 'r1_door', x: -5.5, y: groundY, z: 4.6, gate: 'room1' },
      { id: 'room1', x: -5.5, y: groundY, z: 7.8, gate: 'room1' },
      { id: 'r2_door', x: -9.5, y: groundY, z: 4.6, gate: 'room2' },
      { id: 'room2', x: -9.5, y: groundY, z: 7.8, gate: 'room2' },
      { id: 'r3_door', x: -13.5, y: groundY, z: -4.6, gate: 'room3' },
      { id: 'room3', x: -13.5, y: groundY, z: -7.8, gate: 'room3' },
    ];
    const edges = [
      ['blocked', 'upper_inner_door'],
      ['upper_inner_door', 'upper_room'],
      ['blocked', 'upper_door_l_in'],
      ['upper_door_l_in', 'upper_door_l_out'],
      ['upper_door_l_out', 'wing_l'],
      ['upper_door_l_out', 'upper_door_r_out'],
      ['upper_room', 'upper_door_r_in'],
      ['upper_door_r_in', 'upper_door_r_out'],
      ['upper_door_r_out', 'wing_l'],
      ['wing_l', 'split_l'],
      ['wing_l', 'gal_corner_l'],
      ['gal_corner_l', 'back_gal'],
      ['wing_r', 'split_r'],
      ['wing_r', 'gal_corner_r'],
      ['gal_corner_r', 'back_gal'],
      ['split_l', 'stair_mid'],
      ['split_r', 'stair_mid'],
      ['stair_mid', 'stair_bot'],
      ['stair_bot', 'hall_mid'],
      ['hall_mid', 'hall_w'],
      ['hall_mid', 'hall_e'],
      ['hall_e', 'kitchen_door'],
      ['kitchen_door', 'kitchen'],
      ['hall_e', 'r1_door'],
      ['r1_door', 'room1'],
      ['hall_mid', 'r2_door'],
      ['r2_door', 'room2'],
      ['hall_mid', 'r3_door'],
      ['hall_w', 'r3_door'],
      ['r3_door', 'room3'],
    ];

    const isOpen = (n) => !n.gate || this.world.isRoomOpen(n.gate);
    const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
    const adj = Object.fromEntries(nodes.map((n) => [n.id, []]));
    for (const [a, b] of edges) {
      if (isOpen(byId[a]) && isOpen(byId[b])) {
        adj[a].push(b);
        adj[b].push(a);
      }
    }

    const nearestNode = (x, y, z) => {
      let best = null;
      let bestD = Infinity;
      const curZone = this._getManorZone(x, y, z);
      for (const n of nodes) {
        if (!isOpen(n)) continue;
        if (Math.abs(n.y - y) > 1.8) continue;
        const horiz = Math.hypot(x - n.x, z - n.z);
        // No zone penalty when standing right on a doorway/threshold node
        const nZone = this._getManorZone(n.x, n.y, n.z);
        const zonePenalty = nZone === curZone || horiz < 0.95 ? 0 : 12;
        const d = horiz + Math.abs(y - n.y) * 1.5 + zonePenalty;
        if (d < bestD) {
          bestD = d;
          best = n.id;
        }
      }
      return best;
    };

    const startId = nearestNode(fx, fy, fz);
    const goalId = nearestNode(px, py, pz);
    if (!startId || !goalId || startId === goalId) {
      return { x: px, y: py, z: pz };
    }

    const dist = { [startId]: 0 };
    const prev = {};
    const unvisited = new Set(nodes.map((n) => n.id));
    while (unvisited.size > 0) {
      let u = null;
      let best = Infinity;
      for (const id of unvisited) {
        if ((dist[id] ?? Infinity) < best) {
          best = dist[id];
          u = id;
        }
      }
      if (!u || u === goalId) break;
      unvisited.delete(u);
      for (const v of adj[u]) {
        if (!unvisited.has(v)) continue;
        const nu = byId[u];
        const nv = byId[v];
        const alt = dist[u] + Math.hypot(nu.x - nv.x, nu.z - nv.z, nu.y - nv.y);
        if (alt < (dist[v] ?? Infinity)) {
          dist[v] = alt;
          prev[v] = u;
        }
      }
    }

    let step = goalId;
    while (prev[step] && prev[step] !== startId) {
      step = prev[step];
    }
    const nextNode = byId[step];
    if (Math.hypot(nextNode.x - fx, nextNode.z - fz) < 0.55 && step === goalId) {
      return { x: px, y: py, z: pz };
    }
    return { x: nextNode.x, y: nextNode.y, z: nextNode.z };
  }

  _updatePuppetChase(dt, mansionBaseX, playerLx, playerLz, playerIsMoving, playerWantsRun) {
    const fg = this.world.weepingFigureGroup;
    if (!fg) return;

    const artRatio = Math.min(5, this.collectedArtifacts.size) / 5;
    const baseSpeed = 0.92 + artRatio * (1.28 - 0.92);
    const slowSpeed = 1.08 + artRatio * (1.28 - 1.08);
    const baseCadence = 3.6 + artRatio * (4.6 - 3.6);
    const slowCadence = 4.6 + artRatio * (5.6 - 4.6);

    const playerInPuja = this._getManorZone(playerLx, this.interiorFloorY, playerLz) === 'puja';
    const playerSlowed = !this.hideState && !playerInPuja && (!playerIsMoving || !playerWantsRun);
    const chaseSpeed = playerSlowed ? slowSpeed : baseSpeed;
    this.chaseWalkPhase += dt * (playerSlowed ? slowCadence : baseCadence);

    let target;
    if (this.hideState || playerInPuja) {
      const patrolSpots = [
        { x: -3.5, y: 0.92, z: 0.0 },
        { x: 3.5, y: 0.92, z: 7.5 },
        { x: -16.0, y: 0.92, z: 0.0 },
        { x: -10.2, y: 0.92, z: 0.0 },
        { x: -14.8, y: 4.66, z: 4.2 },
        { x: -14.8, y: 4.66, z: -4.2 },
      ];
      if (this.patrolIndex === undefined) {
        // Start patrol at a spot away from the hiding furniture
        this.patrolIndex = patrolSpots.findIndex(
          (s) => Math.hypot(s.x - playerLx, s.z - playerLz) > 6.0 || Math.abs(s.y - this.interiorFloorY) > 1.5
        );
        if (this.patrolIndex < 0) this.patrolIndex = 0;
      }
      const wp = patrolSpots[this.patrolIndex % patrolSpots.length];
      if (
        (Math.hypot(wp.x - fg.position.x, wp.z - fg.position.z) < 0.85 && Math.abs(wp.y - fg.position.y) < 1.0) ||
        (Math.hypot(wp.x - playerLx, wp.z - playerLz) < 3.5 && Math.abs(wp.y - this.interiorFloorY) < 1.2)
      ) {
        this.patrolIndex = (this.patrolIndex + 1) % patrolSpots.length;
      }
      const nextWp = patrolSpots[this.patrolIndex % patrolSpots.length];
      target = this._getShortestChaseTarget(
        fg.position.x,
        fg.position.y,
        fg.position.z,
        nextWp.x,
        nextWp.y,
        nextWp.z
      );
    } else {
      target = this._getShortestChaseTarget(
        fg.position.x,
        fg.position.y,
        fg.position.z,
        playerLx,
        this.interiorFloorY,
        playerLz
      );
    }

    const dx = target.x - fg.position.x;
    const dz = target.z - fg.position.z;
    const stepDist = Math.hypot(dx, dz);
    if (stepDist > 0.05) {
      const move = Math.min(stepDist, chaseSpeed * dt);
      fg.position.x += (dx / stepDist) * move;
      fg.position.z += (dz / stepDist) * move;
      if (fg.position.y < 3.5 && fg.position.x < -18.2) {
        fg.position.x = -18.2;
      }
      const desiredYaw = Math.atan2(-dx, -dz);
      let yawDiff = ((desiredYaw - fg.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      fg.rotation.y += yawDiff * Math.min(1, dt * 7);
    }
    const bx = this.world.buildingGroup.position.x;
    const bz = this.world.buildingGroup.position.z;
    const floorYAtPuppet = this.world.getInteriorFloorY(
      bx + fg.position.x,
      bz + fg.position.z,
      fg.position.y
    );
    fg.position.y += (floorYAtPuppet - fg.position.y) * Math.min(1, dt * 14);

    this.world.setWeepingFigurePose(1, this.chaseWalkPhase);
    if (this.world.weepingFigureLocalPos) {
      this.world.weepingFigureLocalPos.copy(fg.position);
    }

    const distToPlayer = Math.hypot(playerLx - fg.position.x, playerLz - fg.position.z);
    this.audio.updateDollWalk(true, distToPlayer, playerSlowed);

    const playerOnUpperWing =
      this.interiorFloorY >= 4.45 && playerLx > -14.35 && Math.abs(playerLz) >= 3.5;
    const puppetInStairwell =
      fg.position.y < 4.45 && fg.position.x > -14.35 && Math.abs(fg.position.z) < 3.55;
    const blockedByRailing = playerOnUpperWing && puppetInStairwell;

    const blockedByDoor = this._isBlockedByClosedDoor(
      fg.position.x,
      fg.position.z,
      fg.position.y,
      playerLx,
      playerLz,
      this.interiorFloorY
    );
    const sameZoneForCatch =
      this._getManorZone(fg.position.x, fg.position.y, fg.position.z) ===
      this._getManorZone(playerLx, this.interiorFloorY, playerLz);

    if (
      !this.hideState &&
      !blockedByRailing &&
      !blockedByDoor &&
      sameZoneForCatch &&
      distToPlayer < 1.15 &&
      Math.abs(this.interiorFloorY - fg.position.y) < 0.65
    ) {
      this._triggerPuppetCatchSequence();
    }
  }

  _isBlockedByClosedDoor(ax, az, ay, bx, bz, by) {
    if (Math.abs(ay - by) > 1.5) return false;
    for (const d of this.world.interactiveDoors || []) {
      if (d.opened && d.animProgress >= 0.45) continue;
      if (Math.abs((d.localY ?? 0.92) - by) > 1.5) continue;
      if (d.id === 'upper_inner_right') {
        if ((ax - d.localX) * (bx - d.localX) < 0 && Math.max(az, bz) > 5.4) {
          return true;
        }
      } else {
        const midX = (ax + bx) * 0.5;
        if ((az - d.localZ) * (bz - d.localZ) < 0 && Math.abs(midX - d.localX) < 1.8) {
          return true;
        }
      }
    }
    return false;
  }

  _triggerPuppetCatchSequence() {
    if (this.chasePhase === 'caught' || this.chasePhase === 'dead') return;
    this.chasePhase = 'caught';
    this.canvas.classList.remove('playing-locked');
    this.drawerBtns?.classList.add('hidden');
    this.hideBtn?.classList.add('hidden');
    this.cupboardBtn?.classList.add('hidden');
    this.pryBtn?.classList.add('hidden');
    this.collectBtn?.classList.add('hidden');
    this.openDoorBtn?.classList.add('hidden');
    this.throwBtn?.classList.add('hidden');
    this.deathSpot = {
      x: this.playerPos.x,
      z: this.playerPos.z,
      floorY: this.interiorFloorY,
      yaw: this.playerYaw,
    };
    this.portraitWhisperActive = false;
    this.crowbarGlitchTimer = 0;
    this.world.stopCorridorDollLimelight();
    this.audio.stopAllChaseAudio();
    this.audio.playWhisper(0.92);
    this.audio.playHeartbeat(0.95);
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }

    // Ensure flashlight/torch is ON to illuminate the 3D puppet's face
    this.world.setFlashlightEnabled(true);

    const fg = this.world.weepingFigureGroup;
    const bx = this.world.buildingGroup.position.x;
    const bz = this.world.buildingGroup.position.z;
    const by = this.world.buildingGroup.position.y;
    const plx = this.playerPos.x - bx;
    const plz = this.playerPos.z - bz;

    if (fg) {
      fg.rotation.y = Math.atan2(-(plx - fg.position.x), -(plz - fg.position.z));
      this.world.setWeepingFigurePose(1, 0);
    }

    const faceWorldPos = fg
      ? new THREE.Vector3(bx + fg.position.x, by + fg.position.y + 1.32, bz + fg.position.z)
      : this.camera.position.clone().add(new THREE.Vector3(0, 0, -1));

    const toCam = new THREE.Vector3(
      this.camera.position.x - faceWorldPos.x,
      0,
      this.camera.position.z - faceWorldPos.z
    );
    if (toCam.lengthSq() < 0.001) toCam.set(0, 0, 1);
    toCam.normalize();

    const targetCamPos = new THREE.Vector3(
      faceWorldPos.x + toCam.x * 0.72,
      faceWorldPos.y + 0.78,
      faceWorldPos.z + toCam.z * 0.72
    );
    const lookVec = faceWorldPos.clone().sub(targetCamPos).normalize();
    const targetYaw = Math.atan2(-lookVec.x, -lookVec.z);
    const targetPitch = Math.max(-0.55, Math.min(0.35, Math.asin(Math.max(-0.99, Math.min(0.99, lookVec.y)))));
    this.camera.up.set(0, 1, 0);

    // Start with flashlight off/dim, then snap & focus torch onto her face once lifted
    this.world.setFlashlightEnabled(false);

    this.catchAnim = {
      timer: 0,
      startCamPos: this.camera.position.clone(),
      startYaw: this.playerYaw,
      startPitch: this.playerPitch,
      targetCamPos,
      targetYaw,
      targetPitch,
      torchFocused: false,
      blinkStarted: false,
      swishStarted: false,
      deadShown: false,
    };
  }

  _updatePuppetCatch(dt) {
    const ca = this.catchAnim;
    if (!ca) return;
    ca.timer += dt;

    // 1. Lift Sneha up into the air & pitch camera down to see her 3D face (0 -> 1.1s)
    const liftT = Math.min(1, ca.timer / 1.1);
    const smoothT = liftT * liftT * (3 - 2 * liftT);
    this.camera.position.lerpVectors(ca.startCamPos, ca.targetCamPos, smoothT);

    // Tilt the puppet's upper body/head upward so she looks up at Sneha while lifting her
    const demonGrp = this.world.weepingRig?.standingDemonGroup;
    if (demonGrp) {
      demonGrp.rotation.x = 0.34 * smoothT;
      demonGrp.rotation.z = 0;
    }

    // Subtle struggle shudder once lifted
    if (ca.timer > 0.9) {
      this.camera.position.x += Math.sin(ca.timer * 28) * 0.012;
      this.camera.position.y += Math.cos(ca.timer * 23) * 0.014;
    }

    let yawDiff = ((ca.targetYaw - ca.startYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    this.playerYaw = ca.startYaw + yawDiff * smoothT;
    this.playerPitch = ca.startPitch + (ca.targetPitch - ca.startPitch) * smoothT;

    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.playerYaw;
    this.camera.rotation.x = this.playerPitch;
    this.camera.rotation.z = 0;

    // 2. Focus torch beam straight onto her face once lifted (1.15s)
    if (!ca.torchFocused && ca.timer >= 1.15) {
      ca.torchFocused = true;
      this.world.setFlashlightEnabled(true);
    }

    // 3. After holding torch focus on her face, close eyelids cleanly without reopening until death screen
    if (!ca.blinkStarted && ca.timer >= 2.4) {
      ca.blinkStarted = true;
      this.blinkOverlay?.classList.add('closing', 'closed');
    }

    // 4. Dark screen + white swish + sounds/kill.mpeg (5.2s)
    if (!ca.swishStarted && ca.timer >= 5.2) {
      ca.swishStarted = true;
      this.audio.stopWhisper();
      this.audio.stopHeartbeat();
      this.killSwishOverlay?.classList.remove('hidden');
      this.audio.playKillSound();
    }

    // 5. User is dead (6.5s)
    if (!ca.deadShown && ca.timer >= 6.5) {
      ca.deadShown = true;
      this.chasePhase = 'dead';
      this.killSwishOverlay?.classList.add('hidden');
      this.deathScreen?.classList.remove('hidden');
      this.blinkOverlay?.classList.remove('closing', 'closed');
    }
  }

  _restartFromManorEntrance() {
    this.portraitWhisperActive = false;
    this.crowbarGlitchTriggered = false;
    this.crowbarGlitchTimer = 0;
    this.world.stopCorridorDollLimelight();
    this.audio.stopAllChaseAudio();
    this.audio.setInsideMansion(false);
    this.chasePhase = 'idle';
    this.puppetAwakened = false;
    this.catchAnim = null;
    this.blockedRoomStayTimer = 0;
    this.chaseStandTimer = 0;
    this.chaseWalkPhase = 0;
    this.playerBreadcrumbs = [];
    this.hideState = null;
    this.interiorFloorY = 0.92;
    this.collectedKeys.clear();
    this.world.resetRitualKeys();
    this.world.resetWeepingFigure();

    this.deathScreen?.classList.add('hidden');
    this.killSwishOverlay?.classList.add('hidden');
    this.blinkOverlay?.classList.remove('closing', 'closed');

    this._enterOnFootPhase();
  }

  _respawnAtDeathSpot() {
    this.audio.stopAllChaseAudio();
    this.catchAnim = null;
    this.hideState = null;
    this.chaseWalkPhase = 0;

    if (this.collectedArtifacts.has('small_doll') && !this.dollDeliveredToPuja) {
      this.collectedArtifacts.delete('small_doll');
      this.dollDeliveryTimer = 0;
      this.world.hideSmallDollRandomly();
      this._refreshChecklistUI();
      this.dollNoticeTimer = 4.5;
      this.dollNoticeMsg = 'You dropped the doll! Find it again in the manor.';
    }

    const bx = this.world.buildingGroup.position.x;
    const bz = this.world.buildingGroup.position.z;

    if (this.deathSpot) {
      const dlx = this.deathSpot.x - bx;
      const dlz = this.deathSpot.z - bz;
      const diedInBlockedOrAdjacent =
        this.deathSpot.floorY >= 4.45 && dlz > 5.2 && dlx >= -12.5 && dlx <= -1.2;

      if (diedInBlockedOrAdjacent) {
        const safeRooms = [
          { lx: -5.5, lz: 8.0, yaw: Math.PI, doorId: 'room1' },
          { lx: -10.5, lz: 8.0, yaw: Math.PI, doorId: 'room2' },
          { lx: -13.5, lz: -8.0, yaw: 0, doorId: 'room3' },
          { lx: 3.5, lz: 8.0, yaw: Math.PI, doorId: null },
        ];
        const pick = safeRooms[Math.floor(Math.random() * safeRooms.length)];
        if (pick.doorId) {
          const doorEntry = this.world.interactiveDoors?.find((d) => d.id === pick.doorId);
          if (doorEntry && !doorEntry.opened) {
            doorEntry.locked = false;
            doorEntry.opened = true;
            doorEntry.opening = false;
            doorEntry.animProgress = 1;
            if (doorEntry.pivot) doorEntry.pivot.rotation.y = doorEntry.openAngle;
          }
        }
        this.playerPos.set(bx + pick.lx, 0.92 + 1.68, bz + pick.lz);
        this.interiorFloorY = 0.92;
        this.playerYaw = pick.yaw;
        this.playerPitch = 0;
      } else {
        this.playerPos.set(this.deathSpot.x, this.deathSpot.floorY + 1.68, this.deathSpot.z);
        this.interiorFloorY = this.deathSpot.floorY;
        this.playerYaw = this.deathSpot.yaw;
        this.playerPitch = 0;
      }
    }
    this.stamina = 100;
    this.world.setFlashlightEnabled(this.flashlightOn);

    // Pre-compile standing demon puppet shaders/textures so activation has zero frame hitch
    const demonGrp = this.world.weepingRig?.standingDemonGroup;
    if (demonGrp && !this._puppetShadersWarmed) {
      this._puppetShadersWarmed = true;
      const prevVis = demonGrp.visible;
      demonGrp.visible = true;
      this.renderer.compile(this.scene, this.camera);
      demonGrp.visible = prevVis;
    }
    this.world.respawnPuppetInBlockedRoom();

    const plx = this.playerPos.x - bx;
    const plz = this.playerPos.z - bz;
    const topY = 0.92 + 3.74;
    // Seed a clean path out of the Blocked Room toward Sneha's respawn spot
    this.playerBreadcrumbs = [
      { x: -7.1, y: topY, z: 8.0 },
      { x: -4.2, y: topY, z: 5.5 },
    ];
    if (this.interiorFloorY < 3.5) {
      this.playerBreadcrumbs.push(
        { x: -15.3, y: topY, z: 4.2 },
        { x: -15.3, y: 0.92 + 2.86, z: 0 },
        { x: -10.4, y: 0.92, z: 0 }
      );
    }
    this.playerBreadcrumbs.push({ x: plx, y: this.interiorFloorY, z: plz });

    this.chasePhase = 'chasing';
    this.audio.playCreepyChaseMusic();
    this.deathScreen?.classList.add('hidden');
    this.killSwishOverlay?.classList.add('hidden');
    this.blinkOverlay?.classList.remove('closing', 'closed');
  }

  _triggerEyeBlinkPortraitSwap() {
    if (this.studyPortraitBlinkState !== 'idle') return;
    this.studyPortraitBlinkState = 'blinking';
    this.portraitWhisperActive = true;
    this.audio.playWhisper(0.26);
    if (!this.blinkOverlay) {
      this.world.swapStudyDollPortraitToHorror();
      this.studyPortraitBlinkState = 'done';
      return;
    }
    this.blinkOverlay.classList.add('closing', 'closed');
    setTimeout(() => {
      this.world.swapStudyDollPortraitToHorror();
    }, 2000);
    setTimeout(() => {
      this.blinkOverlay.classList.remove('closing', 'closed');
      this.studyPortraitBlinkState = 'done';
    }, 3100);
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    try {
      this.world.updateDoorAnimation(dt);
      this.world.updateInteriorLights(now * 0.001, dt, () => {
        this.audio.playChandelierCrash();
      });

      if (this.state === STATE.DRIVING) {
        this._updateDriving(dt);
      } else if (this.state === STATE.ON_FOOT) {
        if (this.chasePhase === 'caught') {
          this._updatePuppetCatch(dt);
        } else if (this.chasePhase !== 'dead') {
          this._updateOnFoot(dt);
        }
      }

      if (this.climaxState?.phase === 'hospital_ending') {
        this.renderer.render(this.hospitalEnding.scene, this.hospitalEnding.camera);
      } else if (this.climaxState?.phase === 'flash_scream' || this.climaxState?.phase === 'burn_cutscene') {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    } catch (err) {
      console.error('Loop error:', err);
      if (this.hudObjective) {
        this.hudObjective.textContent = `Error: ${err?.message || err}`;
      }
    }
  }
}

new HorrorGame();
