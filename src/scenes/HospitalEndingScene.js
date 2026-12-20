import * as THREE from 'three';

/**
 * Photorealistic First-Person POV Ending Sequence rendered in Three.js
 * with live 3D camera motion, breathing/bobbing, and flashing emergency lighting:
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

    // Wide 16:9 curved backdrop so camera pan/bob never reveals black borders
    const geo = new THREE.PlaneGeometry(8.0, 4.5, 24, 12);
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

    this.setStage('stretcher');
  }

  setStage(stage) {
    this.stage = stage;
    if (this.planeMesh && this.textures[stage]) {
      this.planeMesh.material.map = this.textures[stage];
      this.planeMesh.material.needsUpdate = true;
    }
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

  update(_dt, elapsed) {
    if (this.stage === 'stretcher') {
      // Carrying gait bob & subtle swaying + flashing red/blue ambulance lights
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
      // Subtle road vibration & breathing
      const vibY = Math.sin(elapsed * 18.0) * 0.012;
      const vibX = Math.cos(elapsed * 12.0) * 0.008;
      this.camera.position.set(vibX, vibY, 3.35 - Math.min(0.15, elapsed * 0.03));
      this.camera.lookAt(0, vibY * 0.3, -0.4);
      return;
    }

    // 'hospital': slow POV recovery & gentle breathing looking at relatives on 3 sides
    const panX = Math.sin(elapsed * 0.55) * 0.14;
    const breathY = Math.sin(elapsed * 1.5) * 0.018;
    this.camera.position.set(panX * 0.4, breathY, 3.38 - Math.min(0.18, elapsed * 0.04));
    this.camera.lookAt(panX, 0.02 + breathY * 0.5, -0.4);
  }
}
