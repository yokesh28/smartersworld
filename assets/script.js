import * as THREE from "./vendor/three.module.js";

document.getElementById("year").textContent = new Date().getFullYear();

const visual = document.querySelector(".visual");
const canvas = document.getElementById("space-canvas");

try {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0.15, 6.2);

  const group = new THREE.Group();
  scene.add(group);

  const planet = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.32, 5),
    new THREE.MeshStandardMaterial({
      color: 0x74b4c8,
      roughness: 0.68,
      metalness: 0.12,
      flatShading: false
    })
  );
  planet.rotation.z = -0.28;
  group.add(planet);

  const atmosphere = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.42, 4),
    new THREE.MeshBasicMaterial({ color: 0x8fdcff, transparent: true, opacity: 0.09, wireframe: true })
  );
  group.add(atmosphere);

  const ringMaterial = new THREE.MeshBasicMaterial({
    color: 0xc9ff54,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide
  });

  const rings = [];
  for (let index = 0; index < 3; index += 1) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.85 + index * 0.34, 0.006, 8, 160), ringMaterial);
    ring.rotation.x = 1.08 + index * 0.12;
    ring.rotation.y = 0.18 - index * 0.11;
    ring.userData.speed = 0.025 + index * 0.012;
    rings.push(ring);
    group.add(ring);
  }

  const moon = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.11, 2),
    new THREE.MeshStandardMaterial({ color: 0xff7657, roughness: 0.7 })
  );
  moon.position.set(2.15, 0.55, 0.2);
  group.add(moon);

  const starGeometry = new THREE.BufferGeometry();
  const starPositions = [];
  for (let index = 0; index < 180; index += 1) {
    starPositions.push((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 5 - 1);
  }
  starGeometry.setAttribute("position", new THREE.Float32BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0xdcecf5, size: 0.018, transparent: true, opacity: 0.7 }));
  scene.add(stars);

  scene.add(new THREE.HemisphereLight(0xdff5ff, 0x071019, 1.8));
  const keyLight = new THREE.DirectionalLight(0xfff1ca, 3.2);
  keyLight.position.set(-3, 4, 5);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x72aeca, 2);
  rimLight.position.set(4, -2, 2);
  scene.add(rimLight);

  let pointerX = 0;
  let pointerY = 0;
  visual.addEventListener("pointermove", (event) => {
    const bounds = visual.getBoundingClientRect();
    pointerX = ((event.clientX - bounds.left) / bounds.width - 0.5) * 0.5;
    pointerY = ((event.clientY - bounds.top) / bounds.height - 0.5) * 0.35;
  });
  visual.addEventListener("pointerleave", () => {
    pointerX = 0;
    pointerY = 0;
  });

  function resize() {
    const width = visual.clientWidth;
    const height = visual.clientHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  const clock = new THREE.Clock();
  function animate() {
    const elapsed = clock.getElapsedTime();
    group.rotation.y += (pointerX - group.rotation.y) * 0.025;
    group.rotation.x += (pointerY - group.rotation.x) * 0.025;
    group.position.y = Math.sin(elapsed * 0.55) * 0.08;
    camera.position.x = Math.sin(elapsed * 0.18) * 0.12;
    camera.position.y = 0.15 + Math.cos(elapsed * 0.22) * 0.06;
    camera.lookAt(0, 0, 0);
    planet.rotation.y = elapsed * 0.12;
    planet.rotation.z = -0.28 + Math.sin(elapsed * 0.28) * 0.04;
    atmosphere.rotation.y = elapsed * -0.08;
    atmosphere.scale.setScalar(1 + Math.sin(elapsed * 0.8) * 0.012);
    rings.forEach((ring, index) => {
      ring.rotation.z = elapsed * ring.userData.speed * (index % 2 === 0 ? 1 : -1);
      ring.material.opacity = 0.42 + Math.sin(elapsed * 0.7 + index) * 0.16;
    });
    moon.position.x = Math.cos(elapsed * 0.24) * 2.15;
    moon.position.y = Math.sin(elapsed * 0.24) * 0.75;
    moon.position.z = Math.sin(elapsed * 0.24) * 0.55;
    moon.rotation.y = elapsed * 0.5;
    moon.scale.setScalar(0.9 + Math.sin(elapsed * 1.4) * 0.1);
    stars.rotation.z = elapsed * 0.008;
    stars.rotation.y = elapsed * 0.006;
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }

  resize();
  new ResizeObserver(resize).observe(visual);
  visual.classList.add("webgl-ready");
  animate();
} catch (error) {
  console.warn("3D scene unavailable; using fallback artwork.", error);
}
