import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export const ROAD_LENGTH = 2400; // ~120s (2 minutes) at ~20 m/s
export const GATE_Z = -ROAD_LENGTH;
export const MANSION_Z = -ROAD_LENGTH - 26;
export const MANSION_OFFSET_X = -32; // Mansion sits on Sneha's left at the end of the road

/**
 * Sweeping S-curves along the forest road so curves are clearly visible in the headlight.
 */
export function getRoadCenterX(z) {
  const fadeStart = Math.min(1, Math.max(0, -z / 50));
  const fadeEnd = Math.min(1, Math.max(0, (z - (GATE_Z + 40)) / 90));
  const fade = Math.min(fadeStart, fadeEnd);
  return (Math.sin(z * 0.015) * 32 + Math.sin(z * 0.0065) * 24) * fade;
}

export class NightForestWorld {
  constructor(scene, onProgress) {
    this.scene = scene;
    this.onProgress = onProgress || (() => {});
    this.loader = new GLTFLoader();
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');
    this.loader.setDRACOLoader(dracoLoader);
    this.loader.setMeshoptDecoder(MeshoptDecoder);

    this.scooterGroup = new THREE.Group();
    this.scooterMesh = null;
    this.buildingGroup = new THREE.Group();
    this.doorNodes = [];
    this.doorPivot = null;
    this.doorOpened = false;
    this.doorOpening = false;
    this.doorAnimElapsed = 0;
    this.doorAnimDuration = 6.0;
    this.doorAnimProgress = 0;
    this.headlight = null;
    this.headlightTarget = new THREE.Object3D();
    this.flashlight = null;
    this.flashlightTarget = new THREE.Object3D();
    this.porchLight = null;
  }

  async build() {
    this._setupAtmosphere();
    this._buildSkyAndMoon();
    this._buildGroundAndRoad();
    this._buildPropertyGate();

    this.onProgress(20, 'Loading Vespa scooter (scooter.glb)...');
    const scooterGltf = await this.loader.loadAsync('/objects/scooter.glb');
    this._setupScooter(scooterGltf.scene);

    this.onProgress(50, 'Building dense night forest...');
    this._setupProceduralForest();

    this.onProgress(80, 'Loading Plot No 6 mansion (building.glb)...');
    const buildingGltf = await this.loader.loadAsync('/objects/building.glb');
    this._setupMansion(buildingGltf.scene);

    this.onProgress(100, 'Ready');
  }

  _setupAtmosphere() {
    this.scene.background = new THREE.Color(0x02050b);
    this.scene.fog = new THREE.FogExp2(0x040710, 0.015);

    const hemi = new THREE.HemisphereLight(0x2b3f60, 0x090e0b, 0.38);
    this.scene.add(hemi);

    const moonLight = new THREE.DirectionalLight(0x7fa2d6, 0.52);
    moonLight.position.set(60, 120, -200);
    this.scene.add(moonLight);
  }

