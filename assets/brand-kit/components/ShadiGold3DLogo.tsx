import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface ShadiGold3DLogoProps {
  /** Path to your exported shadigold-logo.glb downloaded from the 3D Studio. */
  modelUrl?: string;
  background?: string;
  autoRotate?: boolean;
  className?: string;
}

/**
 * Lightweight Three.js loader component for displaying the exported
 * shadigold-logo.glb, shadigold-gem.glb, or shadigold-ring.glb model.
 * Install peer dependency: npm install three @types/three
 */
export function ShadiGold3DLogo({
  modelUrl = '/models/shadigold-logo.glb',
  background = '#0E2C1C',
  autoRotate = true,
  className = 'w-full h-[460px]',
}: ShadiGold3DLogoProps) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: background === 'transparent' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth || 600, el.clientHeight || 460);
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    if (background !== 'transparent') scene.background = new THREE.Color(background);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, (el.clientWidth || 600) / (el.clientHeight || 460), 0.1, 60);
    camera.position.set(0.6, 0.55, 7.6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 1.1;

    scene.add(new THREE.HemisphereLight('#DCEEFF', '#28362B', 0.95));
    const key = new THREE.DirectionalLight('#FFF1D2', 2.4);
    key.position.set(5, 7, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#FFE4B0', 1.6);
    rim.position.set(0, 4, -6);
    scene.add(rim);

    const loader = new GLTFLoader();
    loader.load(modelUrl, (gltf) => {
      scene.add(gltf.scene);
    });

    let raf = 0;
    const animate = () => {
      controls.update();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    animate();

    const ro = new ResizeObserver(() => {
      if (!el.clientWidth || !el.clientHeight) return;
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    });
    ro.observe(el);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, [modelUrl, background, autoRotate]);

  return <div ref={mountRef} className={className} />;
}
