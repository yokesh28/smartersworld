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

  const observerDate = new Date("2026-12-23T12:00:00Z");
  const julianDate = observerDate.getTime() / 86400000 + 2440587.5;
  const daysFromJ2000 = julianDate - 2451545.0;

  const orbitalElements = {
    Mercury: [0.3871, 0.2056, 7.005, 48.331, 29.124, 174.795],
    Venus: [0.7233, 0.0068, 3.394, 76.680, 54.891, 50.416],
    Earth: [1.0000, 0.0167, 0.000, 0.000, 102.937, 357.529],
    Mars: [1.5237, 0.0934, 1.850, 49.558, 286.502, 19.373],
    Jupiter: [5.2028, 0.0489, 1.303, 100.464, 273.867, 20.020],
    Saturn: [9.5388, 0.0565, 2.489, 113.665, 339.392, 317.020],
    Uranus: [19.1914, 0.0463, 0.773, 74.006, 96.998, 142.590],
    Neptune: [30.0611, 0.0097, 1.770, 131.784, 273.187, 256.225]
  };

  function solveHeliocentricPosition(name) {
    const [baseA, baseE, baseI, baseN, baseW, baseM] = orbitalElements[name];
    const meanMotionByName = {
      Mercury: 4.09236,
      Venus: 1.60213,
      Earth: 0.985609,
      Mars: 0.524039,
      Jupiter: 0.083092,
      Saturn: 0.033459,
      Uranus: 0.011725,
      Neptune: 0.005994
    };
    const radians = Math.PI / 180;
    let meanAnomaly = THREE.MathUtils.degToRad(baseM + meanMotionByName[name] * daysFromJ2000);
    let eccentricAnomaly = meanAnomaly;
    for (let index = 0; index < 8; index += 1) {
      eccentricAnomaly -= (eccentricAnomaly - baseE * Math.sin(eccentricAnomaly) - meanAnomaly) / (1 - baseE * Math.cos(eccentricAnomaly));
    }
    const xOrbital = baseA * (Math.cos(eccentricAnomaly) - baseE);
    const yOrbital = baseA * Math.sqrt(1 - baseE * baseE) * Math.sin(eccentricAnomaly);
    const longitudePerihelion = THREE.MathUtils.degToRad(baseW);
    const ascendingNode = THREE.MathUtils.degToRad(baseN);
    const inclination = THREE.MathUtils.degToRad(baseI);
    const cosW = Math.cos(longitudePerihelion);
    const sinW = Math.sin(longitudePerihelion);
    const cosN = Math.cos(ascendingNode);
    const sinN = Math.sin(ascendingNode);
    const cosI = Math.cos(inclination);
    const sinI = Math.sin(inclination);
    return new THREE.Vector3(
      (cosW * cosN - sinW * sinN * cosI) * xOrbital + (-sinW * cosN - cosW * sinN * cosI) * yOrbital,
      (cosW * sinN + sinW * cosN * cosI) * xOrbital + (-sinW * sinN + cosW * cosN * cosI) * yOrbital,
      sinW * sinI * xOrbital + cosW * sinI * yOrbital
    );
  }

  const earthHeliocentric = solveHeliocentricPosition("Earth");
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

  const planetMeshes = {};
  planetData.forEach(([name, color, size]) => {
    const relative = solveHeliocentricPosition(name).sub(earthHeliocentric);
    const auDistance = relative.length();
    const displayDistance = Math.min(5.15, 3.15 + Math.log10(1 + auDistance) * 2.35);
    relative.normalize().multiplyScalar(displayDistance);

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(size, 32, 32),
      new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.05 })
    );
    mesh.position.copy(relative);
    mesh.userData.name = name;
    mesh.userData.auDistance = auDistance;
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

  const sunRelative = earthHeliocentric.clone().multiplyScalar(-1);
  const sunDisplayDistance = 3.55;
  const sunDirection = sunRelative.clone().normalize();
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 32, 32),
    new THREE.MeshBasicMaterial({ color: 0xffc96b })
  );
  sun.position.copy(sunDirection.multiplyScalar(sunDisplayDistance));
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