  _buildSkyAndMoon() {
    // Starfield
    const starCount = 1200;
    const positions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.45;
      const r = 900;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) + 40;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) - ROAD_LENGTH * 0.5;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 1.8,
      fog: false,
    });
    this.scene.add(new THREE.Points(starGeo, starMat));

    // Glowing moon
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(22, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xdbeafe, fog: false })
    );
    moon.position.set(160, 260, -ROAD_LENGTH - 320);
    this.scene.add(moon);
  }

  _createRoadTextures() {
    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = 512;
    colorCanvas.height = 512;
    const ctx = colorCanvas.getContext('2d');

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = 512;
    bumpCanvas.height = 512;
    const bctx = bumpCanvas.getContext('2d');

    // Deep dark pitch-black asphalt
    ctx.fillStyle = '#0c0e12';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 512, 512);

    // Coarse asphalt aggregate & pebble roughness
    for (let i = 0; i < 22000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const sz = Math.random() > 0.8 ? 3 : 2;
      const v = 8 + Math.floor(Math.random() * 32);
      ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
      ctx.fillRect(x, y, sz, sz);

      const bv = 70 + Math.floor(Math.random() * 145);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, sz, sz);
    }

    // Subtle dark cracks & patched tar seams
    ctx.strokeStyle = 'rgba(4, 5, 8, 0.75)';
    bctx.strokeStyle = 'rgb(20, 20, 20)';
    for (let c = 0; c < 10; c++) {
      let cx = 40 + Math.random() * 432;
      let cy = Math.random() * 512;
      ctx.lineWidth = 1.5;
      bctx.lineWidth = 2.2;
      ctx.beginPath();
      bctx.beginPath();
      ctx.moveTo(cx, cy);
      bctx.moveTo(cx, cy);
      for (let s = 0; s < 6; s++) {
        cx += (Math.random() - 0.5) * 32;
        cy += (Math.random() - 0.5) * 48;
        ctx.lineTo(cx, cy);
        bctx.lineTo(cx, cy);
      }
      ctx.stroke();
      bctx.stroke();
    }

    // Subtle darker tire-wear tracks in both lanes
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.fillRect(105, 0, 48, 512);
    ctx.fillRect(359, 0, 48, 512);

    // Worn gravelly edges
    for (let i = 0; i < 1800; i++) {
      const sideX = Math.random() > 0.5 ? Math.random() * 24 : 488 + Math.random() * 24;
      const y = Math.random() * 512;
      ctx.fillStyle = 'rgba(32, 30, 26, 0.65)';
      ctx.fillRect(sideX, y, 3, 3);
      bctx.fillStyle = 'rgb(190, 190, 190)';
      bctx.fillRect(sideX, y, 3, 3);
    }

    // Crisp white solid edge lines
    ctx.fillStyle = 'rgba(220, 226, 234, 0.76)';
    ctx.fillRect(24, 0, 10, 512);
    ctx.fillRect(478, 0, 10, 512);

    // Crisp dashed center line (amber-white road paint)
    ctx.fillStyle = 'rgba(240, 200, 105, 0.85)';
    ctx.fillRect(250, 32, 12, 200);
    ctx.fillRect(250, 288, 12, 200);

    const map = new THREE.CanvasTexture(colorCanvas);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 8;

    const bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.anisotropy = 8;

    return { map, bumpMap };
  }

  _buildGroundAndRoad() {
    // Forest floor
    const groundGeo = new THREE.PlaneGeometry(900, ROAD_LENGTH + 900);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x0b120c,
      roughness: 0.96,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.05, -ROAD_LENGTH * 0.5 - 200);
    this.scene.add(ground);

    // Curved ribbon road mesh (continues well past the manor junction)
    const segments = 560;
    const halfWidth = 4.4;
    const totalRoadSpan = ROAD_LENGTH + 360;
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const z = 20 - t * totalRoadSpan;
      const cx = getRoadCenterX(z);
      positions.push(cx - halfWidth, 0.01, z);
      positions.push(cx + halfWidth, 0.01, z);
      uvs.push(0, t * 315);
      uvs.push(1, t * 315);

      if (i < segments) {
        const base = i * 2;
        indices.push(base, base + 1, base + 2);
        indices.push(base + 1, base + 3, base + 2);
      }
    }

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roadGeo.setIndex(indices);
    roadGeo.computeVertexNormals();

    const roadTextures = this._createRoadTextures();
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTextures.map,
      bumpMap: roadTextures.bumpMap,
      bumpScale: 0.085,
      roughness: 0.94,
      metalness: 0.02,
    });

    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    this.scene.add(roadMesh);

    // Roadside reflective wooden/concrete posts every 35m
    const postGeo = new THREE.BoxGeometry(0.14, 0.85, 0.14);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x333842, roughness: 0.9 });
    const reflGeo = new THREE.BoxGeometry(0.15, 0.12, 0.15);
    const reflMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      roughness: 0.4,
    });
    const postDummy = new THREE.Object3D();
    const postTransforms = [];
    const reflTransforms = [];
    for (let z = 0; z >= GATE_Z - 300; z -= 35) {
      const cx = getRoadCenterX(z);
      for (const side of [-1, 1]) {
        // Leave gap on the left where the village road branches off
        if (side === -1 && Math.abs(z - MANSION_Z) < 12) continue;
        const px = cx + side * (halfWidth + 0.45);
        postDummy.position.set(px, 0.42, z);
        postDummy.rotation.set(0, 0, 0);
        postDummy.scale.set(1, 1, 1);
        postDummy.updateMatrix();
        postTransforms.push(postDummy.matrix.clone());

        postDummy.position.set(px, 0.74, z);
        postDummy.updateMatrix();
        reflTransforms.push(postDummy.matrix.clone());
      }
    }
    const postInst = new THREE.InstancedMesh(postGeo, postMat, postTransforms.length);
    const reflInst = new THREE.InstancedMesh(reflGeo, reflMat, reflTransforms.length);
    postTransforms.forEach((m, i) => postInst.setMatrixAt(i, m));
    reflTransforms.forEach((m, i) => reflInst.setMatrixAt(i, m));
    postInst.instanceMatrix.needsUpdate = true;
    reflInst.instanceMatrix.needsUpdate = true;
    this.scene.add(postInst);
    this.scene.add(reflInst);

    // Small village dirt/gravel road branching off to Sneha's left toward the manor
    const gateCx = getRoadCenterX(GATE_Z);
    const villageLen = Math.abs(MANSION_OFFSET_X) - 6;
    const vCanvas = document.createElement('canvas');
    vCanvas.width = 256;
    vCanvas.height = 256;
    const vctx = vCanvas.getContext('2d');
    vctx.fillStyle = '#241e18';
    vctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 6000; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const c = 26 + Math.floor(Math.random() * 28);
      vctx.fillStyle = `rgb(${c + 6},${c},${c - 6})`;
      vctx.fillRect(x, y, 2, 2);
    }
    // Subtle worn wheel ruts along the village lane
    vctx.fillStyle = 'rgba(12, 9, 7, 0.42)';
    vctx.fillRect(58, 0, 34, 256);
    vctx.fillRect(164, 0, 34, 256);
    const vTex = new THREE.CanvasTexture(vCanvas);
    vTex.wrapS = THREE.RepeatWrapping;
    vTex.wrapT = THREE.RepeatWrapping;
    vTex.repeat.set(1, 5);

    const villageRoad = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, villageLen),
      new THREE.MeshStandardMaterial({
        map: vTex,
        bumpMap: vTex,
        bumpScale: 0.06,
        roughness: 0.96,
      })
    );
    villageRoad.rotation.x = -Math.PI / 2;
    villageRoad.rotation.z = Math.PI / 2; // Run along -X from main road to manor
    villageRoad.position.set(gateCx - 4.4 - villageLen * 0.5, 0.018, MANSION_Z);
    this.scene.add(villageRoad);

    // Manor courtyard gravel pad on Sneha's left
    const yardGeo = new THREE.CircleGeometry(36, 32);
    const yardMat = new THREE.MeshStandardMaterial({
      color: 0x191715,
      roughness: 0.96,
    });
    const yard = new THREE.Mesh(yardGeo, yardMat);
    yard.rotation.x = -Math.PI / 2;
    yard.position.set(gateCx + MANSION_OFFSET_X + 6, 0.014, MANSION_Z);
    this.scene.add(yard);
  }

  _buildPropertyGate() {
    const cx = getRoadCenterX(GATE_Z);
    const gateGroup = new THREE.Group();
    // Gate straddles the small village road partway to the manor
    gateGroup.position.set(cx - 12.5, 0, MANSION_Z);
    gateGroup.rotation.y = Math.PI / 2;

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.9 });
    const pillarGeo = new THREE.BoxGeometry(1.1, 4.2, 1.1);

    const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
    leftPillar.position.set(-4.6, 2.1, 0);
    gateGroup.add(leftPillar);

    const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
    rightPillar.position.set(4.6, 2.1, 0);
    gateGroup.add(rightPillar);

    // Weathered "PLOT NO 6 - MIRZAPUR" sign
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 160;
    const sctx = signCanvas.getContext('2d');
    sctx.fillStyle = '#14171c';
    sctx.fillRect(0, 0, 512, 160);
    sctx.strokeStyle = '#525866';
    sctx.lineWidth = 8;
    sctx.strokeRect(6, 6, 500, 148);
    sctx.fillStyle = '#d97706';
    sctx.font = 'bold 38px Georgia, serif';
    sctx.textAlign = 'center';
    sctx.fillText('PLOT NO. 6', 256, 68);
    sctx.fillStyle = '#cbd5e1';
    sctx.font = '24px Georgia, serif';
    sctx.fillText('MIRZAPUR, MURSHIDABAD', 256, 114);

    const signTex = new THREE.CanvasTexture(signCanvas);
    const signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 1.1),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.8 })
    );
    signMesh.position.set(-4.6, 2.7, 0.58);
    gateGroup.add(signMesh);

    // Subtle eerie gate lantern light
    const gateLight = new THREE.PointLight(0xd97706, 2.5, 22, 1.8);
    gateLight.position.set(-4.6, 4.5, 0.6);
    gateGroup.add(gateLight);

    this.scene.add(gateGroup);
  }

  _normalizeModel(root, targetHeight) {
    const pivot = new THREE.Group();
    pivot.add(root);
    pivot.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(pivot);
    const size = new THREE.Vector3();
    box.getSize(size);
    const scale = size.y > 0 ? targetHeight / size.y : 1;
    root.scale.setScalar(scale);

    pivot.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(pivot);
    const center = new THREE.Vector3();
    scaledBox.getCenter(center);

    root.position.x -= center.x;
    root.position.z -= center.z;
    root.position.y -= scaledBox.min.y;
    pivot.updateMatrixWorld(true);
    return pivot;
  }

  _setupScooter(rawScooter) {
    this.scooterMesh = this._normalizeModel(rawScooter, 1.18);
    this.scooterMesh.rotation.y = Math.PI;
    // Hidden during first-person eye-level driving; shown when parked at the gate
    this.scooterMesh.visible = false;
    this.scooterGroup.add(this.scooterMesh);

    // Vespa Headlight (bright warm cone + wide road/forest spill)
    this.headlight = new THREE.SpotLight(0xffe9c4, 28, 135, Math.PI / 4.0, 0.55, 1.1);
    this.headlight.position.set(0, 1.05, -0.3);
    this.headlightTarget.position.set(0, 0.2, -32);
    this.scooterGroup.add(this.headlight);
    this.scooterGroup.add(this.headlightTarget);
    this.headlight.target = this.headlightTarget;

    this.headlightSpill = new THREE.PointLight(0xffdfb0, 3.2, 26, 1.4);
    this.headlightSpill.position.set(0, 1.35, -3.5);
    this.scooterGroup.add(this.headlightSpill);

    this.scene.add(this.scooterGroup);
  }

  _setupProceduralForest() {
    // Tapered dark-bark trunk
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.42, 6.2, 8);
    trunkGeo.translate(0, 3.1, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x2b1d14,
      roughness: 0.95,
      metalness: 0.02,
    });

    // Three-tier organic forest canopy (pine / deep woodland silhouette)
    const tier1Geo = new THREE.ConeGeometry(2.7, 5.2, 9);
    tier1Geo.translate(0, 6.8, 0);
    const tier2Geo = new THREE.ConeGeometry(2.15, 4.6, 9);
    tier2Geo.translate(0, 9.4, 0);
    const tier3Geo = new THREE.ConeGeometry(1.45, 3.8, 8);
    tier3Geo.translate(0, 11.8, 0);

    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x132617,
      roughness: 0.92,
      metalness: 0.02,
    });

    // Roadside underbrush / shrubs
    const bushGeo = new THREE.DodecahedronGeometry(1.05, 1);
    bushGeo.scale(1.2, 0.75, 1.1);
    bushGeo.translate(0, 0.55, 0);
    const bushMat = new THREE.MeshStandardMaterial({
      color: 0x102114,
      roughness: 0.95,
    });

    const treeTransforms = [];
    const bushTransforms = [];
    const dummy = new THREE.Object3D();

    for (let z = 18; z >= -ROAD_LENGTH - 360; z -= 5.8) {
      const cx = getRoadCenterX(z);
      const isMansionClearance = z < GATE_Z + 10 && z > MANSION_Z - 35;

      for (const side of [-1, 1]) {
        const layers = isMansionClearance && side === -1 ? 1 : 4;
        for (let layer = 0; layer < layers; layer++) {
          const baseOffset = isMansionClearance && side === -1 ? 56 : 6.2;
          const distFromRoad = baseOffset + layer * 6.5 + Math.random() * 4.2;
          const x = cx + side * distFromRoad;
          const tz = z + (Math.random() - 0.5) * 4.2;

          dummy.position.set(x, 0, tz);
          dummy.rotation.set(
            (Math.random() - 0.5) * 0.06,
            Math.random() * Math.PI * 2,
            (Math.random() - 0.5) * 0.06
          );
          const s = 0.85 + Math.random() * 0.65;
          dummy.scale.set(s, s * (0.9 + Math.random() * 0.4), s);
          dummy.updateMatrix();
          treeTransforms.push(dummy.matrix.clone());
        }

        // Dense roadside bushes along the edge of the road
        if (!(isMansionClearance && side === -1) && Math.random() > 0.25) {
          dummy.position.set(cx + side * (5.3 + Math.random() * 2.2), 0, z + (Math.random() - 0.5) * 3.0);
          dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
          const bs = 0.7 + Math.random() * 0.8;
          dummy.scale.set(bs, bs * (0.75 + Math.random() * 0.5), bs);
          dummy.updateMatrix();
          bushTransforms.push(dummy.matrix.clone());
        }
      }
    }

    const parts = [
      { geo: trunkGeo, mat: trunkMat, list: treeTransforms },
      { geo: tier1Geo, mat: leafMat, list: treeTransforms },
      { geo: tier2Geo, mat: leafMat, list: treeTransforms },
      { geo: tier3Geo, mat: leafMat, list: treeTransforms },
      { geo: bushGeo, mat: bushMat, list: bushTransforms },
    ];

    for (const p of parts) {
      const inst = new THREE.InstancedMesh(p.geo, p.mat, p.list.length);
      for (let i = 0; i < p.list.length; i++) {
        inst.setMatrixAt(i, p.list[i]);
      }
      inst.instanceMatrix.needsUpdate = true;
      this.scene.add(inst);
    }
  }

  _setupMansion(rawBuilding) {
    // Collect front door meshes so Ctrl+B can open the door
    rawBuilding.traverse((child) => {
      if (child.name && /^(door-out|door-detail01|door-detail02)/i.test(child.name)) {
        this.doorNodes.push(child);
      }
    });

    const mansionPivot = this._normalizeModel(rawBuilding, 17.0);
    // Front facade (steps & main door) faces +X toward the village road & main road
    mansionPivot.rotation.y = 0;
    this.buildingGroup.add(mansionPivot);

    const cx = getRoadCenterX(GATE_Z);
    this.buildingGroup.position.set(cx + MANSION_OFFSET_X, 0, MANSION_Z);

    // Eerie mansion illumination on the front steps & facade (+X)
    this.porchLight = new THREE.PointLight(0xffb454, 6.0, 48, 1.4);
    this.porchLight.position.set(14, 5.2, 0);
    this.buildingGroup.add(this.porchLight);

    const moonRim = new THREE.SpotLight(0x6488c4, 9, 95, Math.PI / 3, 0.6, 1.0);
    moonRim.position.set(28, 28, 18);
    moonRim.target = this.buildingGroup;
    this.buildingGroup.add(moonRim);

    this._buildManorInterior();
    this.scene.add(this.buildingGroup);
    this._setupDoorPivot();
  }

  _setupDoorPivot() {
    if (this.doorNodes.length === 0) return;
    this.buildingGroup.updateMatrixWorld(true);

    // Compute door bounding box in buildingGroup local space
    const doorBox = new THREE.Box3();
    for (const node of this.doorNodes) {
      doorBox.expandByObject(node);
    }

    const invMat = new THREE.Matrix4().copy(this.buildingGroup.matrixWorld).invert();
    doorBox.applyMatrix4(invMat);

    // Hinge sits on the right-hand (-Z) edge opposite the handle
    const hingePos = new THREE.Vector3(
      (doorBox.min.x + doorBox.max.x) * 0.5,
      doorBox.min.y,
      doorBox.min.z
    );

    this.doorPivot = new THREE.Group();
    this.doorPivot.position.copy(hingePos);
    this.buildingGroup.add(this.doorPivot);
    this.doorPivot.updateMatrixWorld(true);

    for (const node of this.doorNodes) {
      this.doorPivot.attach(node);
    }
  }

  _buildManorInterior() {
    // Dark foyer / entrance hall behind the front door (x: -7.5 to +6.5)
    const hall = new THREE.Group();
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x1c140e, roughness: 0.88 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.92, side: THREE.DoubleSide });
    const rugMat = new THREE.MeshStandardMaterial({ color: 0x3b1214, roughness: 0.95 });

    // Floor & ceiling
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(-0.5, 0.92, 0);
    hall.add(floor);

    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), wallMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(-0.5, 5.4, 0);
    hall.add(ceiling);

    // Faded crimson hallway runner rug
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 2.4), rugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0.2, 0.93, 0);
    hall.add(rug);

    // Back & side interior walls
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.6), wallMat);
    backWall.rotation.y = Math.PI / 2;
    backWall.position.set(-7.5, 3.2, 0);
    hall.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.6), wallMat);
    leftWall.position.set(-0.5, 3.2, 6.0);
    leftWall.rotation.y = Math.PI;
    hall.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.6), wallMat);
    rightWall.position.set(-0.5, 3.2, -6.0);
    hall.add(rightWall);

    // Dim eerie interior foyer light
    const foyerLight = new THREE.PointLight(0xd97706, 2.4, 18, 1.6);
    foyerLight.position.set(0.5, 4.7, 0);
    hall.add(foyerLight);

    this.buildingGroup.add(hall);
  }

  openFrontDoor() {
    if (this.doorOpened || this.doorOpening) return false;
    this.doorOpened = true;
    this.doorOpening = true;
    this.doorAnimElapsed = 0;
    this.doorAnimProgress = 0;
    return true;
  }

  updateDoorAnimation(dt) {
    if (!this.doorOpening || !this.doorPivot) return;
    this.doorAnimElapsed += dt;
    const t = Math.min(1, this.doorAnimElapsed / this.doorAnimDuration);
    this.doorAnimProgress = t;

    // Smooth heavy-door ease-in-out over 6 seconds
    const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    this.doorPivot.rotation.y = -1.65 * eased;

    if (t >= 1) {
      this.doorOpening = false;
    }
  }

  attachFlashlightToCamera(camera) {
    this.flashlight = new THREE.SpotLight(0xfef3c7, 0, 55, Math.PI / 5.5, 0.45, 1.3);
    this.flashlight.position.set(0.18, -0.15, -0.1);
    this.flashlightTarget.position.set(0, -0.1, -15);
    camera.add(this.flashlight);
    camera.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;
    this.scene.add(camera);
  }

  setHeadlightEnabled(enabled) {
    if (this.headlight) {
      this.headlight.intensity = enabled ? 28 : 0;
    }
    if (this.headlightSpill) {
      this.headlightSpill.intensity = enabled ? 3.2 : 0;
    }
  }

  setFlashlightEnabled(enabled) {
    if (this.flashlight) {
      this.flashlight.intensity = enabled ? 11 : 0;
    }
  }
}
