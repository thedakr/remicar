import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xd4c4a8);
scene.fog = new THREE.Fog(0xd4c4a8, 80, 200);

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
const groundMat = new THREE.MeshStandardMaterial({ color: 0xc2b280 });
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

// Grid lines
const gridLines = [];
const gridLineMat = new THREE.MeshStandardMaterial({ color: 0xa09060 });
const gridLineGeo = new THREE.PlaneGeometry(400, 0.1);
const gridLineSpacing = 4;
const gridLineCount = 50;

for (let i = 0; i < gridLineCount; i++) {
  const line = new THREE.Mesh(gridLineGeo, gridLineMat);
  line.rotation.x = -Math.PI / 2;
  line.position.y = 0.005;
  line.position.z = -i * gridLineSpacing;
  scene.add(line);
  gridLines.push(line);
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
  scene.add(cone);
  cones.push(cone);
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
const laneSpeed = 0.18;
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

  // Left/right steering
  if (keys['ArrowLeft'] || keys['a']) {
    car.position.x -= laneSpeed;
  }
  if (keys['ArrowRight'] || keys['d']) {
    car.position.x += laneSpeed;
  }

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

  // Scroll grid lines
  for (const line of gridLines) {
    line.position.z += currentSpeed;
    if (line.position.z > 15) {
      line.position.z -= gridLineCount * gridLineSpacing;
    }
    const lDist = distanceTraveled - line.position.z;
    line.position.y = roadCurveY(lDist) + 0.005;
  }

  // Scroll and curve cones
  for (const cone of cones) {
    cone.position.z += currentSpeed;
    if (cone.position.z > 15) {
      cone.position.z -= coneCount * coneSpacing;
      cone.userData.roadOffset = (Math.random() - 0.5) * 6;
    }
    const cDist = distanceTraveled - cone.position.z;
    cone.position.x = roadCurveX(cDist) + cone.userData.roadOffset;
    cone.position.y = roadCurveY(cDist);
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
