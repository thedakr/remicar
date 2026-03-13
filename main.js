import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Scene setup
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc8dce8, 80, 200);

// Procedural cloudy sky dome
(function createSkyDome() {
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 1024;
  skyCanvas.height = 512;
  const ctx = skyCanvas.getContext('2d');

  // Sky gradient: blue at top, pale near horizon
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#5a8abf');
  grad.addColorStop(0.35, '#7eaed4');
  grad.addColorStop(0.6, '#b0cfe0');
  grad.addColorStop(1.0, '#d4e4ee');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Paint clouds using layered translucent ellipses
  function drawCloud(cx, cy, w, h, opacity) {
    const puffs = 5 + Math.floor(Math.random() * 8);
    for (let p = 0; p < puffs; p++) {
      const px = cx + (Math.random() - 0.5) * w;
      const py = cy + (Math.random() - 0.5) * h * 0.5;
      const pr = (0.3 + Math.random() * 0.7) * h;
      const pGrad = ctx.createRadialGradient(px, py, 0, px, py, pr);
      pGrad.addColorStop(0, `rgba(255, 255, 255, ${opacity})`);
      pGrad.addColorStop(0.5, `rgba(245, 248, 255, ${opacity * 0.5})`);
      pGrad.addColorStop(1, 'rgba(240, 245, 255, 0)');
      ctx.fillStyle = pGrad;
      ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    }
  }

  // Scatter clouds across the sky
  for (let i = 0; i < 30; i++) {
    const cx = Math.random() * 1024;
    const cy = 40 + Math.random() * 280;
    const w = 60 + Math.random() * 180;
    const h = 20 + Math.random() * 50;
    const opacity = 0.3 + Math.random() * 0.5;
    drawCloud(cx, cy, w, h, opacity);
  }

  const skyTexture = new THREE.CanvasTexture(skyCanvas);
  skyTexture.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = skyTexture;
})();

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 300);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// Lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
dirLight.position.set(10, 20, 10);
scene.add(dirLight);

// Road curve function — takes a "distance" value, returns X offset
// Uses layered sine waves for organic-feeling curves
let distanceTraveled = 0;

function roadCurveX(d) {
  return Math.sin(d * 0.004) * 8 + Math.sin(d * 0.0015) * 5 + Math.cos(d * 0.007) * 3;
}

// Height curve — gentle rolling hills
function roadCurveY(d) {
  return Math.sin(d * 0.005) * 1.0 + Math.sin(d * 0.002) * 1.5 + Math.cos(d * 0.008) * 0.5;
}

// Get the curve tangent angle at a given distance
function roadAngle(d) {
  const delta = 0.5;
  const dx = roadCurveX(d + delta) - roadCurveX(d - delta);
  return Math.atan2(dx, delta * 2);
}

// Ground
const groundGeo = new THREE.PlaneGeometry(400, 400);
const groundMat = new THREE.MeshStandardMaterial({ color: 0x4a7a2e });
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.01;
scene.add(ground);

// Road segments — small planes that follow the curve smoothly
const roadSegments = [];
const roadSegCount = 800;
const roadSegSpacing = 0.3;
const roadSegGeo = new THREE.PlaneGeometry(12, roadSegSpacing + 0.1);
const roadSegMat = new THREE.MeshStandardMaterial({ color: 0x333333 });

for (let i = 0; i < roadSegCount; i++) {
  const seg = new THREE.Mesh(roadSegGeo, roadSegMat);
  seg.rotation.x = -Math.PI / 2;
  seg.position.y = 0.01;
  seg.position.z = -i * roadSegSpacing;
  scene.add(seg);
  roadSegments.push(seg);
}

// Lane dashes (center line)
const dashes = [];
const dashGeo = new THREE.PlaneGeometry(0.2, 2.5);
const dashMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
const dashSpacing = 5;
const dashCount = 40;

for (let i = 0; i < dashCount; i++) {
  const dash = new THREE.Mesh(dashGeo, dashMat);
  dash.rotation.x = -Math.PI / 2;
  dash.position.y = 0.02;
  dash.position.z = -i * dashSpacing;
  scene.add(dash);
  dashes.push(dash);
}

