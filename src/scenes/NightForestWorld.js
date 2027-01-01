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
  constructor(scene, onProgress, options = {}) {
    this.scene = scene;
    this.onProgress = onProgress || (() => {});
    this.isMobile = Boolean(options.isMobile);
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
    this.chandGroup = null;
    this.chandChain = null;
    this.chandBrokenGroup = null;
    this.chandFalling = false;
    this.chandBroken = false;
    this.chandVelY = 0;
    this.upperSconceLights = [];
    this.sconceBulbMat = null;
    this.kitchenLights = [];
    this.pujaLights = [];
    this.pujaBellPivot = null;
    this.pujaBellAngle = 0;
    this.pujaBellVel = 0;
    this.pujaDrawers = [];
    this.shelfInstances = [];
    this.collectibleArtifacts = [];
    this.manuscriptPickups = [];
    this.hideSpots = [];
    this.studyDollPortraitMat = null;
    this.girlDollNormalTex = null;
    this.girlDollHorrorTex = null;
    this.studyDollPortraitPos = null;
    this.studyDollAnchor = null;
    this.studyDollState = 'cupboard';
    this.smallDollCollected = false;
    this.lastDollHideSpotIdx = -1;
    this.studyFloorY = 0.92;
    this.weepingFigureGroup = null;
    this.weepingFigureLocalPos = null;
    this.weepingRig = null;
    this.weepingIsStanding = false;
    this.studyCupboardOpen = false;
    this.studyCupboardProgress = 0;
    this.studyLeftDoorPivot = null;
    this.studyRightDoorPivot = null;
    this.studyCupboardLight = null;
    this.upperInnerLight = null;
    this.upperInnerBulbMat = null;
    this.upperInnerLightOn = true;
    this.upperInnerLightTimer = 0;
    this.upperSwitchLever = null;
    this.clockObject = null;
    this.clockPendulum = null;
    this.pendulumAngle = 0.08;
    this.pendulumVel = 0.0;
    this.doorNodes = [];
    this.doorPivot = null;
    this.interactiveDoors = [];
    this.doorOpened = false;
    this.frontDoorLocked = false;
    this.doorOpening = false;
    this.doorAnimElapsed = 0;
    this.doorAnimDuration = 2.0;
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

    this.onProgress(20, 'Loading blue Scooter (scooterblue.glb)...');
    const scooterGltf = await this.loader.loadAsync('/objects/scooterblue.glb');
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
          const baseOffset = isMansionClearance && side === -1 ? 70 : 6.2;
          const distFromRoad = baseOffset + layer * 6.5 + Math.random() * 4.2;
          const x = cx + side * distFromRoad;
          const tz = z + (Math.random() - 0.5) * 4.2;

          // Never place a tree inside the mansion or Puja Room footprint
          if (
            Math.abs(tz - MANSION_Z) < 20 &&
            x > getRoadCenterX(GATE_Z) + MANSION_OFFSET_X - 30 &&
            x < getRoadCenterX(GATE_Z) + MANSION_OFFSET_X + 14
          ) {
            continue;
          }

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

    // Hinged door leaf pivot (right edge x = 0.68) so Ctrl+B swings the door inward
    const leafPivot = new THREE.Group();
    leafPivot.position.set(0.68, 0, 0);
    group.add(leafPivot);

    // Main dark rotting wooden door leaf
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.36, 2.8, 0.14), doorWoodMat);
    doorLeaf.position.set(-0.68, 1.54, 0.01);
    leafPivot.add(doorLeaf);

    // Upper carved panel frame
    const upperFrame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.28, 0.18), trimWoodMat);
    upperFrame.position.set(-0.68, 2.16, 0.02);
    leafPivot.add(upperFrame);

    const upperInner = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.08, 0.2), doorWoodMat);
    upperInner.position.set(-0.68, 2.16, 0.02);
    leafPivot.add(upperInner);

    // Middle horizontal rail molding
    const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.16, 0.19), trimWoodMat);
    midRail.position.set(-0.68, 1.32, 0.02);
    leafPivot.add(midRail);

    // Lower square diamond-bevel panel
    const lowerFrame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.72, 0.18), trimWoodMat);
    lowerFrame.position.set(-0.68, 0.76, 0.02);
    leafPivot.add(lowerFrame);

    const lowerDiamond = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.08, 4), doorWoodMat);
    lowerDiamond.rotation.x = Math.PI / 2;
    lowerDiamond.rotation.y = Math.PI / 4;
    lowerDiamond.position.set(-0.68, 0.76, 0.12);
    leafPivot.add(lowerDiamond);

    // Rusted iron hinges on the right edge
    for (const hy of [0.65, 1.65, 2.55]) {
      const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.16), rustIronMat);
      hinge.position.set(0.56 - 0.68, hy, 0.02);
      leafPivot.add(hinge);
    }

    // Angled rusted iron lever handle & heavy latch on the left side
    const handlePlate = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.04), rustIronMat);
    handlePlate.position.set(-0.5 - 0.68, 1.46, 0.1);
    leafPivot.add(handlePlate);

    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.05), rustIronMat);
    lever.rotation.z = -0.35;
    lever.position.set(-0.44 - 0.68, 1.44, 0.13);
    leafPivot.add(lever);

    // Corner cobwebs in upper corners of the doorway
    const webLeft = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), cobwebMat);
    webLeft.position.set(-0.37, 2.62, 0.11);
    group.add(webLeft);

    const webRight = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.55), cobwebMat);
    webRight.rotation.y = Math.PI;
    webRight.position.set(0.4, 2.65, 0.11);
    group.add(webRight);

    return { group, leafPivot };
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

    // Upper clock hood with flanking turned columns
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 0.44), mahogMat);
    hood.position.y = 2.31;
    clock.add(hood);

    for (const cx of [-0.36, 0.36]) {
      const hoodCol = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.72, 10), darkMahogMat);
      hoodCol.position.set(cx, 2.31, 0.22);
      clock.add(hoodCol);

      const waistCol = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 1.38, 10), darkMahogMat);
      waistCol.position.set(cx * 0.96, 1.2, 0.2);
      clock.add(waistCol);
    }

    // Brass decorative plaque on base
    const basePlaque = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.03), brassMat);
    basePlaque.position.set(0, 0.24, 0.25);
    clock.add(basePlaque);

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
    const ceilingY = 9.2;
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

    // Segmented Back wall (x = -19) with doorway opening for Room 4 (z = -2.5)
    this._buildSegmentedWallZ(hall, backX, -5.5, 5.5, floorY, wallH, [-2.5], wallMat, Math.PI / 2);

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

    // Segmented Right wall (z = -5.5) with doorway opening for Room 3 (x = -13.5)
    this._buildSegmentedWallX(hall, -5.5, backX, frontX, floorY, wallH, [-13.5], wallMat, 0);

    // Segmented Left wall (z = +5.5, ends at x = 0.2 for Kitchen):
    // Lower level (floorY -> topY) has doorways for Room 1 (-5.5) & Room 2 (-9.5)
    // Upper level (topY -> ceilingY) has doorway at -4.2 (the unlocked upper room)
    const kitchenStartX = 0.2;
    const upperStartY = floorY + 3.74;
    this._buildSegmentedWallX(hall, 5.5, backX, kitchenStartX, floorY, 3.74, [-9.5, -5.5], wallMat, Math.PI);
    this._buildSegmentedWallX(hall, 5.5, backX, kitchenStartX, upperStartY, ceilingY - upperStartY, [-10.4, -4.2], wallMat, Math.PI);

    // 4 Interactive Room Doors along the ground-floor corridor (all openable by Ctrl+B)
    const door1Obj = this._createClosedRoomDoor('Room 1');
    door1Obj.group.position.set(-5.5, floorY, 5.45);
    door1Obj.group.rotation.y = Math.PI;
    hall.add(door1Obj.group);
    this._registerRoomDoor('room1', door1Obj.leafPivot, -5.5, 5.45, 1.6);

    const door2Obj = this._createClosedRoomDoor('Room 2');
    door2Obj.group.position.set(-9.5, floorY, 5.45);
    door2Obj.group.rotation.y = Math.PI;
    hall.add(door2Obj.group);
    this._registerRoomDoor('room2', door2Obj.leafPivot, -9.5, 5.45, 1.6);

    // Vintage puppet girl portrait moved to Study Room above the desk (x = -9.84, z = -9.5)
    const puppetTex = new THREE.TextureLoader().load('/assets/puppet_portrait.jpg');
    const puppetGroup = new THREE.Group();
    const ppFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 1.58, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.78 })
    );
    puppetGroup.add(ppFrame);
    const ppCanvas = new THREE.Mesh(
      new THREE.PlaneGeometry(1.96, 1.4),
      new THREE.MeshStandardMaterial({ map: puppetTex, roughness: 0.85 })
    );
    ppCanvas.position.z = 0.045;
    puppetGroup.add(ppCanvas);
    puppetGroup.position.set(-9.84, floorY + 2.05, -9.5);
    puppetGroup.rotation.y = -Math.PI / 2;
    hall.add(puppetGroup);

    const door3Obj = this._createClosedRoomDoor('Room 3');
    door3Obj.group.position.set(-13.5, floorY, -5.45);
    hall.add(door3Obj.group);
    this._registerRoomDoor('room3', door3Obj.leafPivot, -13.5, -5.45, -1.6);

    // Vintage sepia family portrait moved to the empty wall of Master Bedroom (Room 2)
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
    portraitGroup.position.set(-7.65, floorY + 2.1, 8.65);
    portraitGroup.rotation.y = -Math.PI / 2;
    portraitGroup.rotation.z = 0.015;
    hall.add(portraitGroup);

    const door4Obj = this._createClosedRoomDoor('Room 4');
    door4Obj.group.position.set(-18.95, floorY, -2.5);
    door4Obj.group.rotation.y = Math.PI / 2;
    hall.add(door4Obj.group);
    this._registerRoomDoor('room4', door4Obj.leafPivot, -18.95, -2.5, -1.6);

    // Grand Symmetrical Bifurcated Colonial Staircase in the center of the hall
    // Central red-and-gold carpeted flight splitting left & right into the upper gallery wings
    const stairGroup = new THREE.Group();
    const riserMat = new THREE.MeshStandardMaterial({ color: 0xc8bfa8, roughness: 0.78 });
    const treadMat = new THREE.MeshStandardMaterial({ color: 0x2e1a10, roughness: 0.52 });
    const stairCarpetMat = new THREE.MeshStandardMaterial({ color: 0x611314, roughness: 0.92 });
    const stairGoldMat = new THREE.MeshStandardMaterial({ color: 0xb88b32, roughness: 0.55, metalness: 0.35 });
    const balWoodMat = new THREE.MeshStandardMaterial({ color: 0x382014, roughness: 0.65 });
    const topY = floorY + 3.74; // 4.66
    const midY = floorY + 2.86; // 3.78

    // Helper to add a carpeted step with gold trim
    const addCarpetedStep = (sx, sy, sz, depthX, widthZ, rotY = 0) => {
      const stepG = new THREE.Group();
      stepG.position.set(sx, sy, sz);
      stepG.rotation.y = rotY;
      const riser = new THREE.Mesh(new THREE.BoxGeometry(depthX * 0.9, 0.2, widthZ), riserMat);
      riser.position.y = 0.1;
      stepG.add(riser);
      const tread = new THREE.Mesh(new THREE.BoxGeometry(depthX, 0.048, widthZ + 0.08), treadMat);
      tread.position.y = 0.21;
      stepG.add(tread);
      const carpet = new THREE.Mesh(new THREE.BoxGeometry(depthX + 0.015, 0.056, widthZ * 0.62), stairCarpetMat);
      carpet.position.y = 0.214;
      stepG.add(carpet);
      for (const gz of [-widthZ * 0.31, widthZ * 0.31]) {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(depthX + 0.018, 0.058, 0.065), stairGoldMat);
        trim.position.set(0, 0.215, gz);
        stepG.add(trim);
      }
      stairGroup.add(stepG);
    };

    // 1. Central Flight (12 wide steps: x = -10.4 to -14.6, z = 0, rising from floorY to midY)
    const numCenter = 12;
    const leftRailPts = [];
    const rightRailPts = [];
    for (let i = 0; i < numCenter; i++) {
      const t = i / numCenter;
      const sx = -10.4 - i * 0.36;
      const sy = floorY + t * (midY - floorY);
      const w = i === 0 ? 2.95 : 2.68;
      addCarpetedStep(sx, sy, 0, 0.42, w);

      const rz = w * 0.48;
      for (const side of [-1, 1]) {
        const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.042, 0.92, 8), balWoodMat);
        bal.position.set(sx, sy + 0.67, side * rz);
        stairGroup.add(bal);
      }
      leftRailPts.push(new THREE.Vector3(sx, sy + 1.13, rz));
      rightRailPts.push(new THREE.Vector3(sx, sy + 1.13, -rz));
    }

    // Grand Carved Newel Posts at the bottom of the central stairs
    for (const side of [-1, 1]) {
      const postG = new THREE.Group();
      postG.position.set(-10.12, floorY, side * 1.44);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.28), treadMat);
      base.position.y = 0.11;
      postG.add(base);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.05, 12), balWoodMat);
      shaft.position.y = 0.72;
      postG.add(shaft);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), treadMat);
      finial.position.y = 1.32;
      postG.add(finial);
      stairGroup.add(postG);
    }

    // 2. Center Split Landing (x: -16.1 to -14.5, z: -1.4 to +1.4, y = midY) + Solid Under-Landing Support
    const midLanding = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.24, 2.85), treadMat);
    midLanding.position.set(-15.32, midY - 0.12, 0);
    stairGroup.add(midLanding);
    const midCarpet = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.02, 2.75), stairCarpetMat);
    midCarpet.position.set(-15.32, midY + 0.01, 0);
    stairGroup.add(midCarpet);

    // Solid mahogany paneled base & corner pillars supporting the central landing down to floorY
    const landingH = midY - floorY - 0.18;
    const landingBase = new THREE.Mesh(new THREE.BoxGeometry(1.48, landingH, 2.55), balWoodMat);
    landingBase.position.set(-15.32, floorY + landingH * 0.5, 0);
    stairGroup.add(landingBase);
    for (const [px, pz] of [
      [-16.02, -1.3],
      [-16.02, 1.3],
      [-14.62, -1.3],
      [-14.62, 1.3],
    ]) {
      const lPillar = new THREE.Mesh(new THREE.BoxGeometry(0.18, landingH + 0.08, 0.18), treadMat);
      lPillar.position.set(px, floorY + (landingH + 0.08) * 0.5, pz);
      stairGroup.add(lPillar);
    }

    // 3. Symmetrical Left & Right Curved Split Flights (5 steps each curving out to z = ±3.35 at topY)
    const numSplit = 5;
    for (const side of [-1, 1]) {
      const pts = side === 1 ? leftRailPts : rightRailPts;
      for (let j = 0; j < numSplit; j++) {
        const sFrac = (j + 0.5) / numSplit;
        const sx = -15.32 + Math.sin(sFrac * Math.PI * 0.45) * 0.55;
        const sz = side * (1.52 + sFrac * 1.75);
        const sy = midY + (j / numSplit) * (topY - midY);
        addCarpetedStep(sx, sy, sz, 0.42, 1.65, side * Math.PI * 0.5);

        // Solid dark-wood under-step soffit & support column so split steps never float in mid-air
        const underH = sy - floorY + 0.04;
        const underBlock = new THREE.Mesh(new THREE.BoxGeometry(1.62, underH, 0.44), balWoodMat);
        underBlock.position.set(sx, floorY + underH * 0.5, sz);
        stairGroup.add(underBlock);

        const railX = sx + 0.76;
        const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.038, 0.92, 8), balWoodMat);
        bal.position.set(railX, sy + 0.67, sz);
        stairGroup.add(bal);
        pts.push(new THREE.Vector3(railX, sy + 1.13, sz));
      }
      pts.push(new THREE.Vector3(-14.6, topY + 0.96, side * 3.35));
      const curve = new THREE.CatmullRomCurve3(pts);
      stairGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.055, 8, false), treadMat));
    }

    // ==================== FIRST-FLOOR U-SHAPED WRAP-AROUND GALLERY ====================
    const galWoodMat = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.8 });
    const galTrimMat = new THREE.MeshStandardMaterial({ color: 0x1a100a, roughness: 0.86 });

    // 1. Continuous Back Gallery Corridor (x: -19.0 to -16.1, z: -5.5 to +5.5)
    const backDeck = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.26, 11.0), galWoodMat);
    backDeck.position.set(-17.55, topY - 0.13, 0);
    stairGroup.add(backDeck);

    // 2. Left & Right cantilevered gallery wings (x: -16.1 to +2.0, z: ±3.3 to ±5.5)
    const wingLen = 18.1;
    const wingCenterX = -16.1 + wingLen * 0.5;
    for (const side of [-1, 1]) {
      const wingDeck = new THREE.Mesh(new THREE.BoxGeometry(wingLen, 0.26, 2.2), galWoodMat);
      wingDeck.position.set(wingCenterX, topY - 0.13, side * 4.4);
      stairGroup.add(wingDeck);

      // Decorative fascia molding & carved corbel brackets underneath each wing
      const fascia = new THREE.Mesh(new THREE.BoxGeometry(wingLen, 0.34, 0.14), galTrimMat);
      fascia.position.set(wingCenterX, topY - 0.2, side * 3.32);
      stairGroup.add(fascia);

      for (let cx = -15.0; cx <= 1.5; cx += 3.0) {
        const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.55, 0.75), galTrimMat);
        corbel.position.set(cx, topY - 0.52, side * 5.05);
        stairGroup.add(corbel);
      }

      // Wing handrail & turned wooden balusters along z = ±3.35
      const wingRail = new THREE.Mesh(new THREE.BoxGeometry(wingLen - 1.5, 0.09, 0.1), treadMat);
      wingRail.position.set(-14.6 + (wingLen - 1.5) * 0.5, topY + 0.96, side * 3.35);
      stairGroup.add(wingRail);

      for (let rx = -14.4; rx <= 1.8; rx += 0.38) {
        const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.036, 0.94, 8), galWoodMat);
        bal.position.set(rx, topY + 0.47, side * 3.35);
        stairGroup.add(bal);
      }

      // End cap railing at x = +2.0
      const endCapRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 2.15), treadMat);
      endCapRail.position.set(1.98, topY + 0.96, side * 4.4);
      stairGroup.add(endCapRail);
      for (let ez = 3.55; ez <= 5.25; ez += 0.38) {
        const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.036, 0.94, 8), galWoodMat);
        bal.position.set(1.98, topY + 0.47, side * ez);
        stairGroup.add(bal);
      }

      // Close the open upper-gallery edge overlooking the kitchen (z = +5.48, x: 0.2 -> 2.0)
      if (side === 1) {
        const kitchenOverlookRail = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.09, 0.1), treadMat);
        kitchenOverlookRail.position.set(1.1, topY + 0.96, 5.46);
        stairGroup.add(kitchenOverlookRail);
        for (let kx = 0.35; kx <= 1.85; kx += 0.37) {
          const kBal = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.036, 0.94, 8), galWoodMat);
          kBal.position.set(kx, topY + 0.47, 5.46);
          stairGroup.add(kBal);
        }
      }
    }

    // Back gallery railing along x = -16.12 overlooking the center split staircase
    const backRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 6.7), treadMat);
    backRail.position.set(-16.12, topY + 0.96, 0);
    stairGroup.add(backRail);
    for (let rz = -3.2; rz <= 3.2; rz += 0.38) {
      const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.036, 0.94, 8), galWoodMat);
      bal.position.set(-16.12, topY + 0.47, rz);
      stairGroup.add(bal);
    }

    // Upper-floor closed colonial doors, framed paintings & dim flickering wall sconces
    const sconceBulbMat = new THREE.MeshStandardMaterial({
      color: 0x7c6848,
      emissive: 0xffa038,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    });
    this.sconceBulbMat = sconceBulbMat;

    const addUpperSconce = (sx, sz, rotY, withLight = false) => {
      const sg = new THREE.Group();
      sg.position.set(sx, topY + 2.05, sz);
      sg.rotation.y = rotY;
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.04), brassMat);
      sg.add(plate);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 8), sconceBulbMat);
      flame.position.set(0, 0.12, 0.1);
      sg.add(flame);
      if (withLight && !this.isMobile) {
        const sLight = new THREE.PointLight(0xff9838, 0.26, 9.5, 2.0);
        sLight.position.set(0, 0.15, 0.25);
        this.upperSconceLights.push(sLight);
        sg.add(sLight);
      }
      hall.add(sg);
    };

    // Back upper gallery wall: 2 locked doors + central palace painting + sconces
    for (const dz of [1.85, -3.35]) {
      const uDoor = this._createClosedRoomDoor('Upper');
      uDoor.group.position.set(-18.95, topY, dz);
      uDoor.group.rotation.y = Math.PI / 2;
      hall.add(uDoor.group);
      this._registerRoomDoor(`upper_back_${dz}`, uDoor.leafPivot, -18.95, dz, -1.6, {
        localY: topY,
        locked: true,
        isUpper: true,
      });
    }
    const upperTexLoader = new THREE.TextureLoader();
    const upperBackArt = new THREE.Group();
    const ubFrame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.55, 0.08), galTrimMat);
    upperBackArt.add(ubFrame);
    const ubPic = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 1.36),
      new THREE.MeshStandardMaterial({ map: upperTexLoader.load('/assets/palace_painting.jpg'), roughness: 0.8 })
    );
    ubPic.position.z = 0.045;
    upperBackArt.add(ubPic);
    upperBackArt.position.set(-18.92, topY + 2.25, -0.75);
    upperBackArt.rotation.y = Math.PI / 2;
    hall.add(upperBackArt);
    addUpperSconce(-18.9, -2.1, Math.PI / 2);
    addUpperSconce(-18.9, 0.6, Math.PI / 2);

    // Left & Right upper gallery walls: doors, frames & sconces
    // All upper doors are locked except the one above the kitchen (side === 1, dx === -4.2)
    for (const side of [-1, 1]) {
      const wz = side * 5.45;
      const rot = side === 1 ? Math.PI : 0;
      for (const dx of [-4.2, -10.4]) {
        const uDoor = this._createClosedRoomDoor('Upper');
        uDoor.group.position.set(dx, topY, wz);
        uDoor.group.rotation.y = rot;
        hall.add(uDoor.group);
        const isChandelierDoor = side === 1 && dx === -4.2;
        this._registerRoomDoor(`upper_${side}_${dx}`, uDoor.leafPivot, dx, wz, isChandelierDoor ? 1.6 : -1.6, {
          localY: topY,
          locked: !isChandelierDoor,
          isUpper: true,
        });
      }
      addUpperSconce(-7.3, side * 5.42, rot, true);
      addUpperSconce(-1.2, side * 5.42, rot, false);
    }

    // Crowbar placed at a random spot on the opposite upper corridor (side = -1, right gallery wing)
    this.crowbarCollected = false;
    this.crowbarMesh = this._createCrowbarMesh();
    const crowbarX = -13.5 + Math.random() * 13.0;
    const crowbarZ = -4.55 + Math.random() * 0.9;
    this.crowbarMesh.position.set(crowbarX, topY + 0.025, crowbarZ);
    this.crowbarMesh.rotation.y = (Math.random() - 0.5) * 1.1;
    hall.add(this.crowbarMesh);

    // Red limelight & doll silhouette for the 5-6s crowbar corridor hallucination
    this.corridorBlackoutActive = false;
    this.corridorRedTarget = new THREE.Object3D();
    this.corridorRedTarget.position.set(-7, topY, -4.4);
    hall.add(this.corridorRedTarget);

    this.corridorRedSpotlight = new THREE.SpotLight(0xdc2626, 0, 14, 0.58, 0.65, 1.1);
    this.corridorRedSpotlight.position.set(-7, topY + 3.2, -4.4);
    this.corridorRedSpotlight.target = this.corridorRedTarget;
    hall.add(this.corridorRedSpotlight);

    this.corridorSilhouetteGroup = new THREE.Group();
    this.corridorSilhouetteGroup.visible = false;
    hall.add(this.corridorSilhouetteGroup);

    this.loader
      .loadAsync('/objects/puppet-compressed.glb')
      .then((gltf) => {
        const doll = gltf.scene;
        const box = new THREE.Box3().setFromObject(doll);
        const size = new THREE.Vector3();
        box.getSize(size);
        const scale = 1.52 / Math.max(0.01, size.y);
        doll.scale.setScalar(scale);
        const scaledBox = new THREE.Box3().setFromObject(doll);
        doll.position.y = -scaledBox.min.y;
        this.corridorSilhouetteGroup.add(doll);
      })
      .catch(() => {});

    // Mounted Stuffed Stag Head Trophy on the upper left gallery wall between the two doors (above the sconce)
    const stagCanvas = document.createElement('canvas');
    stagCanvas.width = 512;
    stagCanvas.height = 512;
    const stagTex = new THREE.CanvasTexture(stagCanvas);
    const stagImg = new Image();
    stagImg.onload = () => {
      const sCtx = stagCanvas.getContext('2d');
      sCtx.drawImage(stagImg, 0, 0, 512, 512);
      const imgData = sCtx.getImageData(0, 0, 512, 512);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] + d[i + 1] + d[i + 2] < 26) {
          d[i + 3] = 0;
        }
      }
      sCtx.putImageData(imgData, 0, 0);
      stagTex.needsUpdate = true;
    };
    stagImg.src = '/assets/stag_trophy.jpg';

    const stagGroup = new THREE.Group();
    stagGroup.position.set(-7.3, topY + 3.22, 5.4);
    stagGroup.rotation.y = Math.PI;
    const stagMount = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 1.65),
      new THREE.MeshStandardMaterial({
        map: stagTex,
        transparent: true,
        alphaTest: 0.12,
        roughness: 0.68,
        side: THREE.DoubleSide,
      })
    );
    stagGroup.add(stagMount);
    hall.add(stagGroup);

    // Realistic 3D Antique Grand Piano under the left gallery wing between Room 2 and the back urn
    const pianoGroup = new THREE.Group();
    pianoGroup.position.set(-14.2, floorY, 4.25);
    pianoGroup.rotation.y = Math.PI * 0.85;

    const pianoEbonyMat = new THREE.MeshStandardMaterial({ color: 0x150e0a, roughness: 0.34, metalness: 0.14 });
    const pianoTrimMat = new THREE.MeshStandardMaterial({ color: 0x261710, roughness: 0.45 });
    const pianoBrassMat = new THREE.MeshStandardMaterial({ color: 0xb88b32, metalness: 0.82, roughness: 0.3 });
    const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xd8cfbe, roughness: 0.45 });
    const sharpKeyMat = new THREE.MeshStandardMaterial({ color: 0x0d0b0a, roughness: 0.4 });
    const harpTex = new THREE.TextureLoader().load('/assets/piano_harp.jpg');

    // Classic Grand Piano S-curve silhouette (keyboard along +Z = +0.85, tail toward -Z = -1.15)
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-0.74, 0.72);
    bodyShape.lineTo(0.74, 0.72);
    bodyShape.lineTo(0.74, 0.18);
    bodyShape.bezierCurveTo(0.74, -0.22, 0.36, -0.35, 0.36, -0.78);
    bodyShape.bezierCurveTo(0.36, -1.15, -0.18, -1.28, -0.46, -1.12);
    bodyShape.bezierCurveTo(-0.74, -0.95, -0.74, -0.35, -0.74, 0.72);

    const pianoCase = new THREE.Mesh(
      new THREE.ExtrudeGeometry(bodyShape, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.015, bevelSegments: 2 }),
      pianoEbonyMat
    );
    pianoCase.rotation.x = Math.PI / 2;
    pianoCase.position.y = 1.02;
    pianoGroup.add(pianoCase);

    // Nano Banana Photorealistic Soundboard & Brass Harp seated inside the rim
    const harpMesh = new THREE.Mesh(
      new THREE.ShapeGeometry(bodyShape),
      new THREE.MeshStandardMaterial({ map: harpTex, roughness: 0.48, metalness: 0.35 })
    );
    harpMesh.rotation.x = -Math.PI / 2;
    harpMesh.position.y = 1.032;
    harpMesh.scale.set(0.92, 0.92, 1);
    pianoGroup.add(harpMesh);

    // Propped-open Grand Piano Lid + Prop Stick
    const lidPivot = new THREE.Group();
    lidPivot.position.set(-0.74, 1.04, 0);
    const lidMesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(bodyShape, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }),
      pianoEbonyMat
    );
    lidMesh.rotation.x = Math.PI / 2;
    lidMesh.position.set(0.74, 0.02, 0);
    lidPivot.add(lidMesh);
    lidPivot.rotation.z = 0.62;
    pianoGroup.add(lidPivot);

    const propStick = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.78, 8), pianoEbonyMat);
    propStick.position.set(0.32, 1.32, -0.2);
    propStick.rotation.z = -0.32;
    pianoGroup.add(propStick);

    // Keyboard Shelf, Ivory White Keys & Ebony Black Keys
    const keyBed = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.36), pianoEbonyMat);
    keyBed.position.set(0, 0.74, 0.84);
    pianoGroup.add(keyBed);
    const numWhite = 28;
    const kw = 1.34 / numWhite;
    for (let k = 0; k < numWhite; k++) {
      const kx = -0.67 + (k + 0.5) * kw;
      const wKey = new THREE.Mesh(new THREE.BoxGeometry(kw * 0.88, 0.03, 0.19), ivoryMat);
      wKey.position.set(kx, 0.805, 0.88);
      pianoGroup.add(wKey);
      if (k < numWhite - 1 && k % 7 !== 2 && k % 7 !== 6) {
        const bKey = new THREE.Mesh(new THREE.BoxGeometry(kw * 0.54, 0.035, 0.12), sharpKeyMat);
        bKey.position.set(kx + kw * 0.5, 0.822, 0.84);
        pianoGroup.add(bKey);
      }
    }

    // Music Desk & Aged Sheet Music
    const desk = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.24, 0.02), pianoTrimMat);
    desk.position.set(0, 1.12, 0.62);
    desk.rotation.x = -0.22;
    pianoGroup.add(desk);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.2), ivoryMat);
    sheet.position.set(0, 1.13, 0.635);
    sheet.rotation.x = -0.22;
    pianoGroup.add(sheet);

    // 3 Turned Legs with Brass Casters & Pedal Lyre
    for (const [lx, lz] of [[-0.6, 0.72], [0.6, 0.72], [-0.15, -0.92]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.038, 0.72, 10), pianoEbonyMat);
      leg.position.set(lx, 0.38, lz);
      pianoGroup.add(leg);
      const caster = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.04, 8), pianoBrassMat);
      caster.position.set(lx, 0.02, lz);
      pianoGroup.add(caster);
    }
    const lyre = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.68, 0.06), pianoEbonyMat);
    lyre.position.set(0, 0.36, 0.58);
    pianoGroup.add(lyre);
    for (const px of [-0.05, 0, 0.05]) {
      const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.018, 0.1), pianoBrassMat);
      pedal.position.set(px, 0.05, 0.62);
      pianoGroup.add(pedal);
    }

    // Matching Tufted Piano Bench
    const bench = new THREE.Group();
    bench.position.set(0, 0, 1.42);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.09, 0.38), pianoTrimMat);
    seat.position.y = 0.48;
    bench.add(seat);
    for (const bx of [-0.36, 0.36]) {
      for (const bz of [-0.14, 0.14]) {
        const bLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.018, 0.46, 8), pianoEbonyMat);
        bLeg.position.set(bx, 0.23, bz);
        bench.add(bLeg);
      }
    }
    pianoGroup.add(bench);
    this.pianoObject = pianoGroup;
    hall.add(pianoGroup);

    // Spooky Upper Room behind the unlocked door at (-4.2, topY, 5.45)
    const uRoomFloorMat = new THREE.MeshStandardMaterial({ color: 0x22160f, roughness: 0.88 });
    const uRoomCeilY = topY + 3.8;
    const uRoomWallH = uRoomCeilY - topY;
    const uFloor = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 5.0), uRoomFloorMat);
    uFloor.rotation.x = -Math.PI / 2;
    uFloor.position.set(-4.2, topY, 8.0);
    hall.add(uFloor);
    const uCeil = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 5.0), galWoodMat);
    uCeil.rotation.x = Math.PI / 2;
    uCeil.position.set(-4.2, uRoomCeilY, 8.0);
    hall.add(uCeil);
    const uBack = new THREE.Mesh(new THREE.PlaneGeometry(6.0, uRoomWallH), wallMat);
    uBack.rotation.y = Math.PI;
    uBack.position.set(-4.2, topY + uRoomWallH * 0.5, 10.5);
    hall.add(uBack);
    // Right-hand wall (x = -7.2) segmented with a Ctrl+B doorway at z = 8.0
    const doorHalfZ = 0.8;
    const uDoorH = 3.2;
    const uLeftSeg1 = new THREE.Mesh(new THREE.PlaneGeometry(7.2 - 5.5, uRoomWallH), wallMat);
    uLeftSeg1.rotation.y = Math.PI / 2;
    uLeftSeg1.position.set(-7.2, topY + uRoomWallH * 0.5, 6.35);
    hall.add(uLeftSeg1);
    const uLeftSeg2 = new THREE.Mesh(new THREE.PlaneGeometry(10.5 - 8.8, uRoomWallH), wallMat);
    uLeftSeg2.rotation.y = Math.PI / 2;
    uLeftSeg2.position.set(-7.2, topY + uRoomWallH * 0.5, 9.65);
    hall.add(uLeftSeg2);
    const uLeftHead = new THREE.Mesh(new THREE.PlaneGeometry(doorHalfZ * 2, uRoomWallH - uDoorH), wallMat);
    uLeftHead.rotation.y = Math.PI / 2;
    uLeftHead.position.set(-7.2, topY + uDoorH + (uRoomWallH - uDoorH) * 0.5, 8.0);
    hall.add(uLeftHead);

    const uInnerDoor = this._createClosedRoomDoor('Upper Inner');
    uInnerDoor.group.position.set(-7.16, topY, 8.0);
    uInnerDoor.group.rotation.y = Math.PI / 2;
    hall.add(uInnerDoor.group);
    this._registerRoomDoor('upper_inner_right', uInnerDoor.leafPivot, -7.16, 8.0, -1.6, {
      localY: topY,
      locked: false,
      isUpper: true,
    });

    // Adjoining Upper Chamber behind the right-wall door (x: -12.2 to -7.2, z: 5.5 to 10.5)
    const uAdjFloor = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 5.0), uRoomFloorMat);
    uAdjFloor.rotation.x = -Math.PI / 2;
    uAdjFloor.position.set(-9.7, topY, 8.0);
    hall.add(uAdjFloor);
    const uAdjCeil = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 5.0), galWoodMat);
    uAdjCeil.rotation.x = Math.PI / 2;
    uAdjCeil.position.set(-9.7, uRoomCeilY, 8.0);
    hall.add(uAdjCeil);
    const uAdjBack = new THREE.Mesh(new THREE.PlaneGeometry(5.0, uRoomWallH), wallMat);
    uAdjBack.rotation.y = Math.PI;
    uAdjBack.position.set(-9.7, topY + uRoomWallH * 0.5, 10.5);
    hall.add(uAdjBack);
    this._buildSegmentedWallX(hall, 5.52, -12.2, -7.2, topY, uRoomWallH, [-10.4], wallMat, 0);
    const uAdjOuter = new THREE.Mesh(new THREE.PlaneGeometry(5.0, uRoomWallH), wallMat);
    uAdjOuter.rotation.y = Math.PI / 2;
    uAdjOuter.position.set(-12.2, topY + uRoomWallH * 0.5, 8.0);
    hall.add(uAdjOuter);
    const uAdjSeg1 = new THREE.Mesh(new THREE.PlaneGeometry(7.2 - 5.5, uRoomWallH), wallMat);
    uAdjSeg1.rotation.y = -Math.PI / 2;
    uAdjSeg1.position.set(-7.22, topY + uRoomWallH * 0.5, 6.35);
    hall.add(uAdjSeg1);
    const uAdjSeg2 = new THREE.Mesh(new THREE.PlaneGeometry(10.5 - 8.8, uRoomWallH), wallMat);
    uAdjSeg2.rotation.y = -Math.PI / 2;
    uAdjSeg2.position.set(-7.22, topY + uRoomWallH * 0.5, 9.65);
    hall.add(uAdjSeg2);
    // Blocked Room: Antique Wooden Armchair & Human-Sized Weeping Figure in the left corner
    const blockedArmchair = this._createAntiqueArmchair();
    blockedArmchair.position.set(-11.45, topY, 9.45);
    blockedArmchair.rotation.y = Math.PI * 0.28;
    hall.add(blockedArmchair);

    const weepingFig = this._createWeepingFigure();
    weepingFig.position.set(-8.2, topY, 9.45);
    weepingFig.rotation.y = -Math.PI * 0.75;
    this.weepingFigureGroup = weepingFig;
    this.weepingFigureLocalPos = new THREE.Vector3(-8.2, topY, 9.45);
    hall.add(weepingFig);

    // Single Hanging Brass & Glass Pendant Light in the inner upper room (matches kitchen pendant design)
    const uInnerGlassMat = new THREE.MeshStandardMaterial({
      color: 0xaab4bd,
      transparent: true,
      opacity: 0.38,
      roughness: 0.2,
    });
    const uInnerBulbMat = new THREE.MeshStandardMaterial({
      color: 0x8a795d,
      emissive: 0xffa038,
      emissiveIntensity: 0,
      roughness: 0.3,
    });
    this.upperInnerBulbMat = uInnerBulbMat;

    const uInnerBrassMat = new THREE.MeshStandardMaterial({ color: 0x9c7b38, metalness: 0.78, roughness: 0.32 });
    const uRod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.0, 6), uInnerBrassMat);
    uRod.position.set(-9.7, uRoomCeilY - 0.5, 8.0);
    hall.add(uRod);

    const uShade = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.42, 14), uInnerGlassMat);
    uShade.position.set(-9.7, uRoomCeilY - 1.02, 8.0);
    hall.add(uShade);

    const uBulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), uInnerBulbMat);
    uBulb.position.set(-9.7, uRoomCeilY - 1.0, 8.0);
    hall.add(uBulb);

    const uInnerLight = new THREE.PointLight(0xff9c3b, 0, 9.5, 2.0);
    uInnerLight.position.set(-9.7, uRoomCeilY - 1.02, 8.0);
    this.upperInnerLight = uInnerLight;
    hall.add(uInnerLight);

    // Wall light switch beside the inner room entrance (Ctrl+1)
    const switchGroup = new THREE.Group();
    switchGroup.position.set(-7.15, topY + 1.38, 9.25);
    const swPlate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.14), uInnerBrassMat);
    switchGroup.add(swPlate);
    const swLever = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.03), galTrimMat);
    swLever.position.set(0.025, 0, 0);
    swLever.rotation.z = 0.38;
    this.upperSwitchLever = swLever;
    switchGroup.add(swLever);
    hall.add(switchGroup);
    const uRight = new THREE.Mesh(new THREE.PlaneGeometry(5.0, uRoomWallH), wallMat);
    uRight.rotation.y = -Math.PI / 2;
    uRight.position.set(-1.2, topY + uRoomWallH * 0.5, 8.0);
    hall.add(uRight);
    const uFront = new THREE.Mesh(new THREE.PlaneGeometry(6.0, uRoomWallH), wallMat);
    uFront.position.set(-4.2, topY + uRoomWallH * 0.5, 5.52);
    // Keep front interior wall segmented around the doorway at x = -4.2
    uFront.visible = false;
    this._buildSegmentedWallX(hall, 5.52, -7.2, -1.2, topY, uRoomWallH, [-4.2], wallMat, 0);
    // Hideable double-door wooden almirah replacing the corner wardrobe in the outer upper room
    const upperAlmirah = this._createHideableAlmirah();
    upperAlmirah.group.position.set(-6.1, topY, 9.95);
    upperAlmirah.group.rotation.y = Math.PI;
    hall.add(upperAlmirah.group);
    this.hideSpots.push({
      id: 'almirah_upper_outer',
      type: 'almirah',
      label: 'the almirah',
      localX: -6.1,
      localY: topY,
      localZ: 9.45,
      insideX: -6.1,
      insideZ: 9.91,
      insideEyeY: topY + 1.65,
      insideYaw: 0,
      exitX: -6.1,
      exitZ: 8.75,
      leftDoorPivot: upperAlmirah.leftDoorPivot,
      rightDoorPivot: upperAlmirah.rightDoorPivot,
      doorTarget: 0,
      doorProgress: 0,
    });
    const uTable = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 0.75), galWoodMat);
    uTable.position.set(-2.4, topY + 0.4, 9.6);
    hall.add(uTable);
    const uLight = new THREE.PointLight(0x7d92b8, 0.35, 9, 1.8);
    uLight.position.set(-4.2, uRoomCeilY - 0.5, 8.0);
    hall.add(uLight);

    hall.add(stairGroup);

    // Two Ornate Terracotta Amphora Urns in the two corners beside the staircase
    for (const uz of [4.7, -4.7]) {
      const urn = this._createTerracottaUrn();
      urn.position.set(-18.2, floorY, uz);
      hall.add(urn);
    }

    // Hanging Vintage Distressed Cream 6-Arm Candelabra Chandelier
    const chand = new THREE.Group();
    chand.position.set(-3.5, ceilingY - 2.3, 0);
    this.chandGroup = chand;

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

    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.4, 6), creamChandelierMat);
    chain.position.y = 0.25;
    this.chandChain = chain;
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

    // Scattered broken chandelier debris on the carpet (hidden until crash impact)
    const debris = new THREE.Group();
    debris.position.set(-3.5, floorY + 0.03, 0);
    debris.visible = false;
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 0.35 + Math.random() * 1.15;
      const shard = new THREE.Mesh(
        i % 3 === 0 ? new THREE.CylinderGeometry(0.025, 0.025, 0.2, 6) : new THREE.BoxGeometry(0.14, 0.04, 0.08),
        creamChandelierMat
      );
      shard.position.set(Math.cos(ang) * dist, 0.02, Math.sin(ang) * dist);
      shard.rotation.set(Math.random() * 0.4, Math.random() * Math.PI, Math.random() * 0.4);
      debris.add(shard);
    }
    this.chandBrokenGroup = debris;
    hall.add(debris);

    // Main Hall Corner Hideable Almirah (to the left of the 3-drawer shelf near the front-right corner)
    this.studyDollPortraitMat = null;
    this.girlDollNormalTex = null;
    this.girlDollHorrorTex = null;
    this.studyDollPortraitPos = null;
    this.studyDollAnchor = null;
    this.studyDollState = 'cupboard';
    this.smallDollCollected = false;
    this.lastDollHideSpotIdx = -1;
    this.studyFloorY = 0.92;
    const hallAlmirah = this._createHideableAlmirah();
    hallAlmirah.group.position.set(2.85, floorY, -5.02);
    hallAlmirah.group.rotation.y = 0;
    hall.add(hallAlmirah.group);
    this.hideSpots.push({
      id: 'almirah_hall',
      type: 'almirah',
      label: 'the almirah',
      localX: 2.85,
      localY: floorY,
      localZ: -4.6,
      insideX: 2.85,
      insideZ: -4.98,
      insideEyeY: floorY + 1.65,
      insideYaw: Math.PI,
      exitX: 2.85,
      exitZ: -3.75,
      leftDoorPivot: hallAlmirah.leftDoorPivot,
      rightDoorPivot: hallAlmirah.rightDoorPivot,
      doorTarget: 0,
      doorProgress: 0,
    });

    // Grand Mahogany Grandfather Clock placed beside the front entrance door
    const clock = this._createGrandfatherClock();
    clock.position.set(frontX - 0.45, floorY, doorMinZ - 1.15);
    clock.rotation.y = -Math.PI / 2;
    clock.scale.setScalar(1.45);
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

      if (!this.isMobile || pz < 9.5) {
        const pendantLight = new THREE.PointLight(0xff9c3b, 0.45, 10, 2.0);
        pendantLight.position.set(4.1, ceilingY - 1.9, pz);
        this.kitchenLights.push(pendantLight);
        hall.add(pendantLight);
      }
    }

    this._buildSideRooms(hall, floorY, ceilingY, wallMat, woodMat, glassMat, brassMat);
    this.buildingGroup.add(hall);
  }

  _buildSegmentedWallX(parent, zPos, xStart, xEnd, floorY, wallH, doorXs, mat, rotY) {
    const sorted = [...doorXs].sort((a, b) => a - b);
    const doorHalf = 0.68;
    const doorH = 2.84;
    let cursor = xStart;

    for (const dx of sorted) {
      const segLen = dx - doorHalf - cursor;
      if (segLen > 0.05) {
        const seg = new THREE.Mesh(new THREE.PlaneGeometry(segLen, wallH), mat);
        seg.rotation.y = rotY;
        seg.position.set(cursor + segLen * 0.5, floorY + wallH * 0.5, zPos);
        parent.add(seg);
      }
      // Header above doorway
      const headH = wallH - doorH;
      const head = new THREE.Mesh(new THREE.PlaneGeometry(doorHalf * 2, headH), mat);
      head.rotation.y = rotY;
      head.position.set(dx, floorY + doorH + headH * 0.5, zPos);
      parent.add(head);

      cursor = dx + doorHalf;
    }

    const tailLen = xEnd - cursor;
    if (tailLen > 0.05) {
      const tail = new THREE.Mesh(new THREE.PlaneGeometry(tailLen, wallH), mat);
      tail.rotation.y = rotY;
      tail.position.set(cursor + tailLen * 0.5, floorY + wallH * 0.5, zPos);
      parent.add(tail);
    }
  }

  _buildSegmentedWallZ(parent, xPos, zStart, zEnd, floorY, wallH, doorZs, mat, rotY) {
    const sorted = [...doorZs].sort((a, b) => a - b);
    const doorHalf = 0.68;
    const doorH = 2.84;
    let cursor = zStart;

    for (const dz of sorted) {
      const segLen = dz - doorHalf - cursor;
      if (segLen > 0.05) {
        const seg = new THREE.Mesh(new THREE.PlaneGeometry(segLen, wallH), mat);
        seg.rotation.y = rotY;
        seg.position.set(xPos, floorY + wallH * 0.5, cursor + segLen * 0.5);
        parent.add(seg);
      }
      const headH = wallH - doorH;
      const head = new THREE.Mesh(new THREE.PlaneGeometry(doorHalf * 2, headH), mat);
      head.rotation.y = rotY;
      head.position.set(xPos, floorY + doorH + headH * 0.5, dz);
      parent.add(head);

      cursor = dz + doorHalf;
    }

    const tailLen = zEnd - cursor;
    if (tailLen > 0.05) {
      const tail = new THREE.Mesh(new THREE.PlaneGeometry(tailLen, wallH), mat);
      tail.rotation.y = rotY;
      tail.position.set(xPos, floorY + wallH * 0.5, cursor + tailLen * 0.5);
      parent.add(tail);
    }
  }

  _registerRoomDoor(id, pivot, localX, localZ, openAngle, opts = {}) {
    this.interactiveDoors.push({
      id,
      pivot,
      localX,
      localZ,
      localY: opts.localY ?? 0.92,
      locked: Boolean(opts.locked),
      isUpper: Boolean(opts.isUpper),
      openAngle,
      opened: false,
      opening: false,
      animElapsed: 0,
      animProgress: 0,
    });
  }

  _buildSideRooms(hall, floorY, ceilingY, wallMat, woodMat, glassMat, brassMat) {
    const roomCeilY = floorY + 3.65;
    const roomWallH = roomCeilY - floorY;
    const roomFloorMat = new THREE.MeshStandardMaterial({ color: 0x261a12, roughness: 0.86 });

    const makeRoomBox = (xMin, xMax, zMin, zMax, openSide) => {
      const w = xMax - xMin;
      const d = zMax - zMin;
      const cx = (xMin + xMax) * 0.5;
      const cz = (zMin + zMax) * 0.5;

      const rFloor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), roomFloorMat);
      rFloor.rotation.x = -Math.PI / 2;
      rFloor.position.set(cx, floorY, cz);
      hall.add(rFloor);

      const rCeil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), woodMat);
      rCeil.rotation.x = Math.PI / 2;
      rCeil.position.set(cx, roomCeilY, cz);
      hall.add(rCeil);

      if (openSide !== 'zMin') {
        const w1 = new THREE.Mesh(new THREE.PlaneGeometry(w, roomWallH), wallMat);
        w1.position.set(cx, floorY + roomWallH / 2, zMin);
        hall.add(w1);
      }
      if (openSide !== 'zMax') {
        const w2 = new THREE.Mesh(new THREE.PlaneGeometry(w, roomWallH), wallMat);
        w2.rotation.y = Math.PI;
        w2.position.set(cx, floorY + roomWallH / 2, zMax);
        hall.add(w2);
      }
      if (openSide !== 'xMin') {
        const w3 = new THREE.Mesh(new THREE.PlaneGeometry(d, roomWallH), wallMat);
        w3.rotation.y = Math.PI / 2;
        w3.position.set(xMin, floorY + roomWallH / 2, cz);
        hall.add(w3);
      }
      if (openSide !== 'xMax') {
        const w4 = new THREE.Mesh(new THREE.PlaneGeometry(d, roomWallH), wallMat);
        w4.rotation.y = -Math.PI / 2;
        w4.position.set(xMax, floorY + roomWallH / 2, cz);
        hall.add(w4);
      }
    };

    // --- ROOM 1 (Next to Kitchen: x -7.6 to -3.4, z 5.5 to 11.2) ---
    // Child's abandoned room: small bed, toys across the floor, corner bookshelf, and window
    makeRoomBox(-7.6, -3.4, 5.5, 11.2, 'zMin');

    // Colonial Four-Poster Canopy Bed (wider & longer: 1.72m x 2.55m) against right-back corner
    const bedGroup = new THREE.Group();
    bedGroup.position.set(-4.45, floorY, 9.75);
    const ironBedMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, metalness: 0.65, roughness: 0.45 });
    const canopyFabricMat = new THREE.MeshStandardMaterial({
      color: 0xb8ad9e,
      roughness: 0.92,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    });

    // Bed frame & turned corner posts with brass finials (raised on legs so player can hide underneath)
    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.14, 2.55), woodMat);
    bedFrame.position.y = 0.42;
    bedGroup.add(bedFrame);
    for (const [lx, lz] of [
      [-0.78, 1.18],
      [0.78, 1.18],
      [-0.78, -1.18],
      [0.78, -1.18],
    ]) {
      const bLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.36, 8), woodMat);
      bLeg.position.set(lx, 0.18, lz);
      bedGroup.add(bLeg);
    }

    for (const [px, pz, ph] of [
      [-0.82, 1.24, 1.95],
      [0.82, 1.24, 1.95],
      [-0.82, -1.24, 1.35],
      [0.82, -1.24, 1.35],
    ]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, ph, 10), ironBedMat);
      post.position.set(px, ph * 0.5, pz);
      bedGroup.add(post);

      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), brassMat);
      finial.position.set(px, ph + 0.04, pz);
      bedGroup.add(finial);
    }

    // Ornate colonial wrought-iron & carved wood arched headboard + footboard rails
    const headWoodPanel = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.52, 0.07), woodMat);
    headWoodPanel.position.set(0, 0.72, 1.24);
    bedGroup.add(headWoodPanel);

    const headRail = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.06, 0.05), ironBedMat);
    headRail.position.set(0, 1.48, 1.24);
    bedGroup.add(headRail);

    const headArch = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.032, 8, 24, Math.PI), ironBedMat);
    headArch.position.set(0, 1.48, 1.24);
    headArch.scale.set(1, 0.42, 1);
    bedGroup.add(headArch);

    for (let rx = -0.6; rx <= 0.6; rx += 0.2) {
      const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.78, 6), ironBedMat);
      spindle.position.set(rx, 1.14, 1.24);
      bedGroup.add(spindle);
    }

    const footRail = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.05, 0.05), ironBedMat);
    footRail.position.set(0, 0.96, -1.24);
    bedGroup.add(footRail);

    // Vintage floral/damask quilt texture
    const qCanvas = document.createElement('canvas');
    qCanvas.width = 256;
    qCanvas.height = 256;
    const qctx = qCanvas.getContext('2d');
    qctx.fillStyle = '#8b7e6b';
    qctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 180; i++) {
      qctx.fillStyle = i % 3 === 0 ? 'rgba(110, 48, 48, 0.45)' : i % 3 === 1 ? 'rgba(58, 78, 56, 0.4)' : 'rgba(155, 130, 88, 0.4)';
      qctx.beginPath();
      qctx.arc(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 6, 0, Math.PI * 2);
      qctx.fill();
    }
    const quiltTex = new THREE.CanvasTexture(qCanvas);

    const mattress = new THREE.Mesh(
      new THREE.BoxGeometry(1.62, 0.24, 2.38),
      new THREE.MeshStandardMaterial({ color: 0x9c9284, roughness: 0.92 })
    );
    mattress.position.set(0, 0.52, 0);
    bedGroup.add(mattress);

    const quilt = new THREE.Mesh(
      new THREE.BoxGeometry(1.68, 0.11, 1.75),
      new THREE.MeshStandardMaterial({ map: quiltTex, roughness: 0.95 })
    );
    quilt.position.set(0, 0.62, -0.32);
    bedGroup.add(quilt);

    for (const px of [-0.38, 0.38]) {
      const pillow = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.14, 0.42),
        new THREE.MeshStandardMaterial({ color: 0xaba190, roughness: 0.9 })
      );
      pillow.position.set(px, 0.69, 0.92);
      pillow.rotation.y = px < 0 ? 0.08 : -0.06;
      bedGroup.add(pillow);
    }

    // Draped dusty canopy cone & pulled-back side curtains (clear of the headboard & finials)
    const canopyCone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.58, 16, 1, true), canopyFabricMat);
    canopyCone.position.set(0, 2.72, 1.05);
    bedGroup.add(canopyCone);
    for (const side of [-1, 1]) {
      const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.2, 2.1, 10, 1, true), canopyFabricMat);
      drape.position.set(side * 0.92, 1.45, 1.18);
      bedGroup.add(drape);
    }
    hall.add(bedGroup);
    this.hideSpots.push({
      id: 'bed_room1',
      type: 'bed',
      label: 'the bed',
      localX: -5.3,
      localY: floorY,
      localZ: 9.2,
      insideX: -4.45,
      insideZ: 9.75,
      insideEyeY: floorY + 0.24,
      insideYaw: Math.PI / 2,
      exitX: -5.75,
      exitZ: 8.75,
    });

    // Room 1 Hideable Almirah replacing the corner bookcase (-6.78, floorY, 10.68)
    const r1Almirah = this._createHideableAlmirah();
    r1Almirah.group.position.set(-6.78, floorY, 10.68);
    r1Almirah.group.rotation.y = Math.PI;
    hall.add(r1Almirah.group);
    this.hideSpots.push({
      id: 'almirah_room1',
      type: 'almirah',
      label: 'the almirah',
      localX: -6.78,
      localY: floorY,
      localZ: 10.2,
      insideX: -6.78,
      insideZ: 10.64,
      insideEyeY: floorY + 1.65,
      insideYaw: 0,
      exitX: -6.78,
      exitZ: 9.45,
      leftDoorPivot: r1Almirah.leftDoorPivot,
      rightDoorPivot: r1Almirah.rightDoorPivot,
      doorTarget: 0,
      doorProgress: 0,
    });

    // Colonial Window covered in elegant white paneled shutters, gabled pediment & stone sill (z = 11.15)
    const winGroup = new THREE.Group();
    winGroup.position.set(-4.55, floorY + 2.3, 11.14);
    winGroup.rotation.y = Math.PI;

    const shutterMat = new THREE.MeshStandardMaterial({ color: 0xb5b1a7, roughness: 0.78 });
    const shutterFrameMat = new THREE.MeshStandardMaterial({ color: 0x9c978d, roughness: 0.82 });
    const winStoneMat = new THREE.MeshStandardMaterial({ color: 0x8f887a, roughness: 0.88 });
    const winIronMat = new THREE.MeshStandardMaterial({ color: 0x22201e, metalness: 0.6, roughness: 0.5 });

    // Twin white paneled shutter covers
    for (const sx of [-0.42, 0.42]) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.05, 0.08), shutterFrameMat);
      leaf.position.set(sx, 0, 0.02);
      winGroup.add(leaf);

      // Upper & lower recessed white panels
      for (const py of [0.48, -0.48]) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.82, 0.095), shutterMat);
        panel.position.set(sx, py, 0.025);
        winGroup.add(panel);
      }

      // Small iron hinges along outer edges
      for (const hy of [-0.75, -0.25, 0.25, 0.75]) {
        const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.11), winIronMat);
        hinge.position.set(sx < 0 ? -0.79 : 0.79, hy, 0.03);
        winGroup.add(hinge);
      }
    }

    // Bottom stone sill & corbel brackets
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.14, 0.22), winStoneMat);
    sill.position.set(0, -1.09, 0.08);
    winGroup.add(sill);

    for (const cx of [-0.62, 0.62]) {
      const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.18), winStoneMat);
      corbel.position.set(cx, -1.28, 0.06);
      winGroup.add(corbel);
    }

    // Top gabled pediment & stepped corbel capitals
    for (const side of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.2), winStoneMat);
      cap.position.set(side * 0.76, 1.12, 0.08);
      winGroup.add(cap);

      const gableArm = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.16, 0.22), winStoneMat);
      gableArm.position.set(side * 0.44, 1.38, 0.08);
      gableArm.rotation.z = side * -0.42;
      winGroup.add(gableArm);
    }

    hall.add(winGroup);

    // Worn antique Victorian/colonial nursery rug on the floor of Room 1
    const r1TexLoader = new THREE.TextureLoader();
    const nurseryRugTex = r1TexLoader.load('/assets/room1_rug.jpg');
    const nurseryRug = new THREE.Mesh(
      new THREE.PlaneGeometry(2.55, 2.05),
      new THREE.MeshStandardMaterial({
        map: nurseryRugTex,
        roughness: 0.96,
        metalness: 0.02,
      })
    );
    nurseryRug.rotation.x = -Math.PI / 2;
    nurseryRug.rotation.z = 0.03;
    nurseryRug.position.set(-5.75, floorY + 0.008, 8.05);
    hall.add(nurseryRug);

    // 1. Authentic Creepy Antique Cracked Porcelain Doll sitting on the rug
    const dollCanvas = document.createElement('canvas');
    const dollTex = new THREE.CanvasTexture(dollCanvas);
    dollTex.colorSpace = THREE.SRGBColorSpace;
    const dollImg = new Image();
    dollImg.onload = () => {
      dollCanvas.width = dollImg.width;
      dollCanvas.height = dollImg.height;
      const dctx = dollCanvas.getContext('2d');
      dctx.drawImage(dollImg, 0, 0);
      const imgData = dctx.getImageData(0, 0, dollCanvas.width, dollCanvas.height);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const minC = Math.min(r, g, b);
        if (minC > 240) {
          data[i + 3] = 0;
        } else if (minC > 218) {
          data[i + 3] = Math.round(((240 - minC) / 22) * 255);
        }
      }
      dctx.putImageData(imgData, 0, 0);
      dollTex.needsUpdate = true;
    };
    dollImg.src = '/assets/toy_doll.png';

    const dollGroup = new THREE.Group();
    dollGroup.position.set(-5.95, floorY + 0.01, 8.75);
    dollGroup.rotation.y = 0.35;

    const dollShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.28, 16),
      new THREE.MeshBasicMaterial({ color: 0x050403, transparent: true, opacity: 0.55 })
    );
    dollShadow.rotation.x = -Math.PI / 2;
    dollShadow.position.y = 0.004;
    dollGroup.add(dollShadow);

    const dollMat = new THREE.MeshStandardMaterial({
      map: dollTex,
      transparent: true,
      alphaTest: 0.12,
      roughness: 0.85,
      side: THREE.DoubleSide,
    });
    // Primary front plane + subtly angled depth planes for 3D presence from side angles
    const dollFront = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.48), dollMat);
    dollFront.position.set(0, 0.24, 0);
    dollGroup.add(dollFront);

    const dollDepth = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.47), dollMat);
    dollDepth.position.set(0, 0.235, -0.025);
    dollDepth.rotation.y = 0.42;
    dollGroup.add(dollDepth);
    hall.add(dollGroup);

    // 2. Authentic 3D Vintage Painted Wooden Pull-Along Horse on Wheels
    const horseWoodTex = r1TexLoader.load('/assets/toy_horse_tex.jpg');
    horseWoodTex.colorSpace = THREE.SRGBColorSpace;
    horseWoodTex.wrapS = THREE.RepeatWrapping;
    horseWoodTex.wrapT = THREE.RepeatWrapping;
    horseWoodTex.repeat.set(2, 2);

    const horseGroup = new THREE.Group();
    horseGroup.position.set(-5.18, floorY + 0.01, 7.55);
    horseGroup.rotation.y = -0.68;

    const horseBodyMat = new THREE.MeshStandardMaterial({
      map: horseWoodTex,
      roughness: 0.78,
      metalness: 0.04,
    });
    const horseRedWoodMat = new THREE.MeshStandardMaterial({ color: 0x6e231c, roughness: 0.84 });
    const horseSaddleMat = new THREE.MeshStandardMaterial({ color: 0x253b27, roughness: 0.88 });
    const horseTrimMat = new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.86 });
    const juteRopeMat = new THREE.MeshStandardMaterial({ color: 0x876c45, roughness: 0.96 });

    // Wheeled red wooden cart base
    const cartBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.042, 0.2), horseRedWoodMat);
    cartBase.position.set(0, 0.075, 0);
    horseGroup.add(cartBase);

    // 4 3D wooden wheels with protruding hubs
    for (const [wx, wz] of [
      [-0.14, 0.115],
      [0.14, 0.115],
      [-0.14, -0.115],
      [0.14, -0.115],
    ]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.028, 16), horseRedWoodMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.068, wz);
      horseGroup.add(wheel);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.044, 10), horseTrimMat);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(wx, 0.068, wz);
      horseGroup.add(hub);
    }

    // Carved 3D folk-art horse silhouette extruded from side profile
    const hShape = new THREE.Shape();
    hShape.moveTo(-0.14, 0.0);     // Back hoof
    hShape.lineTo(-0.11, 0.11);    // Back leg inner
    hShape.lineTo(-0.04, 0.14);    // Belly back
    hShape.lineTo(0.05, 0.14);     // Belly front
    hShape.lineTo(0.09, 0.0);      // Front hoof back
    hShape.lineTo(0.135, 0.0);     // Front hoof front
    hShape.lineTo(0.105, 0.18);    // Chest
    hShape.lineTo(0.14, 0.28);     // Throat
    hShape.lineTo(0.195, 0.265);   // Snout bottom
    hShape.lineTo(0.21, 0.295);    // Nose
    hShape.lineTo(0.155, 0.35);    // Forehead
    hShape.lineTo(0.145, 0.395);   // Ear tip
    hShape.lineTo(0.115, 0.365);   // Crown
    hShape.lineTo(0.04, 0.235);    // Mane / neck base
    hShape.lineTo(-0.09, 0.23);    // Back / saddle area
    hShape.lineTo(-0.155, 0.18);   // Rump
    hShape.lineTo(-0.175, 0.0);    // Back leg outer
    hShape.closePath();

    const horseCarvedGeo = new THREE.ExtrudeGeometry(hShape, {
      depth: 0.088,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    horseCarvedGeo.translate(0, 0, -0.044);
    const horseCarved = new THREE.Mesh(horseCarvedGeo, horseBodyMat);
    horseCarved.position.set(0, 0.095, 0);
    horseGroup.add(horseCarved);

    // Painted saddle, carved mane, wooden tail & bridle
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.118), horseSaddleMat);
    saddle.position.set(-0.025, 0.325, 0);
    horseGroup.add(saddle);

    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.16, 0.026), horseTrimMat);
    mane.position.set(0.082, 0.39, 0);
    mane.rotation.z = 0.56;
    horseGroup.add(mane);

    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.024, 0.13, 8), horseTrimMat);
    tail.position.set(-0.175, 0.23, 0);
    tail.rotation.z = -0.35;
    horseGroup.add(tail);

    const bridle = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.006, 6, 12), horseRedWoodMat);
    bridle.position.set(0.18, 0.385, 0);
    bridle.rotation.y = Math.PI / 2;
    horseGroup.add(bridle);

    // Pull-along twisted jute rope resting on the floor
    const horseRopeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.21, 0.075, 0),
      new THREE.Vector3(0.32, 0.02, 0.04),
      new THREE.Vector3(0.43, 0.012, -0.03),
      new THREE.Vector3(0.38, 0.012, -0.11),
    ]);
    const horseRope = new THREE.Mesh(new THREE.TubeGeometry(horseRopeCurve, 16, 0.009, 6, false), juteRopeMat);
    horseGroup.add(horseRope);
    hall.add(horseGroup);

    // 3. Authentic 3D Vintage Chipped Wooden Spinning Top (Lattu) with Coiled Jute Rope
    const topTex = r1TexLoader.load('/assets/toy_top_tex.jpg');
    topTex.colorSpace = THREE.SRGBColorSpace;

    const topGroup = new THREE.Group();
    topGroup.position.set(-5.92, floorY + 0.01, 7.32);
    topGroup.rotation.y = 0.55;

    // 3D LatheGeometry profile of a classic Indian wooden lattu
    const lattuPoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.014, 0.035),
      new THREE.Vector2(0.056, 0.095),
      new THREE.Vector2(0.088, 0.145),
      new THREE.Vector2(0.092, 0.175),
      new THREE.Vector2(0.074, 0.205),
      new THREE.Vector2(0.028, 0.225),
      new THREE.Vector2(0.022, 0.26),
      new THREE.Vector2(0.03, 0.275),
      new THREE.Vector2(0.0, 0.28),
    ];
    const lattuBody = new THREE.Mesh(
      new THREE.LatheGeometry(lattuPoints, 24),
      new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.72, metalness: 0.05 })
    );
    // Iron spinning tip at the bottom
    const lattuTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.014, 0.04, 12),
      new THREE.MeshStandardMaterial({ color: 0x3b3834, metalness: 0.82, roughness: 0.32 })
    );
    lattuTip.rotation.x = Math.PI;
    lattuTip.position.y = -0.015;

    const lattuPivot = new THREE.Group();
    lattuPivot.add(lattuBody);
    lattuPivot.add(lattuTip);
    lattuPivot.rotation.z = 1.18;
    lattuPivot.position.set(-0.08, 0.085, 0);
    topGroup.add(lattuPivot);

    // Coiled jute rope wrapped around the neck & resting on the rug
    const topRopeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.02, 0.095, 0.02),
      new THREE.Vector3(0.05, 0.03, 0.04),
      new THREE.Vector3(0.14, 0.012, 0.08),
      new THREE.Vector3(0.22, 0.012, 0.02),
      new THREE.Vector3(0.19, 0.012, -0.07),
      new THREE.Vector3(0.11, 0.012, -0.05),
      new THREE.Vector3(0.15, 0.018, 0.03),
    ]);
    const topRope = new THREE.Mesh(new THREE.TubeGeometry(topRopeCurve, 24, 0.0085, 6, false), juteRopeMat);
    topGroup.add(topRope);
    hall.add(topGroup);

    // Authentic Room 1 Details: Weathered colonial bedside nightstand with burnt candle stub
    const nightstand = new THREE.Group();
    nightstand.position.set(-5.62, floorY, 10.28);
    const nsBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.44), woodMat);
    nsBody.position.y = 0.34;
    nightstand.add(nsBody);
    const nsTop = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.04, 0.5), woodMat);
    nsTop.position.y = 0.66;
    nightstand.add(nsTop);
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.02, 12), brassMat);
    saucer.position.y = 0.69;
    nightstand.add(saucer);
    const candleStub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.028, 0.11, 10),
      new THREE.MeshStandardMaterial({ color: 0xc9be9e, roughness: 0.78 })
    );
    candleStub.position.y = 0.75;
    nightstand.add(candleStub);
    hall.add(nightstand);

    // A couple of dusty fallen storybooks near the bookcase
    for (const [bx, bz, brot, bcol] of [
      [-6.55, 9.85, 0.42, 0x5c1d1d],
      [-6.42, 9.72, -0.35, 0x2c2440],
    ]) {
      const fallenBook = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.045, 0.18),
        new THREE.MeshStandardMaterial({ color: bcol, roughness: 0.9 })
      );
      fallenBook.position.set(bx, floorY + 0.03, bz);
      fallenBook.rotation.y = brot;
      hall.add(fallenBook);
    }

    const r1Light = new THREE.PointLight(0x8899bb, 0.65, 9, 1.8);
    r1Light.position.set(-5.3, floorY + 3.2, 8.5);
    hall.add(r1Light);

    // --- ROOM 2 (Wide Master Bedroom: x -15.4 to -7.8, z 5.5 to 11.8) ---
    // King-sized bed with red bedcover & white sheets; door2 (-9.5, 5.5) sits to the right of the sleeper's legs
    makeRoomBox(-15.4, -7.8, 5.5, 11.8, 'zMin');

    const kingGroup = new THREE.Group();
    // Placed against the far-left wall (head at x = -15.3, feet pointing +X toward -12.6, door at -9.5, 5.5)
    kingGroup.position.set(-14.0, floorY, 9.2);
    kingGroup.rotation.y = Math.PI / 2; // Local +Z faces +X (feet point toward the door side)

    const kWoodMat = new THREE.MeshStandardMaterial({ color: 0x2c1810, roughness: 0.78 });
    const kDarkWoodMat = new THREE.MeshStandardMaterial({ color: 0x1a0e09, roughness: 0.85 });
    const whiteSheetMat = new THREE.MeshStandardMaterial({ color: 0xddd7cb, roughness: 0.88 });
    const redCoverMat = new THREE.MeshStandardMaterial({ color: 0x6b1418, roughness: 0.92 });

    // King bed wooden frame (2.35m wide x 2.65m long, raised on legs so player can hide underneath)
    const kBase = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.14, 2.65), kDarkWoodMat);
    kBase.position.y = 0.42;
    kingGroup.add(kBase);
    for (const [klx, klz] of [
      [-1.08, -1.2],
      [1.08, -1.2],
      [-1.08, 1.2],
      [1.08, 1.2],
    ]) {
      const kLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.038, 0.36, 8), kDarkWoodMat);
      kLeg.position.set(klx, 0.18, klz);
      kingGroup.add(kLeg);
    }

    // Tall carved colonial headboard & footboard
    const kHead = new THREE.Mesh(new THREE.BoxGeometry(2.42, 1.45, 0.14), kWoodMat);
    kHead.position.set(0, 0.75, -1.28);
    kingGroup.add(kHead);

    const kFoot = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.72, 0.12), kWoodMat);
    kFoot.position.set(0, 0.38, 1.28);
    kingGroup.add(kFoot);

    // Corner finials on headboard & footboard
    for (const [fx, fz, fy] of [
      [-1.16, -1.28, 1.56],
      [1.16, -1.28, 1.56],
      [-1.16, 1.28, 0.82],
      [1.16, 1.28, 0.82],
    ]) {
      const fin = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), brassMat);
      fin.position.set(fx, fy, fz);
      kingGroup.add(fin);
    }

    // Crisp white mattress sheets
    const kSheet = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.24, 2.46), whiteSheetMat);
    kSheet.position.set(0, 0.5, 0);
    kingGroup.add(kSheet);

    // Folded-down white top sheet edge
    const kFold = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.09, 0.34), whiteSheetMat);
    kFold.position.set(0, 0.64, -0.52);
    kingGroup.add(kFold);

    // Rich crimson-red bedcover draped over the lower 70% of the king bed
    const kRedCover = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.12, 1.72), redCoverMat);
    kRedCover.position.set(0, 0.63, 0.36);
    kingGroup.add(kRedCover);

    // Twin plump white pillows at the headboard
    for (const px of [-0.55, 0.55]) {
      const kPillow = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.16, 0.48), whiteSheetMat);
      kPillow.position.set(px, 0.7, -0.96);
      kingGroup.add(kPillow);
    }
    hall.add(kingGroup);
    this.hideSpots.push({
      id: 'bed_room2',
      type: 'bed',
      label: 'the king bed',
      localX: -12.6,
      localY: floorY,
      localZ: 9.2,
      insideX: -13.9,
      insideZ: 9.2,
      insideEyeY: floorY + 0.24,
      insideYaw: -Math.PI / 2,
      exitX: -12.15,
      exitZ: 8.4,
    });

    // Matching Nightstands flanking the king bed + dim bedside lamp
    for (const nz of [7.55, 10.85]) {
      const nStand = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 0.62), kWoodMat);
      nStand.position.set(-15.02, floorY + 0.34, nz);
      hall.add(nStand);
    }
    const r2Lamp = new THREE.PointLight(0xffa448, 0.85, 10, 1.7);
    r2Lamp.position.set(-14.9, floorY + 1.1, 7.55);
    hall.add(r2Lamp);

    // Large vintage rug & dresser in the wide bedroom
    const r2Rug = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 2.6),
      new THREE.MeshStandardMaterial({ color: 0x421518, roughness: 0.95 })
    );
    r2Rug.rotation.x = -Math.PI / 2;
    r2Rug.position.set(-11.2, floorY + 0.012, 9.0);
    hall.add(r2Rug);

    const r2Dresser = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.05, 0.65), kWoodMat);
    r2Dresser.position.set(-10.2, floorY + 0.525, 11.35);
    hall.add(r2Dresser);

    // Massive Mansion Window with White Curtains on Room 2 back wall (z = 11.74)
    const r2WinGroup = new THREE.Group();
    r2WinGroup.position.set(-12.2, floorY + 2.25, 11.74);
    r2WinGroup.rotation.y = Math.PI;

    const r2WinFrame = new THREE.Mesh(new THREE.BoxGeometry(2.85, 2.55, 0.14), kWoodMat);
    r2WinGroup.add(r2WinFrame);

    const r2WinGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.55, 2.28),
      new THREE.MeshStandardMaterial({
        color: 0x243a5e,
        emissive: 0x162844,
        emissiveIntensity: 0.85,
        roughness: 0.2,
      })
    );
    r2WinGlass.position.z = 0.075;
    r2WinGroup.add(r2WinGlass);

    for (const mx of [-0.64, 0, 0.64]) {
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.28, 0.05), kWoodMat);
      vBar.position.set(mx, 0, 0.085);
      r2WinGroup.add(vBar);
    }
    for (const my of [-0.58, 0, 0.58]) {
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.05, 0.05), kWoodMat);
      hBar.position.set(0, my, 0.085);
      r2WinGroup.add(hBar);
    }

    // Curtain rod & flowing white curtains flanking both sides
    const r2Rod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 3.65, 8), brassMat);
    r2Rod.rotation.z = Math.PI / 2;
    r2Rod.position.set(0, 1.38, 0.18);
    r2WinGroup.add(r2Rod);

    const whiteCurtainMat = new THREE.MeshStandardMaterial({
      color: 0xdcd7cc,
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    for (const cx of [-1.45, -1.18, 1.18, 1.45]) {
      const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 2.95, 10), whiteCurtainMat);
      fold.position.set(cx, -0.1, 0.16);
      r2WinGroup.add(fold);
    }
    hall.add(r2WinGroup);

    // Antique Mughal Palace & Peacock Portrait hanging directly above the king-sized bed (x = -15.32)
    const palaceTex = new THREE.TextureLoader().load('/assets/palace_painting.jpg');
    const palaceFrameGroup = new THREE.Group();
    const palOuter = new THREE.Mesh(new THREE.BoxGeometry(2.58, 1.72, 0.08), kDarkWoodMat);
    palaceFrameGroup.add(palOuter);
    const palCanvas = new THREE.Mesh(
      new THREE.PlaneGeometry(2.38, 1.54),
      new THREE.MeshStandardMaterial({ map: palaceTex, roughness: 0.8 })
    );
    palCanvas.position.z = 0.045;
    palaceFrameGroup.add(palCanvas);
    palaceFrameGroup.position.set(-15.32, floorY + 2.68, 9.2);
    palaceFrameGroup.rotation.y = Math.PI / 2;
    hall.add(palaceFrameGroup);

    // --- ROOM 3 (Enlarged Haunted Colonial Study with Antique Dolls: x -17.2 to -9.8, z -12.6 to -5.5) ---
    makeRoomBox(-17.2, -9.8, -12.6, -5.5, 'zMax');

    // Rich weathered walnut wood-grain texture + bump for study furniture
    const swCanvas = document.createElement('canvas');
    swCanvas.width = 256;
    swCanvas.height = 256;
    const swctx = swCanvas.getContext('2d');
    swctx.fillStyle = '#2d1a11';
    swctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 2) {
      const v = 24 + Math.floor(Math.random() * 24);
      swctx.fillStyle = `rgb(${v + 18},${v + 4},${Math.max(6, v - 8)})`;
      swctx.fillRect(x, 0, 2, 256);
    }
    for (let s = 0; s < 1400; s++) {
      swctx.fillStyle = 'rgba(10, 6, 4, 0.25)';
      swctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 2);
    }
    const studyWoodTex = new THREE.CanvasTexture(swCanvas);

    const studyWoodMat = new THREE.MeshStandardMaterial({
      map: studyWoodTex,
      bumpMap: studyWoodTex,
      bumpScale: 0.04,
      roughness: 0.72,
    });
    const darkStudyWoodMat = new THREE.MeshStandardMaterial({
      map: studyWoodTex,
      color: 0x8a7568,
      bumpMap: studyWoodTex,
      bumpScale: 0.05,
      roughness: 0.78,
    });

    // Ornate faded Persian study rug
    const srCanvas = document.createElement('canvas');
    srCanvas.width = 256;
    srCanvas.height = 256;
    const srctx = srCanvas.getContext('2d');
    srctx.fillStyle = '#3a1816';
    srctx.fillRect(0, 0, 256, 256);
    srctx.strokeStyle = '#755a34';
    srctx.lineWidth = 10;
    srctx.strokeRect(14, 14, 228, 228);
    srctx.strokeStyle = '#1c1210';
    srctx.lineWidth = 4;
    srctx.strokeRect(28, 28, 200, 200);
    for (let i = 0; i < 2000; i++) {
      srctx.fillStyle = 'rgba(12, 8, 8, 0.28)';
      srctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }
    const studyRugMat = new THREE.MeshStandardMaterial({
      map: new THREE.CanvasTexture(srCanvas),
      roughness: 0.95,
    });

    const studyRug = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.8), studyRugMat);
    studyRug.rotation.x = -Math.PI / 2;
    studyRug.position.set(-13.5, floorY + 0.012, -9.2);
    hall.add(studyRug);

    const texLoader = new THREE.TextureLoader();
    const famTex = texLoader.load('/assets/family_portrait.jpg');
    const pupTex = texLoader.load('/assets/puppet_portrait.jpg');
    const studyArtTex = texLoader.load('/assets/study_art.png');

    const makeFramedArt = (w, h, tex) => {
      const fg = new THREE.Group();
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.14, h + 0.14, 0.06),
        new THREE.MeshStandardMaterial({ color: 0x3b2816, roughness: 0.65 })
      );
      fg.add(frame);
      const art = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78 })
      );
      art.position.z = 0.035;
      fg.add(art);
      return fg;
    };

    // 1. Left-Side Study Desk (x = -10.65, z = -9.5) with sculpted oil lamp, candle, books, quill & high-back chair
    const deskGroup = new THREE.Group();
    deskGroup.position.set(-10.65, floorY, -9.5);

    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 2.4), studyWoodMat);
    deskTop.position.y = 0.82;
    deskGroup.add(deskTop);
    for (const dz of [-0.9, 0.9]) {
      const ped = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.8, 0.5), darkStudyWoodMat);
      ped.position.set(0, 0.4, dz);
      deskGroup.add(ped);
      // Drawer handles facing room
      for (const dy of [0.24, 0.56]) {
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), brassMat);
        knob.position.set(-0.54, dy, dz);
        deskGroup.add(knob);
      }
    }

    // Sculpted Hurricane Glass Oil Lamp on desk
    const lampPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.1, 0.0),
      new THREE.Vector2(0.07, 0.06),
      new THREE.Vector2(0.11, 0.14),
      new THREE.Vector2(0.06, 0.19),
    ];
    const lampBase = new THREE.Mesh(new THREE.LatheGeometry(lampPts, 16), brassMat);
    lampBase.position.set(0.08, 0.86, -0.45);
    deskGroup.add(lampBase);

    const globePts = [
      new THREE.Vector2(0.055, 0.19),
      new THREE.Vector2(0.095, 0.27),
      new THREE.Vector2(0.065, 0.37),
      new THREE.Vector2(0.048, 0.44),
    ];
    const lampGlobe = new THREE.Mesh(
      new THREE.LatheGeometry(globePts, 16),
      new THREE.MeshStandardMaterial({
        color: 0xffe4b5,
        emissive: 0xff9a2e,
        emissiveIntensity: 0.85,
        transparent: true,
        opacity: 0.58,
        roughness: 0.15,
      })
    );
    lampGlobe.position.set(0.08, 0.86, -0.45);
    deskGroup.add(lampGlobe);

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.02, 0.065, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd275 })
    );
    flame.position.set(0.08, 1.12, -0.45);
    deskGroup.add(flame);

    const deskLampLight = new THREE.PointLight(0xff9b36, 2.3, 8.5, 1.7);
    deskLampLight.position.set(-0.05, 1.25, -0.45);
    deskGroup.add(deskLampLight);

    // Stacked antique leather books, open ledger, feather quill & framed photos
    for (let b = 0; b < 4; b++) {
      const sBook = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.055, 0.24),
        new THREE.MeshStandardMaterial({ color: b % 2 === 0 ? 0x4a1d19 : 0x263322, roughness: 0.88 })
      );
      sBook.position.set(0.22, 0.89 + b * 0.058, -0.85);
      sBook.rotation.y = (b - 1.5) * 0.09;
      deskGroup.add(sBook);
    }
    const ledger = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.025, 0.5),
      new THREE.MeshStandardMaterial({ color: 0xb8aa8e, roughness: 0.92 })
    );
    ledger.position.set(-0.1, 0.87, 0.05);
    ledger.rotation.y = 0.14;
    deskGroup.add(ledger);

    const quill = new THREE.Mesh(
      new THREE.ConeGeometry(0.015, 0.24, 6),
      new THREE.MeshStandardMaterial({ color: 0xd8d2c5, roughness: 0.7 })
    );
    quill.position.set(-0.02, 1.0, 0.44);
    quill.rotation.z = -0.35;
    deskGroup.add(quill);

    for (const [fx, fz, t] of [[0.34, -0.2, famTex], [0.28, 0.5, pupTex]]) {
      const miniPic = makeFramedArt(0.24, 0.3, t);
      miniPic.position.set(fx, 1.04, fz);
      miniPic.rotation.y = -Math.PI / 2 - 0.3;
      deskGroup.add(miniPic);
    }

    // Carved high-back wooden study chair tucked beside the desk
    const chair = new THREE.Group();
    chair.position.set(-0.8, 0, 0.1);
    const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.07, 0.56), studyWoodMat);
    cSeat.position.y = 0.48;
    chair.add(cSeat);
    const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.74, 0.52), studyWoodMat);
    cBack.position.set(-0.24, 0.86, 0);
    chair.add(cBack);
    for (const [lx, lz] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) {
      const cLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.48, 6), darkStudyWoodMat);
      cLeg.position.set(lx, 0.24, lz);
      chair.add(cLeg);
    }
    deskGroup.add(chair);
    hall.add(deskGroup);

    // Floating wall shelf with books & framed artwork on the left study wall (x = -9.85)
    const wallShelf = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.07, 2.2), studyWoodMat);
    wallShelf.position.set(-10.02, floorY + 2.85, -9.5);
    hall.add(wallShelf);
    for (let bz = -10.4; bz <= -8.6; bz += 0.11) {
      const wb = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.3 + Math.random() * 0.1, 0.075),
        new THREE.MeshStandardMaterial({ color: bz % 0.22 < 0.11 ? 0x4b211d : 0x263327, roughness: 0.9 })
      );
      wb.position.set(-10.02, floorY + 3.05, bz);
      hall.add(wb);
    }
    // Study room wall above desk now holds the larger puppet_portrait moved from the gallery wall

    // 2. Tall Multi-Pane Moonlit Window with Patterned Curtains on the Back Wall (x = -11.5, z = -12.54)
    const stWinGroup = new THREE.Group();
    stWinGroup.position.set(-11.5, floorY + 2.15, -12.54);
    const stWinFrame = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.38, 0.12), darkStudyWoodMat);
    stWinGroup.add(stWinFrame);
    const stWinGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(1.24, 2.14),
      new THREE.MeshStandardMaterial({
        color: 0x2a456e,
        emissive: 0x1b3254,
        emissiveIntensity: 0.95,
        roughness: 0.2,
      })
    );
    stWinGlass.position.z = 0.065;
    stWinGroup.add(stWinGlass);
    for (const mx of [-0.22, 0.22]) {
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.14, 0.04), darkStudyWoodMat);
      vBar.position.set(mx, 0, 0.075);
      stWinGroup.add(vBar);
    }
    for (const my of [-0.6, -0.2, 0.2, 0.6]) {
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.04, 0.04), darkStudyWoodMat);
      hBar.position.set(0, my, 0.075);
      stWinGroup.add(hBar);
    }
    // Patterned damask curtains + iron curtain rod
    const rodMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.1, 8), darkStudyWoodMat);
    rodMesh.rotation.z = Math.PI / 2;
    rodMesh.position.set(0, 1.28, 0.16);
    stWinGroup.add(rodMesh);

    const cCanvas = document.createElement('canvas');
    cCanvas.width = 128;
    cCanvas.height = 128;
    const cctx2 = cCanvas.getContext('2d');
    cctx2.fillStyle = '#4e453b';
    cctx2.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 90; i++) {
      cctx2.fillStyle = i % 2 === 0 ? 'rgba(30, 24, 20, 0.45)' : 'rgba(110, 96, 80, 0.35)';
      cctx2.beginPath();
      cctx2.arc(Math.random() * 128, Math.random() * 128, 4, 0, Math.PI * 2);
      cctx2.fill();
    }
    const curtainMat = new THREE.MeshStandardMaterial({
      map: new THREE.CanvasTexture(cCanvas),
      roughness: 0.94,
    });
    for (const cx of [-0.82, 0.82]) {
      const curt = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.22, 2.55, 12), curtainMat);
      curt.position.set(cx, -0.02, 0.14);
      stWinGroup.add(curt);
    }
    const moonBeam = new THREE.SpotLight(0x88b2f0, 2.8, 11, Math.PI / 4.5, 0.6, 1.4);
    moonBeam.position.set(-11.5, floorY + 2.8, -12.0);
    moonBeam.target.position.set(-12.2, floorY, -9.2);
    hall.add(moonBeam);
    hall.add(moonBeam.target);
    hall.add(stWinGroup);

    // 3. Massive Tall Dark-Wood Openable Wardrobe/Armoire (x = -13.9, z = -12.05) with Scary Puppet inside (O key)
    const wardrobe = new THREE.Group();
    wardrobe.position.set(-13.9, floorY, -12.05);
    const cupboardInnerMat = new THREE.MeshStandardMaterial({ color: 0x100a07, roughness: 0.92 });

    // Hollow cupboard carcass (left, right, back, top, bottom, middle shelf)
    for (const sx of [-1.14, 1.14]) {
      const sideW = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.48, 0.92), darkStudyWoodMat);
      sideW.position.set(sx, 1.24, 0);
      wardrobe.add(sideW);
    }
    const backW = new THREE.Mesh(new THREE.BoxGeometry(2.38, 2.48, 0.08), cupboardInnerMat);
    backW.position.set(0, 1.24, -0.42);
    wardrobe.add(backW);
    const topW = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.12, 0.92), darkStudyWoodMat);
    topW.position.set(0, 2.42, 0);
    wardrobe.add(topW);
    const botW = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.16, 0.92), darkStudyWoodMat);
    botW.position.set(0, 0.08, 0);
    wardrobe.add(botW);
    const midShelf = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 0.84), darkStudyWoodMat);
    midShelf.position.set(0, 0.72, -0.02);
    wardrobe.add(midShelf);

    // Load the main scary object: objects/indian-doll.glb seated/standing in the middle of the cupboard
    const dollAnchor = new THREE.Group();
    dollAnchor.position.set(-13.9, floorY + 0.74, -11.97);
    this.studyDollAnchor = dollAnchor;
    this.studyDollState = 'cupboard';
    this.studyFloorY = floorY;
    hall.add(dollAnchor);
    this.loader
      .loadAsync('/objects/indian-doll.glb')
      .then((gltf) => {
        const doll = gltf.scene;
        const box = new THREE.Box3().setFromObject(doll);
        const size = new THREE.Vector3();
        box.getSize(size);
        const targetH = 1.28;
        const maxDim = Math.max(0.01, size.y);
        const scale = targetH / maxDim;
        doll.scale.setScalar(scale);

        const scaledBox = new THREE.Box3().setFromObject(doll);
        const center = new THREE.Vector3();
        scaledBox.getCenter(center);
        doll.position.set(-center.x, -scaledBox.min.y, -center.z);
        dollAnchor.add(doll);
      })
      .catch((err) => {
        console.warn('Could not load indian-doll.glb:', err);
      });

    // Dramatic eerie interior spotlight on the puppet (activates when cupboard opens)
    const cupLight = new THREE.PointLight(0xd9c29c, 0, 3.6, 1.8);
    cupLight.position.set(0, 2.18, 0.32);
    this.studyCupboardLight = cupLight;
    wardrobe.add(cupLight);

    const handleMat = new THREE.MeshStandardMaterial({ color: 0x7c7e82, metalness: 0.7, roughness: 0.35 });

    // Left Hinged Cupboard Door
    const leftDoorPivot = new THREE.Group();
    leftDoorPivot.position.set(-1.09, 0, 0.45);
    this.studyLeftDoorPivot = leftDoorPivot;
    const cupLBase = new THREE.Mesh(new THREE.BoxGeometry(1.08, 2.26, 0.05), darkStudyWoodMat);
    cupLBase.position.set(0.54, 1.24, 0);
    leftDoorPivot.add(cupLBase);
    const lPanel = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.02, 0.04), studyWoodMat);
    lPanel.position.set(0.54, 1.24, 0.02);
    leftDoorPivot.add(lPanel);
    const lHandle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.06), handleMat);
    lHandle.position.set(0.96, 1.22, 0.045);
    leftDoorPivot.add(lHandle);
    wardrobe.add(leftDoorPivot);

    // Right Hinged Cupboard Door (with vintage portrait pinned to it)
    const rightDoorPivot = new THREE.Group();
    rightDoorPivot.position.set(1.09, 0, 0.45);
    this.studyRightDoorPivot = rightDoorPivot;
    const rBase = new THREE.Mesh(new THREE.BoxGeometry(1.08, 2.26, 0.05), darkStudyWoodMat);
    rBase.position.set(-0.54, 1.24, 0);
    rightDoorPivot.add(rBase);
    const rPanel = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.02, 0.04), studyWoodMat);
    rPanel.position.set(-0.54, 1.24, 0.02);
    rightDoorPivot.add(rPanel);
    const rHandle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.06), handleMat);
    rHandle.position.set(-0.96, 1.22, 0.045);
    rightDoorPivot.add(rHandle);
    const doorPoster = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.56),
      new THREE.MeshStandardMaterial({ map: pupTex, roughness: 0.9 })
    );
    doorPoster.position.set(-0.47, 1.65, 0.048);
    rightDoorPivot.add(doorPoster);
    wardrobe.add(rightDoorPivot);

    // Framed Gothic Mansion painting above the wardrobe
    const gothPic = makeFramedArt(1.15, 1.32, studyArtTex);
    gothPic.position.set(0, 3.35, -0.45);
    wardrobe.add(gothPic);

    // Porcelain Doll Face Canvas Texture (eyes, brows, lips)
    const dfCanvas = document.createElement('canvas');
    dfCanvas.width = 128;
    dfCanvas.height = 128;
    const dfctx = dfCanvas.getContext('2d');
    dfctx.fillStyle = '#c2ad96';
    dfctx.fillRect(0, 0, 128, 128);
    dfctx.fillStyle = '#14100e';
    dfctx.beginPath();
    dfctx.arc(46, 56, 7, 0, Math.PI * 2);
    dfctx.arc(82, 56, 7, 0, Math.PI * 2);
    dfctx.fill();
    dfctx.fillStyle = '#ffffff';
    dfctx.fillRect(44, 53, 2, 2);
    dfctx.fillRect(80, 53, 2, 2);
    dfctx.strokeStyle = '#3b241c';
    dfctx.lineWidth = 3;
    dfctx.beginPath();
    dfctx.moveTo(36, 42);
    dfctx.lineTo(54, 44);
    dfctx.moveTo(74, 44);
    dfctx.lineTo(92, 42);
    dfctx.stroke();
    dfctx.fillStyle = '#6b2224';
    dfctx.fillRect(56, 78, 16, 5);
    const dollFaceTex = new THREE.CanvasTexture(dfCanvas);
    const dollFaceMat = new THREE.MeshStandardMaterial({ map: dollFaceTex, roughness: 0.72 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.92 });

    // Detailed Sitting Antique Dolls perched on top of the wardrobe
    const makeSittingDoll = (xOff, dressColor, scale = 1, hasCrown = false) => {
      const d = new THREE.Group();
      d.position.set(xOff, 2.48, 0.22);
      d.scale.setScalar(scale);
      const dMat = new THREE.MeshStandardMaterial({ color: dressColor, roughness: 0.85 });

      const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.38, 12), dMat);
      skirt.position.y = 0.19;
      d.add(skirt);
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.18, 10), dMat);
      torso.position.y = 0.42;
      d.add(torso);

      // Arms
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022, 0.018, 0.22, 6),
          new THREE.MeshStandardMaterial({ color: 0xc2ad96, roughness: 0.8 })
        );
        arm.position.set(side * 0.1, 0.38, 0.04);
        arm.rotation.z = side * 0.35;
        arm.rotation.x = -0.3;
        d.add(arm);
      }

      // Head with painted face + dark hair cap
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 14), dollFaceMat);
      head.position.y = 0.58;
      head.rotation.y = -Math.PI / 2;
      d.add(head);

      const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
      hairCap.position.set(0, 0.6, -0.01);
      d.add(hairCap);

      if (hasCrown) {
        const crown = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.13, 6), brassMat);
        crown.position.y = 0.72;
        d.add(crown);
      }
      for (const lx of [-0.05, 0.05]) {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.024, 0.02, 0.26, 6),
          new THREE.MeshStandardMaterial({ color: 0xc2ad96, roughness: 0.8 })
        );
        leg.position.set(lx, -0.06, 0.22);
        leg.rotation.x = 0.45;
        d.add(leg);
      }
      wardrobe.add(d);
    };

    makeSittingDoll(-0.84, 0xa8a095, 0.92, false);
    makeSittingDoll(-0.46, 0x4b3b2c, 0.65, false);
    makeSittingDoll(-0.08, 0x8a181a, 1.25, true);
    makeSittingDoll(0.34, 0x2c3329, 0.85, false);
    makeSittingDoll(0.6, 0x8a7d6c, 0.62, false);

    // Detailed Large Teddy Bear with snout, eyes & red bowtie
    const bear = new THREE.Group();
    bear.position.set(0.9, 2.48, 0.16);
    const furMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.95 });
    const bBody = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), furMat);
    bBody.scale.set(1, 1.2, 0.9);
    bBody.position.y = 0.24;
    bear.add(bBody);
    const bHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), furMat);
    bHead.position.y = 0.56;
    bear.add(bHead);
    const bSnout = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x8a6849, roughness: 0.9 })
    );
    bSnout.position.set(0, 0.52, 0.14);
    bear.add(bSnout);
    const bow = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.05, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x6b1818, roughness: 0.8 })
    );
    bow.position.set(0, 0.4, 0.16);
    bear.add(bow);
    for (const ex of [-0.12, 0.12]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), furMat);
      ear.position.set(ex, 0.69, 0);
      bear.add(ear);
      const bEye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), hairMat);
      bEye.position.set(ex * 0.45, 0.6, 0.14);
      bear.add(bEye);
    }
    wardrobe.add(bear);
    hall.add(wardrobe);

    // 4. Right-Side Small Colonial Bed with Plaid Quilt & Framed Wall Art (x = -16.15, z = -10.8)
    const pqCanvas = document.createElement('canvas');
    pqCanvas.width = 128;
    pqCanvas.height = 128;
    const pqctx = pqCanvas.getContext('2d');
    pqctx.fillStyle = '#4a1b1d';
    pqctx.fillRect(0, 0, 128, 128);
    pqctx.strokeStyle = 'rgba(22, 18, 16, 0.65)';
    pqctx.lineWidth = 6;
    for (let i = 0; i < 128; i += 24) {
      pqctx.beginPath();
      pqctx.moveTo(i, 0);
      pqctx.lineTo(i, 128);
      pqctx.moveTo(0, i);
      pqctx.lineTo(128, i);
      pqctx.stroke();
    }
    const plaidTex = new THREE.CanvasTexture(pqCanvas);
    plaidTex.wrapS = THREE.RepeatWrapping;
    plaidTex.wrapT = THREE.RepeatWrapping;
    plaidTex.repeat.set(3, 4);

    const r3Bed = new THREE.Group();
    r3Bed.position.set(-16.15, floorY, -10.8);
    const r3Frame = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.34, 2.25), darkStudyWoodMat);
    r3Frame.position.y = 0.2;
    r3Bed.add(r3Frame);
    const r3Head = new THREE.Mesh(new THREE.BoxGeometry(1.58, 1.05, 0.1), studyWoodMat);
    r3Head.position.set(0, 0.55, -1.12);
    r3Bed.add(r3Head);
    const r3Quilt = new THREE.Mesh(
      new THREE.BoxGeometry(1.48, 0.22, 2.1),
      new THREE.MeshStandardMaterial({ map: plaidTex, roughness: 0.94 })
    );
    r3Quilt.position.set(0, 0.44, 0.02);
    r3Bed.add(r3Quilt);
    const r3Pillow = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.14, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x827868, roughness: 0.92 })
    );
    r3Pillow.position.set(0, 0.58, -0.82);
    r3Bed.add(r3Pillow);
    hall.add(r3Bed);

    // Single Haunted Portrait on the right study wall (x = -17.15), swaps on eye-blink
    const girlDollNormalTex = texLoader.load('/assets/girl_with_doll.png');
    girlDollNormalTex.colorSpace = THREE.SRGBColorSpace;
    const girlDollHorrorTex = texLoader.load('/assets/girl_with_doll_horror.png');
    girlDollHorrorTex.colorSpace = THREE.SRGBColorSpace;
    this.girlDollNormalTex = girlDollNormalTex;
    this.girlDollHorrorTex = girlDollHorrorTex;

    const rPicGroup = new THREE.Group();
    const rPicW = 1.05;
    const rPicH = 1.32;
    const rPicFrame = new THREE.Mesh(
      new THREE.BoxGeometry(rPicW + 0.14, rPicH + 0.14, 0.06),
      darkStudyWoodMat
    );
    rPicGroup.add(rPicFrame);

    const rPicMat = new THREE.MeshStandardMaterial({
      map: girlDollNormalTex,
      roughness: 0.72,
    });
    this.studyDollPortraitMat = rPicMat;
    const rPicCanvas = new THREE.Mesh(new THREE.PlaneGeometry(rPicW, rPicH), rPicMat);
    rPicCanvas.position.z = 0.036;
    rPicGroup.add(rPicCanvas);

    rPicGroup.rotation.y = Math.PI / 2;
    rPicGroup.position.set(-17.15, floorY + 2.15, -9.6);
    this.studyDollPortraitPos = new THREE.Vector3(-17.15, floorY + 2.15, -9.6);
    hall.add(rPicGroup);

    // Hanging wrought-iron chandelier in the center of the study
    const stChand = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.03, 8, 16), darkStudyWoodMat);
    stChand.rotation.x = Math.PI / 2;
    stChand.position.set(-13.5, roomCeilY - 0.85, -9.2);
    hall.add(stChand);
    const stAmbient = new THREE.PointLight(0x8fa4c8, 0.45, 12, 1.6);
    stAmbient.position.set(-13.5, roomCeilY - 1.0, -9.2);
    hall.add(stAmbient);

    // --- ROOM 4: HAUNTED PUJA ROOM (Back wall: x: -24.5 to -19.0, z: -5.2 to +0.2) ---
    // Centered at z = -2.5 matching the doorway behind the staircase
    const pujaTexLoader = new THREE.TextureLoader();
    const pujaWallMat = wallMat;
    const pujaFloorMat = new THREE.MeshStandardMaterial({ color: 0x1a1714, roughness: 0.72, metalness: 0.04 });
    const pujaBeamMat = new THREE.MeshStandardMaterial({ color: 0x1d120b, roughness: 0.85 });

    // Custom room shell for Puja Room
    const pCeilY = floorY + 3.65;
    const pWallH = pCeilY - floorY;
    const pFloor = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.4), pujaFloorMat);
    pFloor.rotation.x = -Math.PI / 2;
    pFloor.position.set(-21.75, floorY, -2.5);
    hall.add(pFloor);
    const pCeil = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.4), pujaBeamMat);
    pCeil.rotation.x = Math.PI / 2;
    pCeil.position.set(-21.75, pCeilY, -2.5);
    hall.add(pCeil);
    for (let bx = -24.0; bx <= -19.5; bx += 1.1) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 5.4), pujaBeamMat);
      beam.position.set(bx, pCeilY - 0.1, -2.5);
      hall.add(beam);
    }
    const pBack = new THREE.Mesh(new THREE.PlaneGeometry(5.4, pWallH), pujaWallMat);
    pBack.rotation.y = Math.PI / 2;
    pBack.position.set(-24.5, floorY + pWallH * 0.5, -2.5);
    hall.add(pBack);
    const pLeft = new THREE.Mesh(new THREE.PlaneGeometry(5.5, pWallH), pujaWallMat);
    pLeft.position.set(-21.75, floorY + pWallH * 0.5, -5.2);
    hall.add(pLeft);
    const pRight = new THREE.Mesh(new THREE.PlaneGeometry(5.5, pWallH), pujaWallMat);
    pRight.rotation.y = Math.PI;
    pRight.position.set(-21.75, floorY + pWallH * 0.5, 0.2);
    hall.add(pRight);
    // Front wall around doorway (-19.0, z: -2.5)
    for (const [z0, z1] of [[-5.2, -3.3], [-1.7, 0.2]]) {
      const seg = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, pWallH), pujaWallMat);
      seg.rotation.y = -Math.PI / 2;
      seg.position.set(-19.02, floorY + pWallH * 0.5, (z0 + z1) * 0.5);
      hall.add(seg);
    }

    // Woven Floor Mat with Red Border leading to the Altar
    const matCanvas = document.createElement('canvas');
    matCanvas.width = 256;
    matCanvas.height = 128;
    const mCtx = matCanvas.getContext('2d');
    mCtx.fillStyle = '#521412';
    mCtx.fillRect(0, 0, 256, 128);
    mCtx.fillStyle = '#2d2319';
    mCtx.fillRect(10, 10, 236, 108);
    mCtx.strokeStyle = 'rgba(15, 10, 7, 0.65)';
    for (let y = 12; y < 118; y += 4) {
      mCtx.beginPath();
      mCtx.moveTo(10, y);
      mCtx.lineTo(246, y);
      mCtx.stroke();
    }
    const matTex = new THREE.CanvasTexture(matCanvas);
    const pujaMat = new THREE.Mesh(
      new THREE.BoxGeometry(3.1, 0.02, 1.55),
      new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.94 })
    );
    pujaMat.position.set(-21.3, floorY + 0.01, -2.5);
    hall.add(pujaMat);

    // Photorealistic Carved Wooden Shrine & Goddess Kali Idol against back wall (x = -24.18, z = -2.5)
    const shrineGroup = new THREE.Group();
    shrineGroup.position.set(-24.18, floorY, -2.5);
    const shrineWoodMat = new THREE.MeshStandardMaterial({ color: 0x3b2112, roughness: 0.78 });
    const vermilionMat = new THREE.MeshStandardMaterial({ color: 0x991814, roughness: 0.85 });
    const pujaBrassMat = new THREE.MeshStandardMaterial({ color: 0xc29338, metalness: 0.82, roughness: 0.28 });

    const kaliShrineTex = pujaTexLoader.load('/assets/kali_shrine.jpg');
    const shrineBacking = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.88, 2.52), shrineWoodMat);
    shrineBacking.position.set(-0.08, 1.46, 0);
    shrineGroup.add(shrineBacking);

    const shrineArt = new THREE.Mesh(
      new THREE.PlaneGeometry(2.34, 2.68),
      new THREE.MeshStandardMaterial({ map: kaliShrineTex, color: 0x85786c, roughness: 0.72 })
    );
    shrineArt.rotation.y = Math.PI / 2;
    shrineArt.position.set(0.02, 1.46, 0);
    shrineGroup.add(shrineArt);

    // 3D Altar Shelf & Side Framing Columns
    const altarBase = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 2.48), shrineWoodMat);
    altarBase.position.set(0.22, 0.42, 0);
    shrineGroup.add(altarBase);
    for (const cz of [-1.22, 1.22]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.88, 0.14), shrineWoodMat);
      col.position.set(0.05, 1.46, cz);
      shrineGroup.add(col);
    }
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 2.64), shrineWoodMat);
    canopy.position.set(0.08, 2.86, 0);
    shrineGroup.add(canopy);

    // Warm dim altar diya PointLight
    const altarLight = new THREE.PointLight(0xff8c2b, 0.52, 5.5, 1.9);
    altarLight.position.set(0.85, 1.55, 0);
    this.pujaLights.push(altarLight);
    shrineGroup.add(altarLight);
    hall.add(shrineGroup);

    // Tall Brass Standing Lamp (Pradeep) to the left of the altar
    const lampGroup = new THREE.Group();
    lampGroup.position.set(-23.35, floorY, -3.95);
    const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.12, 12), pujaBrassMat);
    lBase.position.y = 0.06;
    lampGroup.add(lBase);
    const lStem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.055, 1.25, 10), pujaBrassMat);
    lStem.position.y = 0.72;
    lampGroup.add(lStem);
    const lBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.06, 0.1, 12), pujaBrassMat);
    lBowl.position.y = 1.36;
    lampGroup.add(lBowl);
    const lFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.035, 0.1, 8),
      new THREE.MeshStandardMaterial({ color: 0xffc266, emissive: 0xff9224, emissiveIntensity: 1.6 })
    );
    lFlame.position.y = 1.44;
    lampGroup.add(lFlame);
    if (!this.isMobile) {
      const lampLight = new THREE.PointLight(0xff9430, 0.45, 5.8, 2.0);
      lampLight.position.y = 1.55;
      this.pujaLights.push(lampLight);
      lampGroup.add(lampLight);
    }
    hall.add(lampGroup);

    // Brass Offering Thali with red & white flowers in front of the altar
    const thali = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.03, 16), pujaBrassMat);
    thali.position.set(-23.05, floorY + 0.015, -2.5);
    hall.add(thali);
    for (let f = 0; f < 5; f++) {
      const fl = new THREE.Mesh(
        new THREE.SphereGeometry(0.04, 6, 6),
        f % 2 === 0 ? vermilionMat : new THREE.MeshStandardMaterial({ color: 0xe6dfd3, roughness: 0.7 })
      );
      fl.position.set(-23.05 + (f - 2) * 0.04, floorY + 0.045, -2.5 + ((f % 3) - 1) * 0.05);
      hall.add(fl);
    }

    // Antique Dark Bronze Hanging Temple Bell in front of the shrine (ringable via Ctrl+2)
    const pujaBronzeMat = new THREE.MeshStandardMaterial({ color: 0x5c3b1c, metalness: 0.8, roughness: 0.45 });
    const bellGroup = new THREE.Group();
    bellGroup.position.set(-22.5, pCeilY, -2.5);
    this.pujaBellPivot = bellGroup;
    const bChain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.15, 6), pujaBronzeMat);
    bChain.position.y = -0.575;
    bellGroup.add(bChain);

    const bY = -1.38;
    const bellCanvas = document.createElement('canvas');
    bellCanvas.width = 512;
    bellCanvas.height = 512;
    const bellTex = new THREE.CanvasTexture(bellCanvas);
    const bellImg = new Image();
    bellImg.onload = () => {
      const bCtx = bellCanvas.getContext('2d');
      bCtx.drawImage(bellImg, 0, 0, 512, 512);
      const imgData = bCtx.getImageData(0, 0, 512, 512);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] + d[i + 1] + d[i + 2] < 30) {
          d[i + 3] = 0;
        }
      }
      bCtx.putImageData(imgData, 0, 0);
      bellTex.needsUpdate = true;
    };
    bellImg.src = '/assets/temple_bell.jpg';

    const bellMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.62),
      new THREE.MeshStandardMaterial({
        map: bellTex,
        color: 0x6b4722,
        metalness: 0.78,
        roughness: 0.48,
        transparent: true,
        alphaTest: 0.12,
        side: THREE.DoubleSide,
      })
    );
    bellMesh.rotation.y = Math.PI / 2;
    bellMesh.position.y = bY;
    bellGroup.add(bellMesh);
    hall.add(bellGroup);

    // Fixed Puja Room Shelf (with the golden sun medallion amulet in Drawer 2)
    this.shelfInstances = [];
    this.collectibleArtifacts = [];
    this.manuscriptPickups = [];
    const pujaShelf = this._createThreeDrawerShelf({ hasAmulet: true, texLoader: pujaTexLoader });
    pujaShelf.group.position.set(-21.15, floorY, -0.18);
    hall.add(pujaShelf.group);
    this.pujaDrawers = pujaShelf.drawers;
    const pujaShelfEntry = {
      localX: -21.15,
      localY: floorY,
      localZ: -0.18,
      drawers: pujaShelf.drawers,
    };
    this.shelfInstances.push(pujaShelfEntry);
    if (pujaShelf.amuletMesh) {
      pujaShelf.amuletMesh.userData.collectibleArtifactId = 'amulet';
      this.collectibleArtifacts.push({
        id: 'amulet',
        name: 'Sun Medallion Amulet',
        shelf: pujaShelfEntry,
        drawerIndex: 1,
        mesh: pujaShelf.amuletMesh,
        collected: false,
      });
    }

    // Manuscript 3 (Leaf Manuscript) exclusively in a random drawer of the Puja Room shelf
    const pujaMsDrawerIdx = Math.floor(Math.random() * 3);
    const ms3Mesh = this._createManuscriptInDrawer(
      pujaTexLoader,
      '/assets/manuscript_3.jpg',
      'manuscript_3',
      'Tantric Leaf Manuscript'
    );
    ms3Mesh.position.set(pujaMsDrawerIdx === 1 ? -0.36 : 0, -0.088, -0.04);
    pujaShelf.drawers[pujaMsDrawerIdx].group.add(ms3Mesh);
    this.manuscriptPickups.push({
      id: 'manuscript_3',
      title: 'Tantric Leaf Manuscript',
      src: '/assets/manuscript_3.jpg',
      mesh: ms3Mesh,
      shelf: pujaShelfEntry,
      drawerIndex: pujaMsDrawerIdx,
    });

    // Fixed 3-drawer shelves in the requested locations (all openable via keys 1, 2, 3)
    const topY = floorY + 3.74;
    const clockX = this.clockObject ? this.clockObject.position.x + 0.1 : 4.65;
    const clockZ = this.clockObject ? this.clockObject.position.z - 1.5 : -3.8;
    const extraShelfSpots = [
      // 1. Opening between Room 1 & Room 2 doors on the ground-floor left wall
      { x: -7.5, y: floorY, z: 5.18, rotY: 0 },
      // 2. Empty space beside the bed & nightstand in Room 2 (Master Bedroom)
      { x: -15.05, y: floorY, z: 6.35, rotY: -Math.PI / 2 },
      // 3. Just beside the Grandfather Clock near the front entrance
      { x: clockX, y: floorY, z: clockZ, rotY: Math.PI / 2 },
      // 4. Shifted into the Blocked Room against the z = 5.52 wall (next to the door frame, facing into room)
      { x: -8.45, y: topY, z: 5.85, rotY: Math.PI },
    ];
    const extraShelves = [];
    for (const spot of extraShelfSpots) {
      const extraShelf = this._createThreeDrawerShelf({
        hasAmulet: false,
        skipDefaultProps: true,
        texLoader: pujaTexLoader,
      });
      extraShelf.group.position.set(spot.x, spot.y, spot.z);
      extraShelf.group.rotation.y = spot.rotY;
      hall.add(extraShelf.group);
      const shelfEntry = {
        localX: spot.x,
        localY: spot.y,
        localZ: spot.z,
        drawers: extraShelf.drawers,
      };
      this.shelfInstances.push(shelfEntry);
      extraShelves.push(shelfEntry);
    }

    // Rule: Each of the 4 non-Puja shelves gets 1 of the 4 artifacts in a random drawer
    const ritualArtifacts = [
      { id: 'ash_bowl', name: 'Ritual Black Ash Bowl', mesh: this._createRitualAshBowlArtifact(pujaTexLoader) },
      { id: 'bronze_lighter', name: 'Antique Bronze Lighter', mesh: this._createBronzeLighterArtifact(pujaTexLoader) },
      { id: 'sindoor_box', name: 'Carved Brass Ritual Box', mesh: this._createCarvedSindoorBoxArtifact(pujaTexLoader) },
      { id: 'puppet_cross', name: 'Puppet Cross-Controller', mesh: this._createPuppetCrossArtifact() },
    ];
    for (let i = ritualArtifacts.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ritualArtifacts[i], ritualArtifacts[j]] = [ritualArtifacts[j], ritualArtifacts[i]];
    }

    const remainingDrawerSlots = [];
    this.ritualKeys = [];
    extraShelves.forEach((shelfEntry, sIdx) => {
      const chosenDrawerIdx = Math.floor(Math.random() * 3);
      const art = ritualArtifacts[sIdx];
      if (art) {
        art.mesh.userData.collectibleArtifactId = art.id;
        art.mesh.position.set(0, -0.09, -0.05);
        shelfEntry.drawers[chosenDrawerIdx].group.add(art.mesh);
        this.collectibleArtifacts.push({
          id: art.id,
          name: art.name,
          shelf: shelfEntry,
          drawerIndex: chosenDrawerIdx,
          mesh: art.mesh,
          collected: false,
        });
      }
      // Lock the artifact drawer on the left-wall shelf (sIdx 0 -> Silver Key) and clock-side shelf (sIdx 2 -> Gold Key)
      if (sIdx === 0 || sIdx === 2) {
        const keyId = sIdx === 0 ? 'silver' : 'gold';
        const drawer = shelfEntry.drawers[chosenDrawerIdx];
        drawer.lockedByKey = keyId;
        drawer.originalLockedByKey = keyId;

        const keyMesh = this._createKeyMesh(keyId === 'silver' ? 0xd8dee9 : 0xf5c542);
        const spot = extraShelfSpots[sIdx];
        // Place on the wooden shelf top right in front of the kalash (-Z in shelf-local space)
        const kx = spot.x - Math.sin(spot.rotY) * 0.19;
        const kz = spot.z - Math.cos(spot.rotY) * 0.19;
        const ky = spot.y + 1.275;
        keyMesh.position.set(kx, ky, kz);
        keyMesh.rotation.y = spot.rotY;
        hall.add(keyMesh);
        this.ritualKeys.push({
          id: keyId,
          label: keyId === 'silver' ? 'Silver Key' : 'Gold Key',
          mesh: keyMesh,
          origPos: new THREE.Vector3(kx, ky, kz),
          origRotY: spot.rotY + 0.35,
          localPos: new THREE.Vector3(kx, ky, kz),
          collected: false,
        });
      }
      shelfEntry.drawers.forEach((d, dIdx) => {
        if (dIdx !== chosenDrawerIdx) {
          remainingDrawerSlots.push({ group: d.group, shelf: shelfEntry, drawerIndex: dIdx });
        }
      });
    });

    // Shuffle remaining empty drawer slots and place Manuscripts 1 & 2 randomly
    for (let i = remainingDrawerSlots.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [remainingDrawerSlots[i], remainingDrawerSlots[j]] = [remainingDrawerSlots[j], remainingDrawerSlots[i]];
    }
    const nonPujaManuscripts = [
      { id: 'manuscript_1', title: 'Zamindar Lineage Scroll', src: '/assets/manuscript_1.jpg' },
      { id: 'manuscript_2', title: 'The Puppeteer Curse Scroll', src: '/assets/manuscript_2.jpg' },
    ];
    nonPujaManuscripts.forEach((ms, idx) => {
      const slot = remainingDrawerSlots[idx];
      if (slot) {
        const msMesh = this._createManuscriptInDrawer(pujaTexLoader, ms.src, ms.id, ms.title);
        msMesh.position.set(0, -0.088, -0.04);
        slot.group.add(msMesh);
        this.manuscriptPickups.push({
          id: ms.id,
          title: ms.title,
          src: ms.src,
          mesh: msMesh,
          shelf: slot.shelf,
          drawerIndex: slot.drawerIndex,
        });
      }
    });

    // Framed devotional paintings on the side walls
    for (const wz of [-5.16, 0.16]) {
      for (const wx of [-22.6, -20.6]) {
        const dpFrame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.92, 0.05), shrineWoodMat);
        dpFrame.position.set(wx, floorY + 2.05, wz);
        hall.add(dpFrame);
        const dpArt = new THREE.Mesh(
          new THREE.PlaneGeometry(0.54, 0.78),
          new THREE.MeshStandardMaterial({ color: 0x4d3420, roughness: 0.85 })
        );
        dpArt.rotation.y = wz < -2 ? 0 : Math.PI;
        dpArt.position.set(wx, floorY + 2.05, wz + (wz < -2 ? 0.03 : -0.03));
        hall.add(dpArt);
      }
    }
  }

  _createThreeDrawerShelf({ hasAmulet = false, skipDefaultProps = false, texLoader = null } = {}) {
    const pShelf = new THREE.Group();
    const teakMat = new THREE.MeshStandardMaterial({ color: 0x3a2011, roughness: 0.72 });
    const teakTrimMat = new THREE.MeshStandardMaterial({ color: 0x261308, roughness: 0.8 });
    const drawerInsideMat = new THREE.MeshStandardMaterial({ color: 0x1a0e07, roughness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc29338, metalness: 0.82, roughness: 0.28 });
    const vermilionMat = new THREE.MeshStandardMaterial({ color: 0x991814, roughness: 0.85 });

    for (const sx of [-0.7, 0.7]) {
      const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.12, 0.54), teakMat);
      sidePanel.position.set(sx, 0.64, 0);
      pShelf.add(sidePanel);
      for (const fz of [-0.21, 0.21]) {
        const foot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), teakTrimMat);
        foot.position.set(sx * 0.92, 0.05, fz);
        pShelf.add(foot);
      }
    }
    const cabBack = new THREE.Mesh(new THREE.BoxGeometry(1.46, 1.12, 0.05), teakTrimMat);
    cabBack.position.set(0, 0.64, 0.25);
    pShelf.add(cabBack);
    const cabTop = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.07, 0.6), teakMat);
    cabTop.position.set(0, 1.22, 0);
    pShelf.add(cabTop);
    const cabTopTrim = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.05, 0.56), teakTrimMat);
    cabTopTrim.position.set(0, 1.16, 0);
    pShelf.add(cabTopTrim);

    const drawers = [];
    let amuletMesh = null;
    const drawerHeights = [0.97, 0.64, 0.31];
    for (let dIdx = 0; dIdx < 3; dIdx++) {
      const dy = drawerHeights[dIdx];
      const divider = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.035, 0.52), teakTrimMat);
      divider.position.set(0, dy - 0.16, 0);
      pShelf.add(divider);

      const drGroup = new THREE.Group();
      drGroup.position.set(0, dy, 0);
      const drFront = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.25, 0.045), teakMat);
      drFront.position.set(0, 0, -0.24);
      drGroup.add(drFront);
      const drBevel = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.17, 0.025), teakTrimMat);
      drBevel.position.set(0, 0, -0.265);
      drGroup.add(drBevel);
      const drHandle = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.009, 6, 12, Math.PI), brassMat);
      drHandle.rotation.x = Math.PI;
      drHandle.position.set(0, 0, -0.28);
      drGroup.add(drHandle);

      const drBottom = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.02, 0.44), drawerInsideMat);
      drBottom.position.set(0, -0.1, -0.01);
      drGroup.add(drBottom);
      for (const dsx of [-0.61, 0.61]) {
        const drSide = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.2, 0.44), drawerInsideMat);
        drSide.position.set(dsx, -0.01, -0.01);
        drGroup.add(drSide);
      }
      const drBack = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.2, 0.025), drawerInsideMat);
      drBack.position.set(0, -0.01, 0.2);
      drGroup.add(drBack);

      if (hasAmulet && dIdx === 1 && texLoader) {
        const velvetPad = new THREE.Mesh(
          new THREE.BoxGeometry(0.46, 0.018, 0.34),
          new THREE.MeshStandardMaterial({ color: 0x260909, roughness: 0.96 })
        );
        velvetPad.position.set(0, -0.082, -0.07);
        drGroup.add(velvetPad);

        const amuletTex = texLoader.load('/assets/puja_amulet.png');
        amuletMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(0.32, 0.34),
          new THREE.MeshStandardMaterial({
            map: amuletTex,
            transparent: true,
            alphaTest: 0.1,
            roughness: 0.38,
            metalness: 0.42,
          })
        );
        amuletMesh.rotation.x = -Math.PI / 2;
        amuletMesh.rotation.z = Math.PI;
        amuletMesh.position.set(0, -0.071, -0.07);
        drGroup.add(amuletMesh);
      } else if (!skipDefaultProps) {
        const cloth = new THREE.Mesh(
          new THREE.BoxGeometry(0.38, 0.03, 0.26),
          dIdx === 0 ? vermilionMat : brassMat
        );
        cloth.position.set(-0.26 + dIdx * 0.22, -0.075, -0.04);
        drGroup.add(cloth);
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.045, 10), brassMat);
        bowl.position.set(0.28 - dIdx * 0.18, -0.065, -0.06);
        drGroup.add(bowl);
      }

      pShelf.add(drGroup);
      drawers.push({ group: drGroup, open: false, progress: 0 });
    }

    const kalashPts = [
      new THREE.Vector2(0.045, 0),
      new THREE.Vector2(0.095, 0.05),
      new THREE.Vector2(0.105, 0.11),
      new THREE.Vector2(0.045, 0.17),
      new THREE.Vector2(0.068, 0.21),
    ];
    const kalashGeo = new THREE.LatheGeometry(kalashPts, 16);
    for (const potX of [-0.08, 0.24, 0.52]) {
      const pot = new THREE.Mesh(kalashGeo, brassMat);
      pot.position.set(potX, 1.255, 0);
      pShelf.add(pot);
    }

    const tPot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.075, 0.16, 12),
      new THREE.MeshStandardMaterial({ color: 0x6b3522, roughness: 0.85 })
    );
    tPot.position.set(-0.46, 1.335, 0);
    pShelf.add(tPot);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x254d22, roughness: 0.82 });
    for (let l = 0; l < 7; l++) {
      const ang = (l / 7) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), leafMat);
      leaf.scale.set(1.2, 0.65, 0.9);
      leaf.position.set(-0.46 + Math.cos(ang) * 0.07, 1.44 + (l % 2) * 0.05, Math.sin(ang) * 0.07);
      pShelf.add(leaf);
    }

    return { group: pShelf, drawers, amuletMesh };
  }

  _createManuscriptInDrawer(texLoader, imageSrc, id, title) {
    const msCanvas = document.createElement('canvas');
    const msTex = new THREE.CanvasTexture(msCanvas);
    msTex.colorSpace = THREE.SRGBColorSpace;
    const msImg = new Image();
    msImg.onload = () => {
      msCanvas.width = msImg.width;
      msCanvas.height = msImg.height;
      const mctx = msCanvas.getContext('2d');
      mctx.drawImage(msImg, 0, 0);
      const imgData = mctx.getImageData(0, 0, msCanvas.width, msCanvas.height);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        const maxC = Math.max(data[i], data[i + 1], data[i + 2]);
        if (maxC < 14) {
          data[i + 3] = 0;
        } else if (maxC < 32) {
          data[i + 3] = Math.round(((maxC - 14) / 18) * 255);
        }
      }
      mctx.putImageData(imgData, 0, 0);
      msTex.needsUpdate = true;
    };
    msImg.src = imageSrc;

    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.19, 0.35),
      new THREE.MeshStandardMaterial({
        map: msTex,
        transparent: true,
        alphaTest: 0.1,
        roughness: 0.88,
        side: THREE.DoubleSide,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = Math.PI + (Math.random() - 0.5) * 0.18;
    mesh.userData = { manuscriptId: id, manuscriptSrc: imageSrc, manuscriptTitle: title };
    return mesh;
  }

  _createRitualAshBowlArtifact(texLoader) {
    const group = new THREE.Group();
    const bronzeTex = texLoader.load('/assets/artifact_bronze_carved_tex.jpg');
    bronzeTex.colorSpace = THREE.SRGBColorSpace;
    const ashTex = texLoader.load('/assets/artifact_black_ash_tex.jpg');
    ashTex.colorSpace = THREE.SRGBColorSpace;

    const bowlMat = new THREE.MeshStandardMaterial({
      map: bronzeTex,
      metalness: 0.72,
      roughness: 0.36,
      side: THREE.DoubleSide,
    });
    const bowlPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.068, 0.0),
      new THREE.Vector2(0.072, 0.016),
      new THREE.Vector2(0.112, 0.042),
      new THREE.Vector2(0.132, 0.088),
      new THREE.Vector2(0.136, 0.115),
      new THREE.Vector2(0.128, 0.115),
      new THREE.Vector2(0.105, 0.048),
      new THREE.Vector2(0.0, 0.024),
    ];
    const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlPts, 28), bowlMat);
    group.add(bowl);

    // Organic mound of black ritual ash inside the bowl
    const ashPts = [
      new THREE.Vector2(0.0, 0.122),
      new THREE.Vector2(0.038, 0.108),
      new THREE.Vector2(0.085, 0.095),
      new THREE.Vector2(0.122, 0.086),
      new THREE.Vector2(0.0, 0.086),
    ];
    const ashMound = new THREE.Mesh(
      new THREE.LatheGeometry(ashPts, 24),
      new THREE.MeshStandardMaterial({ map: ashTex, roughness: 0.98, metalness: 0.02 })
    );
    group.add(ashMound);
    return group;
  }

  _createBronzeLighterArtifact(texLoader) {
    const group = new THREE.Group();
    const bronzeTex = texLoader.load('/assets/artifact_bronze_carved_tex.jpg');
    bronzeTex.colorSpace = THREE.SRGBColorSpace;
    const lighterFaceTex = texLoader.load('/assets/artifact_lighter.jpg');
    lighterFaceTex.colorSpace = THREE.SRGBColorSpace;

    // Dark velvet pad under the bronze lighter
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.012, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x1d0909, roughness: 0.96 })
    );
    pad.position.y = 0.006;
    group.add(pad);

    // 3D Antique Bronze Lighter body lying flat
    const bronzeBodyMat = new THREE.MeshStandardMaterial({
      map: bronzeTex,
      metalness: 0.78,
      roughness: 0.3,
    });
    const lighterBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.036, 0.18), bronzeBodyMat);
    lighterBody.position.y = 0.03;
    group.add(lighterBody);

    // Engraved Lotus Relief Face on top of the lighter
    const faceMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.132, 0.172),
      new THREE.MeshStandardMaterial({
        map: lighterFaceTex,
        metalness: 0.65,
        roughness: 0.32,
      })
    );
    faceMesh.rotation.x = -Math.PI / 2;
    faceMesh.rotation.z = Math.PI;
    faceMesh.position.y = 0.049;
    group.add(faceMesh);

    // Side brass hinge & lid seam
    const hinge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.01, 0.032, 10),
      new THREE.MeshStandardMaterial({ color: 0x9c742b, metalness: 0.82, roughness: 0.28 })
    );
    hinge.rotation.x = Math.PI / 2;
    hinge.position.set(0.072, 0.032, -0.02);
    group.add(hinge);
    return group;
  }

  _createCarvedSindoorBoxArtifact(texLoader) {
    const group = new THREE.Group();
    const bronzeTex = texLoader.load('/assets/artifact_bronze_carved_tex.jpg');
    bronzeTex.colorSpace = THREE.SRGBColorSpace;

    const carvedMat = new THREE.MeshStandardMaterial({
      map: bronzeTex,
      metalness: 0.75,
      roughness: 0.32,
    });
    const boxPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.078, 0.0),
      new THREE.Vector2(0.082, 0.014),
      new THREE.Vector2(0.118, 0.042),
      new THREE.Vector2(0.122, 0.068),
      new THREE.Vector2(0.105, 0.084),
      new THREE.Vector2(0.11, 0.094),
      new THREE.Vector2(0.088, 0.118),
      new THREE.Vector2(0.042, 0.128),
      new THREE.Vector2(0.022, 0.14),
      new THREE.Vector2(0.032, 0.156),
      new THREE.Vector2(0.016, 0.168),
      new THREE.Vector2(0.0, 0.172),
    ];
    const boxMesh = new THREE.Mesh(new THREE.LatheGeometry(boxPts, 28), carvedMat);
    group.add(boxMesh);

    // Beaded rim rings & faint vermilion kumkum smudge
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xc29338, metalness: 0.85, roughness: 0.25 });
    for (const [ry, rr] of [
      [0.084, 0.106],
      [0.094, 0.11],
    ]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.0045, 8, 28), trimMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = ry;
      group.add(ring);
    }
    return group;
  }

  _createPuppetCrossArtifact() {
    const group = new THREE.Group();
    const oldWoodMat = new THREE.MeshStandardMaterial({ color: 0x472814, roughness: 0.84 });
    const redThreadMat = new THREE.MeshStandardMaterial({ color: 0x7d1414, roughness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0x9c742b, metalness: 0.8, roughness: 0.35 });
    const juteMat = new THREE.MeshStandardMaterial({ color: 0x8a6d43, roughness: 0.96 });

    // Crossed weathered wooden marionette bars lying in the drawer
    const mainBar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.028, 0.034), oldWoodMat);
    mainBar.position.set(0, 0.018, 0);
    mainBar.rotation.y = 0.25;
    group.add(mainBar);

    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.028, 0.26), oldWoodMat);
    crossBar.position.set(0, 0.04, 0);
    crossBar.rotation.y = 0.25;
    group.add(crossBar);

    // Brass hanging ring & end rivets
    const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 8, 16), brassMat);
    topRing.rotation.x = Math.PI / 2;
    topRing.position.set(0, 0.056, -0.02);
    group.add(topRing);

    for (const [rx, rz] of [
      [-0.14, 0.035],
      [0.14, -0.035],
      [0.025, 0.1],
      [-0.025, -0.1],
    ]) {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 6, 12), redThreadMat);
      wrap.position.set(rx, 0.028, rz);
      group.add(wrap);
    }

    // Coiled & draped knotted jute puppet strings resting inside the drawer
    const s1 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.14, 0.02, 0.035),
      new THREE.Vector3(-0.22, 0.01, 0.11),
      new THREE.Vector3(-0.12, 0.01, 0.16),
      new THREE.Vector3(0.04, 0.01, 0.12),
    ]);
    const s2 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.14, 0.02, -0.035),
      new THREE.Vector3(0.24, 0.01, 0.05),
      new THREE.Vector3(0.16, 0.01, 0.14),
      new THREE.Vector3(0.08, 0.01, 0.08),
    ]);
    for (const curve of [s1, s2]) {
      group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.0055, 6, false), juteMat));
    }
    return group;
  }

  setInteriorMode(isInside) {
    if (this.mansionExterior) this.mansionExterior.visible = !isInside;
    if (this.interiorGroup) {
      this.interiorGroup.visible = this.doorOpened || this.frontDoorLocked || isInside;
    }
  }

  getInteriorFloorY(worldX, worldZ, currentFloorY = 0.92) {
    const lx = worldX - this.buildingGroup.position.x;
    const lz = worldZ - this.buildingGroup.position.z;
    const groundY = 0.92;
    const topY = 0.92 + 3.74;

    // Center Split Staircase (check BEFORE upper wings so |lz| 3.25..3.45 slopes smoothly down)
    const midY = groundY + 2.86;
    if (lx >= -14.6 && lx <= -10.1 && Math.abs(lz) <= 1.45) {
      const t = Math.max(0, Math.min(1, (-10.4 - lx) / 4.2));
      const stairY = groundY + t * (midY - groundY);
      if (Math.abs(stairY - currentFloorY) <= 1.35) {
        return stairY;
      }
    }

    if (lx >= -16.2 && lx <= -14.4 && Math.abs(lz) <= 3.45) {
      const absZ = Math.abs(lz);
      const stairY = absZ <= 1.4 ? midY : midY + Math.min(1, (absZ - 1.4) / 2.0) * (topY - midY);
      if (Math.abs(stairY - currentFloorY) <= 1.35) {
        return stairY;
      }
    }

    // U-shaped First-Floor Gallery & continuous corridor (constant height, zero gaps)
    if (currentFloorY >= 4.45) {
      const onBackGallery = lx >= -19.0 && lx <= -16.05 && lz >= -5.5 && lz <= 5.5;
      const onLeftWing = lx >= -16.15 && lx <= 2.0 && lz >= 3.25 && lz <= 5.5;
      const onRightWing = lx >= -16.15 && lx <= 2.0 && lz >= -5.5 && lz <= -3.25;
      const inUpperRoom = lx >= -12.2 && lx <= -1.2 && lz >= 5.3 && lz <= 10.5;
      if (onBackGallery || onLeftWing || onRightWing || inUpperRoom) {
        return topY;
      }
    }

    // Only hold elevated floor height when still over the upper gallery or stair footprint
    if (currentFloorY > groundY + 1.25) {
      const overStairs =
        (lx >= -14.6 && lx <= -10.1 && Math.abs(lz) <= 1.45) ||
        (lx >= -16.2 && lx <= -14.4 && Math.abs(lz) <= 3.45);
      if (overStairs || currentFloorY >= 4.45) {
        return currentFloorY;
      }
    }
    return groundY;
  }

  ringPujaBell() {
    this.pujaBellVel = (this.pujaBellVel >= 0 ? 1 : -1) * 1.9;
  }

  togglePujaDrawer(index) {
    const d = this.pujaDrawers[index];
    if (!d) return null;
    d.open = !d.open;
    return d.open;
  }

  getNearestDrawerShelf(worldX, worldZ, floorY = 0.92) {
    const lx = worldX - this.buildingGroup.position.x;
    const lz = worldZ - this.buildingGroup.position.z;
    let best = null;
    let bestDist = 1.95;
    for (const s of this.shelfInstances) {
      if (Math.abs(s.localY - floorY) > 1.5) continue;
      const dist = Math.hypot(lx - s.localX, lz - s.localZ);
      if (dist < bestDist) {
        bestDist = dist;
        best = s;
      }
    }
    return best;
  }

  _createKeyMesh(colorHex) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      metalness: 0.88,
      roughness: 0.22,
    });
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.008, 8, 16), mat);
    bow.rotation.x = Math.PI / 2;
    bow.position.set(-0.07, 0.01, 0);
    g.add(bow);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.14, 8), mat);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.set(0.03, 0.01, 0);
    g.add(shaft);

    for (const tx of [0.065, 0.09]) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.008, 0.028), mat);
      tooth.position.set(tx, 0.01, 0.015);
      g.add(tooth);
    }
    return g;
  }

  relocateKeysRandomly() {
    if (!this.ritualKeys || this.ritualKeys.length === 0) return;
    const fy = this.studyFloorY ?? 0.92;
    // ONLY on beds, study tables, grand piano, and kitchen counters — nowhere else
    const surfaceSpots = [
      { x: -13.6, y: fy + 0.84, z: -9.5 },   // Study room table
      { x: -4.45, y: fy + 0.62, z: 9.75 },   // Room 1 bed
      { x: -13.6, y: fy + 0.68, z: 9.2 },    // Room 2 king bed
      { x: 4.8, y: fy + 0.94, z: 10.6 },     // Kitchen counter
      { x: 3.6, y: fy + 0.94, z: 8.6 },      // Kitchen island counter
      { x: -13.1, y: fy + 1.02, z: 3.1 },    // Grand piano top
    ];
    // Shuffle surface spots so silver & gold keys land on distinct surfaces
    for (let i = surfaceSpots.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [surfaceSpots[i], surfaceSpots[j]] = [surfaceSpots[j], surfaceSpots[i]];
    }
    this.ritualKeys.forEach((k, idx) => {
      if (k.collected) return;
      const spot = surfaceSpots[idx % surfaceSpots.length];
      k.mesh.position.set(spot.x, spot.y, spot.z);
      k.mesh.rotation.y = Math.random() * Math.PI * 2;
      k.localPos.set(spot.x, spot.y, spot.z);
    });
  }

  resetRitualKeys() {
    for (const k of this.ritualKeys || []) {
      k.collected = false;
      k.mesh.visible = true;
      k.mesh.position.copy(k.origPos);
      k.mesh.rotation.y = k.origRotY;
      k.localPos.copy(k.origPos);
    }
    for (const s of this.shelfInstances || []) {
      for (const d of s.drawers || []) {
        if (d.originalLockedByKey) {
          d.lockedByKey = d.originalLockedByKey;
          d.open = false;
          d.progress = 0;
        }
      }
    }
  }

  getNearestCollectibleKey(worldX, worldZ, floorY = 0.92) {
    const lx = worldX - this.buildingGroup.position.x;
    const lz = worldZ - this.buildingGroup.position.z;
    for (const k of this.ritualKeys || []) {
      if (k.collected || !k.mesh.visible) continue;
      if (Math.abs(k.localPos.y - floorY) > 2.2) continue;
      if (Math.hypot(lx - k.localPos.x, lz - k.localPos.z) < 2.6) {
        return k;
      }
    }
    return null;
  }

  collectRitualKey(keyEntry) {
    if (!keyEntry || keyEntry.collected) return false;
    keyEntry.collected = true;
    keyEntry.mesh.visible = false;
    return true;
  }

  toggleShelfDrawer(shelf, index, hasKeyFn = null) {
    const d = shelf?.drawers?.[index];
    if (!d) return null;
    if (d.lockedByKey) {
      if (!hasKeyFn || !hasKeyFn(d.lockedByKey)) {
        return { locked: true, requiredKey: d.lockedByKey };
      }
      d.lockedByKey = null;
      d.open = !d.open;
      return { locked: false, unlockedNow: true, open: d.open };
    }
    d.open = !d.open;
    return { locked: false, open: d.open };
  }

  getCollectibleArtifactInOpenDrawer(worldX, worldZ, floorY = 0.92) {
    const lx = worldX - this.buildingGroup.position.x;
    const lz = worldZ - this.buildingGroup.position.z;
    for (const art of this.collectibleArtifacts) {
      if (art.collected) continue;
      if (Math.abs(art.shelf.localY - floorY) > 1.5) continue;
      const d = art.shelf.drawers[art.drawerIndex];
      if (!d || (!d.open && d.progress < 0.45)) continue;
      if (Math.hypot(lx - art.shelf.localX, lz - art.shelf.localZ) < 2.7) {
        return art;
      }
    }
    return null;
  }

  collectArtifact(artifact) {
    if (!artifact || artifact.collected) return false;
    if (artifact.isSmallDoll) {
      this.smallDollCollected = true;
      if (this.studyDollAnchor) this.studyDollAnchor.visible = false;
      return true;
    }
    artifact.collected = true;
    artifact.mesh.visible = false;
    return true;
  }

  collectArtifactById(id) {
    if (id === 'small_doll') {
      if (this.smallDollCollected) return false;
      this.smallDollCollected = true;
      if (this.studyDollAnchor) this.studyDollAnchor.visible = false;
      return true;
    }
    const art = this.collectibleArtifacts.find((a) => a.id === id);
    return this.collectArtifact(art);
  }

  getArtifactRayTargets(canCollectDoll = false) {
    const targets = [];
    for (const art of this.collectibleArtifacts) {
      if (art.collected || !art.mesh) continue;
      const d = art.shelf.drawers[art.drawerIndex];
      if (d && (d.open || d.progress > 0.45)) {
        targets.push(art.mesh);
      }
    }
    if (
      canCollectDoll &&
      !this.smallDollCollected &&
      this.studyDollAnchor &&
      this.studyDollAnchor.visible
    ) {
      this.studyDollAnchor.userData.collectibleArtifactId = 'small_doll';
      targets.push(this.studyDollAnchor);
    }
    return targets;
  }

  getCollectibleSmallDoll(worldX, worldZ, floorY = 0.92) {
    if (this.smallDollCollected || !this.studyDollAnchor) return null;
    if (this.studyDollState === 'cupboard' && !this.studyCupboardOpen && this.studyCupboardProgress < 0.45) {
      return null;
    }
    const dollPos = new THREE.Vector3();
    this.studyDollAnchor.getWorldPosition(dollPos);
    if (Math.abs(dollPos.y - floorY) > 1.8) return null;
    if (Math.hypot(worldX - dollPos.x, worldZ - dollPos.z) < 2.6) {
      return { id: 'small_doll', name: 'the doll', isSmallDoll: true, collected: false };
    }
    return null;
  }

  hideSmallDollRandomly() {
    if (!this.studyDollAnchor) return;
    const fy = this.studyFloorY;
    const topY = fy + 3.74;
    // Walkable hiding spots across the manor (never at doorpost, never in H spots, never in Puja Room)
    const spots = [
      { x: -13.1, y: fy, z: 4.45, rotY: 0.4 },     // Behind Grand Piano
      { x: -17.6, y: fy, z: 4.35, rotY: -0.6 },    // Main Hall back-left corner near urn
      { x: 5.8, y: fy, z: 11.4, rotY: 2.3 },       // Kitchen far corner
      { x: 1.3, y: fy, z: 11.6, rotY: 0.2 },       // Kitchen side counter corner
      { x: -3.9, y: fy, z: 6.4, rotY: -2.4 },      // Room 1 near front-right corner
      { x: -9.0, y: fy, z: 11.1, rotY: 2.8 },      // Room 2 beside dresser
      { x: -10.5, y: fy, z: -11.4, rotY: -0.5 },   // Room 3 beside desk/window
      { x: -17.9, y: topY, z: -4.6, rotY: 0.8 },   // Upper Back Gallery corner
      { x: 1.2, y: topY, z: -4.4, rotY: -1.1 },    // Upper Right Wing end
    ];
    let idx = Math.floor(Math.random() * spots.length);
    if (spots.length > 1 && idx === this.lastDollHideSpotIdx) {
      idx = (idx + 1) % spots.length;
    }
    this.lastDollHideSpotIdx = idx;
    const spot = spots[idx];

    this.studyDollAnchor.position.set(spot.x, spot.y + 0.02, spot.z);
    this.studyDollAnchor.rotation.order = 'YXZ';
    this.studyDollAnchor.rotation.set(0.08, spot.rotY, 0.05);
    this.studyDollAnchor.visible = true;
    this.smallDollCollected = false;
    this.studyDollState = 'hidden_spot';
  }

  getNearestOpenManuscript(worldX, worldZ, floorY = 0.92) {
    const lx = worldX - this.buildingGroup.position.x;
    const lz = worldZ - this.buildingGroup.position.z;
    for (const ms of this.manuscriptPickups) {
      if (Math.abs(ms.shelf.localY - floorY) > 1.5) continue;
      const d = ms.shelf.drawers[ms.drawerIndex];
      if (!d || (!d.open && d.progress < 0.45)) continue;
      if (Math.hypot(lx - ms.shelf.localX, lz - ms.shelf.localZ) < 2.7) {
        return ms;
      }
    }
    return null;
  }

  getManuscriptRayTargets() {
    const targets = [];
    for (const ms of this.manuscriptPickups) {
      const d = ms.shelf.drawers[ms.drawerIndex];
      if (d && (d.open || d.progress > 0.45)) {
        targets.push(ms.mesh);
      }
    }
    return targets;
  }

  _createHideableAlmirah() {
    const group = new THREE.Group();
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x1e130b, roughness: 0.85 });
    const innerMat = new THREE.MeshStandardMaterial({ color: 0x0d0805, roughness: 0.94 });
    const handleMat = new THREE.MeshStandardMaterial({ color: 0x7c7e82, metalness: 0.7, roughness: 0.35 });

    // Subtle striped beige panel texture matching the Study Almirah
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 128;
    pCanvas.height = 256;
    const pctx = pCanvas.getContext('2d');
    pctx.fillStyle = '#9c8b70';
    pctx.fillRect(0, 0, 128, 256);
    for (let x = 0; x < 128; x += 6) {
      pctx.fillStyle = x % 12 === 0 ? 'rgba(65, 48, 30, 0.28)' : 'rgba(195, 180, 150, 0.2)';
      pctx.fillRect(x, 0, 3, 256);
    }
    const panelTex = new THREE.CanvasTexture(pCanvas);
    panelTex.colorSpace = THREE.SRGBColorSpace;
    const panelMat = new THREE.MeshStandardMaterial({ map: panelTex, roughness: 0.86 });

    // Hollow wardrobe carcass (1.48m wide x 2.38m tall x 0.88m deep)
    for (const sx of [-0.71, 0.71]) {
      const sideW = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.38, 0.88), darkWoodMat);
      sideW.position.set(sx, 1.19, 0);
      group.add(sideW);
    }
    const backW = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.38, 0.06), innerMat);
    backW.position.set(0, 1.19, -0.41);
    group.add(backW);
    const topW = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.88), darkWoodMat);
    topW.position.set(0, 2.33, 0);
    group.add(topW);
    const botW = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.88), darkWoodMat);
    botW.position.set(0, 0.03, 0);
    group.add(botW);

    // Left Hinged Door
    const leftDoorPivot = new THREE.Group();
    leftDoorPivot.position.set(-0.67, 0, 0.43);
    const lBase = new THREE.Mesh(new THREE.BoxGeometry(0.66, 2.22, 0.045), darkWoodMat);
    lBase.position.set(0.33, 1.17, 0);
    leftDoorPivot.add(lBase);
    const lPanel = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.98, 0.035), panelMat);
    lPanel.position.set(0.33, 1.17, 0.018);
    leftDoorPivot.add(lPanel);
    const lHandle = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.22, 0.05), handleMat);
    lHandle.position.set(0.58, 1.15, 0.04);
    leftDoorPivot.add(lHandle);
    group.add(leftDoorPivot);

    // Right Hinged Door
    const rightDoorPivot = new THREE.Group();
    rightDoorPivot.position.set(0.67, 0, 0.43);
    const rBase = new THREE.Mesh(new THREE.BoxGeometry(0.66, 2.22, 0.045), darkWoodMat);
    rBase.position.set(-0.33, 1.17, 0);
    rightDoorPivot.add(rBase);
    const rPanel = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.98, 0.035), panelMat);
    rPanel.position.set(-0.33, 1.17, 0.018);
    rightDoorPivot.add(rPanel);
    const rHandle = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.22, 0.05), handleMat);
    rHandle.position.set(-0.58, 1.15, 0.04);
    rightDoorPivot.add(rHandle);
    group.add(rightDoorPivot);

    return { group, leftDoorPivot, rightDoorPivot };
  }

  getNearestHideSpot(worldX, worldZ, floorY = 0.92) {
    const lx = worldX - this.buildingGroup.position.x;
    const lz = worldZ - this.buildingGroup.position.z;
    let best = null;
    let bestDist = 1.95;

    for (const h of this.hideSpots) {
      if (Math.abs(h.localY - floorY) > 1.5) continue;
      const dist = Math.hypot(lx - h.localX, lz - h.localZ);
      if (dist < bestDist) {
        bestDist = dist;
        best = h;
      }
    }
    return best;
  }

  setAlmirahDoorState(spot, target) {
    if (!spot || spot.type !== 'almirah') return;
    spot.doorTarget = target;
  }

  toggleStudyCupboard() {
    this.studyCupboardOpen = !this.studyCupboardOpen;
    return this.studyCupboardOpen;
  }

  toggleUpperInnerLight() {
    this.upperInnerLightOn = !this.upperInnerLightOn;
    if (this.upperInnerLightOn) {
      this.upperInnerLightTimer = 0;
    }
    if (this.upperSwitchLever) {
      this.upperSwitchLever.rotation.z = this.upperInnerLightOn ? 0.38 : -0.38;
    }
    return this.upperInnerLightOn;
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

  getPianoWorldPosition() {
    if (!this.pianoObject) return null;
    const pos = new THREE.Vector3();
    this.pianoObject.getWorldPosition(pos);
    return pos;
  }

  getWeepingFigureWorldPosition() {
    if (!this.weepingFigureLocalPos) return null;
    return new THREE.Vector3(
      this.buildingGroup.position.x + this.weepingFigureLocalPos.x,
      this.buildingGroup.position.y + this.weepingFigureLocalPos.y,
      this.buildingGroup.position.z + this.weepingFigureLocalPos.z
    );
  }

  _createAntiqueArmchair() {
    const group = new THREE.Group();
    const tex = new THREE.TextureLoader().load('/assets/armchair_tex.jpg');
    tex.colorSpace = THREE.SRGBColorSpace;
    const woodMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72 });
    const darkCarvedMat = new THREE.MeshStandardMaterial({ color: 0x26150c, roughness: 0.78 });
    const cushionMat = new THREE.MeshStandardMaterial({ color: 0x451414, map: tex, roughness: 0.9 });

    // 4 turned legs & stretcher rails
    for (const [lx, lz] of [
      [-0.32, 0.3],
      [0.32, 0.3],
      [-0.32, -0.3],
      [0.32, -0.3],
    ]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.024, 0.42, 10), darkCarvedMat);
      leg.position.set(lx, 0.21, lz);
      group.add(leg);
    }

    // Seat frame & plush seat cushion
    const seatFrame = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.68), woodMat);
    seatFrame.position.set(0, 0.43, 0);
    group.add(seatFrame);
    const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.09, 0.6), cushionMat);
    seatCushion.position.set(0, 0.51, 0.02);
    group.add(seatCushion);

    // Tall carved backrest & upholstered back panel
    const backFrame = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.74, 0.08), woodMat);
    backFrame.position.set(0, 0.84, -0.31);
    backFrame.rotation.x = -0.08;
    group.add(backFrame);
    const backCushion = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.6, 0.06), cushionMat);
    backCushion.position.set(0, 0.84, -0.26);
    backCushion.rotation.x = -0.08;
    group.add(backCushion);
    const crownCrest = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 8, 16, Math.PI), darkCarvedMat);
    crownCrest.position.set(0, 1.2, -0.34);
    group.add(crownCrest);

    // Curved wooden armrests & vertical supports
    for (const ax of [-0.34, 0.34]) {
      const armRest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.64), woodMat);
      armRest.position.set(ax, 0.68, 0.01);
      group.add(armRest);
      const armPost = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.26, 8), darkCarvedMat);
      armPost.position.set(ax, 0.56, 0.28);
      group.add(armPost);
    }
    return group;
  }

  _createWeepingFigure() {
    const group = new THREE.Group();

    // Procedural cracked antique wooden skin texture (lightweight canvas, 0 extra asset size)
    const skinCanvas = document.createElement('canvas');
    skinCanvas.width = 128;
    skinCanvas.height = 128;
    const sctx = skinCanvas.getContext('2d');
    sctx.fillStyle = '#c89358';
    sctx.fillRect(0, 0, 128, 128);
    sctx.strokeStyle = 'rgba(42, 22, 10, 0.72)';
    sctx.lineWidth = 1.1;
    for (let i = 0; i < 28; i++) {
      sctx.beginPath();
      let cx = Math.random() * 128;
      let cy = Math.random() * 128;
      sctx.moveTo(cx, cy);
      for (let s = 0; s < 4; s++) {
        cx += (Math.random() - 0.5) * 26;
        cy += (Math.random() - 0.5) * 26;
        sctx.lineTo(cx, cy);
      }
      sctx.stroke();
    }
    const skinTex = new THREE.CanvasTexture(skinCanvas);
    skinTex.colorSpace = THREE.SRGBColorSpace;

    // Procedural red & gold-embroidered saree fabric texture
    const sareeCanvas = document.createElement('canvas');
    sareeCanvas.width = 128;
    sareeCanvas.height = 128;
    const fctx = sareeCanvas.getContext('2d');
    fctx.fillStyle = '#7c1012';
    fctx.fillRect(0, 0, 128, 128);
    fctx.fillStyle = '#c79634';
    fctx.fillRect(0, 108, 128, 14);
    for (let x = 8; x < 128; x += 24) {
      for (let y = 16; y < 100; y += 26) {
        fctx.beginPath();
        fctx.arc(x, y, 4.5, 0, Math.PI * 2);
        fctx.fill();
      }
    }
    const sareeTex = new THREE.CanvasTexture(sareeCanvas);
    sareeTex.colorSpace = THREE.SRGBColorSpace;

    const woodSkinMat = new THREE.MeshStandardMaterial({ map: skinTex, roughness: 0.72 });
    const sareeMat = new THREE.MeshStandardMaterial({ map: sareeTex, roughness: 0.85 });
    const blouseMat = new THREE.MeshStandardMaterial({ color: 0x700e11, roughness: 0.86 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a438, metalness: 0.84, roughness: 0.26 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x16110e, roughness: 0.92 });
    const altaMat = new THREE.MeshStandardMaterial({ color: 0x991212, roughness: 0.7 });

    // Wrap the seated curled-up rig in seatedRigGroup so it cleanly hands off to the real 3D GLB puppet on stand-up
    const seatedGroup = new THREE.Group();
    const seatedRigGroup = new THREE.Group();
    seatedRigGroup.add(seatedGroup);

    // Standing / Chasing Demon Puppet using the real 3D indian-doll.glb scaled to human height (1.58m)
    const standingDemonGroup = new THREE.Group();
    standingDemonGroup.visible = false;
    this.loader
      .loadAsync('/objects/indian-doll.glb')
      .then((gltf) => {
        const doll = gltf.scene;
        const box = new THREE.Box3().setFromObject(doll);
        const size = new THREE.Vector3();
        box.getSize(size);
        const targetH = 1.58;
        const scale = targetH / Math.max(0.01, size.y);
        doll.scale.setScalar(scale);

        const scaledBox = new THREE.Box3().setFromObject(doll);
        const center = new THREE.Vector3();
        scaledBox.getCenter(center);
        doll.position.set(center.x, -scaledBox.min.y, center.z);
        // indian-doll.glb faces +Z by default; rotate PI so its front faces -Z (toward targetYaw)
        doll.rotation.y = Math.PI;
        standingDemonGroup.add(doll);

        // Glowing crimson eyes + eerie red face under-light
        const redEyeMat = new THREE.MeshBasicMaterial({ color: 0xff1414 });
        for (const ex of [-0.042, 0.042]) {
          const eyeGlow = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), redEyeMat);
          eyeGlow.position.set(ex, 1.33, -0.135);
          standingDemonGroup.add(eyeGlow);
        }
        const demonFaceLight = new THREE.PointLight(0xcc1111, 0.65, 3.0, 1.6);
        demonFaceLight.position.set(0, 1.25, -0.35);
        standingDemonGroup.add(demonFaceLight);

        // Long bloody crimson claws on both hands
        for (const side of [-1, 1]) {
          for (let c = -1; c <= 1; c++) {
            const claw = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.075, 6), altaMat);
            claw.rotation.x = Math.PI + 0.25;
            claw.position.set(side * 0.34 + c * 0.016, 0.56, -0.05);
            standingDemonGroup.add(claw);
          }
        }
      })
      .catch((err) => {
        console.warn('Could not load demon puppet GLB:', err);
      });
    group.add(standingDemonGroup);
    // Seated hips & pleated red-and-gold saree base resting on the floor
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.24, 16), sareeMat);
    pelvis.position.set(0, 0.12, 0.04);
    seatedGroup.add(pelvis);

    const waistBelt = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.018, 8, 20), goldMat);
    waistBelt.rotation.x = Math.PI / 2;
    waistBelt.position.set(0, 0.24, 0.03);
    seatedGroup.add(waistBelt);

    // Bent knees pulled up toward the wall (-Z) & tucked shins/feet
    for (const side of [-1, 1]) {
      const legPivot = new THREE.Group();
      legPivot.position.set(side * 0.13, 0.12, -0.02);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.072, 0.42, 10), sareeMat);
      thigh.rotation.x = -0.78;
      thigh.position.set(0, 0.14, -0.14);
      legPivot.add(thigh);

      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), sareeMat);
      knee.position.set(0, 0.31, -0.28);
      legPivot.add(knee);

      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.052, 0.36, 10), woodSkinMat);
      shin.rotation.x = 0.22;
      shin.position.set(0, 0.16, -0.32);
      legPivot.add(shin);

      const anklet = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.011, 6, 14), goldMat);
      anklet.rotation.x = Math.PI / 2;
      anklet.position.set(0, 0.05, -0.34);
      legPivot.add(anklet);

      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.16), woodSkinMat);
      foot.position.set(0, 0.025, -0.38);
      legPivot.add(foot);

      const toeTip = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.035, 0.045), altaMat);
      toeTip.position.set(0, 0.02, -0.45);
      legPivot.add(toeTip);

      seatedGroup.add(legPivot);
    }
    group.add(seatedRigGroup);

    // Hunched upper torso leaning forward (-Z) with back (+Z) turned to player
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 0.24, 0.03);
    torsoGroup.rotation.x = -0.46;
    seatedRigGroup.add(torsoGroup);

    const torsoCore = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.48, 14), blouseMat);
    torsoCore.position.y = 0.24;
    torsoGroup.add(torsoCore);

    // Open-back keyhole wooden skin patch & red tie strings visible from behind (+Z)
    const backSkinPatch = new THREE.Mesh(new THREE.CircleGeometry(0.105, 14), woodSkinMat);
    backSkinPatch.position.set(0, 0.31, 0.185);
    torsoGroup.add(backSkinPatch);

    const tieKnot = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), blouseMat);
    tieKnot.position.set(0, 0.4, 0.195);
    torsoGroup.add(tieKnot);

    // Gold-bordered saree pallu sash draped diagonally across the back
    const palluSash = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.035), sareeMat);
    palluSash.position.set(-0.04, 0.25, 0.182);
    palluSash.rotation.z = -0.42;
    torsoGroup.add(palluSash);

    const palluTrim = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.52, 0.04), goldMat);
    palluTrim.position.set(0.015, 0.25, 0.184);
    palluTrim.rotation.z = -0.42;
    torsoGroup.add(palluTrim);

    // Jointed wooden arms (folded around knees when seated, extended with crimson claws when standing)
    const armPivots = [];
    for (const side of [-1, 1]) {
      const armPivot = new THREE.Group();
      armPivot.position.set(side * 0.21, 0.43, 0);

      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), blouseMat);
      armPivot.add(shoulder);

      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.28, 10), woodSkinMat);
      upperArm.position.set(side * 0.02, -0.14, 0);
      armPivot.add(upperArm);

      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), woodSkinMat);
      elbow.position.set(side * 0.03, -0.28, 0);
      armPivot.add(elbow);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.26, 10), woodSkinMat);
      forearm.position.set(side * 0.04, -0.41, -0.04);
      forearm.rotation.x = 0.25;
      armPivot.add(forearm);

      const bangle = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.009, 6, 12), goldMat);
      bangle.rotation.x = Math.PI / 2;
      bangle.position.set(side * 0.04, -0.5, -0.07);
      armPivot.add(bangle);

      // Sharp crimson claws on each hand
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.07, 6), altaMat);
        claw.rotation.x = Math.PI + 0.35;
        claw.position.set(side * 0.04 + c * 0.018, -0.57, -0.09);
        armPivot.add(claw);
      }

      // Initial seated pose wrapping around knees
      armPivot.rotation.set(-0.95, 0, side * -0.28);
      torsoGroup.add(armPivot);
      armPivots.push({ pivot: armPivot, side });
    }

    // Bowed head with dark hair, chignon bun, gold hairpiece & dangling jhumkas
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.51, -0.02);
    headPivot.rotation.x = -0.62;
    torsoGroup.add(headPivot);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.12, 10), woodSkinMat);
    neck.position.y = 0.04;
    headPivot.add(neck);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 16), hairMat);
    skull.position.y = 0.2;
    headPivot.add(skull);

    // Chignon bun at the back of the head (+Z) ringed with gold beads
    const hairBun = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 12), hairMat);
    hairBun.position.set(0, 0.14, 0.155);
    headPivot.add(hairBun);

    const bunRing = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 8, 16), goldMat);
    bunRing.position.set(0, 0.15, 0.155);
    headPivot.add(bunRing);

    // Red-and-gold fan crown hairpiece on top of the head
    const crownFan = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.05, 0.035, 12, 1, false, 0, Math.PI),
      blouseMat
    );
    crownFan.rotation.z = Math.PI / 2;
    crownFan.rotation.y = Math.PI / 2;
    crownFan.position.set(0, 0.35, 0.04);
    headPivot.add(crownFan);

    const crownTrim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 6, 14, Math.PI), goldMat);
    crownTrim.position.set(0, 0.35, 0.04);
    headPivot.add(crownTrim);

    // Nano Banana Horror Demon Face mapped onto front (-Z) of head + glowing red eyes
    const faceTex = new THREE.TextureLoader().load('/assets/demon_face_tex.jpg');
    faceTex.colorSpace = THREE.SRGBColorSpace;
    const facePlane = new THREE.Mesh(
      new THREE.CircleGeometry(0.145, 20),
      new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.62 })
    );
    facePlane.rotation.y = Math.PI;
    facePlane.position.set(0, 0.2, -0.158);
    headPivot.add(facePlane);

    const glowEyeMat = new THREE.MeshBasicMaterial({ color: 0xff1a1a });
    for (const ex of [-0.045, 0.045]) {
      const eyeDot = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), glowEyeMat);
      eyeDot.position.set(ex, 0.225, -0.162);
      headPivot.add(eyeDot);
    }

    // Gold jhumka bell earrings on both sides
    for (const side of [-1, 1]) {
      const jhumka = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.055, 10), goldMat);
      jhumka.position.set(side * 0.165, 0.11, 0.03);
      headPivot.add(jhumka);
    }

    this.weepingRig = {
      group,
      seatedRigGroup,
      standingDemonGroup,
      torsoGroup,
      armPivots,
      headPivot,
    };

    return group;
  }

  setWeepingFigurePose(standProgress, walkPhase = 0) {
    const rig = this.weepingRig;
    if (!rig) return;
    const p = Math.max(0, Math.min(1, standProgress));
    this.weepingIsStanding = p > 0.01;

    if (p < 0.25) {
      const subP = p / 0.25;
      const ease = subP * subP * (3 - 2 * subP);
      rig.seatedRigGroup.visible = true;
      rig.standingDemonGroup.visible = false;
      rig.torsoGroup.position.y = 0.24 + ease * 0.05;
      rig.torsoGroup.rotation.x = -0.28 * (1 - ease);
      rig.headPivot.rotation.x = -0.45 * (1 - ease);
      for (const { pivot, side } of rig.armPivots) {
        pivot.rotation.x = 0.42 * (1 - ease) + 0.1 * ease;
        pivot.rotation.z = side * (0.14 * (1 - ease) + 0.08 * ease);
      }
    } else {
      const standP = Math.min(1, (p - 0.25) / 0.75);
      const standEase = standP * standP * (3 - 2 * standP);
      rig.seatedRigGroup.visible = false;
      rig.standingDemonGroup.visible = true;
      rig.standingDemonGroup.scale.y = 0.72 + standEase * 0.28;

      if (p >= 0.95) {
        // Eerie one-foot-at-a-time lurching stride synced with doll_walk.mpeg
        rig.standingDemonGroup.position.y = Math.abs(Math.sin(walkPhase)) * 0.048;
        rig.standingDemonGroup.rotation.z = Math.sin(walkPhase) * 0.068;
        rig.standingDemonGroup.rotation.x = -0.07 - Math.abs(Math.sin(walkPhase)) * 0.035;
      } else {
        rig.standingDemonGroup.position.y = 0;
        rig.standingDemonGroup.rotation.z = 0;
        rig.standingDemonGroup.rotation.x = 0;
      }
    }
  }

  resetWeepingFigure() {
    this.frontDoorLocked = false;
    if (!this.weepingFigureGroup) return;
    const topY = 0.92 + 3.74;
    this.weepingFigureGroup.position.set(-8.2, topY, 9.45);
    this.weepingFigureGroup.rotation.set(0, -Math.PI * 0.75, 0);
    if (this.weepingFigureLocalPos) {
      this.weepingFigureLocalPos.set(-8.2, topY, 9.45);
    }
    this.weepingIsStanding = false;
    if (this.weepingRig?.standingDemonGroup) {
      this.weepingRig.standingDemonGroup.rotation.set(0, 0, 0);
      this.weepingRig.standingDemonGroup.position.set(0, 0, 0);
    }
    this.setWeepingFigurePose(0, 0);
  }

  respawnPuppetInBlockedRoom() {
    if (!this.weepingFigureGroup) return;
    const topY = 0.92 + 3.74;
    this.weepingFigureGroup.position.set(-8.2, topY, 9.45);
    this.weepingFigureGroup.rotation.set(0, -Math.PI * 0.75, 0);
    if (this.weepingFigureLocalPos) {
      this.weepingFigureLocalPos.set(-8.2, topY, 9.45);
    }
    if (this.weepingRig?.standingDemonGroup) {
      this.weepingRig.standingDemonGroup.rotation.set(0, 0, 0);
      this.weepingRig.standingDemonGroup.position.set(0, 0, 0);
    }
    this.weepingIsStanding = true;
    this.setWeepingFigurePose(1, 0);

    // Ensure Blocked Room & outer upper room doors are open so the chase continues cleanly
    for (const doorId of ['upper_inner_right', 'upper_1_-4.2']) {
      const d = this.interactiveDoors.find((item) => item.id === doorId);
      if (d && !d.opened) {
        d.opened = true;
        d.opening = false;
        d.animProgress = 1;
        if (d.pivot) d.pivot.rotation.y = d.openAngle;
      }
    }
  }

  isLookingAtStudyDollPortrait(camera, playerPos, floorY = 0.92) {
    if (!this.studyDollPortraitPos || floorY >= 3.5) return false;
    const lx = playerPos.x - this.buildingGroup.position.x;
    const lz = playerPos.z - this.buildingGroup.position.z;
    // Must be inside Room 3 (Doll Room / Girl's Study)
    if (lz >= -5.2 || lx < -17.3 || lx > -9.6) return false;

    const targetWorld = new THREE.Vector3(
      this.buildingGroup.position.x + this.studyDollPortraitPos.x,
      this.buildingGroup.position.y + this.studyDollPortraitPos.y,
      this.buildingGroup.position.z + this.studyDollPortraitPos.z
    );
    const toTarget = targetWorld.sub(camera.position);
    const dist = toTarget.length();
    if (dist > 7.8) return false;

    toTarget.normalize();
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    return camDir.dot(toTarget) >= 0.84;
  }

  swapStudyDollPortraitToHorror() {
    if (!this.studyDollPortraitMat || !this.girlDollHorrorTex) return;
    this.studyDollPortraitMat.map = this.girlDollHorrorTex;
    this.studyDollPortraitMat.needsUpdate = true;
  }

  moveStudyDollToFloor() {
    this.studyCupboardOpen = false;
    this.studyCupboardProgress = 0;
    if (this.studyLeftDoorPivot && this.studyRightDoorPivot) {
      this.studyLeftDoorPivot.rotation.y = 0;
      this.studyRightDoorPivot.rotation.y = 0;
    }
    if (this.studyCupboardLight) {
      this.studyCupboardLight.intensity = 0;
    }
    if (this.studyDollAnchor) {
      // YXZ: R_x(-PI/2) puts face +Y (up) and head -Z; R_y(PI) flips head to +Z (into room) while keeping face +Y (up)
      this.studyDollAnchor.position.set(-13.9, this.studyFloorY + 0.18, -11.42);
      this.studyDollAnchor.rotation.order = 'YXZ';
      this.studyDollAnchor.rotation.set(-Math.PI * 0.48, Math.PI + 0.18, 0.08);
    }
    this.studyDollState = 'floor';
  }

  moveStudyDollToDoorpost() {
    if (this.studyDollAnchor) {
      // Lying on the right doorpost with head pointing +Z into the hall and face pointing UP (+Y)
      this.studyDollAnchor.position.set(-12.95, this.studyFloorY + 0.18, -5.32);
      this.studyDollAnchor.rotation.order = 'YXZ';
      this.studyDollAnchor.rotation.set(-Math.PI * 0.46, Math.PI - 0.22, 0.08);
    }
    this.studyDollState = 'doorpost';
  }

  isLookingAtDoorpostDoll(camera, playerPos, floorY = 0.92) {
    if (this.studyDollState !== 'doorpost' || !this.studyDollAnchor || floorY >= 3.5) return false;
    const lx = playerPos.x - this.buildingGroup.position.x;
    const lz = playerPos.z - this.buildingGroup.position.z;
    if (lz < -5.2) return false;

    const targetWorld = new THREE.Vector3();
    this.studyDollAnchor.getWorldPosition(targetWorld);
    targetWorld.y += 0.12;
    const toTarget = targetWorld.sub(camera.position);
    const dist = toTarget.length();
    if (dist > 10.5) return false;

    toTarget.normalize();
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    return camDir.dot(toTarget) >= 0.78;
  }

  triggerChandelierFall() {
    if (this.chandFalling || this.chandBroken) return false;
    this.chandFalling = true;
    this.chandVelY = -0.5;
    if (this.chandChain) this.chandChain.visible = false;
    return true;
  }

  updateInteriorLights(elapsedSec, dt = 0.016, onChandelierImpact = null) {
    if (!this.chandLight || !this.interiorGroup?.visible) return;

    // Chandelier fall & smash physics
    if (this.chandFalling && this.chandGroup) {
      this.chandVelY -= 14.5 * dt;
      this.chandGroup.position.y += this.chandVelY * dt;
      this.chandGroup.rotation.z += 0.45 * dt;
      this.chandGroup.rotation.x += 0.75 * dt;

      if (this.chandGroup.position.y <= 2.35) {
        this.chandFalling = false;
        this.chandBroken = true;
        this.chandGroup.position.y = 1.45;
        this.chandGroup.rotation.set(1.38, 0.3, 0.45);
        this.chandLight.intensity = 0;
        if (this.chandBulbMat) this.chandBulbMat.emissiveIntensity = 0;
        if (this.chandBrokenGroup) this.chandBrokenGroup.visible = true;
        if (onChandelierImpact) onChandelierImpact();
      }
    }

    // Barely-glowing eerie chandelier flicker (while intact)
    if (!this.chandBroken) {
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
    }

    // Dim & flicker the First-Floor upper gallery sconces just like the lower level
    if (this.corridorBlackoutActive) {
      if (this.chandLight) this.chandLight.intensity = 0;
      for (const sl of this.upperSconceLights) sl.intensity = 0;
      if (this.sconceBulbMat) this.sconceBulbMat.emissiveIntensity = 0;
    } else {
      const uWave =
        Math.sin(elapsedSec * 9.1 + 2.2) * 0.3 +
        Math.sin(elapsedSec * 24.3 + 1.1) * 0.22;
      const uDipTrigger = Math.sin(elapsedSec * 3.1 + 0.8) * Math.sin(elapsedSec * 6.3);
      const uDip = uDipTrigger > 0.62 ? 0.06 : uDipTrigger > 0.35 ? 0.32 : 1.0;
      const uFactor = Math.max(0.04, (0.82 + uWave) * uDip);

      for (const sl of this.upperSconceLights) {
        sl.intensity = 0.26 * uFactor;
      }
      if (this.sconceBulbMat) {
        this.sconceBulbMat.emissiveIntensity = 0.32 * uFactor;
      }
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
    for (const pl of this.pujaLights) {
      pl.intensity = 0.48 * (0.78 + Math.sin(elapsedSec * 7.5 + 1.1) * 0.22);
    }
    if (this.kitchenBulbMat) {
      this.kitchenBulbMat.emissiveIntensity = 0.35 * kFactor;
    }

    // Inner upper room (Blocked Room) hanging bulb: dim eerie glow with slow flicker after 5s
    if (this.upperInnerLight && this.upperInnerBulbMat) {
      if (!this.upperInnerLightOn) {
        this.upperInnerLight.intensity = 0;
        this.upperInnerBulbMat.emissiveIntensity = 0;
      } else {
        this.upperInnerLightTimer += dt;
        if (this.upperInnerLightTimer < 5.0) {
          this.upperInnerLight.intensity = 0.55;
          this.upperInnerBulbMat.emissiveIntensity = 0.45;
        } else {
          const sWave =
            Math.sin(elapsedSec * 6.2 + 0.5) * 0.28 +
            Math.sin(elapsedSec * 15.8 + 1.7) * 0.18;
          const sDipTrigger = Math.sin(elapsedSec * 2.1 + 1.3) * Math.sin(elapsedSec * 4.7);
          const sDip = sDipTrigger > 0.62 ? 0.08 : sDipTrigger > 0.35 ? 0.36 : 1.0;
          const sFactor = Math.max(0.08, (0.85 + sWave) * sDip);
          this.upperInnerLight.intensity = 0.55 * sFactor;
          this.upperInnerBulbMat.emissiveIntensity = 0.45 * sFactor;
        }
      }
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

    if (this.pujaBellPivot) {
      const bAccel = -11.5 * Math.sin(this.pujaBellAngle) - 0.9 * this.pujaBellVel;
      this.pujaBellVel += bAccel * dt;
      this.pujaBellAngle += this.pujaBellVel * dt;
      this.pujaBellPivot.rotation.z = this.pujaBellAngle;
    }

    for (const s of this.shelfInstances) {
      for (const d of s.drawers) {
        const target = d.open ? 1 : 0;
        if (Math.abs(d.progress - target) > 0.002) {
          d.progress += (target - d.progress) * Math.min(1, dt * 8.5);
          d.group.position.z = -0.36 * d.progress;
        }
      }
    }

    if (this.weepingFigureGroup && !this.weepingIsStanding) {
      this.weepingFigureGroup.scale.y = 1 + Math.sin(elapsedSec * 4.4) * 0.018;
      this.weepingFigureGroup.rotation.z = Math.sin(elapsedSec * 3.1) * 0.014;
    }

    for (const h of this.hideSpots) {
      if (h.type === 'almirah' && h.leftDoorPivot && h.rightDoorPivot) {
        const target = h.doorTarget ?? 0;
        if (Math.abs(h.doorProgress - target) > 0.002) {
          h.doorProgress += (target - h.doorProgress) * Math.min(1, dt * 6.5);
          h.leftDoorPivot.rotation.y = -1.55 * h.doorProgress;
          h.rightDoorPivot.rotation.y = 1.55 * h.doorProgress;
        }
      }
    }
  }

  getNearestClosedDoor(worldX, worldZ, floorY = 0.92) {
    const lx = worldX - this.buildingGroup.position.x;
    const lz = worldZ - this.buildingGroup.position.z;

    let best = null;
    let bestDist = 1.95;
    for (const d of this.interactiveDoors) {
      if (d.opened || d.opening) continue;
      if (Math.abs((d.localY ?? 0.92) - floorY) > 1.5) continue;
      const dist = Math.hypot(lx - d.localX, lz - d.localZ);
      if (dist < bestDist) {
        bestDist = dist;
        best = d;
      }
    }
    return best;
  }

  isRoomOpen(id) {
    const d = this.interactiveDoors.find((item) => item.id === id);
    return Boolean(d && d.opened && d.animProgress >= 0.45);
  }

  openRoomDoor(doorEntry) {
    if (!doorEntry || doorEntry.locked || doorEntry.opened || doorEntry.opening) return false;
    doorEntry.opened = true;
    doorEntry.opening = true;
    doorEntry.animElapsed = 0;
    doorEntry.animProgress = 0;
    return true;
  }

  _createCrowbarMesh() {
    const tex = new THREE.TextureLoader().load('/assets/crowbar_tex.jpg');
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.52,
      metalness: 0.72,
    });
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.62, 10), mat);
    shaft.rotation.z = Math.PI / 2;
    g.add(shaft);

    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 8, 14, Math.PI * 0.8), mat);
    hook.position.set(0.31, 0, -0.055);
    hook.rotation.x = Math.PI / 2;
    hook.rotation.z = -Math.PI * 0.25;
    g.add(hook);

    const chisel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.01, 0.032), mat);
    chisel.position.set(-0.34, 0, 0.012);
    chisel.rotation.y = 0.28;
    g.add(chisel);

    // Subtle invisible click-target box so it's easy to tap/click on desktop & mobile
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.25, 0.35),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    g.add(hitBox);
    g.traverse((c) => {
      if (c.isMesh) c.userData.isCrowbar = true;
    });
    return g;
  }

  getCrowbarRayTarget() {
    if (this.crowbarCollected || !this.crowbarMesh || !this.crowbarMesh.visible) return null;
    return this.crowbarMesh;
  }

  getCrowbarLocalX() {
    return this.crowbarMesh ? this.crowbarMesh.position.x : -7.0;
  }

  startCorridorDollLimelight(worldX, worldZ, floorY) {
    const lx = worldX - this.buildingGroup.position.x;
    const lz = worldZ - this.buildingGroup.position.z;
    this.corridorBlackoutActive = true;
    if (this.corridorRedSpotlight && this.corridorRedTarget) {
      this.corridorRedTarget.position.set(lx, floorY, lz);
      this.corridorRedSpotlight.position.set(lx, floorY + 3.1, lz);
      this.corridorRedSpotlight.intensity = 10.5;
    }
    if (this.corridorSilhouetteGroup) {
      const dollX = lx > -7.0 ? lx - 4.2 : lx + 4.2;
      this.corridorSilhouetteGroup.position.set(dollX, floorY, -4.4);
      this.corridorSilhouetteGroup.rotation.y = Math.atan2(lx - dollX, lz - -4.4);
      this.corridorSilhouetteGroup.visible = true;
    }
  }

  stopCorridorDollLimelight() {
    this.corridorBlackoutActive = false;
    if (this.corridorRedSpotlight) {
      this.corridorRedSpotlight.intensity = 0;
    }
    if (this.corridorSilhouetteGroup) {
      this.corridorSilhouetteGroup.visible = false;
    }
  }

  isNearCrowbar(worldX, worldZ, floorY = 0.92) {
    if (this.crowbarCollected || !this.crowbarMesh || !this.crowbarMesh.visible) return false;
    if (floorY < 3.5) return false;
    const lx = worldX - this.buildingGroup.position.x;
    const lz = worldZ - this.buildingGroup.position.z;
    return Math.hypot(lx - this.crowbarMesh.position.x, lz - this.crowbarMesh.position.z) < 2.6;
  }

  collectCrowbar() {
    if (this.crowbarCollected || !this.crowbarMesh) return false;
    this.crowbarCollected = true;
    this.crowbarMesh.visible = false;
    return true;
  }

  isNearBlockedEscapeDoor(worldX, worldZ, floorY = 0.92) {
    const d = this.interactiveDoors.find((item) => item.id === 'upper_1_-10.4');
    if (!d || d.opened || d.opening) return false;
    if (Math.abs((d.localY ?? 4.66) - floorY) > 1.5) return false;
    const lx = worldX - this.buildingGroup.position.x;
    const lz = worldZ - this.buildingGroup.position.z;
    if (lz < 5.45 || lz > 8.2) return false;
    return Math.hypot(lx - d.localX, lz - d.localZ) < 2.6;
  }

  pryOpenBlockedDoor() {
    const d = this.interactiveDoors.find((item) => item.id === 'upper_1_-10.4');
    if (!d || d.opened || d.opening) return false;
    d.locked = false;
    d.opened = true;
    d.opening = true;
    d.animElapsed = 0;
    d.animProgress = 0;
    return true;
  }

  openFrontDoor() {
    if (this.frontDoorLocked || this.doorOpened || this.doorOpening) return false;
    this.doorOpened = true;
    this.doorOpening = true;
    this.doorAnimElapsed = 0;
    this.doorAnimProgress = 0;
    if (this.interiorGroup) this.interiorGroup.visible = true;
    return true;
  }

  unlockAndOpenFrontDoor() {
    this.frontDoorLocked = false;
    if (!this.doorOpened && !this.doorOpening) {
      this.doorOpened = true;
      this.doorOpening = true;
      this.doorAnimElapsed = 0;
      this.doorAnimProgress = 0;
    }
    if (this.interiorGroup) this.interiorGroup.visible = true;
    return true;
  }

  lockFrontDoor() {
    this.frontDoorLocked = true;
    this.doorOpened = false;
    this.doorOpening = false;
    this.doorAnimProgress = 0;
    if (this.doorPivot) {
      this.doorPivot.rotation.y = 0;
    }
    if (this.interiorGroup) {
      this.interiorGroup.visible = true;
    }
  }

  updateDoorAnimation(dt) {
    if (this.doorOpening && this.doorPivot) {
      this.doorAnimElapsed += dt;
      const t = Math.min(1, this.doorAnimElapsed / this.doorAnimDuration);
      this.doorAnimProgress = t;
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      this.doorPivot.rotation.y = -1.65 * eased;
      if (t >= 1) this.doorOpening = false;
    }

    for (const d of this.interactiveDoors) {
      if (!d.opening || !d.pivot) continue;
      d.animElapsed += dt;
      const t = Math.min(1, d.animElapsed / this.doorAnimDuration);
      d.animProgress = t;
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      d.pivot.rotation.y = d.openAngle * eased;
      if (t >= 1) d.opening = false;
    }

    const cupTarget = this.studyCupboardOpen ? 1 : 0;
    if (Math.abs(this.studyCupboardProgress - cupTarget) > 0.001) {
      const step = Math.min(1, dt * 3.5);
      this.studyCupboardProgress += (cupTarget - this.studyCupboardProgress) * step;
      if (Math.abs(this.studyCupboardProgress - cupTarget) <= 0.002) {
        this.studyCupboardProgress = cupTarget;
      }
      if (this.studyLeftDoorPivot) {
        this.studyLeftDoorPivot.rotation.y = -2.05 * this.studyCupboardProgress;
      }
      if (this.studyRightDoorPivot) {
        this.studyRightDoorPivot.rotation.y = 2.05 * this.studyCupboardProgress;
      }
      if (this.studyCupboardLight) {
        this.studyCupboardLight.intensity = 1.15 * this.studyCupboardProgress;
      }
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
