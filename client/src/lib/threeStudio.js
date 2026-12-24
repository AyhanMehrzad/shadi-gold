import gsap from 'gsap';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GEM_PRESETS, METAL_PRESETS } from './format.js';

const activeScenes = new Set();

/**
 * Builds the 57-facet Tolkowsky round brilliant-cut diamond geometry
 * (ported directly from shadigold-brand-kit/components/ShadiGoldDiamond3D.tsx).
 */
export function buildTolkowskyDiamondGeometry(radius = 1.45) {
  const sides = 8;
  const subSides = 16;
  const tableR = radius * 0.56;
  const crownH = radius * 0.324;
  const gH = radius * 0.018;
  const pavH = radius * 0.862;
  const ring = (n, r, y, ph = 0) =>
    Array.from(
      { length: n },
      (_, i) =>
        new THREE.Vector3(
          Math.cos((i / n) * Math.PI * 2 + ph) * r,
          y,
          Math.sin((i / n) * Math.PI * 2 + ph) * r
        )
    );

  const tRing = ring(sides, tableR, gH + crownH);
  const sRing = ring(sides, radius * 0.785, gH + crownH * 0.48, Math.PI / sides);
  const gTop = ring(subSides, radius, gH);
  const gBot = ring(subSides, radius, -gH);
  const lRing = ring(sides, radius * 0.23, -gH - pavH * 0.77, Math.PI / sides);
  const tCenter = new THREE.Vector3(0, gH + crownH, 0);
  const culet = new THREE.Vector3(0, -gH - pavH, 0);

  const pos = [];
  const push = (a, b, c) => {
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    const mid = new THREE.Vector3().add(a).add(b).add(c).multiplyScalar(1 / 3);
    const pts = n.dot(mid) < 0 ? [a, c, b] : [a, b, c];
    pts.forEach((p) => pos.push(p.x, p.y, p.z));
  };

  for (let i = 0; i < sides; i++) {
    const n = (i + 1) % sides;
    const g0 = i * 2;
    const g1 = (i * 2 + 1) % subSides;
    const g2 = (i * 2 + 2) % subSides;
    const pS = sRing[(i + sides - 1) % sides];
    const pL = lRing[(i + sides - 1) % sides];
    push(tCenter, tRing[i], tRing[n]);
    push(tRing[i], sRing[i], tRing[n]);
    push(tRing[i], gTop[g0], sRing[i]);
    push(tRing[i], pS, gTop[g0]);
    push(sRing[i], gTop[g0], gTop[g1]);
    push(sRing[i], gTop[g1], gTop[g2]);
    push(gBot[g0], lRing[i], gBot[g1]);
    push(gBot[g1], lRing[i], gBot[g2]);
    push(gBot[g0], culet, lRing[i]);
    push(gBot[g0], pL, culet);
  }
  for (let i = 0; i < subSides; i++) {
    const n = (i + 1) % subSides;
    push(gTop[i], gBot[i], gTop[n]);
    push(gBot[i], gBot[n], gTop[n]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Mounts an interactive Three.js Jewelry Stage (either GLB Ring or 57-facet Diamond)
 * with live Metal/Gemstone swaps and GSAP Exploded View support.
 */
export function mountJewelryStage(
  container,
  {
    mode = 'glb',
    modelUrl = '/models/shadigold-solitaire-ring.glb',
    metal = 'yellow-gold',
    gem = 'diamond',
    autoRotate = true,
    cameraDistance = 5.4,
  } = {}
) {
  if (!container) return null;
  container.innerHTML = '';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const width = container.clientWidth || 500;
  const height = container.clientHeight || 420;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 60);
  camera.position.set(1.6, 1.35, cameraDistance);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 2.8;
  controls.maxDistance = 10;
  controls.autoRotate = reduced ? false : autoRotate;
  controls.autoRotateSpeed = 0.42;

  scene.add(new THREE.HemisphereLight('#E7F6EE', '#102418', 1.15));
  const key = new THREE.DirectionalLight('#FFF3D6', 2.6);
  key.position.set(5, 7, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#FFE4B0', 1.85);
  rim.position.set(-5, 3, -5);
  scene.add(rim);
  const emeraldBounce = new THREE.PointLight('#2D8B5B', 1.8, 12);
  emeraldBounce.position.set(0, -2.5, 2.2);
  scene.add(emeraldBounce);

  const stageGroup = new THREE.Group();
  scene.add(stageGroup);

  const metalMeshes = [];
  const gemMeshes = [];
  const gemNodes = [];
  let diamondCoreGroup = null;
  let exploded = false;

  const applyMetal = (metalId) => {
    const preset = METAL_PRESETS.find((m) => m.id === metalId) || METAL_PRESETS[0];
    for (const mesh of metalMeshes) {
      const mat = mesh.material;
      if (mat && mat.isMeshStandardMaterial) {
        mat.color.set(preset.hex);
        mat.roughness = preset.roughness;
        mat.metalness = preset.metalness;
        mat.needsUpdate = true;
      }
    }
  };

  const applyGem = (gemId) => {
    const preset = GEM_PRESETS.find((g) => g.id === gemId) || GEM_PRESETS[0];
    for (const mesh of gemMeshes) {
      const mat = mesh.material;
      if (mat) {
        mat.color.set(preset.color);
        if ('ior' in mat) mat.ior = preset.ior;
        if ('attenuationColor' in mat && mat.attenuationColor) {
          mat.attenuationColor.set(preset.fireTint);
        }
        if ('emissive' in mat && mat.emissive) {
          mat.emissive.set(preset.fireTint);
          mat.emissiveIntensity = gemId === 'diamond' ? 0.08 : 0.16;
        }
        mat.needsUpdate = true;
      }
    }
  };

  const toggleExploded = (forceState) => {
    exploded = typeof forceState === 'boolean' ? forceState : !exploded;
    if (gemNodes.length > 0) {
      gemNodes.forEach((node, idx) => {
        const baseY = node.userData.baseY ?? node.position.y;
        node.userData.baseY = baseY;
        gsap.to(node.position, {
          y: exploded ? baseY + 0.45 + idx * 0.12 : baseY,
          duration: 0.75,
          ease: 'power3.out',
        });
      });
    } else if (diamondCoreGroup) {
      gsap.to(diamondCoreGroup.scale, {
        x: exploded ? 1.18 : 1,
        y: exploded ? 1.18 : 1,
        z: exploded ? 1.18 : 1,
        duration: 0.7,
        ease: 'power3.out',
      });
    }
    return exploded;
  };

  if (mode === 'diamond') {
    diamondCoreGroup = new THREE.Group();
    const geo = buildTolkowskyDiamondGeometry(1.42);
    const preset = GEM_PRESETS.find((g) => g.id === gem) || GEM_PRESETS[0];
    const mat = new THREE.MeshPhysicalMaterial({
      color: preset.color,
      ior: preset.ior,
      roughness: 0.03,
      metalness: 0.04,
      transmission: 0.9,
      thickness: 1.65,
      clearcoat: 1,
      attenuationColor: new THREE.Color(preset.fireTint),
      attenuationDistance: 1.6,
    });
    const gemMesh = new THREE.Mesh(geo, mat);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo, 9),
      new THREE.LineBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.55 })
    );
    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.85, 0.055, 24, 96),
      new THREE.MeshStandardMaterial({
        color: '#D8AD4E',
        metalness: 0.98,
        roughness: 0.16,
      })
    );
    haloRing.rotation.x = Math.PI / 2.2;
    metalMeshes.push(haloRing);
    gemMeshes.push(gemMesh);
    diamondCoreGroup.add(gemMesh, edges, haloRing);
    stageGroup.add(diamondCoreGroup);
    applyMetal(metal);
    applyGem(gem);
  } else {
    const loader = new GLTFLoader();
    loader.load(
      modelUrl,
      (gltf) => {
        const root = gltf.scene;
        // Center & scale model cleanly
        const box = new THREE.Box3().setFromObject(root);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 2.65 / maxDim;
        root.position.sub(center).multiplyScalar(scale);
        root.scale.setScalar(scale);

        root.traverse((obj) => {
          if (obj.name && /Diamond/i.test(obj.name)) {
            gemNodes.push(obj);
          }
          if (obj.isMesh && obj.material) {
            obj.material = obj.material.clone();
            const isGem =
              (obj.name && /Diamond|Gem/i.test(obj.name)) ||
              (obj.parent?.name && /Diamond|Gem/i.test(obj.parent.name)) ||
              obj.material.metalness < 0.3;

            if (isGem) {
              const p = GEM_PRESETS.find((g) => g.id === gem) || GEM_PRESETS[0];
              obj.material = new THREE.MeshPhysicalMaterial({
                color: p.color,
                ior: p.ior,
                roughness: 0.03,
                metalness: 0.05,
                transmission: 0.85,
                thickness: 1.4,
                clearcoat: 1,
                attenuationColor: new THREE.Color(p.fireTint),
                attenuationDistance: 1.4,
              });
              gemMeshes.push(obj);
            } else {
              metalMeshes.push(obj);
            }
          }
        });

        stageGroup.add(root);
        applyMetal(metal);
        applyGem(gem);
      },
      undefined,
      () => {
        // Fallback to procedural Tolkowsky diamond if GLB fails
        const geo = buildTolkowskyDiamondGeometry(1.35);
        const mesh = new THREE.Mesh(
          geo,
          new THREE.MeshPhysicalMaterial({ color: '#F7FBFF', transmission: 0.88, ior: 2.417, roughness: 0.03 })
        );
        gemMeshes.push(mesh);
        stageGroup.add(mesh);
      }
    );
  }

  let rafId = 0;
  let clock = 0;
  const animate = () => {
    clock += 0.005;
    if (!reduced) {
      stageGroup.position.y = Math.sin(clock) * 0.032;
    }
    controls.update();
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(animate);
  };
  animate();

  const ro = new ResizeObserver(() => {
    if (!container.clientWidth || !container.clientHeight) return;
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  });
  ro.observe(container);

  const instance = {
    applyMetal,
    applyGem,
    toggleExploded,
    setScrollProgress(p) {
      if (reduced) return;
      stageGroup.rotation.y = p * Math.PI * 0.65;
      stageGroup.rotation.x = Math.sin(p * Math.PI) * 0.18;
    },
    dispose() {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      stageGroup.traverse((obj) => {
        if (obj.isMesh) {
          obj.geometry?.dispose();
          obj.material?.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      activeScenes.delete(instance);
    },
  };

  activeScenes.add(instance);
  return instance;
}

export function registerThreeScene(instance) {
  if (instance) activeScenes.add(instance);
  return instance;
}

export function disposeAllThreeScenes() {
  for (const scene of Array.from(activeScenes)) {
    scene.dispose();
  }
}

/**
 * Helper: builds an extruded rounded-rectangle hollow frame (for the SHADIGOLD pill plaque).
 */
function buildBeveledRoundedRectFrame(
  width,
  height,
  cornerR,
  borderThickness,
  depth,
  bevelThickness = 0.044,
  bevelSize = 0.034
) {
  const roundedRectPath = (target, w, h, r) => {
    const x = -w / 2;
    const y = -h / 2;
    target.moveTo(x + r, y);
    target.lineTo(x + w - r, y);
    target.quadraticCurveTo(x + w, y, x + w, y + r);
    target.lineTo(x + w, y + h - r);
    target.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    target.lineTo(x + r, y + h);
    target.quadraticCurveTo(x, y + h, x, y + h - r);
    target.lineTo(x, y + r);
    target.quadraticCurveTo(x, y, x + r, y);
  };

  const outer = new THREE.Shape();
  roundedRectPath(outer, width, height, cornerR);

  const innerW = Math.max(0.2, width - borderThickness * 2);
  const innerH = Math.max(0.2, height - borderThickness * 2);
  const innerR = Math.max(0.06, cornerR - borderThickness * 0.72);
  const hole = new THREE.Path();
  roundedRectPath(hole, innerW, innerH, innerR);
  outer.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 8,
    curveSegments: 56,
  });
  geo.center();
  return geo;
}