// Side markers (posts on each side of road)
const markerGeo = new THREE.BoxGeometry(0.3, 0.5, 0.3);
const markerMat = new THREE.MeshStandardMaterial({ color: 0x777755 });
const markers = [];
const markerSpacing = 8;
const markerCount = 30;

for (let i = 0; i < markerCount; i++) {
  const left = new THREE.Mesh(markerGeo, markerMat);
  left.position.y = 0.25;
  left.position.z = -i * markerSpacing;
  left.userData.side = -6.5;
  scene.add(left);
  markers.push(left);

  const right = new THREE.Mesh(markerGeo, markerMat);
  right.position.y = 0.25;
  right.position.z = -i * markerSpacing;
  right.userData.side = 6.5;
  scene.add(right);
  markers.push(right);
}


// Traffic cones
const cones = [];
const coneCount = 15;
const coneSpacing = 12;

function createCone() {
  const group = new THREE.Group();
  const coneGeo = new THREE.ConeGeometry(0.25, 0.8, 8);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xff6600 });
  const coneMesh = new THREE.Mesh(coneGeo, coneMat);
  coneMesh.position.y = 0.4;
  group.add(coneMesh);

  const stripeGeo = new THREE.CylinderGeometry(0.18, 0.2, 0.12, 8);
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const stripe = new THREE.Mesh(stripeGeo, stripeMat);
  stripe.position.y = 0.55;
  group.add(stripe);

  const baseGeo = new THREE.BoxGeometry(0.5, 0.05, 0.5);
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xff6600 });
  const base = new THREE.Mesh(baseGeo, baseMat);
  base.position.y = 0.025;
  group.add(base);

  return group;
}

for (let i = 0; i < coneCount; i++) {
  const cone = createCone();
  cone.userData.roadOffset = (Math.random() - 0.5) * 6;
  cone.position.z = -i * coneSpacing - (Math.random() * 4);
  // Physics state for each cone
  cone.userData.hit = false;
  cone.userData.vx = 0;
  cone.userData.vy = 0;
  cone.userData.vz = 0;
  cone.userData.spinX = 0;
  cone.userData.spinY = 0;
  cone.userData.spinZ = 0;
  scene.add(cone);
  cones.push(cone);
}

// Trees - loaded from GLB, scattered along both sides of road
const trees = [];
const treeCount = 40;
const treeSpacing = 6;
let treeModels = [];

const treeLoader = new GLTFLoader();
treeLoader.load('assets/low_poly_trees.glb', (gltf) => {
  gltf.scene.traverse((child) => {
    if (child.isMesh && child.name.includes('tree')) {
      // Only use upright trees (height > width in the model)
      const box = new THREE.Box3().setFromObject(child);
      const size = box.getSize(new THREE.Vector3());
      const height = size.y;
      const width = Math.max(size.x, size.z);
      if (height / width > 1.2) {
        treeModels.push(child);
      }
    }
  });
  console.log('Tree models loaded:', treeModels.length);

  for (let i = 0; i < treeCount; i++) {
    const treeTemplate = treeModels[Math.floor(Math.random() * treeModels.length)];
    const tree = treeTemplate.clone();
    tree.material = treeTemplate.material.clone();

    const scale = 0.8 + Math.random() * 0.7;
    tree.scale.setScalar(scale);
    tree.rotation.x = -Math.PI / 2;

    const side = Math.random() > 0.5 ? 1 : -1;
    const distFromRoad = 15 + Math.random() * 40;
    tree.userData.sideOffset = side * distFromRoad;
    tree.position.z = -i * treeSpacing - Math.random() * 4;

    scene.add(tree);
    trees.push(tree);
  }
});

// Boulders — loaded from GLB models, scattered along terrain
const boulders = [];
const boulderCount = 30;
const boulderSpacing = 8;
let boulderModels = [];
let bouldersReady = false;

