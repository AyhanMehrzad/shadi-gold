import gsap from 'gsap';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GEM_PRESETS, METAL_PRESETS } from './format.js';

/**
 * Generates procedural matte Emerald Velvet micro-grain texture for the left column.
 */
function createVelvetTextures(baseHex = '#15422B', accentHex = '#0C291A') {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, baseHex);
  g.addColorStop(0.55, accentHex);
  g.addColorStop(1, baseHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.065)';
    ctx.fillRect(x, y, 2, 1);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  return map;
}

/**
 * Generates procedural Pearl Ivory / Grey-Veined White Marble texture for the right column.
 */
function createWhiteMarbleTexture() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#F6F3EC';
  ctx.fillRect(0, 0, size, size);

  // Subtle layered veins
  for (let v = 0; v < 14; v++) {
    ctx.beginPath();
    let x = Math.random() * size;
    let y = 0;
    ctx.moveTo(x, y);
    for (let step = 0; step < 12; step++) {
      x += (Math.random() - 0.5) * 62;
      y += size / 11;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = v % 3 === 0 ? 'rgba(182, 152, 92, 0.14)' : 'rgba(148, 152, 158, 0.16)';
    ctx.lineWidth = 1 + Math.random() * 2.8;
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Baked soft radial shadow texture (eliminates expensive real-time shadow maps on mobile).
 */
function createContactShadowTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.46)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.16)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

/**
 * Sculpted MeroJ-style Pedestal Neck Bust (necklace & pendant display).
 */
function buildNeckBustStand(fabricMat, goldMat, baseMat) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.09, 32), baseMat);
  base.position.y = 0.045;
  const baseTrim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.015, 10, 48), goldMat);
  baseTrim.rotation.x = Math.PI / 2;
  baseTrim.position.y = 0.088;
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.42, 20), goldMat);
  pillar.position.y = 0.28;

  // Tapered contoured velvet bust body
  const bustGeo = new THREE.CylinderGeometry(0.14, 0.38, 0.88, 28, 1);
  bustGeo.scale(1.22, 1, 0.62);
  const bust = new THREE.Mesh(bustGeo, fabricMat);
  bust.position.y = 0.82;
  bust.rotation.x = -0.14;

  // Beveled collar rim
  const neckCap = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.03, 24), goldMat);
  neckCap.scale.set(1.2, 1, 0.68);
  neckCap.position.set(0, 1.24, -0.06);
  neckCap.rotation.x = -0.14;

  g.add(base, baseTrim, pillar, bust, neckCap);
  return { group: g, mountPoint: new THREE.Vector3(0, 0.94, 0.16) };
}

/**
 * Sculpted fbroday / M01-inspired Swept C-Curve Collar Bust (minimal modern stand).
 */
function buildCurvedCollarBust(suedeMat, goldMat, baseMat) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.48, 0.08, 32), baseMat);
  base.position.y = 0.04;
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.014, 10, 48), goldMat);
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 0.08;

  const shape = new THREE.Shape();
  shape.moveTo(-0.34, 0);
  shape.quadraticCurveTo(-0.38, 0.58, -0.15, 0.96);
  shape.lineTo(0.15, 0.96);
  shape.quadraticCurveTo(0.38, 0.58, 0.34, 0);
  shape.closePath();

  const shellGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.04,
    bevelSegments: 4,
    curveSegments: 24,
  });
  shellGeo.center();
  const shell = new THREE.Mesh(shellGeo, suedeMat);
  shell.position.set(0, 0.58, 0);
  shell.rotation.x = -0.22;

  g.add(base, trim, shell);
  return { group: g, mountPoint: new THREE.Vector3(0, 0.72, 0.19) };
}

/**
 * Sculpted Amber.Davey-style Tapered Geometric Ring Cone.
 */