/**
 * Helper: builds an extruded beveled flat backing shape matching the hollow pill frame.
 */
function buildRoundedPlate(width, height, cornerR, depth) {
  const s = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  s.moveTo(x + cornerR, y);
  s.lineTo(x + width - cornerR, y);
  s.quadraticCurveTo(x + width, y, x + width, y + cornerR);
  s.lineTo(x + width, y + height - cornerR);
  s.quadraticCurveTo(x + width, y + height, x + width - cornerR, y + height);
  s.lineTo(x + cornerR, y + height);
  s.quadraticCurveTo(x, y + height, x, y + height - cornerR);
  s.lineTo(x, y + cornerR);
  s.quadraticCurveTo(x, y, x + cornerR, y);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.012,
    bevelSegments: 4,
    curveSegments: 48,
  });
  geo.center();
  return geo;
}

/**
 * Helper: builds a high-resolution extruded beveled crescent arc band.
 */
function buildArcBandGeometry(innerR, outerR, startAngle, endAngle, depth, bevel = 0.04) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, startAngle, endAngle, false);
  shape.absarc(0, 0, innerR, endAngle, startAngle, true);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.72,
    bevelSegments: 8,
    curveSegments: 128,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/**
 * Helper: builds a crisp beveled diamond contour bezel around the Tolkowsky crown diamond.
 */
