import * as THREE from "./vendor/three.module.js";

document.getElementById("year").textContent = new Date().getFullYear();

const visual = document.querySelector(".visual");
const canvas = document.getElementById("space-canvas");

try {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0.45, 7.4);

  const simulation = new THREE.Group();
  scene.add(simulation);

  const textureLoader = new THREE.TextureLoader();
  const earthDay = textureLoader.load("assets/textures/earth-day.jpg");
  const earthNormal = textureLoader.load("assets/textures/earth-normal.jpg");
  const earthSpecular = textureLoader.load("assets/textures/earth-specular.jpg");
  const earthClouds = textureLoader.load("assets/textures/earth-clouds.png");
  const moonMap = textureLoader.load("assets/textures/moon.jpg");
  earthDay.colorSpace = THREE.SRGBColorSpace;
  moonMap.colorSpace = THREE.SRGBColorSpace;

  const earthTilt = THREE.MathUtils.degToRad(23.44);
  const earthSystem = new THREE.Group();
  earthSystem.rotation.z = earthTilt;
  simulation.add(earthSystem);

  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(1, 128, 128),
    new THREE.MeshPhongMaterial({
      map: earthDay,
      normalMap: earthNormal,
      specularMap: earthSpecular,
      specular: new THREE.Color(0x1e6688),
      shininess: 18
    })
  );
  earthSystem.add(earth);

  const clouds = new THREE.Mesh(
    new THREE.SphereGeometry(1.012, 128, 128),
    new THREE.MeshPhongMaterial({
      map: earthClouds,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.NormalBlending
    })
  );
  earthSystem.add(clouds);

  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.045, 128, 128),
    new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {},
      vertexShader: "varying vec3 vNormal; void main(){ vNormal=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "varying vec3 vNormal; void main(){ float rim=pow(1.0-max(dot(vNormal,vec3(0.0,0.0,1.0)),0.0),3.0); gl_FragColor=vec4(0.20,0.58,1.0,rim*0.72); }"
    })
  );
  earthSystem.add(atmosphere);

  const moonOrbit = new THREE.Group();
  moonOrbit.rotation.x = THREE.MathUtils.degToRad(5.14);
  simulation.add(moonOrbit);

  const moonOrbitRadius = 2.75;
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(0.273, 96, 96),
    new THREE.MeshPhongMaterial({ map: moonMap, shininess: 3 })
  );
  moon.position.x = moonOrbitRadius;
  moonOrbit.add(moon);

  const orbitPoints = [];
  for (let index = 0; index <= 256; index += 1) {
    const angle = (index / 256) * Math.PI * 2;
    orbitPoints.push(new THREE.Vector3(Math.cos(angle) * moonOrbitRadius, 0, Math.sin(angle) * moonOrbitRadius));
  }
  const orbit = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(orbitPoints),
    new THREE.LineBasicMaterial({ color: 0x8aa4b5, transparent: true, opacity: 0.22 })
  );
  moonOrbit.add(orbit);

  const starsGeometry = new THREE.BufferGeometry();
  const starPositions = [];
  for (let index = 0; index < 900; index += 1) {
    const radius = 18 + Math.random() * 28;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    starPositions.push(radius * Math.sin(phi) * Math.cos(theta), radius * Math.cos(phi), radius * Math.sin(phi) * Math.sin(theta));
  }
  starsGeometry.setAttribute("position", new THREE.Float32BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(starsGeometry, new THREE.PointsMaterial({ color: 0xffffff, size: 0.018, sizeAttenuation: true, transparent: true, opacity: 0.82 }));
  scene.add(stars);

  const sunlight = new THREE.DirectionalLight(0xfff4d6, 4.1);
  sunlight.position.set(-5, 3, 5);
  scene.add(sunlight);
  scene.add(new THREE.AmbientLight(0x1a2633, 0.18));

  let pointerX = 0;
  let pointerY = 0;
  visual.addEventListener("pointermove", (event) => {
    const bounds = visual.getBoundingClientRect();
    pointerX = ((event.clientX - bounds.left) / bounds.width - 0.5) * 0.32;
    pointerY = ((event.clientY - bounds.top) / bounds.height - 0.5) * 0.22;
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

    const earthSiderealSeconds = 14;
    const moonOrbitSeconds = earthSiderealSeconds * 27.322;
    const moonAngle = 0.72 + (elapsed / moonOrbitSeconds) * Math.PI * 2;

    earth.rotation.y = (elapsed / earthSiderealSeconds) * Math.PI * 2;
    clouds.rotation.y = earth.rotation.y * 1.012;

    moonOrbit.rotation.z = THREE.MathUtils.degToRad(5.14);
    moon.position.set(Math.cos(moonAngle) * moonOrbitRadius, 0, Math.sin(moonAngle) * moonOrbitRadius);
    moon.rotation.y = moonAngle + Math.PI;

    simulation.rotation.y += (pointerX - simulation.rotation.y) * 0.018;
    simulation.rotation.x += (pointerY - simulation.rotation.x) * 0.018;
    camera.lookAt(0, 0, 0);

    stars.rotation.y = elapsed * 0.0008;
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }

  resize();
  new ResizeObserver(resize).observe(visual);
  visual.classList.add("webgl-ready");
  animate();
} catch (error) {
  console.warn("3D Earth-Moon scene unavailable; using fallback artwork.", error);
}