function buildRingConeStand(coneMat, goldMat) {
  const g = new THREE.Group();
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.06, 28), goldMat);
  collar.position.y = 0.03;
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.22, 0.78, 28), coneMat);
  cone.position.y = 0.44;
  g.add(collar, cone);
  return { group: g, mountPoint: new THREE.Vector3(0, 0.62, 0) };
}

/**
 * Sculpted CGTrader-style Angled Velvet Bracelet / Cuff Ramp.
 */
function buildCuffRampStand(fabricMat, goldMat) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.42), goldMat);
  base.position.y = 0.03;
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.68, 24), fabricMat);
  cyl.rotation.z = Math.PI / 2;
  cyl.position.y = 0.24;
  const capL = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.035, 24), goldMat);
  capL.rotation.z = Math.PI / 2;
  capL.position.set(-0.34, 0.24, 0);
  const capR = capL.clone();
  capR.position.x = 0.34;
  g.add(base, cyl, capL, capR);
  return { group: g, mountPoint: new THREE.Vector3(0, 0.24, 0) };
}

/**
 * Sculpted Brushed-Brass Earring Arch / T-Bar Stand.
 */
function buildEarringStand(baseMat, goldMat) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.08, 28), baseMat);
  base.position.y = 0.04;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.86, 16), goldMat);
  stem.position.y = 0.47;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.66, 16), goldMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 0.89;
  const tipL = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 12), goldMat);
  tipL.position.set(-0.33, 0.89, 0);
  const tipR = tipL.clone();
  tipR.position.x = 0.33;
  g.add(base, stem, bar, tipL, tipR);
  return { group: g, mountPoint: new THREE.Vector3(0, 0.72, 0) };
}

/**
 * Procedural fallback luxury jewelry meshes (mounted automatically until custom .glb files are uploaded).
 */
function buildProceduralJewelry(slotId, metalMat, gemMat) {
  const grp = new THREE.Group();
  if (slotId === 'green-bust' || slotId === 'white-bust') {
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.012, 12, 48, Math.PI * 1.15), metalMat);
    chain.rotation.set(0.36, 0, Math.PI * 0.925);
    chain.position.set(0, 0.14, -0.02);
    const pendantFrame = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), metalMat);
    pendantFrame.scale.set(0.85, 1.25, 0.42);
    pendantFrame.position.set(0, -0.14, 0.06);
    const stone = new THREE.Mesh(new THREE.OctahedronGeometry(0.088, 0), gemMat);
    stone.scale.set(0.82, 1.22, 0.56);
    stone.position.set(0, -0.14, 0.078);
    grp.add(chain, pendantFrame, stone);
  } else if (slotId === 'green-cone' || slotId === 'white-cone') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.024, 16, 40), metalMat);
    band.rotation.x = Math.PI / 2 - 0.12;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), gemMat);
    gem.position.set(0, 0.055, 0.15);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.032, 0.06, 6), metalMat);
    crown.rotation.x = Math.PI / 2;
    crown.position.set(0, 0.04, 0.12);
    grp.add(band, crown, gem);
  } else if (slotId === 'green-cuff') {
    const bangle = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.032, 18, 48), metalMat);
    bangle.rotation.y = Math.PI / 2;
    grp.add(bangle);
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.28;
      const stud = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), gemMat);
      stud.position.set(0, Math.cos(a) * 0.23, Math.sin(a) * 0.23);
      grp.add(stud);
    }
  } else {
    // Pair of halo drop earrings
    [-0.18, 0.18].forEach((x) => {
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.01, 10, 20), metalMat);
      hook.position.set(x, 0.15, 0);
      const dropFrame = new THREE.Mesh(new THREE.OctahedronGeometry(0.082, 0), metalMat);
      dropFrame.scale.set(0.85, 1.28, 0.45);
      dropFrame.position.set(x, -0.02, 0);
      const dropGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.064, 0), gemMat);
      dropGem.scale.set(0.82, 1.22, 0.62);
      dropGem.position.set(x, -0.02, 0.018);
      grp.add(hook, dropFrame, dropGem);
    });
  }
  return grp;
}