function buildCrownDiamondOutline(scale = 1) {
  const pts = [
    [-0.36 * scale, 0.42 * scale],
    [0.36 * scale, 0.42 * scale],
    [0.7 * scale, 0.05 * scale],
    [0, -0.62 * scale],
    [-0.7 * scale, 0.05 * scale],
  ];
  const outer = new THREE.Shape();
  outer.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) outer.lineTo(pts[i][0], pts[i][1]);
  outer.closePath();

  const inset = 0.84;
  const hole = new THREE.Path();
  hole.moveTo(pts[0][0] * inset, pts[0][1] * inset + 0.01 * scale);
  for (let i = 1; i < pts.length; i++) {
    hole.lineTo(pts[i][0] * inset, pts[i][1] * inset + 0.01 * scale);
  }
  hole.closePath();
  outer.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.022,
    bevelSegments: 6,
  });
  geo.center();
  return geo;
}

/**
 * Custom jewelry CGI studio softbox environment (replaces flat RoomEnvironment for
 * high-contrast liquid-gold ribbons and crisp diamond specular reflections).
 */
function createJewelryStudioEnvironment(renderer) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#07140D');

  const panel = (color, intensity, w, h, pos, rot = [0, 0, 0]) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide })
    );
    m.position.set(...pos);
    m.rotation.set(...rot);
    envScene.add(m);
  };

  // Overhead champagne softbox
  panel('#FFF6DE', 3.4, 14, 5.5, [0, 9, 1], [Math.PI / 2, 0, 0]);
  // Tall crisp warm left strip light
  panel('#FFE4A8', 4.6, 2.8, 12, [-8, 1, 5], [0, Math.PI / 3.2, 0]);
  // Tall cool pearl right strip light (adds liquid contrast!)
  panel('#F2F8FF', 4.2, 2.4, 11, [8.5, 2, 4], [0, -Math.PI / 2.9, 0]);
  // Diagonal front specular ribbon
  panel('#FFFFFF', 2.8, 10, 1.4, [0, 3.8, 9], [-0.35, 0, 0.18]);
  // Lower gold reflector card
  panel('#D8A94B', 2.1, 14, 4, [0, -6.5, 4], [-Math.PI / 2.4, 0, 0]);
  // Subtle emerald velvet ambient fill
  panel('#1E6B42', 1.9, 18, 10, [0, -3, -8], [0, 0, 0]);
  // Rear rim kicker
  panel('#FFF0C8', 3.8, 8, 2.2, [-3, 5, -9], [0.4, 0.2, 0]);
  // Dark negative-fill strips so reflections stay rich & sculptural
  panel('#040B07', 1.0, 6, 12, [-5, 0, 8], [0, 0.5, 0]);
  panel('#040B07', 1.0, 6, 12, [5.2, 0, 8], [0, -0.5, 0]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromScene(envScene, 0.025);
  envScene.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry.dispose();
      obj.material.dispose();
    }
  });
  pmrem.dispose();
  return rt.texture;
}