const boulderFiles = [
  'assets/free_low_poly_rock_boulder.glb',
  'assets/rock_boulder_game_ready_asset.glb',
  'assets/sandstone_boulder (1).glb'
];
let boulderFilesLoaded = 0;

const boulderLoader = new GLTFLoader();
for (const file of boulderFiles) {
  boulderLoader.load(file, (gltf) => {
    gltf.scene.traverse((child) => {
      if (child.isMesh) {
        // Measure and normalize each mesh to unit size for consistent scaling later
        const box = new THREE.Box3().setFromObject(child);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        if (maxDim > 0) {
          child.userData.normScale = 1.0 / maxDim;
        } else {
          child.userData.normScale = 1;
        }
        boulderModels.push(child);
      }
    });
    boulderFilesLoaded++;
    if (boulderFilesLoaded === boulderFiles.length) {
      console.log('Boulder models loaded:', boulderModels.length);
      spawnBoulders();
    }
  });
}

function spawnBoulders() {
  for (let i = 0; i < boulderCount; i++) {
    const template = boulderModels[Math.floor(Math.random() * boulderModels.length)];
    const boulder = template.clone();
    if (template.material) boulder.material = template.material.clone();

    // Normalize to unit size, then apply random scale
    const ns = template.userData.normScale;
    const targetSize = 0.8 + Math.random() * 2.5; // 0.8 to 3.3 units
    boulder.scale.set(ns * targetSize, ns * targetSize * (0.5 + Math.random() * 0.5), ns * targetSize);
    boulder.rotation.y = Math.random() * Math.PI * 2;

    const side = Math.random() > 0.5 ? 1 : -1;
    const distFromRoad = 8 + Math.random() * 50;
    boulder.userData.sideOffset = side * distFromRoad;
    boulder.position.z = -i * boulderSpacing - Math.random() * 4;
    scene.add(boulder);
    boulders.push(boulder);
  }
  bouldersReady = true;
}

// Desert bushes — clusters of squashed spheres for scrubby vegetation
const bushes = [];
const bushCount = 50;
const bushSpacing = 5;
const bushColors = [0x3a6e2a, 0x4b7a3a, 0x2e5e20, 0x5a8a3a, 0x4a8448];

function createBush() {
  const group = new THREE.Group();
  const clumpCount = 2 + Math.floor(Math.random() * 4);
  const color = bushColors[Math.floor(Math.random() * bushColors.length)];
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
  for (let j = 0; j < clumpCount; j++) {
    const r = 0.2 + Math.random() * 0.4;
    const geo = new THREE.SphereGeometry(r, 6, 5);
    // Irregular shape
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(i,
        pos.getX(i) * (0.8 + Math.random() * 0.4),
        pos.getY(i) * (0.6 + Math.random() * 0.3),
        pos.getZ(i) * (0.8 + Math.random() * 0.4)
      );
    }
    geo.computeVertexNormals();
    const sphere = new THREE.Mesh(geo, mat);
    sphere.position.set(
      (Math.random() - 0.5) * 0.6,
      r * 0.4,
      (Math.random() - 0.5) * 0.6
    );
    group.add(sphere);
  }
  return group;
}

for (let i = 0; i < bushCount; i++) {
  const bush = createBush();
  const scale = 0.5 + Math.random() * 1.0;
  bush.scale.setScalar(scale);
  const side = Math.random() > 0.5 ? 1 : -1;
  const distFromRoad = 9 + Math.random() * 40;
  bush.userData.sideOffset = side * distFromRoad;
  bush.position.z = -i * bushSpacing - Math.random() * 3;
  scene.add(bush);
  bushes.push(bush);
}

// Ground cover — InstancedMesh for massive blade count at 1 draw call
const GRASS_COUNT = 100000;
const GRASS_DEPTH = 300;  // how far ahead/behind grass extends

// Blade geometry: a single thin quad (2 triangles)
const bladeW = 0.05;
const bladeH = 0.5;
const bladeGeo = new THREE.PlaneGeometry(bladeW, bladeH);
// Shift vertices up so blade base is at y=0
bladeGeo.translate(0, bladeH / 2, 0);

