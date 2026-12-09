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
    this.mansionExterior = null;
    this.interiorGroup = null;
    this.chandLight = null;
    this.chandBulbMat = null;
    this.kitchenLights = [];
    this.clockObject = null;
    this.clockPendulum = null;
    this.pendulumAngle = 0.08;
    this.pendulumVel = 0.0;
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
    this.mansionExterior = mansionPivot;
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

    this.scene.add(this.buildingGroup);
    const doorBox = this._setupDoorPivot();
    this._buildManorInterior(doorBox);
    if (doorBox) {
      this._punchDoorwayOpening(doorBox);
    }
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
    return doorBox;
  }

  _punchDoorwayOpening(doorBox) {
    // Discard front-wall brick fragments inside the doorway, plus any inner/back brick walls behind the doorway
    const bx = this.buildingGroup.position.x;
    const bz = this.buildingGroup.position.z;
    const holeMin = new THREE.Vector3(bx + doorBox.min.x - 1.2, doorBox.min.y, bz + doorBox.min.z + 0.06);
    const holeMax = new THREE.Vector3(bx + doorBox.max.x + 1.8, doorBox.max.y - 0.12, bz + doorBox.max.z - 0.06);
    const frontCutX = bx + doorBox.min.x - 0.4;

    const patched = new Set();
    this.mansionExterior.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of mats) {
        if (patched.has(mat)) continue;
        if (!/brick/i.test(mat.name || '') && !/base_bricks/i.test(child.name || '')) continue;
        patched.add(mat);

        mat.onBeforeCompile = (shader) => {
          shader.uniforms.uHoleMin = { value: holeMin };
          shader.uniforms.uHoleMax = { value: holeMax };
          shader.uniforms.uFrontCutX = { value: frontCutX };
          shader.uniforms.uCenterZ = { value: bz };
          shader.vertexShader =
            'varying vec3 vDoorWorldPos;\n' +
            shader.vertexShader.replace(
              '#include <worldpos_vertex>',
              '#include <worldpos_vertex>\nvDoorWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;'
            );
          shader.fragmentShader =
            'uniform vec3 uHoleMin;\nuniform vec3 uHoleMax;\nuniform float uFrontCutX;\nuniform float uCenterZ;\nvarying vec3 vDoorWorldPos;\n' +
            shader.fragmentShader.replace(
              'void main() {',
              `void main() {
                bool inDoorSlot = vDoorWorldPos.x > uHoleMin.x && vDoorWorldPos.x < uHoleMax.x &&
                                  vDoorWorldPos.y > uHoleMin.y && vDoorWorldPos.y < uHoleMax.y &&
                                  vDoorWorldPos.z > uHoleMin.z && vDoorWorldPos.z < uHoleMax.z;
                bool inBackWall = vDoorWorldPos.x < uFrontCutX &&
                                  abs(vDoorWorldPos.z - uCenterZ) < 6.5 &&
                                  vDoorWorldPos.y < 8.2;
                if (inDoorSlot || inBackWall) {
                  discard;
                }`
            );
        };
        mat.needsUpdate = true;
      }
    });
  }

  _createInteriorTextures() {
    // Checkered aged marble floor (Pic 2 reference)
    const floorCanvas = document.createElement('canvas');
    floorCanvas.width = 512;
    floorCanvas.height = 512;
    const fctx = floorCanvas.getContext('2d');
    const tile = 64;
    for (let y = 0; y < 512; y += tile) {
      for (let x = 0; x < 512; x += tile) {
        const isDark = ((x / tile) + (y / tile)) % 2 === 0;
        fctx.fillStyle = isDark ? '#1a1c20' : '#b8b2a6';
        fctx.fillRect(x, y, tile, tile);
        fctx.strokeStyle = 'rgba(10, 10, 12, 0.55)';
        fctx.lineWidth = 2;
        fctx.strokeRect(x, y, tile, tile);
      }
    }
    // Dirt & cracks
    for (let i = 0; i < 4500; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      fctx.fillStyle = Math.random() > 0.5 ? 'rgba(20, 16, 12, 0.25)' : 'rgba(90, 82, 70, 0.18)';
      fctx.fillRect(x, y, 2, 2);
    }
    const floorTex = new THREE.CanvasTexture(floorCanvas);
    floorTex.wrapS = THREE.RepeatWrapping;
    floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(8, 5);

    // Old colonial green plaster faded into aged beige over time, with damp stains & cracks
    const wallCanvas = document.createElement('canvas');
    wallCanvas.width = 512;
    wallCanvas.height = 512;
    const wctx = wallCanvas.getContext('2d');

    // Base faded sage-beige gradient (warmer beige in middle, slightly greener/damper near top & bottom)
    const wallGrad = wctx.createLinearGradient(0, 0, 0, 512);
    wallGrad.addColorStop(0, '#4d523f');
    wallGrad.addColorStop(0.35, '#686451');
    wallGrad.addColorStop(0.75, '#625e4c');
    wallGrad.addColorStop(1, '#3d3e31');
    wctx.fillStyle = wallGrad;
    wctx.fillRect(0, 0, 512, 512);

    // Subtle organic plaster mottling (remnants of old green paint & aged beige)
    for (let i = 0; i < 6000; i++) {
      const r = Math.random();
      wctx.fillStyle =
        r < 0.35
          ? 'rgba(66, 76, 54, 0.18)'
          : r < 0.7
            ? 'rgba(118, 110, 88, 0.16)'
            : 'rgba(34, 34, 26, 0.18)';
      const sz = 4 + Math.random() * 10;
      wctx.fillRect(Math.random() * 512, Math.random() * 512, sz, sz);
    }

    // Vertical damp water streaks from ceiling
    for (let s = 0; s < 14; s++) {
      const sx = Math.random() * 512;
      const sh = 90 + Math.random() * 220;
      const streak = wctx.createLinearGradient(0, 0, 0, sh);
      streak.addColorStop(0, 'rgba(22, 24, 18, 0.45)');
      streak.addColorStop(1, 'rgba(22, 24, 18, 0)');
      wctx.fillStyle = streak;
      wctx.fillRect(sx, 0, 8 + Math.random() * 14, sh);
    }

    // Hairline plaster cracks
    wctx.strokeStyle = 'rgba(24, 23, 18, 0.55)';
    wctx.lineWidth = 1.5;
    for (let c = 0; c < 10; c++) {
      let cx = Math.random() * 512;
      let cy = Math.random() * 512;
      wctx.beginPath();
      wctx.moveTo(cx, cy);
      for (let k = 0; k < 7; k++) {
        cx += (Math.random() - 0.5) * 38;
        cy += (Math.random() - 0.5) * 44;
        wctx.lineTo(cx, cy);
      }
      wctx.stroke();
    }

    const wallTex = new THREE.CanvasTexture(wallCanvas);
    wallTex.wrapS = THREE.RepeatWrapping;
    wallTex.wrapT = THREE.RepeatWrapping;
    wallTex.repeat.set(4, 1);

    return { floorTex, wallTex };
  }

  _createClosedRoomDoor(labelText) {
    const group = new THREE.Group();

    // Aged greenish-beige stone surround matching the faded colonial walls
    const stoneCanvas = document.createElement('canvas');
    stoneCanvas.width = 256;
    stoneCanvas.height = 256;
    const sctx = stoneCanvas.getContext('2d');
    sctx.fillStyle = '#585646';
    sctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4500; i++) {
      const v = 54 + Math.floor(Math.random() * 38);
      const moss = Math.random() > 0.75 ? 8 : 0;
      sctx.fillStyle = `rgb(${v},${v + moss},${Math.max(24, v - 14)})`;
      sctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }
    // Stone block mortar seams & dark damp cracks
    sctx.strokeStyle = 'rgba(10, 10, 9, 0.85)';
    sctx.lineWidth = 2;
    for (let y = 32; y < 256; y += 64) {
      sctx.beginPath();
      sctx.moveTo(0, y);
      sctx.lineTo(256, y);
      sctx.stroke();
    }
    for (let c = 0; c < 6; c++) {
      let cx = Math.random() * 256;
      let cy = Math.random() * 256;
      sctx.beginPath();
      sctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (Math.random() - 0.5) * 28;
        cy += (Math.random() - 0.5) * 36;
        sctx.lineTo(cx, cy);
      }
      sctx.stroke();
    }
    const stoneTex = new THREE.CanvasTexture(stoneCanvas);
    stoneTex.wrapS = THREE.RepeatWrapping;
    stoneTex.wrapT = THREE.RepeatWrapping;

    // Dark rotting colonial wood texture + grime + scratch marks
    const woodCanvas = document.createElement('canvas');
    woodCanvas.width = 256;
    woodCanvas.height = 512;
    const wctx = woodCanvas.getContext('2d');
    wctx.fillStyle = '#1e130c';
    wctx.fillRect(0, 0, 256, 512);
    for (let x = 0; x < 256; x += 3) {
      const shade = 16 + Math.floor(Math.random() * 26);
      wctx.fillStyle = `rgb(${shade + 10},${shade},${Math.max(6, shade - 8)})`;
      wctx.fillRect(x, 0, 2, 512);
    }
    // Damp rot & soot gradient from bottom and edges
    const rotGrad = wctx.createLinearGradient(0, 512, 0, 180);
    rotGrad.addColorStop(0, 'rgba(6, 5, 4, 0.82)');
    rotGrad.addColorStop(1, 'rgba(6, 5, 4, 0)');
    wctx.fillStyle = rotGrad;
    wctx.fillRect(0, 0, 256, 512);

    // Subtle claw / gouge scratch marks near handle height
    wctx.strokeStyle = 'rgba(62, 42, 28, 0.65)';
    wctx.lineWidth = 2;
    for (let s = 0; s < 4; s++) {
      wctx.beginPath();
      wctx.moveTo(48 + s * 9, 250 + s * 4);
      wctx.lineTo(95 + s * 8, 295 + s * 6);
      wctx.stroke();
    }
    const woodTex = new THREE.CanvasTexture(woodCanvas);

    // Delicate corner cobweb texture
    const webCanvas = document.createElement('canvas');
    webCanvas.width = 128;
    webCanvas.height = 128;
    const cctx = webCanvas.getContext('2d');
    cctx.strokeStyle = 'rgba(205, 210, 218, 0.45)';
    cctx.lineWidth = 1.2;
    for (let a = 0; a <= 6; a++) {
      const ang = (a / 6) * (Math.PI * 0.5);
      cctx.beginPath();
      cctx.moveTo(0, 0);
      cctx.lineTo(Math.cos(ang) * 124, Math.sin(ang) * 124);
      cctx.stroke();
    }
    for (let r = 24; r <= 104; r += 20) {
      cctx.beginPath();
      cctx.arc(0, 0, r, 0, Math.PI * 0.5);
      cctx.stroke();
    }
    const webTex = new THREE.CanvasTexture(webCanvas);

    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      bumpMap: stoneTex,
      bumpScale: 0.06,
      roughness: 0.96,
    });
    const corniceMat = new THREE.MeshStandardMaterial({ color: 0x24221e, roughness: 0.96 });
    const doorWoodMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      bumpMap: woodTex,
      bumpScale: 0.05,
      roughness: 0.88,
    });
    const trimWoodMat = new THREE.MeshStandardMaterial({ color: 0x140c08, roughness: 0.92 });
    const rustIronMat = new THREE.MeshStandardMaterial({ color: 0x2b1812, metalness: 0.55, roughness: 0.72 });
    const cobwebMat = new THREE.MeshBasicMaterial({
      map: webTex,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // Stone threshold step
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.14, 0.36), stoneMat);
    step.position.set(0, 0.07, 0.02);
    group.add(step);

    // Left & right carved stone pilasters + base plinths
    for (const sx of [-0.84, 0.84]) {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.3), stoneMat);
      plinth.position.set(sx, 0.32, 0.02);
      group.add(plinth);

      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.52, 0.24), stoneMat);
      pilaster.position.set(sx, 1.74, 0.02);
      group.add(pilaster);
    }

    // Heavy stone lintel & stepped overhanging cornice cap
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.38, 0.26), stoneMat);
    lintel.position.set(0, 3.12, 0.02);
    group.add(lintel);

    const cornice = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.18, 0.38), corniceMat);
    cornice.position.set(0, 3.38, 0.06);
    group.add(cornice);

    // Main dark rotting wooden door leaf
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.36, 2.8, 0.14), doorWoodMat);
    doorLeaf.position.set(0, 1.54, 0.01);
    group.add(doorLeaf);

    // Upper carved panel frame
    const upperFrame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.28, 0.18), trimWoodMat);
    upperFrame.position.set(0, 2.16, 0.02);
    group.add(upperFrame);

    const upperInner = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.08, 0.2), doorWoodMat);
    upperInner.position.set(0, 2.16, 0.02);
    group.add(upperInner);

    // Middle horizontal rail molding
    const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.16, 0.19), trimWoodMat);
    midRail.position.set(0, 1.32, 0.02);
    group.add(midRail);

    // Lower square diamond-bevel panel
    const lowerFrame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.72, 0.18), trimWoodMat);
    lowerFrame.position.set(0, 0.76, 0.02);
    group.add(lowerFrame);

    const lowerDiamond = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.08, 4), doorWoodMat);
    lowerDiamond.rotation.x = Math.PI / 2;
    lowerDiamond.rotation.y = Math.PI / 4;
    lowerDiamond.position.set(0, 0.76, 0.12);
    group.add(lowerDiamond);

    // Rusted iron hinges on the right edge
    for (const hy of [0.65, 1.65, 2.55]) {
      const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.16), rustIronMat);
      hinge.position.set(0.56, hy, 0.02);
      group.add(hinge);
    }

    // Angled rusted iron lever handle & heavy latch on the left side
    const handlePlate = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.04), rustIronMat);
    handlePlate.position.set(-0.5, 1.46, 0.1);
    group.add(handlePlate);

    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.05), rustIronMat);
    lever.rotation.z = -0.35;
    lever.position.set(-0.44, 1.44, 0.13);
    group.add(lever);

    // Corner cobwebs in upper corners of the doorway
    const webLeft = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), cobwebMat);
    webLeft.position.set(-0.37, 2.62, 0.11);
    group.add(webLeft);

    const webRight = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.55), cobwebMat);
    webRight.rotation.y = Math.PI;
    webRight.position.set(0.4, 2.65, 0.11);
    group.add(webRight);

    return group;
  }

  _createTerracottaUrn() {
    const urn = new THREE.Group();
    const clayMat = new THREE.MeshStandardMaterial({
      color: 0x9b5236,
      roughness: 0.86,
      metalness: 0.04,
    });
    const darkClayMat = new THREE.MeshStandardMaterial({
      color: 0x6f3823,
      roughness: 0.9,
      metalness: 0.04,
    });

    // Square plinth base
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.68), darkClayMat);
    plinth.position.y = 0.06;
    urn.add(plinth);

    // Lathe-turned classical amphora profile (pedestal, fluted bowl, belly, neck, rim, lid & finial)
    const pts = [
      new THREE.Vector2(0.0, 0.12),
      new THREE.Vector2(0.26, 0.14),
      new THREE.Vector2(0.16, 0.24),
      new THREE.Vector2(0.09, 0.42),
      new THREE.Vector2(0.15, 0.48),
      new THREE.Vector2(0.11, 0.54),
      new THREE.Vector2(0.28, 0.72),
      new THREE.Vector2(0.36, 0.94),
      new THREE.Vector2(0.35, 1.16),
      new THREE.Vector2(0.24, 1.32),
      new THREE.Vector2(0.18, 1.46),
      new THREE.Vector2(0.28, 1.56),
      new THREE.Vector2(0.29, 1.6),
      new THREE.Vector2(0.16, 1.68),
      new THREE.Vector2(0.05, 1.82),
      new THREE.Vector2(0.09, 1.88),
      new THREE.Vector2(0.05, 1.96),
      new THREE.Vector2(0.0, 2.02),
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), clayMat);
    urn.add(body);

    // Decorative fluted collar ring around the shoulder
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.03, 8, 20), darkClayMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.22;
    urn.add(collar);

    // Twin curved amphora handles
    for (const side of [-1, 1]) {
      const handleCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.2, 1.48, 0),
        new THREE.Vector3(side * 0.36, 1.5, 0),
        new THREE.Vector3(side * 0.4, 1.26, 0),
        new THREE.Vector3(side * 0.34, 1.04, 0),
      ]);
      const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 14, 0.026, 8, false), clayMat);
      urn.add(handle);
    }

    return urn;
  }

  _createGrandfatherClock() {
    const clock = new THREE.Group();
    const mahogMat = new THREE.MeshStandardMaterial({ color: 0x3b1812, roughness: 0.58 });
    const darkMahogMat = new THREE.MeshStandardMaterial({ color: 0x240d0a, roughness: 0.72 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a448, metalness: 0.78, roughness: 0.3 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x10141a,
      roughness: 0.15,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    });

    // Stepped plinth base
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.46, 0.48), mahogMat);
    plinth.position.y = 0.23;
    clock.add(plinth);

    const baseTrim = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.06, 0.52), darkMahogMat);
    baseTrim.position.y = 0.48;
    clock.add(baseTrim);

    // Waist cabinet (back & sides around pendulum recess)
    const waistBack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.38, 0.12), darkMahogMat);
    waistBack.position.set(0, 1.2, -0.14);
    clock.add(waistBack);

    for (const sx of [-0.3, 0.3]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.38, 0.38), mahogMat);
      side.position.set(sx, 1.2, 0.0);
      clock.add(side);
    }

    // Lower glass door
    const waistGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 1.28), glassMat);
    waistGlass.position.set(0, 1.2, 0.195);
    clock.add(waistGlass);

    // Twin brass weights inside waist
    for (const wx of [-0.15, 0.15]) {
      const weight = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.34, 10), brassMat);
      weight.position.set(wx, 1.48, 0.05);
      clock.add(weight);
    }

    // Swinging brass pendulum
    const pendPivot = new THREE.Group();
    pendPivot.position.set(0, 1.78, 0.08);
    const pendRod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.92, 6), brassMat);
    pendRod.position.y = -0.46;
    pendPivot.add(pendRod);
    const pendBob = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 18), brassMat);
    pendBob.rotation.x = Math.PI / 2;
    pendBob.position.y = -0.94;
    pendPivot.add(pendBob);
    this.clockPendulum = pendPivot;
    clock.add(pendPivot);

    // Mid waist molding
    const midTrim = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.07, 0.48), darkMahogMat);
    midTrim.position.y = 1.92;
    clock.add(midTrim);

    // Upper clock hood
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 0.44), mahogMat);
    hood.position.y = 2.31;
    clock.add(hood);

    // Ornate Gold & Cream Clock Dial (canvas texture)
    const dialCanvas = document.createElement('canvas');
    dialCanvas.width = 256;
    dialCanvas.height = 320;
    const dctx = dialCanvas.getContext('2d');
    dctx.fillStyle = '#c89b3c';
    dctx.fillRect(0, 0, 256, 320);
    // Moonphase arch at top
    dctx.fillStyle = '#182438';
    dctx.beginPath();
    dctx.arc(128, 86, 62, Math.PI, 0);
    dctx.fill();
    dctx.fillStyle = '#e5c158';
    dctx.beginPath();
    dctx.arc(128, 56, 20, 0, Math.PI * 2);
    dctx.fill();
    // Cream dial ring
    dctx.fillStyle = '#e8dfc8';
    dctx.beginPath();
    dctx.arc(128, 204, 86, 0, Math.PI * 2);
    dctx.fill();
    dctx.strokeStyle = '#6b4d1b';
    dctx.lineWidth = 4;
    dctx.stroke();
    // Clock hands (frozen near midnight)
    dctx.strokeStyle = '#141414';
    dctx.lineWidth = 5;
    dctx.beginPath();
    dctx.moveTo(128, 204);
    dctx.lineTo(128, 134);
    dctx.moveTo(128, 204);
    dctx.lineTo(96, 178);
    dctx.stroke();

    const dialTex = new THREE.CanvasTexture(dialCanvas);
    const dial = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.6),
      new THREE.MeshStandardMaterial({ map: dialTex, roughness: 0.45, metalness: 0.35 })
    );
    dial.position.set(0, 2.31, 0.225);
    clock.add(dial);

    // Swan-neck broken-arch pediment & central turned finial
    const crownCornice = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.08, 0.5), darkMahogMat);
    crownCornice.position.y = 2.71;
    clock.add(crownCornice);

    for (const side of [-1, 1]) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 8, 14, Math.PI * 0.9), mahogMat);
      arch.position.set(side * 0.21, 2.77, 0.04);
      arch.rotation.z = side === -1 ? 0.2 : -0.2;
      clock.add(arch);
    }

    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 10), darkMahogMat);
    finial.position.set(0, 2.9, 0.04);
    clock.add(finial);

    return clock;
  }

  _buildManorInterior(doorBox = null) {
    const frontX = doorBox ? doorBox.min.x - 0.15 : 5.0;
    const doorMinZ = doorBox ? doorBox.min.z : -1.1;
    const doorMaxZ = doorBox ? doorBox.max.z : 1.1;
    const doorCenterZ = (doorMinZ + doorMaxZ) * 0.5;
    const doorWidthZ = Math.max(1.2, doorMaxZ - doorMinZ);
    const { floorTex, wallTex } = this._createInteriorTextures();
    const hall = new THREE.Group();
    hall.visible = false; // Hidden until Ctrl+B opens the door
    this.interiorGroup = hall;

    const floorY = 0.92;
    const ceilingY = 7.8;
    const wallH = ceilingY - floorY;
    const backX = -19;
    const hallLen = frontX - backX;
    const hallCenterX = (frontX + backX) * 0.5;

    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.78 });
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.92, side: THREE.DoubleSide });
    const frontWallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.92, side: THREE.FrontSide });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x2a1b12, roughness: 0.85 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a448, metalness: 0.75, roughness: 0.35 });

    // Main ground-floor corridor (strictly behind frontX)
    const mainFloor = new THREE.Mesh(new THREE.PlaneGeometry(hallLen, 11), floorMat);
    mainFloor.rotation.x = -Math.PI / 2;
    mainFloor.position.set(hallCenterX, floorY, 0);
    hall.add(mainFloor);

    // Large vintage crimson-red carpet covering most of the ground-floor hall
    const carpCanvas = document.createElement('canvas');
    carpCanvas.width = 512;
    carpCanvas.height = 512;
    const cctx = carpCanvas.getContext('2d');
    cctx.fillStyle = '#5c1416';
    cctx.fillRect(0, 0, 512, 512);
    // Outer & inner ornate gold-charcoal borders
    cctx.strokeStyle = '#241410';
    cctx.lineWidth = 28;
    cctx.strokeRect(18, 18, 476, 476);
    cctx.strokeStyle = '#9c7a3c';
    cctx.lineWidth = 6;
    cctx.strokeRect(38, 38, 436, 436);
    cctx.strokeRect(52, 52, 408, 408);
    // Subtle central diamond medallion & repeating motifs
    cctx.fillStyle = '#3f0e10';
    cctx.beginPath();
    cctx.moveTo(256, 130);
    cctx.lineTo(360, 256);
    cctx.lineTo(256, 382);
    cctx.lineTo(152, 256);
    cctx.closePath();
    cctx.fill();
    cctx.strokeStyle = 'rgba(156, 122, 60, 0.5)';
    cctx.lineWidth = 3;
    cctx.stroke();
    // Dust & age wear
    for (let i = 0; i < 6500; i++) {
      cctx.fillStyle = Math.random() > 0.5 ? 'rgba(20, 8, 8, 0.25)' : 'rgba(130, 50, 45, 0.14)';
      cctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
    }
    const carpTex = new THREE.CanvasTexture(carpCanvas);
    carpTex.anisotropy = 4;

    const hallCarpet = new THREE.Mesh(
      new THREE.PlaneGeometry(hallLen - 3.2, 6.8),
      new THREE.MeshStandardMaterial({ map: carpTex, roughness: 0.94 })
    );
    hallCarpet.rotation.x = -Math.PI / 2;
    hallCarpet.position.set(hallCenterX + 0.6, floorY + 0.014, 0);
    hall.add(hallCarpet);

    const mainCeiling = new THREE.Mesh(new THREE.PlaneGeometry(hallLen, 11), woodMat);
    mainCeiling.rotation.x = Math.PI / 2;
    mainCeiling.position.set(hallCenterX, ceilingY, 0);
    hall.add(mainCeiling);

    // Dark ceiling wooden beams
    for (let bx = backX + 2; bx <= frontX - 1; bx += 3.8) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.38, 11), woodMat);
      beam.position.set(bx, ceilingY - 0.19, 0);
      hall.add(beam);
    }

    // Back wall (x = -19)
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(11, wallH), wallMat);
    backWall.rotation.y = Math.PI / 2;
    backWall.position.set(backX, floorY + wallH / 2, 0);
    hall.add(backWall);

    // Front interior wall strictly behind exterior doorway, aligned exactly to doorBox
    const leftSpan = Math.max(0.5, 5.5 - doorMaxZ);
    const frontLeft = new THREE.Mesh(new THREE.PlaneGeometry(leftSpan, wallH), frontWallMat);
    frontLeft.rotation.y = -Math.PI / 2;
    frontLeft.position.set(frontX, floorY + wallH / 2, doorMaxZ + leftSpan * 0.5);
    hall.add(frontLeft);

    const rightSpan = Math.max(0.5, doorMinZ - -5.5);
    const frontRight = new THREE.Mesh(new THREE.PlaneGeometry(rightSpan, wallH), frontWallMat);
    frontRight.rotation.y = -Math.PI / 2;
    frontRight.position.set(frontX, floorY + wallH / 2, -5.5 + rightSpan * 0.5);
    hall.add(frontRight);

    // Header wall above the exact doorway opening
    const doorTopY = doorBox ? doorBox.max.y - 0.08 : floorY + 3.15;
    const doorHeight = doorTopY - floorY;
    const headerH = ceilingY - doorTopY;
    const frontHeader = new THREE.Mesh(new THREE.PlaneGeometry(doorWidthZ, headerH), frontWallMat);
    frontHeader.rotation.y = -Math.PI / 2;
    frontHeader.position.set(frontX, doorTopY + headerH / 2, doorCenterZ);
    hall.add(frontHeader);

    // Interior stone/wood doorway frame aligned to doorMinZ / doorMaxZ so the swung-open door attaches to the left jamb
    const entryFrameMat = new THREE.MeshStandardMaterial({ color: 0x4f4d40, roughness: 0.92 });
    const entryCorniceMat = new THREE.MeshStandardMaterial({ color: 0x241e18, roughness: 0.9 });
    for (const ez of [doorMinZ - 0.06, doorMaxZ + 0.06]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.18, doorHeight + 0.06, 0.2), entryFrameMat);
      jamb.position.set(frontX - 0.05, floorY + doorHeight * 0.5, ez);
      hall.add(jamb);
    }
    const entryLintel = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, doorWidthZ + 0.32), entryFrameMat);
    entryLintel.position.set(frontX - 0.05, doorTopY + 0.12, doorCenterZ);
    hall.add(entryLintel);
    const entryCornice = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, doorWidthZ + 0.54), entryCorniceMat);
    entryCornice.position.set(frontX - 0.08, doorTopY + 0.3, doorCenterZ);
    hall.add(entryCornice);

    // Right wall (z = -5.5)
    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(hallLen, wallH), wallMat);
    rightWall.position.set(hallCenterX, floorY + wallH / 2, -5.5);
    hall.add(rightWall);

    // Left wall (z = +5.5) — ends at x = 0.2 so the entire Colonial Kitchen archway (x: 0.2 to frontX) is wide open!
    const kitchenStartX = 0.2;
    const leftWallLen = kitchenStartX - backX;
    const leftCorridorWall = new THREE.Mesh(new THREE.PlaneGeometry(leftWallLen, wallH), wallMat);
    leftCorridorWall.rotation.y = Math.PI;
    leftCorridorWall.position.set(backX + leftWallLen * 0.5, floorY + wallH / 2, 5.5);
    hall.add(leftCorridorWall);

    // 4 Closed Room Doors along the ground-floor corridor
    const door1 = this._createClosedRoomDoor('Room 1');
    door1.position.set(-5.5, floorY, 5.45);
    door1.rotation.y = Math.PI;
    hall.add(door1);

    const door2 = this._createClosedRoomDoor('Room 2');
    door2.position.set(-9.5, floorY, 5.45);
    door2.rotation.y = Math.PI;
    hall.add(door2);

    // Vintage puppet girl portrait hanging high on the left wall between Room 1 & Room 2 doors
    const puppetTex = new THREE.TextureLoader().load('/assets/puppet_portrait.jpg');
    const puppetGroup = new THREE.Group();
    const ppFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.55, 1.9, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.78 })
    );
    puppetGroup.add(ppFrame);
    const ppCanvas = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, 1.7),
      new THREE.MeshStandardMaterial({ map: puppetTex, roughness: 0.85 })
    );
    ppCanvas.position.z = 0.045;
    puppetGroup.add(ppCanvas);
    puppetGroup.position.set(-7.5, floorY + 4.55, 5.42);
    puppetGroup.rotation.y = Math.PI;
    puppetGroup.rotation.z = -0.022;
    hall.add(puppetGroup);

    const door3 = this._createClosedRoomDoor('Room 3');
    door3.position.set(-13.5, floorY, -5.45);
    hall.add(door3);

    // Vintage sepia family portrait hanging on the right wall beside Room 3 door, slightly high & crooked
    const portraitTex = new THREE.TextureLoader().load('/assets/family_portrait.jpg');
    const portraitGroup = new THREE.Group();
    const pFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 1.75, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.78 })
    );
    portraitGroup.add(pFrame);
    const pCanvas = new THREE.Mesh(
      new THREE.PlaneGeometry(2.15, 1.56),
      new THREE.MeshStandardMaterial({ map: portraitTex, roughness: 0.85 })
    );
    pCanvas.position.z = 0.045;
    portraitGroup.add(pCanvas);
    portraitGroup.position.set(-10.5, floorY + 3.05, -5.42);
    portraitGroup.rotation.z = 0.028;
    hall.add(portraitGroup);

    const door4 = this._createClosedRoomDoor('Room 4');
    door4.position.set(-18.95, floorY, -2.5);
    door4.rotation.y = Math.PI / 2;
    hall.add(door4);

    // Sweeping Curved Colonial Staircase at the far left end of the hall (x: -18.5 to -12.5, z: +1.5 to +5.2)
    // White/cream risers, dark walnut treads, wrought-iron balusters & curved wood handrails
    const stairGroup = new THREE.Group();
    const riserMat = new THREE.MeshStandardMaterial({ color: 0xd8d2c5, roughness: 0.72 });
    const treadMat = new THREE.MeshStandardMaterial({ color: 0x2a1810, roughness: 0.55 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x16181e, metalness: 0.65, roughness: 0.4 });

    const numSteps = 18;
    const innerRailPts = [];
    const outerRailPts = [];
    const pivotX = -15.6;
    const pivotZ = 1.4;

    for (let i = 0; i < numSteps; i++) {
      const t = i / (numSteps - 1);
      const angle = t * (Math.PI * 0.85);
      const radius = 3.1;
      const sx = pivotX + Math.cos(angle) * radius;
      const sz = pivotZ + Math.sin(angle) * radius;
      const sy = floorY + i * 0.22;
      const width = i === 0 ? 2.25 : 1.85;

      // White riser
      const riser = new THREE.Mesh(new THREE.BoxGeometry(width, 0.2, 0.42), riserMat);
      riser.position.set(sx, sy + 0.1, sz);
      riser.rotation.y = -angle;
      stairGroup.add(riser);

      // Dark polished wood tread overhang
      const tread = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.045, 0.48), treadMat);
      tread.position.set(sx, sy + 0.21, sz);
      tread.rotation.y = -angle;
      stairGroup.add(tread);

      // Inner & outer rail anchor points
      const dirX = Math.cos(angle);
      const dirZ = Math.sin(angle);
      const halfW = width * 0.46;

      const inX = sx - dirX * halfW;
      const inZ = sz - dirZ * halfW;
      const outX = sx + dirX * halfW;
      const outZ = sz + dirZ * halfW;

      innerRailPts.push(new THREE.Vector3(inX, sy + 1.05, inZ));
      outerRailPts.push(new THREE.Vector3(outX, sy + 1.05, outZ));

      // Wrought-iron balusters on both sides
      for (const [bx, bz] of [[inX, inZ], [outX, outZ]]) {
        const baluster = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.85, 6), ironMat);
        baluster.position.set(bx, sy + 0.63, bz);
        stairGroup.add(baluster);
      }
    }

    // Continuous curved dark wood handrails
    const innerCurve = new THREE.CatmullRomCurve3(innerRailPts);
    const outerCurve = new THREE.CatmullRomCurve3(outerRailPts);
    stairGroup.add(new THREE.Mesh(new THREE.TubeGeometry(innerCurve, 32, 0.042, 8, false), treadMat));
    stairGroup.add(new THREE.Mesh(new THREE.TubeGeometry(outerCurve, 32, 0.042, 8, false), treadMat));

    // Upper mezzanine 2nd-floor balcony landing at the top of the far-left stairs (y = floorY + 3.74 = 4.66)
    const topY = floorY + 3.74;
    const landing = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.24, 6.8), riserMat);
    landing.position.set(-16.7, topY - 0.12, 1.4);
    stairGroup.add(landing);

    // 2nd-floor balcony railing along the open +X and -Z edges
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 4.2), treadMat);
    railTop.position.set(-14.45, topY + 0.95, 0.1);
    stairGroup.add(railTop);
    for (let rz = -1.8; rz <= 2.0; rz += 0.45) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.95, 6), ironMat);
      post.position.set(-14.45, topY + 0.47, rz);
      stairGroup.add(post);
    }
    const endRail = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.08, 0.08), treadMat);
    endRail.position.set(-16.7, topY + 0.95, -1.95);
    stairGroup.add(endRail);

    hall.add(stairGroup);

    // Two Ornate Terracotta Amphora Urns in the two corners beside the staircase
    for (const uz of [4.7, -4.7]) {
      const urn = this._createTerracottaUrn();
      urn.position.set(-18.2, floorY, uz);
      hall.add(urn);
    }

    // Hanging Vintage Distressed Cream 6-Arm Candelabra Chandelier
    const chand = new THREE.Group();
    chand.position.set(-3.5, ceilingY - 1.2, 0);

    const creamChandelierMat = new THREE.MeshStandardMaterial({
      color: 0xd8cfc0,
      roughness: 0.72,
      metalness: 0.08,
    });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0x8a795d,
      emissive: 0xffa840,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    });
    this.chandBulbMat = bulbMat;

    // Ceiling medallion & suspension chain
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.08, 16), creamChandelierMat);
    canopy.position.y = -0.04;
    chand.add(canopy);

    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 6), creamChandelierMat);
    chain.position.y = -0.5;
    chand.add(chain);

    const topLoop = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 8, 16), creamChandelierMat);
    topLoop.position.y = -0.98;
    chand.add(topLoop);

    // Turned central spindle column & bottom finial
    const spindlePoints = [
      new THREE.Vector2(0.0, -1.04),
      new THREE.Vector2(0.16, -1.08),
      new THREE.Vector2(0.12, -1.16),
      new THREE.Vector2(0.09, -1.48),
      new THREE.Vector2(0.14, -1.78),
      new THREE.Vector2(0.18, -1.92),
      new THREE.Vector2(0.1, -2.05),
      new THREE.Vector2(0.07, -2.14),
      new THREE.Vector2(0.0, -2.22),
    ];
    const spindle = new THREE.Mesh(new THREE.LatheGeometry(spindlePoints, 16), creamChandelierMat);
    chand.add(spindle);

    // 6 curved scrolled arms + candle holders + glowing bulbs
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const armGroup = new THREE.Group();
      armGroup.rotation.y = angle;

      // Lower curved S-arm
      const lowerCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.12, -1.78, 0),
        new THREE.Vector3(0.32, -2.08, 0),
        new THREE.Vector3(0.62, -2.04, 0),
        new THREE.Vector3(0.76, -1.76, 0),
      ]);
      const armMesh = new THREE.Mesh(new THREE.TubeGeometry(lowerCurve, 14, 0.022, 8, false), creamChandelierMat);
      armGroup.add(armMesh);

      // Upper decorative scroll loop
      const upperCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.11, -1.18, 0),
        new THREE.Vector3(0.34, -1.12, 0),
        new THREE.Vector3(0.42, -1.42, 0),
        new THREE.Vector3(0.24, -1.62, 0),
        new THREE.Vector3(0.13, -1.72, 0),
      ]);
      const scrollMesh = new THREE.Mesh(new THREE.TubeGeometry(upperCurve, 14, 0.016, 6, false), creamChandelierMat);
      armGroup.add(scrollMesh);

      // Candle cup, sleeve, and glowing flame bulb
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.045, 0.09, 12), creamChandelierMat);
      cup.position.set(0.76, -1.72, 0);
      armGroup.add(cup);

      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.24, 10), creamChandelierMat);
      candle.position.set(0.76, -1.56, 0);
      armGroup.add(candle);

      const bulb = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.11, 10), bulbMat);
      bulb.position.set(0.76, -1.39, 0);
      armGroup.add(bulb);

      chand.add(armGroup);
    }

    const chandLight = new THREE.PointLight(0xff9c3b, 0.55, 13, 2.0);
    chandLight.position.y = -1.65;
    this.chandLight = chandLight;
    chand.add(chandLight);
    hall.add(chand);

    // Entry on the right: Antique Mahogany Grandfather Clock with movable brass pendulum
    const clock = this._createGrandfatherClock();
    clock.position.set(frontX - 0.9, floorY, -4.75);
    clock.rotation.y = -Math.PI / 5;
    this.clockObject = clock;
    hall.add(clock);

    // Immediate-Left: Colonial Kitchen (z: +5.5 to +13.3, x: +0.2 to +7.2)
    // Inspired by dark sage-green shaker cabinetry, white marble counters, island, apron sink & brass pendants
    const darkHardwoodMat = new THREE.MeshStandardMaterial({ color: 0x241710, roughness: 0.72 });
    const sageCabinetMat = new THREE.MeshStandardMaterial({ color: 0x38473c, roughness: 0.78 });
    const creamCabinetMat = new THREE.MeshStandardMaterial({ color: 0xa6a399, roughness: 0.8 });
    const marbleMat = new THREE.MeshStandardMaterial({ color: 0xc9c5bc, roughness: 0.42, metalness: 0.05 });
    const sinkPorcelainMat = new THREE.MeshStandardMaterial({ color: 0xd8d5ce, roughness: 0.35 });
    const stoveMat = new THREE.MeshStandardMaterial({ color: 0x181a1e, roughness: 0.55, metalness: 0.45 });
    const rugMat = new THREE.MeshStandardMaterial({ color: 0x4b1d1b, roughness: 0.94 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x1a2838,
      roughness: 0.2,
      metalness: 0.1,
      transparent: true,
      opacity: 0.55,
    });

    const kitchenFloor = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 7.8), darkHardwoodMat);
    kitchenFloor.rotation.x = -Math.PI / 2;
    kitchenFloor.position.set(3.7, floorY, 9.4);
    hall.add(kitchenFloor);

    // Two vintage runner rugs on the hardwood floor
    for (const rz of [8.2, 11.1]) {
      const kRug = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.15), rugMat);
      kRug.rotation.x = -Math.PI / 2;
      kRug.position.set(3.7, floorY + 0.01, rz);
      hall.add(kRug);
    }

    const kitchenCeil = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 7.8), creamCabinetMat);
    kitchenCeil.rotation.x = Math.PI / 2;
    kitchenCeil.position.set(3.7, ceilingY, 9.4);
    hall.add(kitchenCeil);

    const kBack = new THREE.Mesh(new THREE.PlaneGeometry(7.0, wallH), sageCabinetMat);
    kBack.rotation.y = Math.PI;
    kBack.position.set(3.7, floorY + wallH / 2, 13.3);
    hall.add(kBack);

    const kLeft = new THREE.Mesh(new THREE.PlaneGeometry(7.8, wallH), sageCabinetMat);
    kLeft.rotation.y = Math.PI / 2;
    kLeft.position.set(0.2, floorY + wallH / 2, 9.4);
    hall.add(kLeft);

    const kRight = new THREE.Mesh(new THREE.PlaneGeometry(7.8, wallH), sageCabinetMat);
    kRight.rotation.y = -Math.PI / 2;
    kRight.position.set(frontX, floorY + wallH / 2, 9.4);
    hall.add(kRight);

    // Back wall base cabinets & marble counter (z = 12.8)
    const backCounterBase = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.92, 0.95), sageCabinetMat);
    backCounterBase.position.set(3.7, floorY + 0.46, 12.82);
    hall.add(backCounterBase);

    const backMarbleTop = new THREE.Mesh(new THREE.BoxGeometry(6.85, 0.07, 1.02), marbleMat);
    backMarbleTop.position.set(3.7, floorY + 0.95, 12.8);
    hall.add(backMarbleTop);

    // Farmhouse white apron sink & brass faucet
    const apronSink = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.36, 0.72), sinkPorcelainMat);
    apronSink.position.set(3.7, floorY + 0.84, 12.66);
    hall.add(apronSink);

    const faucetStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 8), brassMat);
    faucetStem.position.set(3.7, floorY + 1.12, 13.02);
    hall.add(faucetStem);

    // 3-pane Colonial Window above the sink
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.65, 0.14), creamCabinetMat);
    winFrame.position.set(3.7, floorY + 2.35, 13.24);
    hall.add(winFrame);

    for (const wx of [2.85, 3.7, 4.55]) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.4), glassMat);
      pane.rotation.y = Math.PI;
      pane.position.set(wx, floorY + 2.35, 13.16);
      hall.add(pane);
    }

    // Tall corner hutch cabinets flanking the window (cream on left, sage on right)
    const leftHutch = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.5, 0.75), creamCabinetMat);
    leftHutch.position.set(0.9, floorY + 2.22, 12.9);
    hall.add(leftHutch);

    const rightHutch = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.5, 0.75), sageCabinetMat);
    rightHutch.position.set(6.5, floorY + 2.22, 12.9);
    hall.add(rightHutch);

    // Left wall base cabinets, marble counter, black range/oven & upper wall cabinets
    const leftBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.92, 6.2), sageCabinetMat);
    leftBase.position.set(0.68, floorY + 0.46, 9.6);
    hall.add(leftBase);

    const leftTop = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.07, 6.25), marbleMat);
    leftTop.position.set(0.7, floorY + 0.95, 9.6);
    hall.add(leftTop);

    const rangeOven = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.96, 1.25), stoveMat);
    rangeOven.position.set(0.72, floorY + 0.48, 9.2);
    hall.add(rangeOven);

    const upperLeftCab = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.5, 4.4), sageCabinetMat);
    upperLeftCab.position.set(0.52, floorY + 2.45, 9.6);
    hall.add(upperLeftCab);

    // Central Colonial Kitchen Island (sage base + white marble slab + wooden cutting board)
    const islandBase = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.92, 2.8), sageCabinetMat);
    islandBase.position.set(4.1, floorY + 0.46, 9.5);
    hall.add(islandBase);

    const islandTop = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.08, 2.98), marbleMat);
    islandTop.position.set(4.1, floorY + 0.96, 9.5);
    hall.add(islandTop);

    const cuttingBoard = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.95), woodMat);
    cuttingBoard.position.set(4.0, floorY + 1.02, 9.5);
    hall.add(cuttingBoard);

    const copperMat = new THREE.MeshStandardMaterial({ color: 0xb86b35, metalness: 0.72, roughness: 0.35 });
    const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), copperMat);
    kettle.scale.set(1, 0.8, 1);
    kettle.position.set(0.7, floorY + 1.12, 7.6);
    hall.add(kettle);

    // Two Hanging Brass & Glass Pendant Lanterns over the island (barely glowing & flickering)
    const kBulbMat = new THREE.MeshStandardMaterial({
      color: 0x8a795d,
      emissive: 0xffa038,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    this.kitchenBulbMat = kBulbMat;

    for (const pz of [8.7, 10.3]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.8, 6), brassMat);
      rod.position.set(4.1, ceilingY - 0.9, pz);
      hall.add(rod);

      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.42, 14), glassMat);
      shade.position.set(4.1, ceilingY - 1.9, pz);
      hall.add(shade);

      const kBulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), kBulbMat);
      kBulb.position.set(4.1, ceilingY - 1.88, pz);
      hall.add(kBulb);

      const pendantLight = new THREE.PointLight(0xff9c3b, 0.45, 10, 2.0);
      pendantLight.position.set(4.1, ceilingY - 1.9, pz);
      this.kitchenLights.push(pendantLight);
      hall.add(pendantLight);
    }

    this.buildingGroup.add(hall);
  }

  setInteriorMode(isInside) {
    if (this.mansionExterior) this.mansionExterior.visible = !isInside;
    if (this.interiorGroup) this.interiorGroup.visible = this.doorOpened || isInside;
  }

  getInteriorFloorY(worldX, worldZ, currentFloorY = 0.92) {
    const lx = worldX - this.buildingGroup.position.x;
    const lz = worldZ - this.buildingGroup.position.z;
    const groundY = 0.92;
    const topY = 0.92 + 3.74;

    // 2nd-floor balcony landing (only if Sneha is already high enough on the stairs/balcony)
    if (currentFloorY >= 3.1 && lx >= -19.0 && lx <= -14.4 && lz >= -1.9 && lz <= 4.8) {
      return topY;
    }

    // Curved staircase arc around (pivotX = -15.6, pivotZ = 1.4)
    const dx = lx - -15.6;
    const dz = lz - 1.4;
    const dist = Math.hypot(dx, dz);
    const ang = Math.atan2(dz, dx);

    if (dist >= 1.85 && dist <= 4.4 && ang >= -0.22 && ang <= Math.PI * 0.94) {
      const t = Math.max(0, Math.min(1, ang / (Math.PI * 0.85)));
      const stairY = groundY + t * 3.74;
      if (Math.abs(stairY - currentFloorY) <= 1.35) {
        return stairY;
      }
    }

    // Ground floor (also prevents dropping through when walking off the stair edge at low height)
    if (currentFloorY > groundY + 1.25) {
      return currentFloorY;
    }
    return groundY;
  }

  pushClockPendulum() {
    const dir = this.pendulumVel >= 0 ? 1 : -1;
    this.pendulumVel += dir * 1.45;
  }

  getClockWorldPosition() {
    if (!this.clockObject) return null;
    const pos = new THREE.Vector3();
    this.clockObject.getWorldPosition(pos);
    return pos;
  }

  updateInteriorLights(elapsedSec, dt = 0.016) {
    if (!this.chandLight || !this.interiorGroup?.visible) return;
    // Barely-glowing eerie chandelier flicker with near-blackout sputters
    const wave =
      Math.sin(elapsedSec * 8.5) * 0.28 +
      Math.sin(elapsedSec * 23.1) * 0.22 +
      Math.sin(elapsedSec * 41.7) * 0.14;
    const dipTrigger = Math.sin(elapsedSec * 2.7) * Math.sin(elapsedSec * 5.9);
    const dip = dipTrigger > 0.65 ? 0.08 : dipTrigger > 0.4 ? 0.35 : 1.0;
    const factor = Math.max(0.05, (0.85 + wave) * dip);

    this.chandLight.intensity = 0.55 * factor;
    if (this.chandBulbMat) {
      this.chandBulbMat.emissiveIntensity = 0.35 * factor;
    }

    // Independent spooky flicker for the two kitchen pendant lanterns
    const kWave =
      Math.sin(elapsedSec * 9.8 + 1.4) * 0.3 +
      Math.sin(elapsedSec * 25.4 + 0.7) * 0.24;
    const kDipTrigger = Math.sin(elapsedSec * 3.4 + 2.1) * Math.sin(elapsedSec * 6.7);
    const kDip = kDipTrigger > 0.6 ? 0.06 : kDipTrigger > 0.35 ? 0.32 : 1.0;
    const kFactor = Math.max(0.04, (0.82 + kWave) * kDip);

    for (const kl of this.kitchenLights) {
      kl.intensity = 0.45 * kFactor;
    }
    if (this.kitchenBulbMat) {
      this.kitchenBulbMat.emissiveIntensity = 0.35 * kFactor;
    }

    if (this.clockPendulum) {
      // Movable physics-driven pendulum (gently ticks, swings wider when pushed with E)
      const accel = -6.8 * Math.sin(this.pendulumAngle) - 0.14 * this.pendulumVel;
      this.pendulumVel += accel * dt;
      this.pendulumAngle += this.pendulumVel * dt;
      // Clamp inside cabinet walls
      if (this.pendulumAngle > 0.25) {
        this.pendulumAngle = 0.25;
        this.pendulumVel *= -0.65;
      } else if (this.pendulumAngle < -0.25) {
        this.pendulumAngle = -0.25;
        this.pendulumVel *= -0.65;
      }
      this.clockPendulum.rotation.z = this.pendulumAngle;
    }
  }

  openFrontDoor() {
    if (this.doorOpened || this.doorOpening) return false;
    this.doorOpened = true;
    this.doorOpening = true;
    this.doorAnimElapsed = 0;
    this.doorAnimProgress = 0;
    if (this.interiorGroup) this.interiorGroup.visible = true;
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