/**
 * Generates seamless brushed-satin 18K gold bump & roughness textures.
 */
function createBrushedGoldMaps(maxAniso = 8) {
  const size = 512;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');
  rCtx.fillStyle = '#262626';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const y = Math.random() * size;
    const alpha = 0.03 + Math.random() * 0.08;
    const shade = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    bCtx.fillStyle = shade;
    bCtx.fillRect(0, y, size, 1);

    const rVal = 24 + Math.floor(Math.random() * 34);
    rCtx.fillStyle = `rgba(${rVal},${rVal},${rVal},0.35)`;
    rCtx.fillRect(0, y, size, 1);
  }

  const configure = (c) => {
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.anisotropy = maxAniso;
    return tex;
  };
  return { bumpMap: configure(bumpCanvas), roughnessMap: configure(roughCanvas) };
}

/**
 * Creates supersampled 4096×768 high-DPI metallic foil textures for the layered 3D wordmark.
 */
function createWordmarkTextures(maxAniso = 8) {
  const w = 4096;
  const h = 768;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const bevelCanvas = document.createElement('canvas');
  bevelCanvas.width = w;
  bevelCanvas.height = h;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;

  const paint = () => {
    const ctx = colorCanvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    const grad = ctx.createLinearGradient(260, 120, w - 260, h - 120);
    grad.addColorStop(0, '#FFF5D4');
    grad.addColorStop(0.24, '#E7BE6A');
    grad.addColorStop(0.46, '#C4943A');
    grad.addColorStop(0.68, '#F9EAB9');
    grad.addColorStop(1, '#CE9E42');

    ctx.font = "600 372px 'Cinzel', 'Cormorant Garamond', Georgia, serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '48px';

    ctx.fillStyle = grad;
    ctx.fillText('SHADIGOLD', w / 2, h / 2 + 10);

    // Subtle crisp bright top-edge highlight inside glyphs
    ctx.strokeStyle = 'rgba(255, 250, 228, 0.55)';
    ctx.lineWidth = 4;
    ctx.strokeText('SHADIGOLD', w / 2, h / 2 + 10);

    // Extrusion side brass plate
    const eCtx = bevelCanvas.getContext('2d');
    eCtx.clearRect(0, 0, w, h);
    eCtx.font = ctx.font;
    eCtx.textAlign = 'center';
    eCtx.textBaseline = 'middle';
    if ('letterSpacing' in eCtx) eCtx.letterSpacing = '48px';
    eCtx.fillStyle = '#8F651E';
    eCtx.fillText('SHADIGOLD', w / 2, h / 2 + 10);

    // Bump height mask
    const bCtx = bumpCanvas.getContext('2d');
    bCtx.fillStyle = '#000000';
    bCtx.fillRect(0, 0, w, h);
    bCtx.font = ctx.font;
    bCtx.textAlign = 'center';
    bCtx.textBaseline = 'middle';
    if ('letterSpacing' in bCtx) bCtx.letterSpacing = '48px';
    bCtx.fillStyle = '#FFFFFF';
    bCtx.fillText('SHADIGOLD', w / 2, h / 2 + 10);
  };

  paint();
  const make = (c, isColor) => {
    const tex = new THREE.CanvasTexture(c);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  };
  const colorTex = make(colorCanvas, true);
  const bevelTex = make(bevelCanvas, true);
  const bumpTex = make(bumpCanvas, false);

  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      paint();
      colorTex.needsUpdate = true;
      bevelTex.needsUpdate = true;
      bumpTex.needsUpdate = true;
    });
  }

  return { colorTex, bevelTex, bumpTex };
}

