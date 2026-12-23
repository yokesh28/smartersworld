import * as THREE from "./vendor/three.module.js";

document.getElementById("year").textContent = new Date().getFullYear();

const visual = document.querySelector(".visual");
const canvas = document.getElementById("space-canvas");

try {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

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
      emissive: new THREE.Color(0x10283a),
      emissiveIntensity: 0.42,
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
      fragmentShader: "varying vec3 vNormal; void main(){ float rim=pow(1.0-max(dot(vNormal,vec3(0.0,0.0,1.0)),0.0),2.2); gl_FragColor=vec4(0.28,0.68,1.0,rim*0.82); }"
    })
  );
  earthSystem.add(atmosphere);

  const sunlightMarker = new THREE.Mesh(
    new THREE.RingGeometry(0.075, 0.095, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffc96b,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthTest: true
    })
  );
  sunlightMarker.position.set(0, 0, 1.08);
  earthSystem.add(sunlightMarker);

  const sunlightCross = new THREE.Group();
  const crossX = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.008, 0.008), new THREE.MeshBasicMaterial({ color: 0xffe7ad }));
  const crossY = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.22, 0.008), new THREE.MeshBasicMaterial({ color: 0xffe7ad }));
  sunlightCross.add(crossX, crossY);
  sunlightCross.position.set(0, 0, 1.082);
  earthSystem.add(sunlightCross);

  const terminatorGeometry = new THREE.TorusGeometry(1.047, 0.012, 6, 128);
  const terminator = new THREE.Mesh(
    terminatorGeometry,
    new THREE.MeshBasicMaterial({ color: 0xdcecf5, transparent: true, opacity: 0.72 })
  );
  terminator.rotation.x = Math.PI / 2;
  earthSystem.add(terminator);

  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(0.273, 96, 96),
    new THREE.MeshPhongMaterial({ map: moonMap, shininess: 3 })
  );
  simulation.add(moon);

  const ephemerisDateElement = document.getElementById("ephemeris-date");
  const astronomy = window.Astronomy;
  const simulationStartDate = new Date();
  void simulationStartDate;

  function getGeocentricVector(bodyName, date) {
    const vector = astronomy.GeoVector(astronomy.Body[bodyName], date, true);
    return new THREE.Vector3(vector.x, vector.z, vector.y);
  }

  function getSimulationDate() {
    return new Date(Date.now());
  }

  const planetData = [
    ["Mercury", 0xb7b6ad, 0.09], ["Venus", 0xf3d28f, 0.13],
    ["Mars", 0xc75d45, 0.11], ["Jupiter", 0xd8bd91, 0.24],
    ["Saturn", 0xe1c78a, 0.20], ["Uranus", 0x91c8d6, 0.16],
    ["Neptune", 0x557fd1, 0.16]
  ];

  const planetLabelLayer = document.createElement("div");
  planetLabelLayer.className = "planet-label-layer";
  visual.appendChild(planetLabelLayer);
  const planetLabels = {};

  const sunlightLabel = document.createElement("span");
  sunlightLabel.className = "planet-label sunlight-label";
  sunlightLabel.textContent = "Sunlight";
  planetLabelLayer.appendChild(sunlightLabel);

  const planetMeshes = {};
  planetData.forEach(([name, color, size]) => {
    const displayDistance = 4.1;

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(size, 32, 32),
      new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.05 })
    );
    mesh.position.set(0, 0, 0);
    mesh.userData.name = name;
    planetMeshes[name] = mesh;
    simulation.add(mesh);

    if (name === "Saturn") {
      const saturnRing = new THREE.Mesh(
        new THREE.RingGeometry(0.24, 0.36, 64),
        new THREE.MeshBasicMaterial({ color: 0xcfc49d, side: THREE.DoubleSide, transparent: true, opacity: 0.82 })
      );
      saturnRing.rotation.x = THREE.MathUtils.degToRad(72);
      mesh.add(saturnRing);
    }

    const label = document.createElement("span");
    label.className = "planet-label";
    label.textContent = name;
    planetLabelLayer.appendChild(label);
    planetLabels[name] = label;

    const ringPoints = [];
    for (let index = 0; index <= 128; index += 1) {
      const angle = (index / 128) * Math.PI * 2;
      ringPoints.push(new THREE.Vector3(Math.cos(angle) * displayDistance, 0, Math.sin(angle) * displayDistance));
    }
    const guide = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(ringPoints),
      new THREE.LineBasicMaterial({ color: 0x5e6d78, transparent: true, opacity: 0.10 })
    );
    simulation.add(guide);
  });

  const sunDisplayDistance = 3.55;
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 32, 32),
    new THREE.MeshBasicMaterial({ color: 0xffc96b })
  );
  sun.position.set(sunDisplayDistance, 0, 0);
  sun.userData.name = "Sun";
  simulation.add(sun);

  const sunLabel = document.createElement("span");
  sunLabel.className = "planet-label sun-label";
  sunLabel.textContent = "Sun";
  planetLabelLayer.appendChild(sunLabel);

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

  const sunlight = new THREE.DirectionalLight(0xfff4d6, 7.5);
  sunlight.position.set(-5, 3, 5);
  scene.add(sunlight);
  scene.add(sunlight.target);
  const earthFill = new THREE.HemisphereLight(0x91c8ff, 0x08111d, 0.72);
  scene.add(earthFill);
  scene.add(new THREE.AmbientLight(0x4b6680, 0.22));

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
    const simulationDate = getSimulationDate(elapsed);

    const unixMilliseconds = simulationDate.getTime();
    const unixDays = unixMilliseconds / 86400000;
    const siderealRotations = unixDays * (86400 / 86164.0905);
    earth.rotation.y = (siderealRotations * Math.PI * 2) + THREE.MathUtils.degToRad(102.5);
    clouds.rotation.y = earth.rotation.y * 1.012;

    const moonVector = getGeocentricVector("Moon", simulationDate);
    moon.position.copy(moonVector.clone().normalize().multiplyScalar(2.75));
    moon.rotation.y = Math.atan2(moonVector.x, moonVector.z);

    Object.entries(planetMeshes).forEach(([name, mesh]) => {
      const vector = getGeocentricVector(name, simulationDate);
      const displayDistance = Math.min(5.15, 3.15 + Math.log10(1 + vector.length()) * 2.35);
      mesh.position.copy(vector.clone().normalize().multiplyScalar(displayDistance));
    });

    const sunVector = getGeocentricVector("Sun", simulationDate);
    const sunDirection = sunVector.clone().normalize();
    sun.position.copy(sunDirection.clone().multiplyScalar(sunDisplayDistance));
    sunlight.position.copy(sunDirection.clone().multiplyScalar(12));
    sunlight.target.position.set(0, 0, 0);

    const markerDirection = sunDirection.clone().normalize();
    earthSystem.worldToLocal(markerDirection);
    markerDirection.normalize();

    sunlightMarker.position.copy(markerDirection.clone().multiplyScalar(1.08));
    sunlightMarker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), markerDirection);
    sunlightCross.position.copy(markerDirection.clone().multiplyScalar(1.082));
    sunlightCross.quaternion.copy(sunlightMarker.quaternion);

    terminator.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), markerDirection);

    if (ephemerisDateElement) {
      ephemerisDateElement.textContent = `${simulationDate.toISOString().replace("T", " ").slice(0, 16)} UTC · REAL-TIME`;
    }

    simulation.rotation.y += (pointerX - simulation.rotation.y) * 0.018;
    simulation.rotation.x += (pointerY - simulation.rotation.x) * 0.018;
    camera.lookAt(0, 0, 0);

    stars.rotation.y = elapsed * 0.0008;

    const updateLabel = (object, label) => {
      const worldPosition = new THREE.Vector3();
      object.getWorldPosition(worldPosition);
      worldPosition.project(camera);
      const labelX = (worldPosition.x * 0.5 + 0.5) * visual.clientWidth;
      const labelY = (-worldPosition.y * 0.5 + 0.5) * visual.clientHeight;
      label.style.left = `${labelX}px`;
      label.style.top = `${labelY}px`;
      const inView = labelX > 8 && labelX < visual.clientWidth - 8 && labelY > 8 && labelY < visual.clientHeight - 8;
      label.style.opacity = worldPosition.z > 1 || !inView ? "0" : "1";
    };

    Object.entries(planetMeshes).forEach(([name, mesh]) => updateLabel(mesh, planetLabels[name]));
    updateLabel(sun, sunLabel);

    const sunlightPoint = new THREE.Vector3();
    sunlightCross.getWorldPosition(sunlightPoint);
    updateLabel({ getWorldPosition: (target) => target.copy(sunlightPoint) }, sunlightLabel);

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

// ========================================
// Preloader Control
// ========================================
const preloader = document.querySelector(".preloader");

function hidePreloader() {
  preloader.classList.add("hidden");

  // Vary progress bar completion slightly
  const progressValue = Math.floor(Math.random() * 15) + 70;
  preloader.style.setProperty("--progress", `${progressValue}%`);

  // Remove from DOM after fade completes
  setTimeout(() => {
    if (preloader.parentNode) {
      preloader.parentNode.removeChild(preloader);
    }
  }, 600);
}

// Hide preloader when all resources are loaded
document.addEventListener("readystatechange", () => {
  if (document.readyState === "interactive") {
    requestAnimationFrame(hidePreloader);
  }
});

window.addEventListener("load", () => {
  requestAnimationFrame(hidePreloader);
});

// Also hide if user clicks or taps anywhere (improves perceived speed)
document.addEventListener("click", () => {
  if (!preloader.classList.contains("hidden")) {
    requestAnimationFrame(hidePreloader);
  }
});

document.addEventListener("keydown", () => {
  if (!preloader.classList.contains("hidden")) {
    requestAnimationFrame(hidePreloader);
  }
});