const grassMat = new THREE.MeshStandardMaterial({
  color: 0x4a8a2e,
  side: THREE.DoubleSide,
});

const grassMesh = new THREE.InstancedMesh(bladeGeo, grassMat, GRASS_COUNT);
grassMesh.frustumCulled = false;
scene.add(grassMesh);

// Per-blade color variation — bake prairie palette into instance colors
const grassPalette = [
  new THREE.Color(0x4a8a2e), new THREE.Color(0x5a9a3e),
  new THREE.Color(0x3a7a20), new THREE.Color(0x6aaa48),
  new THREE.Color(0x3e6e22), new THREE.Color(0x58944a),
  new THREE.Color(0x4e8838), new THREE.Color(0x5e9e40),
];
for (let i = 0; i < GRASS_COUNT; i++) {
  grassMesh.setColorAt(i, grassPalette[Math.floor(Math.random() * grassPalette.length)]);
}
grassMesh.instanceColor.needsUpdate = true;

// Per-blade persistent data: sideOffset, localZ (position within the scroll window),
// rotationY, scale, lean
const grassSideOffset = new Float32Array(GRASS_COUNT);
const grassLocalZ = new Float32Array(GRASS_COUNT);
const grassRotY = new Float32Array(GRASS_COUNT);
const grassScaleH = new Float32Array(GRASS_COUNT);
const grassLean = new Float32Array(GRASS_COUNT);

for (let i = 0; i < GRASS_COUNT; i++) {
  const side = Math.random() > 0.5 ? 1 : -1;
  grassSideOffset[i] = side * (7.5 + Math.random() * 52);
  grassLocalZ[i] = -Math.random() * GRASS_DEPTH;
  grassRotY[i] = Math.random() * Math.PI;
  grassScaleH[i] = 0.4 + Math.random() * 1.2;
  grassLean[i] = (Math.random() - 0.5) * 0.35;
}

// Reusable matrix/quaternion/vector for animate loop
const _grassMatrix = new THREE.Matrix4();
const _grassPos = new THREE.Vector3();
const _grassQuat = new THREE.Quaternion();
const _grassScale = new THREE.Vector3();
const _grassEuler = new THREE.Euler();

// Dirt patches and pebble clusters (kept as regular meshes — small count)
const dirtPatches = [];
const dirtCount = 40;
const dirtSpacing = 7;
const dirtColors = [0x8a7a5a, 0x7a6a4a, 0x9a8a6a, 0x6e6040];
const dirtMats = dirtColors.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 1.0 }));

for (let i = 0; i < dirtCount; i++) {
  const radius = 1.0 + Math.random() * 3.5;
  const geo = new THREE.CircleGeometry(radius, 6 + Math.floor(Math.random() * 4));
  const mat = dirtMats[Math.floor(Math.random() * dirtMats.length)];
  const patch = new THREE.Mesh(geo, mat);
  patch.rotation.x = -Math.PI / 2;
  const side = Math.random() > 0.5 ? 1 : -1;
  patch.userData.sideOffset = side * (8 + Math.random() * 50);
  patch.position.z = -i * dirtSpacing - Math.random() * 4;
  patch.position.y = 0.008;
  scene.add(patch);
  dirtPatches.push(patch);
}

const pebbleClusters = [];
const pebbleCount = 20;
const pebbleSpacing = 14;

for (let i = 0; i < pebbleCount; i++) {
  const group = new THREE.Group();
  const count = 3 + Math.floor(Math.random() * 6);
  for (let s = 0; s < count; s++) {
    const r = 0.04 + Math.random() * 0.1;
    const geo = new THREE.SphereGeometry(r, 5, 4);
    const shade = 0.35 + Math.random() * 0.3;
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(shade, shade * 0.95, shade * 0.85),
      roughness: 0.95, flatShading: true
    });
    const stone = new THREE.Mesh(geo, mat);
    stone.position.set((Math.random() - 0.5) * 0.6, r * 0.4, (Math.random() - 0.5) * 0.6);
    stone.scale.y *= 0.4 + Math.random() * 0.3;
    group.add(stone);
  }
  const side = Math.random() > 0.5 ? 1 : -1;
  group.userData.sideOffset = side * (8 + Math.random() * 50);
  group.position.z = -i * pebbleSpacing - Math.random() * 4;
  scene.add(group);
  pebbleClusters.push(group);
}

