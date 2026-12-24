import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface ShadiGoldDiamond3DProps {
  /** Radius of the round brilliant-cut diamond (Tolkowsky ideal proportions). */
  radius?: number;
  /** Gemstone body tint hex (e.g. '#F7FBFF' diamond, '#199A5B' emerald, '#2563C9' sapphire). */
  color?: string;
  /** Spectral dispersion tint hex for internal rainbow fire. */
  fireTint?: string;
  /** Index of refraction (diamond = 2.417, emerald = 1.577, ruby/sapphire = 1.77). */
  ior?: number;
  /** Background color hex or 'transparent'. */
  background?: string;
  autoRotate?: boolean;
  className?: string;
}

/**
 * Self-contained interactive 3D brilliant-cut wedding-ring diamond component.
 * Install peer dependency: npm install three @types/three
 */
export function ShadiGoldDiamond3D({
  radius = 1.45,
  color = '#F7FBFF',
  fireTint = '#CBE6FF',
  ior = 2.417,
  background = '#0E2C1C',
  autoRotate = true,
  className = 'w-full h-96',
}: ShadiGoldDiamond3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: background === 'transparent' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth || 400, el.clientHeight || 400);
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    if (background !== 'transparent') scene.background = new THREE.Color(background);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, (el.clientWidth || 400) / (el.clientHeight || 400), 0.1, 40);
    camera.position.set(2.2, 1.8, 5.0);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 1.4;

    scene.add(new THREE.HemisphereLight('#DCEEFF', '#28362B', 0.9));
    const key = new THREE.DirectionalLight('#FFF1D2', 2.4);
    key.position.set(5, 7, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#FFE4B0', 1.6);
    rim.position.set(-4, 3, -5);
    scene.add(rim);

    // Build 57-facet Tolkowsky round brilliant-cut diamond geometry
    const sides = 8;
    const subSides = 16;
    const tableR = radius * 0.56;
    const crownH = radius * 0.324;
    const gH = radius * 0.018;
    const pavH = radius * 0.862;
    const ring = (n: number, r: number, y: number, ph = 0) =>
      Array.from({ length: n }, (_, i) => new THREE.Vector3(Math.cos((i / n) * Math.PI * 2 + ph) * r, y, Math.sin((i / n) * Math.PI * 2 + ph) * r));

    const tRing = ring(sides, tableR, gH + crownH);
    const sRing = ring(sides, radius * 0.785, gH + crownH * 0.48, Math.PI / sides);
    const gTop = ring(subSides, radius, gH);
    const gBot = ring(subSides, radius, -gH);
    const lRing = ring(sides, radius * 0.23, -gH - pavH * 0.77, Math.PI / sides);
    const tCenter = new THREE.Vector3(0, gH + crownH, 0);
    const culet = new THREE.Vector3(0, -gH - pavH, 0);

    const pos: number[] = [];
    const push = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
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

    const mat = new THREE.MeshPhysicalMaterial({
      color,
      ior,
      roughness: 0.03,
      metalness: 0.05,
      transmission: 0.88,
      thickness: 1.6,
      clearcoat: 1,
      attenuationColor: new THREE.Color(fireTint),
      attenuationDistance: 1.6,
    });
    const gem = new THREE.Mesh(geo, mat);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo, 9),
      new THREE.LineBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.55 })
    );
    scene.add(gem, edges);

    let raf = 0;
    const animate = () => {
      controls.update();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    animate();

    const onResize = () => {
      if (!el.clientWidth || !el.clientHeight) return;
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(el);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      geo.dispose();
      mat.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, [radius, color, fireTint, ior, background, autoRotate]);

  return <div ref={mountRef} className={className} />;
}