/**
 * Mounts the asymmetrical Two-Column 3D Boutique Showcase:
 * - Left Column: Emerald Velvet Green theme (100% height)
 * - Right Column: Pearl Ivory / Veined White Marble theme (10% lower)
 * Fully optimized for iOS Safari / Android Chrome with lazy IntersectionObserver,
 * rAF pause off-screen, baked contact shadows, and touch-safe pan-y default scroll.
 */
export function mountBoutiqueShowcase3D(container, { products = [], onSelect, onHover } = {}) {
  if (!container) return null;
  container.innerHTML = '';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = window.innerWidth < 900 || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);

  const width = container.clientWidth || 960;
  const height = container.clientHeight || 520;

  const renderer = new THREE.WebGLRenderer({
    antialias: !isMobile || window.devicePixelRatio < 2,
    alpha: true,
    powerPreference: isMobile ? 'default' : 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(isMobile ? Math.min(window.devicePixelRatio, 1.35) : Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
  const homeCamPos = new THREE.Vector3(0, 3.05, isMobile ? 12.2 : 10.6);
  const homeTarget = new THREE.Vector3(0, 1.35, 0);
  camera.position.copy(homeCamPos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(homeTarget);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 3.2;
  controls.maxDistance = 14.5;
  controls.minAzimuthAngle = -0.95;
  controls.maxAzimuthAngle = 0.95;
  controls.minPolarAngle = Math.PI / 5;
  controls.maxPolarAngle = Math.PI / 2 - 0.04;
  controls.enabled = !isMobile; // Mobile starts scroll-safe (user toggles orbit or uses chips)

  // Lighting tailored for Emerald Velvet + White Marble contrast
  scene.add(new THREE.HemisphereLight('#F6FBF8', '#0C2115', 1.15));
  const key = new THREE.DirectionalLight('#FFF5DC', 2.4);
  key.position.set(5, 8.5, 6.5);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#C8F5DD', 1.15);
  rim.position.set(-6, 4, -5);
  scene.add(rim);
  const goldAccent = new THREE.PointLight('#F6E4AE', 3.4, 14);
  goldAccent.position.set(-2.3, 4.2, 2.2);
  scene.add(goldAccent);

  // Shared Brand Materials
  const emeraldVelvetTex = createVelvetTextures('#194D32', '#0D2A1B');
  const emeraldDarkTex = createVelvetTextures('#123724', '#091E13');
  const marbleTex = createWhiteMarbleTexture();
  const shadowTex = createContactShadowTexture();

  const emeraldColMat = new THREE.MeshStandardMaterial({ map: emeraldVelvetTex, roughness: 0.92, metalness: 0.04 });
  const emeraldFabricMat = new THREE.MeshStandardMaterial({ map: emeraldDarkTex, roughness: 0.94, metalness: 0.02 });
  const whiteMarbleMat = new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.28, metalness: 0.04 });
  const whiteSuedeMat = new THREE.MeshStandardMaterial({ color: '#EFEAE0', roughness: 0.88, metalness: 0.02 });
  const goldBrassMat = new THREE.MeshStandardMaterial({ color: '#DFB65D', metalness: 0.97, roughness: 0.16, envMapIntensity: 1.5 });
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.68, depthWrite: false });

  // Architectural Two-Column Plinths
  // Green column (LEFT): height = 1.68 | White column (RIGHT): 10% lower = 1.512
  const GREEN_H = 1.68;
  const WHITE_H = GREEN_H * 0.9; // EXACT 10% lower real-shop architecture

  const world = new THREE.Group();
  scene.add(world);

  const buildColumn = (xPos, heightVal, bodyMat, isWhite) => {
    const colGrp = new THREE.Group();
    colGrp.position.x = xPos;

    // Baked ground shadow disc
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.6), shadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.005;
    colGrp.add(sh);

    // Main cylindrical architectural plinth
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.84, heightVal, 48), bodyMat);
    body.scale.set(1, 1, 0.82);
    body.position.y = heightVal / 2;
    colGrp.add(body);

    // Chamfered brushed-gold top & bottom collar rings
    const topTrim = new THREE.Mesh(new THREE.TorusGeometry(1.76, 0.036, 12, 64), goldBrassMat);
    topTrim.rotation.x = Math.PI / 2;
    topTrim.scale.set(1, 0.82, 1);
    topTrim.position.y = heightVal - 0.01;
    const botTrim = topTrim.clone();
    botTrim.scale.set(1.045, 0.855, 1);
    botTrim.position.y = 0.03;
    colGrp.add(topTrim, botTrim);

    // Fluted / recessed Roman arch backdrop (10% lower on right column automatically)
    const archH = isWhite ? 2.15 * 0.9 : 2.15;
    const archOuter = new THREE.Shape();
    const aw = 1.52;
    archOuter.moveTo(-aw, 0);
    archOuter.lineTo(-aw, archH * 0.56);
    archOuter.absarc(0, archH * 0.56, aw, Math.PI, 0, true);
    archOuter.lineTo(aw, 0);
    archOuter.closePath();
    const archGeo = new THREE.ExtrudeGeometry(archOuter, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 3, curveSegments: 32 });
    const archMesh = new THREE.Mesh(archGeo, bodyMat);
    archMesh.position.set(0, heightVal, -0.92);
    colGrp.add(archMesh);

    const archTrimShape = new THREE.Shape();
    archTrimShape.moveTo(-aw - 0.04, 0);
    archTrimShape.lineTo(-aw - 0.04, archH * 0.56);
    archTrimShape.absarc(0, archH * 0.56, aw + 0.04, Math.PI, 0, true);
    archTrimShape.lineTo(aw + 0.04, 0);
    const archInner = new THREE.Path();
    archInner.moveTo(-aw + 0.05, 0);
    archInner.lineTo(-aw + 0.05, archH * 0.56);
    archInner.absarc(0, archH * 0.56, aw - 0.05, Math.PI, 0, true);
    archInner.lineTo(aw - 0.05, 0);
    archTrimShape.holes.push(archInner);
    const archTrimMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(archTrimShape, { depth: 0.05, bevelEnabled: false, curveSegments: 32 }), goldBrassMat);
    archTrimMesh.position.set(0, heightVal, -0.77);
    colGrp.add(archTrimMesh);

    world.add(colGrp);
    return colGrp;
  };

  buildColumn(-2.22, GREEN_H, emeraldColMat, false);
  buildColumn(2.22, WHITE_H, whiteMarbleMat, true);

  // Map products by showcaseSlot
  const slotProductMap = new Map();
  for (const p of products) {
    if (p.showcaseSlot) slotProductMap.set(p.showcaseSlot, p);
  }

  const slotConfigs = [
    // Green Left Column (x = -2.22, top y = GREEN_H)
    { id: 'green-bust', column: 'green', pos: [-2.22, GREEN_H + 0.12, -0.18], build: () => buildNeckBustStand(emeraldFabricMat, goldBrassMat, emeraldColMat), riserH: 0.12, riserR: 0.62 },
    { id: 'green-cone', column: 'green', pos: [-3.08, GREEN_H, 0.52], build: () => buildRingConeStand(emeraldColMat, goldBrassMat), riserH: 0, riserR: 0 },
    { id: 'green-cuff', column: 'green', pos: [-1.38, GREEN_H, 0.54], build: () => buildCuffRampStand(emeraldFabricMat, goldBrassMat), riserH: 0, riserR: 0 },

    // White Right Column (x = +2.22, top y = WHITE_H — 10% lower)
    { id: 'white-bust', column: 'white', pos: [2.22, WHITE_H + 0.11, -0.18], build: () => buildCurvedCollarBust(whiteSuedeMat, goldBrassMat, whiteMarbleMat), riserH: 0.11, riserR: 0.6 },
    { id: 'white-cone', column: 'white', pos: [3.08, WHITE_H, 0.52], build: () => buildRingConeStand(whiteMarbleMat, goldBrassMat), riserH: 0, riserR: 0 },
    { id: 'white-earring', column: 'white', pos: [1.38, WHITE_H, 0.54], build: () => buildEarringStand(whiteMarbleMat, goldBrassMat), riserH: 0, riserR: 0 },
  ];

  const slotEntries = new Map();
  const hitProxies = [];
  const gltfLoader = new GLTFLoader();
  let selectedSlotId = null;
  let hoveredSlotId = null;

  for (const cfg of slotConfigs) {
    const product = slotProductMap.get(cfg.id);
    if (!product) continue;

    // Optional stepped circular riser
    if (cfg.riserH > 0) {
      const riserMat = cfg.column === 'green' ? emeraldColMat : whiteMarbleMat;
      const riser = new THREE.Mesh(new THREE.CylinderGeometry(cfg.riserR, cfg.riserR + 0.03, cfg.riserH, 32), riserMat);
      riser.position.set(cfg.pos[0], cfg.pos[1] - cfg.riserH / 2, cfg.pos[2]);
      const rTrim = new THREE.Mesh(new THREE.TorusGeometry(cfg.riserR, 0.015, 8, 48), goldBrassMat);
      rTrim.rotation.x = Math.PI / 2;
      rTrim.position.set(cfg.pos[0], cfg.pos[1] - 0.01, cfg.pos[2]);
      world.add(riser, rTrim);
    }

    const { group: standGrp, mountPoint } = cfg.build();
    standGrp.position.set(...cfg.pos);
    world.add(standGrp);

    // Selection beacon halo beneath stand
    const beacon = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.44, 36),
      new THREE.MeshBasicMaterial({ color: '#F6E4AE', transparent: true, opacity: 0, side: THREE.DoubleSide })
    );
    beacon.rotation.x = -Math.PI / 2;
    beacon.position.set(0, 0.02, 0);
    standGrp.add(beacon);

    // Jewelry material instances (editable via live swatch preview!)
    const metalPreset = METAL_PRESETS.find((m) => m.id === product.defaultMetal) || METAL_PRESETS[0];
    const gemPreset = GEM_PRESETS.find((g) => g.id === product.defaultGem) || GEM_PRESETS[0];
    const metalMat = new THREE.MeshStandardMaterial({
      color: metalPreset.hex,
      metalness: metalPreset.metalness,
      roughness: metalPreset.roughness,
      envMapIntensity: 1.75,
    });
    const gemMat = new THREE.MeshPhysicalMaterial({
      color: gemPreset.color,
      ior: gemPreset.ior,
      roughness: 0.04,
      metalness: isMobile ? 0.15 : 0.05,
      transmission: isMobile ? 0 : 0.82,
      thickness: isMobile ? 0 : 1.0,
      clearcoat: 1,
      emissive: new THREE.Color(gemPreset.fireTint),
      emissiveIntensity: gemPreset.id === 'diamond' ? 0.1 : 0.22,
    });

    const jewelryHolder = new THREE.Group();
    jewelryHolder.position.copy(mountPoint);
    standGrp.add(jewelryHolder);

    const metalMeshes = [];
    const gemMeshes = [];

    const mountProceduralFallback = () => {
      const proc = buildProceduralJewelry(cfg.id, metalMat, gemMat);
      proc.scale.setScalar(product.showcaseScale || 1);
      proc.traverse((o) => {
        if (o.isMesh) {
          if (o.material === metalMat) metalMeshes.push(o);
          if (o.material === gemMat) gemMeshes.push(o);
        }
      });
      jewelryHolder.add(proc);
    };

    // Load real uploaded .glb specifically for the ring cone OR any product pointing to a custom uploaded GLB
    const isCustomGlb =
      product.modelUrl &&
      (cfg.id === 'green-cone' || !product.modelUrl.endsWith('shadigold-solitaire-ring.glb'));

    if (isCustomGlb && product.modelUrl) {
      gltfLoader.load(
        product.modelUrl,
        (gltf) => {
          const model = gltf.scene;
          const box = new THREE.Box3().setFromObject(model);
          const center = box.getCenter(new THREE.Vector3());
          const size = box.getSize(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z) || 1;
          const targetDim = cfg.id.includes('cone') ? 0.38 : cfg.id.includes('bust') ? 0.56 : 0.48;
          const scale = (targetDim / maxDim) * (product.showcaseScale || 1);
          model.position.sub(center).multiplyScalar(scale);
          model.scale.setScalar(scale);
          if (cfg.id.includes('cone')) model.rotation.x = Math.PI / 2 - 0.15;

          model.traverse((o) => {
            if (o.isMesh && o.material) {
              const isGem = /Diamond|Gem/i.test(o.name) || /Diamond|Gem/i.test(o.parent?.name || '') || o.material.metalness < 0.3;
              o.material = isGem ? gemMat : metalMat;
              if (isGem) gemMeshes.push(o);
              else metalMeshes.push(o);
            }
          });
          jewelryHolder.add(model);
        },
        undefined,
        mountProceduralFallback
      );
    } else {
      mountProceduralFallback();
    }

    // Generous invisible hit-proxy sphere so mobile fingers never miss small rings/earrings
    const proxy = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 10, 10),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    proxy.position.set(0, mountPoint.y, mountPoint.z);
    proxy.userData.slotId = cfg.id;
    standGrp.add(proxy);
    hitProxies.push(proxy);

    slotEntries.set(cfg.id, {
      id: cfg.id,
      column: cfg.column,
      product,
      standGrp,
      jewelryHolder,
      baseMountY: mountPoint.y,
      beacon,
      metalMat,
      gemMat,
    });
  }

  // Camera Focus Glide (interruptible!)
  const focusSlot = (target) => {
    gsap.killTweensOf(camera.position);
    gsap.killTweensOf(controls.target);

    if (target === 'all' || !target) {
      selectedSlotId = null;
      gsap.to(camera.position, { x: homeCamPos.x, y: homeCamPos.y, z: homeCamPos.z, duration: 0.9, ease: 'power3.out' });
      gsap.to(controls.target, { x: homeTarget.x, y: homeTarget.y, z: homeTarget.z, duration: 0.9, ease: 'power3.out' });
      return;
    }
    if (target === 'green') {
      selectedSlotId = null;
      gsap.to(camera.position, { x: -2.22, y: 3.15, z: 6.2, duration: 0.85, ease: 'power3.out' });
      gsap.to(controls.target, { x: -2.22, y: 1.65, z: 0, duration: 0.85, ease: 'power3.out' });
      return;
    }
    if (target === 'white') {
      selectedSlotId = null;
      gsap.to(camera.position, { x: 2.22, y: 2.95, z: 6.2, duration: 0.85, ease: 'power3.out' });
      gsap.to(controls.target, { x: 2.22, y: 1.48, z: 0, duration: 0.85, ease: 'power3.out' });
      return;
    }

    const entry = slotEntries.get(target);
    if (!entry) return;
    selectedSlotId = target;
    const wp = new THREE.Vector3();
    entry.jewelryHolder.getWorldPosition(wp);
    gsap.to(controls.target, { x: wp.x, y: wp.y - 0.08, z: wp.z, duration: 0.85, ease: 'power3.out' });
    gsap.to(camera.position, {
      x: wp.x + (entry.column === 'green' ? 0.5 : -0.5),
      y: wp.y + 0.72,
      z: wp.z + (isMobile ? 2.9 : 2.55),
      duration: 0.85,
      ease: 'power3.out',
    });
  };

  // Cancel camera glide cleanly if user starts dragging
  const cancelGlide = () => {
    gsap.killTweensOf(camera.position);
    gsap.killTweensOf(controls.target);
  };
  controls.addEventListener('start', cancelGlide);

  // Raycast Picking (with drag hysteresis so orbiting never triggers accidental selection)
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downPos = null;

  const updatePointer = (e) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  };

  const pickSlot = (e) => {
    updatePointer(e);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(hitProxies, false);
    return hits[0]?.object?.userData?.slotId || null;
  };

  const onPointerMove = (e) => {
    if (e.pointerType !== 'mouse') return;
    const hit = pickSlot(e);
    if (hit !== hoveredSlotId) {
      hoveredSlotId = hit;
      renderer.domElement.style.cursor = hit ? 'pointer' : controls.enabled ? 'grab' : 'default';
      if (onHover) onHover(hit ? slotEntries.get(hit)?.product || null : null);
    }
  };
  const onPointerDown = (e) => {
    downPos = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e) => {
    if (!downPos) return;
    const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
    downPos = null;
    if (dist > 8) return; // user was orbiting, not tapping
    const hit = pickSlot(e);
    if (hit) {
      const entry = slotEntries.get(hit);
      if (entry) {
        focusSlot(hit);
        onSelect?.(entry.product, hit);
      }
    }
  };

  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);

  // WebGL context loss guard
  const onContextLost = (e) => {
    e.preventDefault();
    cancelAnimationFrame(rafId);
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  // IntersectionObserver pauses rAF completely when off-screen (huge mobile battery win)
  let inView = true;
  let rafId = 0;
  let t = 0;
  const loop = () => {
    if (!inView) {
      rafId = 0;
      return;
    }
    if (!reduced) {
      t += 0.006;
      for (const entry of slotEntries.values()) {
        const isActive = entry.id === selectedSlotId;
        const isHovered = entry.id === hoveredSlotId;
        const targetLift = isActive ? 0.14 : isHovered ? 0.07 : 0;
        entry.jewelryHolder.position.y += (entry.baseMountY + targetLift - entry.jewelryHolder.position.y) * 0.08;
        if (isActive) {
          entry.jewelryHolder.rotation.y += 0.008;
        } else {
          entry.jewelryHolder.rotation.y *= 0.96;
        }
        const targetOpacity = isActive ? 0.72 + Math.sin(t * 4) * 0.18 : isHovered ? 0.48 : 0;
        entry.beacon.material.opacity += (targetOpacity - entry.beacon.material.opacity) * 0.12;
      }
    }
    controls.update();
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(loop);
  };

  const io = new IntersectionObserver(
    ([entry]) => {
      inView = entry.isIntersecting;
      if (inView && !rafId) rafId = requestAnimationFrame(loop);
    },
    { rootMargin: '120px' }
  );
  io.observe(container);
  loop();

  const ro = new ResizeObserver(() => {
    if (!container.clientWidth || !container.clientHeight) return;
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  });
  ro.observe(container);

  return {
    focusSlot,
    setOrbitEnabled(enabled) {
      controls.enabled = Boolean(enabled);
      renderer.domElement.style.touchAction = enabled ? 'none' : 'pan-y';
    },
    applyPreviewSwatch(slotId, { metal, gem }) {
      const entry = slotEntries.get(slotId);
      if (!entry) return;
      if (metal) {
        const mp = METAL_PRESETS.find((m) => m.id === metal);
        if (mp) {
          entry.metalMat.color.set(mp.hex);
          entry.metalMat.roughness = mp.roughness;
          entry.metalMat.metalness = mp.metalness;
        }
      }
      if (gem) {
        const gp = GEM_PRESETS.find((g) => g.id === gem);
        if (gp) {
          entry.gemMat.color.set(gp.color);
          entry.gemMat.emissive.set(gp.fireTint);
          entry.gemMat.ior = gp.ior;
        }
      }
    },
    dispose() {
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      emeraldVelvetTex.dispose();
      emeraldDarkTex.dispose();
      marbleTex.dispose();
      shadowTex.dispose();
      envTex.dispose();
      world.traverse((obj) => {
        if (obj.isMesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material?.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    },
  };
}