// Car
let car = null;
let carBaseY = 0;
const loader = new GLTFLoader();
loader.load('assets/conceptcar_2011.glb', (gltf) => {
  car = gltf.scene;

  const box = new THREE.Box3().setFromObject(car);
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z);
  const targetSize = 3.5;
  const scaleFactor = targetSize / maxDim;
  car.scale.setScalar(scaleFactor);

  const scaledBox = new THREE.Box3().setFromObject(car);
  const center = scaledBox.getCenter(new THREE.Vector3());
  car.position.x = -center.x;
  car.position.y = -scaledBox.min.y;
  car.position.z = -center.z;
  carBaseY = car.position.y;

  car.rotation.y = -Math.PI / 2;

  scene.add(car);
  console.log('Car loaded, scale:', scaleFactor);

  animate();
}, undefined, (error) => {
  console.error('Error loading car model:', error);
});

// Input
const keys = {};
window.addEventListener('keydown', (e) => keys[e.key] = true);
window.addEventListener('keyup', (e) => keys[e.key] = false);

// Pause
let paused = false;
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    paused = !paused;
  }
});

// Game state
let currentSpeed = 0.4;
const maxSpeed = 1.2;
const minSpeed = 0;
const acceleration = 0.01;
const deceleration = 0.015;
// Steering physics
let lateralVelocity = 0;
const steerAccel = 0.006;       // how fast lateral speed builds per frame
const steerMaxBase = 0.10;      // max lateral speed at full forward speed
const steerFriction = 0.90;     // lateral velocity decay when not steering (lower = more drag)
const laneMin = -30;
const laneMax = 30;

camera.position.set(0, 4, 8);
camera.lookAt(0, 1, 0);