/**
 * Helper: creates soft optical radial glow texture + sharp 4-point star sparkle sprite.
 */
function createHaloGlowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(246, 224, 152, 0.34)');
  g.addColorStop(0.26, 'rgba(207, 166, 84, 0.13)');
  g.addColorStop(0.5, 'rgba(36, 92, 62, 0.04)');
  g.addColorStop(0.72, 'rgba(0, 0, 0, 0)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

function createStarSparkleTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const mid = size / 2;

  const core = ctx.createRadialGradient(mid, mid, 0, mid, mid, mid * 0.52);
  core.addColorStop(0, 'rgba(255, 252, 236, 1)');
  core.addColorStop(0.3, 'rgba(242, 222, 155, 0.65)');
  core.addColorStop(1, 'rgba(207, 166, 84, 0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  // Subtle crisp 4-point diamond flare rays
  ctx.strokeStyle = 'rgba(255, 248, 222, 0.85)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(mid, 6);
  ctx.lineTo(mid, size - 6);
  ctx.moveTo(6, mid);
  ctx.lineTo(size - 6, mid);
  ctx.stroke();

  return new THREE.CanvasTexture(canvas);
}

/**
 * Mounts the museum-grade frameless 3D SHADIGOLD emblem logo banner on a transparent WebGL canvas.
 * Uses a custom jewelry softbox environment, micro-brushed 18K gold maps, high-subdivision bevels,
 * multi-layer extruded wordmark depth, dispersive 57-facet crown diamond, and twinkling star glints.
 */
export function mountShadiGold3DLogoBanner(container) {
  if (!container) return null;
  container.innerHTML = '';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const width = container.clientWidth || 620;
  const height = container.clientHeight || 460;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.32;
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2.5));
  renderer.setSize(width, height);
  container.appendChild(renderer.domElement);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const scene = new THREE.Scene();
  const envTex = createJewelryStudioEnvironment(renderer);
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 60);
  camera.position.set(0.18, 0.14, 9.9);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.minAzimuthAngle = -0.68;
  controls.maxAzimuthAngle = 0.68;
  controls.minPolarAngle = Math.PI / 2 - 0.34;
  controls.maxPolarAngle = Math.PI / 2 + 0.34;

  // High-contrast studio lights synchronized with softbox environment
  scene.add(new THREE.HemisphereLight('#F2FAF5', '#0A2115', 0.95));
  const keyLight = new THREE.DirectionalLight('#FFF6E0', 3.0);
  keyLight.position.set(4.5, 6.5, 7.0);
  scene.add(keyLight);

  const coolRim = new THREE.DirectionalLight('#D6FFF0', 1.45);
  coolRim.position.set(-5.8, 2.5, -3.8);
  scene.add(coolRim);

  const sweepLight = new THREE.PointLight('#FFECB8', 9.2, 12);
  sweepLight.position.set(-3.2, 1.4, 4.4);
  scene.add(sweepLight);

  const crownKicker = new THREE.PointLight('#FFFFFF', 5.2, 7);
  crownKicker.position.set(1.2, 3.6, 3.2);
  scene.add(crownKicker);

  const emeraldBounce = new THREE.PointLight('#2FA367', 3.2, 12);
  emeraldBounce.position.set(0, -3.2, 2.4);
  scene.add(emeraldBounce);

  // Micro-brushed 18K gold materials
  const { bumpMap, roughnessMap } = createBrushedGoldMaps(maxAniso);
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: '#E1B75E',
    metalness: 0.99,
    roughness: 0.14,
    roughnessMap,
    bumpMap,
    bumpScale: 0.008,
    clearcoat: 0.72,
    clearcoatRoughness: 0.08,
    reflectivity: 1,
    envMapIntensity: 1.75,
  });
  const champagneMat = new THREE.MeshPhysicalMaterial({
    color: '#F5E3A8',
    metalness: 0.98,
    roughness: 0.11,
    clearcoat: 0.85,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.9,
  });
  const enamelMat = new THREE.MeshPhysicalMaterial({
    color: '#081D12',
    metalness: 0.1,
    roughness: 0.34,
    clearcoat: 0.9,
    clearcoatRoughness: 0.18,
  });
  const paveMat = new THREE.MeshPhysicalMaterial({
    color: '#FFFFFF',
    ior: 2.417,
    roughness: 0.01,
    metalness: 0.05,
    transmission: 0.9,
    thickness: 0.6,
    clearcoat: 1,
    iridescence: 0.85,
    envMapIntensity: 2.2,
  });

  const crestGroup = new THREE.Group();
  crestGroup.position.y = -0.35;
  scene.add(crestGroup);

  // Soft optical radial halo sized strictly inside camera frustum (zero edge clipping)
  const haloTex = createHaloGlowTexture();
  const haloSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: haloTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.56,
    })
  );
  haloSprite.scale.set(5.2, 4.4, 1);
  haloSprite.position.set(0, 0.3, -1.2);
  crestGroup.add(haloSprite);

  // 1. High-subdivision double crescent arcs (upper & lower)
  const gap = 0.25;
  const upperOuter = new THREE.Mesh(
    buildArcBandGeometry(1.78, 1.95, gap, Math.PI - gap, 0.19, 0.044),
    goldMat
  );
  const upperInner = new THREE.Mesh(
    buildArcBandGeometry(1.55, 1.65, gap + 0.05, Math.PI - (gap + 0.05), 0.13, 0.028),
    champagneMat
  );
  upperInner.position.z = 0.03;

  const lowerOuter = new THREE.Mesh(
    buildArcBandGeometry(1.78, 1.95, Math.PI + gap, Math.PI * 2 - gap, 0.19, 0.044),
    goldMat
  );
  const lowerInner = new THREE.Mesh(
    buildArcBandGeometry(1.55, 1.65, Math.PI + gap + 0.05, Math.PI * 2 - (gap + 0.05), 0.13, 0.028),
    champagneMat
  );
  lowerInner.position.z = 0.03;
  crestGroup.add(upperOuter, upperInner, lowerOuter, lowerInner);

  // 2. Dual-tier sculpted pill plaque + glossy dark emerald enamel plate
  const pillFrame = new THREE.Mesh(
    buildBeveledRoundedRectFrame(5.22, 0.98, 0.37, 0.125, 0.23, 0.046, 0.036),
    goldMat
  );
  pillFrame.position.z = 0.14;
  crestGroup.add(pillFrame);

  const innerFillet = new THREE.Mesh(
    buildBeveledRoundedRectFrame(4.92, 0.72, 0.26, 0.035, 0.08, 0.016, 0.012),
    champagneMat
  );
  innerFillet.position.z = 0.22;
  crestGroup.add(innerFillet);

  const backingPlate = new THREE.Mesh(buildRoundedPlate(4.96, 0.76, 0.28, 0.09), enamelMat);
  backingPlate.position.z = 0.07;
  crestGroup.add(backingPlate);

  // Micro-pavé diamond clasp studs on left & right ends
  const rivetGeo = new THREE.OctahedronGeometry(0.115, 0);
  const microGemGeo = new THREE.OctahedronGeometry(0.052, 0);
  [-1, 1].forEach((side) => {
    const clasp = new THREE.Mesh(rivetGeo, champagneMat);
    clasp.position.set(side * 2.8, 0, 0.16);
    clasp.scale.set(0.86, 1.32, 0.86);
    const studTop = new THREE.Mesh(microGemGeo, paveMat);
    studTop.position.set(side * 2.8, 0.24, 0.18);
    const studBot = new THREE.Mesh(microGemGeo, paveMat);
    studBot.position.set(side * 2.8, -0.24, 0.18);
    const studTip = new THREE.Mesh(microGemGeo, paveMat);
    studTip.position.set(side * 3.04, 0, 0.18);
    crestGroup.add(clasp, studTop, studBot, studTip);
  });

  // 3. Supersampled multi-layer extruded 3D "SHADIGOLD" wordmark (physical parallax depth!)
  const { colorTex, bevelTex, bumpTex } = createWordmarkTextures(maxAniso);
  const textGeo = new THREE.PlaneGeometry(4.62, 0.86);
  const depthMat = new THREE.MeshStandardMaterial({
    map: bevelTex,
    transparent: true,
    alphaTest: 0.08,
    metalness: 0.96,
    roughness: 0.28,
  });
  const faceMat = new THREE.MeshPhysicalMaterial({
    map: colorTex,
    bumpMap: bumpTex,
    bumpScale: 0.055,
    transparent: true,
    alphaTest: 0.04,
    metalness: 0.92,
    roughness: 0.16,
    clearcoat: 0.78,
    clearcoatRoughness: 0.1,
    emissive: new THREE.Color('#CFA654'),
    emissiveIntensity: 0.14,
    envMapIntensity: 1.9,
  });

  // Stack 4 extruded side-wall slices beneath the bright front bevel
  [0.215, 0.232, 0.249, 0.266].forEach((zPos) => {
    const slice = new THREE.Mesh(textGeo, depthMat);
    slice.position.z = zPos;
    crestGroup.add(slice);
  });
  const wordFront = new THREE.Mesh(textGeo, faceMat);
  wordFront.position.z = 0.284;
  const wordBack = new THREE.Mesh(textGeo, faceMat);
  wordBack.position.z = -0.025;
  wordBack.rotation.y = Math.PI;
  crestGroup.add(wordFront, wordBack);

  // 4. Floating 57-facet Tolkowsky crown diamond with optical dispersion iridescence
  const diamondHolder = new THREE.Group();
  diamondHolder.position.set(0, 2.4, 0.16);

  const crownGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: haloTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.46,
    })
  );
  crownGlow.scale.set(1.5, 1.5, 1);
  crownGlow.position.z = -0.25;
  diamondHolder.add(crownGlow);

  const diamondGeo = buildTolkowskyDiamondGeometry(0.58);
  const diamondMat = new THREE.MeshPhysicalMaterial({
    color: '#FAFDFF',
    ior: 2.417,
    roughness: 0.012,
    metalness: 0.03,
    transmission: 0.94,
    thickness: 1.65,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    iridescence: 0.85,
    iridescenceIOR: 1.52,
    iridescenceThicknessRange: [180, 460],
    specularIntensity: 1.25,
    envMapIntensity: 2.3,
    attenuationColor: new THREE.Color('#FFF1CC'),
    attenuationDistance: 1.9,
    emissive: new THREE.Color('#E8F5FF'),
    emissiveIntensity: 0.08,
  });
  const crownDiamond = new THREE.Mesh(diamondGeo, diamondMat);
  crownDiamond.rotation.x = 0.2;

  const crownEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(diamondGeo, 10),
    new THREE.LineBasicMaterial({ color: '#FFF7DF', transparent: true, opacity: 0.72 })
  );
  crownEdges.rotation.copy(crownDiamond.rotation);

  const bezelMesh = new THREE.Mesh(buildCrownDiamondOutline(1.26), champagneMat);
  bezelMesh.position.z = -0.22;

  diamondHolder.add(crownDiamond, crownEdges, bezelMesh);
  crestGroup.add(diamondHolder);

  // 5. Crisp twinkling 4-point star sparkles kept cleanly inside the crest aura
  const particleCount = 46;
  const pPos = new Float32Array(particleCount * 3);
  const pPhases = new Float32Array(particleCount);
  for (let i = 0; i < particleCount; i++) {
    const r = 1.6 + Math.random() * 1.45;
    const angle = Math.random() * Math.PI * 2;
    pPos[i * 3] = Math.cos(angle) * r * 1.05;
    pPos[i * 3 + 1] = Math.sin(angle) * r * 0.78 + 0.15;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 1.5;
    pPhases[i] = Math.random() * Math.PI * 2;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const sparkleTex = createStarSparkleTexture();
  const particleMat = new THREE.PointsMaterial({
    size: 0.22,
    map: sparkleTex,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: '#FFF0C2',
  });
  const dust = new THREE.Points(particleGeo, particleMat);
  crestGroup.add(dust);

  // 1:1 Pointer parallax target
  let pointerX = 0;
  let pointerY = 0;
  const onPointerMove = (e) => {
    const rect = container.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
  };
  const onPointerLeave = () => {
    pointerX = 0;
    pointerY = 0;
  };
  if (!reduced) {
    window.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerleave', onPointerLeave);
  }

  let rafId = 0;
  let t = 0;
  const renderFrame = () => {
    if (!reduced) {
      t += 0.0038;
      crestGroup.position.y = -0.35 + Math.sin(t * 0.9) * 0.04;
      crestGroup.rotation.y += (pointerX * 0.14 - crestGroup.rotation.y) * 0.022;
      crestGroup.rotation.x += (-pointerY * 0.065 - crestGroup.rotation.x) * 0.022;

      // Calm liquid specular rim light sweeps
      sweepLight.position.x = Math.sin(t * 0.7) * 3.8;
      sweepLight.position.y = 0.75 + Math.cos(t * 0.5) * 1.1;
      crownKicker.position.x = Math.cos(t * 0.8) * 1.6;

      // Slow, regal diamond rotation & subtle levitation
      crownDiamond.rotation.y = t * 0.52;
      crownEdges.rotation.y = t * 0.52;
      diamondHolder.position.y = 2.4 + Math.sin(t * 1.25) * 0.038;

      // Subtle slow twinkling sparkle halo
      particleMat.opacity = 0.46 + Math.sin(t * 1.35) * 0.12;
      dust.rotation.y = t * 0.025;
    } else {
      crestGroup.rotation.y = -0.12;
      crestGroup.rotation.x = 0.03;
    }

    controls.update();
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(renderFrame);
  };
  renderFrame();

  const ro = new ResizeObserver(() => {
    if (!container.clientWidth || !container.clientHeight) return;
    const w = container.clientWidth;
    const h = container.clientHeight;
    camera.aspect = w / h;
    camera.position.z = w < 440 ? 11.8 : w < 640 ? 10.5 : 9.9;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  ro.observe(container);

  const instance = {
    dispose() {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      controls.dispose();
      colorTex.dispose();
      bevelTex.dispose();
      bumpTex.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
      haloTex.dispose();
      sparkleTex.dispose();
      envTex.dispose();
      crestGroup.traverse((obj) => {
        if (obj.isMesh || obj.isLineSegments || obj.isPoints || obj.isSprite) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material?.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      activeScenes.delete(instance);
    },
  };

  activeScenes.add(instance);
  return instance;
}
