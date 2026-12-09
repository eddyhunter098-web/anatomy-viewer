import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111827);

export const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.01, 1000);
camera.position.set(0, 0.9, 2.5);

export const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); // Improves rotation FPS on high-res screens

const appContainer = document.getElementById('canvas-container') || document.body;
appContainer.appendChild(renderer.domElement);

export const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.rotateSpeed = 1.6; // Faster, effortless 3D rotation
controls.zoomSpeed = 1.5;   // Faster scroll zooming
controls.panSpeed = 1.4;    // Faster right-click panning
controls.target.set(0, 0.85, 0);

// Bright Studio Lighting
scene.add(new THREE.AmbientLight(0xffffff, 1.35));
const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
keyLight.position.set(5, 10, 7);
scene.add(keyLight);
const backLight = new THREE.DirectionalLight(0xe0f2fe, 1.0);
backLight.position.set(-5, -5, -7);
scene.add(backLight);

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath(`${import.meta.env.BASE_URL}draco/`);
export const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);

export const loadedSystems = {};
export const interactableMeshes = [];

export function fitCameraToVisible() {
  const centers = [];

  interactableMeshes.forEach((m) => {
    const sysName = m.userData.system;
    const sys = loadedSystems[sysName];
    if (sysName === 'references points and movements' || sysName === 'regions') return;
    if (m.visible && sys && sys.visible) {
      m.updateWorldMatrix(true, true);
      const box = new THREE.Box3().setFromObject(m);
      if (!box.isEmpty()) {
        const c = box.getCenter(new THREE.Vector3());
        if (isFinite(c.x) && isFinite(c.y) && isFinite(c.z)) centers.push(c);
      }
    }
  });

  if (centers.length === 0) return;

  const getPercentile = (arr, p) => {
    const sorted = [...arr].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length * p)];
  };

  const xs = centers.map((c) => c.x);
  const ys = centers.map((c) => c.y);
  const zs = centers.map((c) => c.z);

  const minY = getPercentile(ys, 0.02);
  const maxY = getPercentile(ys, 0.98);
  const midY = (minY + maxY) / 2; // Exact vertical midpoint from head to feet

  const target = new THREE.Vector3(
    getPercentile(xs, 0.5),
    midY,
    getPercentile(zs, 0.5)
  );

  const bodyHeight = Math.max(maxY - minY, 0.25);

  controls.target.copy(target);
  camera.position.set(target.x, target.y, target.z + bodyHeight * 1.65);
  camera.lookAt(target);
  controls.update();
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function renderLoop() {
  requestAnimationFrame(renderLoop);
  controls.update();
  renderer.render(scene, camera);
}
renderLoop();
