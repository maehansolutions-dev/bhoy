import * as THREE from 'three';

/**
 * Photorealistic First-Person POV Ending Sequence rendered in Three.js
 * with live 3D camera motion, breathing/bobbing, flashing emergency lighting,
 * and live animated hospital elements (ECG waveform, moving clock hand, dust motes, head scan):
 *   1. 'stretcher' — POV on stretcher carried by 3 Indian men in white hospital clothes
 *   2. 'ambulance' — POV on bed inside the ambulance
 *   3. 'hospital'  — POV in hospital bed surrounded by relatives on 3 sides
 */
export class HospitalEndingScene {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x020305);

    this.camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 30);
    this.camera.position.set(0, 0, 3.6);

    this.stage = 'stretcher';
    this.built = false;

    this.planeMesh = null;
    this.textures = {};
    this.ambientLight = null;
    this.redLight = null;
    this.blueLight = null;

    // Animated hospital overlay elements
    this.hospitalFxGroup = new THREE.Group();
    this.ecgCtx = null;
    this.ecgTex = null;
    this.ecgPhase = 0;
    this.clockSecondHand = null;
    this.dustMotes = [];
  }

  build() {
    if (this.built) return;
    this.built = true;

    const loader = new THREE.TextureLoader();
    const loadTex = (url) => {
      const tex = loader.load(url);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    this.textures = {
      stretcher: loadTex('/assets/ending_stretcher_pov.jpg'),
      ambulance: loadTex('/assets/ending_ambulance_pov.jpg'),
      hospital: loadTex('/assets/ending_hospital_pov.jpg'),
    };

    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.92);
    this.scene.add(this.ambientLight);

    this.redLight = new THREE.PointLight(0xff2525, 0, 14, 1.4);
    this.redLight.position.set(-2.4, 1.6, 2.2);
    this.scene.add(this.redLight);

    this.blueLight = new THREE.PointLight(0x2563eb, 0, 14, 1.4);
    this.blueLight.position.set(2.4, 1.6, 2.2);
    this.scene.add(this.blueLight);

    // Wide 16:9 curved backdrop so dynamic head pan & breathing never show black borders
    const geo = new THREE.PlaneGeometry(8.6, 4.85, 24, 12);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, (x * x) * 0.045);
    }
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      map: this.textures.stretcher,
      roughness: 0.95,
      metalness: 0.0,
    });
    this.planeMesh = new THREE.Mesh(geo, mat);
    this.planeMesh.position.set(0, 0, -0.4);
    this.scene.add(this.planeMesh);

    this._buildHospitalAnimations();
    this.scene.add(this.hospitalFxGroup);

    this.setStage('stretcher');
  }

  _buildHospitalAnimations() {
    const grp = this.hospitalFxGroup;

    // 1. Live animated ECG monitor screen floating subtly over the right-side monitor stand
    const ecgCanvas = document.createElement('canvas');
    ecgCanvas.width = 256;
    ecgCanvas.height = 140;
    this.ecgCtx = ecgCanvas.getContext('2d');
    this.ecgTex = new THREE.CanvasTexture(ecgCanvas);
    const ecgScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.52),
      new THREE.MeshBasicMaterial({ map: this.ecgTex, transparent: true, opacity: 0.88 })
    );
    ecgScreen.position.set(2.05, 0.85, 0.15);
    ecgScreen.rotation.y = -0.22;
    grp.add(ecgScreen);

    // 2. Live ticking second hand on the wall clock
    const handPivot = new THREE.Group();
    handPivot.position.set(-0.35, 1.55, 0.05);
    const secHand = new THREE.Mesh(
      new THREE.BoxGeometry(0.015, 0.16, 0.01),
      new THREE.MeshBasicMaterial({ color: 0xdc2626 })
    );
    secHand.position.y = 0.06;
    handPivot.add(secHand);
    this.clockSecondHand = handPivot;
    grp.add(handPivot);

    // 3. Soft sunlit dust motes drifting across the hospital room
    const moteGeo = new THREE.SphereGeometry(0.018, 6, 6);
    for (let i = 0; i < 24; i++) {
      const moteMat = new THREE.MeshBasicMaterial({
        color: 0xfffbeb,
        transparent: true,
        opacity: 0.35 + Math.random() * 0.35,
      });
      const mote = new THREE.Mesh(moteGeo, moteMat);
      mote.position.set(
        (Math.random() - 0.5) * 5.2,
        (Math.random() - 0.5) * 2.6,
        0.4 + Math.random() * 1.8
      );
      grp.add(mote);
      this.dustMotes.push({
        mesh: mote,
        baseX: mote.position.x,
        baseY: mote.position.y,
        speed: 0.35 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  setStage(stage) {
    this.stage = stage;
    if (this.planeMesh && this.textures[stage]) {
      this.planeMesh.material.map = this.textures[stage];
      this.planeMesh.material.needsUpdate = true;
    }
    this.hospitalFxGroup.visible = stage === 'hospital';
    if (this.ambientLight) {
      this.ambientLight.intensity = stage === 'stretcher' ? 0.78 : 0.95;
    }
    if (this.redLight && this.blueLight && stage !== 'stretcher') {
      this.redLight.intensity = 0;
      this.blueLight.intensity = 0;
    }
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  update(dt, elapsed) {
    if (this.stage === 'stretcher') {
      const bobY = Math.sin(elapsed * 5.6) * 0.055;
      const swayX = Math.cos(elapsed * 2.8) * 0.045;
      this.camera.position.set(swayX, bobY, 3.35 - Math.min(0.25, elapsed * 0.06));
      this.camera.lookAt(swayX * 0.35, bobY * 0.4, -0.4);

      if (this.redLight && this.blueLight) {
        const pulse = Math.sin(elapsed * 11.0) > 0;
        this.redLight.intensity = pulse ? 3.2 : 0.25;
        this.blueLight.intensity = pulse ? 0.25 : 3.2;
      }
      return;
    }

    if (this.stage === 'ambulance') {
      const vibY = Math.sin(elapsed * 18.0) * 0.012;
      const vibX = Math.cos(elapsed * 12.0) * 0.008;
      this.camera.position.set(vibX, vibY, 3.35 - Math.min(0.15, elapsed * 0.03));
      this.camera.lookAt(0, vibY * 0.3, -0.4);
      return;
    }

    // 'hospital': lively POV head-turn looking at relatives on left, foot, and right + live ECG + dust motes
    this.ecgPhase += dt;
    if (this.ecgCtx && this.ecgTex) {
      const ctx = this.ecgCtx;
      ctx.fillStyle = 'rgba(4, 16, 22, 0.92)';
      ctx.fillRect(0, 0, 256, 140);
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let x = 0; x < 256; x += 2) {
        const phase = ((x / 256) * 2.0 - this.ecgPhase * 0.9) % 1;
        const p = phase < 0 ? phase + 1 : phase;
        let y = 84;
        if (p > 0.42 && p < 0.46) y = 74;
        else if (p >= 0.46 && p < 0.50) y = 24;
        else if (p >= 0.50 && p < 0.54) y = 108;
        else if (p >= 0.54 && p < 0.60) y = 78;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 17px monospace';
      ctx.fillText('HR 78 BPM', 12, 24);
      this.ecgTex.needsUpdate = true;
    }

    if (this.clockSecondHand) {
      this.clockSecondHand.rotation.z = -elapsed * ((Math.PI * 2) / 60);
    }

    for (const m of this.dustMotes) {
      m.mesh.position.x = m.baseX + Math.sin(elapsed * m.speed + m.phase) * 0.25;
      m.mesh.position.y = m.baseY + Math.cos(elapsed * m.speed * 0.8 + m.phase) * 0.18;
    }

    // Smooth POV head scan across all 3 relatives + gentle breathing
    const scanX = Math.sin(elapsed * 0.85) * 0.55;
    const breathY = Math.sin(elapsed * 1.6) * 0.028;
    const zoomZ = 3.25 - Math.sin(elapsed * 0.5) * 0.18;
    this.camera.position.set(scanX * 0.35, breathY, zoomZ);
    this.camera.lookAt(scanX, 0.04 + breathY * 0.6, -0.4);
  }
}