function animate() {
  requestAnimationFrame(animate);
  if (!car || paused) return;

  // Speed
  if (keys['ArrowUp'] || keys['w']) {
    currentSpeed = Math.min(currentSpeed + acceleration, maxSpeed);
  }
  if (keys['ArrowDown'] || keys['s']) {
    currentSpeed = Math.max(currentSpeed - deceleration, minSpeed);
  }

  // Left/right steering — momentum-based
  const speedRatio = currentSpeed / maxSpeed;
  const steerMax = steerMaxBase * (0.3 + 0.7 * speedRatio); // faster = more responsive, but capped
  let steerInput = 0;
  if (keys['ArrowLeft'] || keys['a']) steerInput -= 1;
  if (keys['ArrowRight'] || keys['d']) steerInput += 1;

  if (steerInput !== 0) {
    lateralVelocity += steerInput * steerAccel;
    lateralVelocity = Math.max(-steerMax, Math.min(steerMax, lateralVelocity));
  } else {
    lateralVelocity *= steerFriction; // decay when no input
    if (Math.abs(lateralVelocity) < 0.001) lateralVelocity = 0;
  }
  car.position.x += lateralVelocity;

  // Advance distance
  distanceTraveled += currentSpeed;

  // Scroll and curve road segments
  for (let i = 0; i < roadSegments.length; i++) {
    const seg = roadSegments[i];
    seg.position.z += currentSpeed;
    if (seg.position.z > 15) {
      seg.position.z -= roadSegCount * roadSegSpacing;
    }
    const segDist = distanceTraveled - seg.position.z;
    seg.position.x = roadCurveX(segDist);
    seg.position.y = roadCurveY(segDist) + 0.01;
  }

  // Scroll and curve dashes
  for (const dash of dashes) {
    dash.position.z += currentSpeed;
    if (dash.position.z > 15) {
      dash.position.z -= dashCount * dashSpacing;
    }
    const dashDist = distanceTraveled - dash.position.z;
    dash.position.x = roadCurveX(dashDist);
    dash.position.y = roadCurveY(dashDist) + 0.02;
  }

  // Scroll and curve markers
  for (const marker of markers) {
    marker.position.z += currentSpeed;
    if (marker.position.z > 15) {
      marker.position.z -= markerCount * markerSpacing;
    }
    const mDist = distanceTraveled - marker.position.z;
    marker.position.x = roadCurveX(mDist) + marker.userData.side;
    marker.position.y = roadCurveY(mDist) + 0.25;
  }

  // Scroll trees
  for (const tree of trees) {
    tree.position.z += currentSpeed;
    if (tree.position.z > 15) {
      tree.position.z -= treeCount * treeSpacing;
      // Randomize side and distance when recycled
      const side = Math.random() > 0.5 ? 1 : -1;
      tree.userData.sideOffset = side * (15 + Math.random() * 40);
    }
    const tDist = distanceTraveled - tree.position.z;
    tree.position.x = roadCurveX(tDist) + tree.userData.sideOffset;
    tree.position.y = roadCurveY(tDist);
  }

  // Scroll boulders
  for (const boulder of boulders) {
    boulder.position.z += currentSpeed;
    if (boulder.position.z > 15) {
      boulder.position.z -= boulderCount * boulderSpacing;
      const side = Math.random() > 0.5 ? 1 : -1;
      boulder.userData.sideOffset = side * (8 + Math.random() * 50);
    }
    const bDist = distanceTraveled - boulder.position.z;
    boulder.position.x = roadCurveX(bDist) + boulder.userData.sideOffset;
    boulder.position.y = roadCurveY(bDist);
  }

  // Scroll bushes
  for (const bush of bushes) {
    bush.position.z += currentSpeed;
    if (bush.position.z > 15) {
      bush.position.z -= bushCount * bushSpacing;
      const side = Math.random() > 0.5 ? 1 : -1;
      bush.userData.sideOffset = side * (9 + Math.random() * 40);
    }
    const buDist = distanceTraveled - bush.position.z;
    bush.position.x = roadCurveX(buDist) + bush.userData.sideOffset;
    bush.position.y = roadCurveY(buDist);
  }

  // Update instanced grass — 1M blades, 1 draw call
  for (let i = 0; i < GRASS_COUNT; i++) {
    // Scroll Z and recycle
    grassLocalZ[i] += currentSpeed;
    if (grassLocalZ[i] > 15) {
      grassLocalZ[i] -= GRASS_DEPTH;
    }
    const d = distanceTraveled - grassLocalZ[i];
    const cx = roadCurveX(d);
    const cy = roadCurveY(d);

    _grassPos.set(cx + grassSideOffset[i], cy, grassLocalZ[i]);
    _grassEuler.set(grassLean[i], grassRotY[i], 0);
    _grassQuat.setFromEuler(_grassEuler);
    _grassScale.set(1, grassScaleH[i], 1);
    _grassMatrix.compose(_grassPos, _grassQuat, _grassScale);
    grassMesh.setMatrixAt(i, _grassMatrix);
  }
  grassMesh.instanceMatrix.needsUpdate = true;

  // Scroll dirt patches
  for (const patch of dirtPatches) {
    patch.position.z += currentSpeed;
    if (patch.position.z > 15) {
      patch.position.z -= dirtCount * dirtSpacing;
      const side = Math.random() > 0.5 ? 1 : -1;
      patch.userData.sideOffset = side * (8 + Math.random() * 50);
    }
    const dd = distanceTraveled - patch.position.z;
    patch.position.x = roadCurveX(dd) + patch.userData.sideOffset;
    patch.position.y = roadCurveY(dd) + 0.008;
  }

  // Scroll pebble clusters
  for (const cluster of pebbleClusters) {
    cluster.position.z += currentSpeed;
    if (cluster.position.z > 15) {
      cluster.position.z -= pebbleCount * pebbleSpacing;
      const side = Math.random() > 0.5 ? 1 : -1;
      cluster.userData.sideOffset = side * (8 + Math.random() * 50);
    }
    const pd = distanceTraveled - cluster.position.z;
    cluster.position.x = roadCurveX(pd) + cluster.userData.sideOffset;
    cluster.position.y = roadCurveY(pd);
  }

  // Scroll and curve cones + collision physics
  const collisionDist = 1.5; // how close car needs to be to hit a cone
  for (const cone of cones) {
    if (!cone.userData.hit) {
      // Normal scrolling behavior
      cone.position.z += currentSpeed;
      if (cone.position.z > 15) {
        cone.position.z -= coneCount * coneSpacing;
        cone.userData.roadOffset = (Math.random() - 0.5) * 6;
      }
      const cDist = distanceTraveled - cone.position.z;
      cone.position.x = roadCurveX(cDist) + cone.userData.roadOffset;
      cone.position.y = roadCurveY(cDist);

      // Check collision with car
      const dx = cone.position.x - car.position.x;
      const dz = cone.position.z - car.position.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < collisionDist && currentSpeed > 0) {
        cone.userData.hit = true;
        cone.userData.onGround = false;
        cone.userData.bounceCount = 0;
        cone.userData.settled = false;

        // === IMPACT PHYSICS ===
        // Car ~1500kg, cone ~5kg. KE = 0.5mv²
        // Nearly all energy transfers to cone
        const angle = Math.atan2(dx, dz);
        const lateralOffset = Math.abs(dx) / collisionDist; // 0=dead center, 1=edge

        // Kinetic energy scales with v² — this drives everything
        const v2 = currentSpeed * currentSpeed;

        // Impact point on cone: car bumper hits cone below its center of mass
        // This creates both linear velocity AND angular momentum (tumble)
        // Higher impact relative to CoM = less tumble, more linear
        // Lower impact = more tumble

        // Lateral: glancing hits deflect more sideways
        const lateralForce = (0.4 + v2 * 1.8) * (0.3 + lateralOffset * 0.7);
        cone.userData.vx = Math.sin(angle) * lateralForce + (Math.random() - 0.5) * v2 * 0.2;

        // Vertical: bumper hits below center of mass, scooping cone upward
        // Faster = higher launch. Light cone goes up easily.
        cone.userData.vy = 0.08 + v2 * 0.5 + Math.random() * v2 * 0.15;

        // Z: no forward velocity — world scroll leaves it behind
        cone.userData.vz = 0;

        // === ANGULAR MOMENTUM (tumble) ===
        // Off-center hit creates torque. Impact below CoM creates forward tumble.
        // Lateral offset creates sideways tumble.
        const tumbleIntensity = currentSpeed * 0.5;
        // Primary tumble: forward flip from low impact point
        cone.userData.spinX = tumbleIntensity * (0.5 + Math.random() * 0.5);
        // Secondary: sideways wobble from lateral offset
        cone.userData.spinZ = (Math.random() - 0.5) * tumbleIntensity * lateralOffset;
        // Yaw spin
        cone.userData.spinY = (Math.random() - 0.5) * tumbleIntensity * 0.3;
      }
    } else {
      // === AIRBORNE / BOUNCE / SLIDE / SETTLE PHASES ===
      // World scroll (so cone gets left behind)
      cone.position.z += currentSpeed;

      const groundY = roadCurveY(distanceTraveled - cone.position.z);
      const isAboveGround = cone.position.y > groundY + 0.05;

      if (!cone.userData.settled) {
        // Gravity
        cone.userData.vy -= 0.014;

        // Apply velocity
        cone.position.x += cone.userData.vx;
        cone.position.y += cone.userData.vy;
        cone.position.z += cone.userData.vz;

        if (isAboveGround) {
          // === AIRBORNE PHASE ===
          // Air drag (light cone = significant drag)
          cone.userData.vx *= 0.993;
          cone.userData.vz *= 0.993;
          // Tumble freely in air
          cone.rotation.x += cone.userData.spinX;
          cone.rotation.y += cone.userData.spinY;
          cone.rotation.z += cone.userData.spinZ;
        } else {
          // === GROUND CONTACT ===
          cone.position.y = groundY;
          cone.userData.bounceCount++;

          if (cone.userData.bounceCount <= 4 && Math.abs(cone.userData.vy) > 0.015) {
            // === BOUNCE PHASE ===
            // Coefficient of restitution: rubber base on asphalt ~0.25-0.35
            // Decreases with each bounce (energy dissipation)
            const restitution = Math.max(0.35 - cone.userData.bounceCount * 0.06, 0.1);
            cone.userData.vy *= -restitution;

            // Ground friction on each bounce contact
            const frictionFactor = 0.6;
            cone.userData.vx *= frictionFactor;
            cone.userData.vz *= frictionFactor;

            // Tumble dampens on ground contact — weighted base absorbs rotation
            cone.userData.spinX *= 0.5;
            cone.userData.spinZ *= 0.5;
            cone.userData.spinY *= 0.7;
          } else {
            // === SLIDING PHASE ===
            // No more bouncing, cone slides along ground
            cone.userData.vy = 0;
            cone.userData.onGround = true;

            // Sliding friction (asphalt: kinetic friction ~0.5-0.7)
            const slideFriction = 0.92;
            cone.userData.vx *= slideFriction;
            cone.userData.vz *= slideFriction;

            // Tumble rapidly dampens on ground — weighted base stabilizes
            cone.userData.spinX *= 0.85;
            cone.userData.spinZ *= 0.85;
            cone.userData.spinY *= 0.9;

            // Weighted base tries to right the cone (torque toward upright)
            // Gradually reduce X and Z rotation toward a resting angle
            const uprightForce = 0.02;
            const restAngle = Math.PI * 0.4; // slightly tipped over
            if (Math.abs(cone.userData.spinX) < 0.01) {
              cone.rotation.x += (restAngle - cone.rotation.x) * uprightForce;
            }

            // Check if fully settled
            const totalVelocity = Math.abs(cone.userData.vx) + Math.abs(cone.userData.vz);
            const totalSpin = Math.abs(cone.userData.spinX) + Math.abs(cone.userData.spinY) + Math.abs(cone.userData.spinZ);
            if (totalVelocity < 0.005 && totalSpin < 0.005) {
              cone.userData.settled = true;
              cone.userData.vx = 0;
              cone.userData.vz = 0;
              cone.userData.spinX = 0;
              cone.userData.spinY = 0;
              cone.userData.spinZ = 0;
            }
          }

          // Apply remaining tumble
          cone.rotation.x += cone.userData.spinX;
          cone.rotation.y += cone.userData.spinY;
          cone.rotation.z += cone.userData.spinZ;
        }
      } else {
        // === SETTLED: cone is at rest on the ground ===
        cone.position.y = groundY;
      }

      // Reset when well off screen behind camera
      if (cone.position.z > 50) {
        cone.userData.hit = false;
        cone.userData.settled = false;
        cone.userData.onGround = false;
        cone.userData.bounceCount = 0;
        cone.userData.vx = 0;
        cone.userData.vy = 0;
        cone.userData.vz = 0;
        cone.userData.spinX = 0;
        cone.userData.spinY = 0;
        cone.userData.spinZ = 0;
        cone.rotation.set(0, 0, 0);
        cone.position.z = -coneCount * coneSpacing + Math.random() * 10;
        cone.userData.roadOffset = (Math.random() - 0.5) * 6;
      }
    }
  }

  // Car height follows road
  const carHeight = roadCurveY(distanceTraveled);
  car.position.y = carBaseY + carHeight;

  // Move ground to follow car so we never see edges
  ground.position.x = car.position.x;
  ground.position.y = carHeight - 3;

  // Camera follows car smoothly
  camera.position.x += (car.position.x - camera.position.x) * 0.08;
  camera.position.z = 8;
  camera.position.y = carHeight + 4;
  camera.lookAt(car.position.x, carHeight + 1, -5);

  renderer.render(scene, camera);
}

// Handle resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
