'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { X, Flame, Trees, Sparkles, Sun, Sunset, Moon, Camera } from 'lucide-react';
import { useTelemetryStore } from '@/services/telemetryStore';

interface LamNghiep3DFireModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// Tạo texture hạt mềm (radial gradient) giúp lửa, tàn lửa và khói trông siêu thật thay vì ô vuông
function createSoftSpriteTexture(innerColor: string, midColor: string, outerColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.42, midColor);
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export const LamNghiep3DFireModal: React.FC<LamNghiep3DFireModalProps> = ({ isOpen, onClose }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const { iotData, setIotData } = useTelemetryStore();
  const [timeOfDay, setTimeOfDay] = useState<'DAY' | 'SUNSET' | 'NIGHT'>('SUNSET');
  const flyRef = useRef<{ active: boolean; pos: THREE.Vector3; look: THREE.Vector3 }>({
    active: false,
    pos: new THREE.Vector3(8.6, 5.8, 9.6),
    look: new THREE.Vector3(1.2, 1.4, 0.8),
  });

  const flyTo = (mode: 'ALL' | 'FIRE' | 'TOWER') => {
    if (mode === 'ALL') {
      flyRef.current = { active: true, pos: new THREE.Vector3(8.6, 5.8, 9.6), look: new THREE.Vector3(1.2, 1.4, 0.8) };
    } else if (mode === 'FIRE') {
      flyRef.current = { active: true, pos: new THREE.Vector3(4.2, 3.2, 4.0), look: new THREE.Vector3(1.5, 1.8, 1.0) };
    } else {
      flyRef.current = { active: true, pos: new THREE.Vector3(-5.8, 5.0, 2.2), look: new THREE.Vector3(-2.4, 2.6, -1.6) };
    }
  };

  const handleSnap = () => {
    if (!rendererRef.current) return;
    const a = document.createElement('a');
    a.href = rendererRef.current.domElement.toDataURL('image/png');
    a.download = `tk293-3d-${Date.now()}.png`;
    a.click();
  };

  const stateRef = useRef({
    temp: iotData.tk293.temperature,
    smoke: iotData.tk293.smokeCo,
    wind: iotData.tk293.windSpeed,
    timeOfDay,
  });
  stateRef.current = {
    temp: iotData.tk293.temperature,
    smoke: iotData.tk293.smokeCo,
    wind: iotData.tk293.windSpeed,
    timeOfDay,
  };

  useEffect(() => {
    if (!isOpen) return;
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x161c24, 0.02);

    const w = container.clientWidth || 960;
    const h = container.clientHeight || 520;
    const camera = new THREE.PerspectiveCamera(44, w / h, 0.2, 160);
    camera.position.set(8.6, 5.8, 9.6);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    rendererRef.current = renderer;
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4, type: THREE.HalfFloatType });
    const composer = new EffectComposer(renderer, rt);
    composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.46, 0.52, 0.86);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(1.2, 1.4, 0.8);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.minDistance = 4.5;
    controls.maxDistance = 24;
    controls.addEventListener('start', () => {
      flyRef.current.active = false;
    });

    // Bầu trời Sky Dome Shader
    const skyUniforms = {
      uTop: { value: new THREE.Color(0x1a1d3a) },
      uHoriz: { value: new THREE.Color(0xd96b38) },
      uSmoke: { value: 0 },
    };
    const skyGeo = new THREE.SphereGeometry(80, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vPos;
        void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uHoriz;
        uniform float uSmoke;
        varying vec3 vPos;
        void main(){
          float h = clamp(normalize(vPos).y * 1.3, 0.0, 1.0);
          vec3 col = mix(uHoriz, uTop, pow(h, 0.65));
          col = mix(col, vec3(0.28, 0.22, 0.20), uSmoke * (1.0 - h) * 0.65);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    const hemi = new THREE.HemisphereLight(0xffdcb8, 0x132018, 0.75);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffd2a1, 2.05);
    sun.position.set(14, 16, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -14;
    sun.shadow.camera.right = 14;
    sun.shadow.camera.top = 14;
    sun.shadow.camera.bottom = -14;
    sun.shadow.bias = -0.0003;
    scene.add(sun);

    const rim = new THREE.DirectionalLight(0x60a5fa, 0.55);
    rim.position.set(-12, 9, -10);
    scene.add(rim);

    // Ánh sáng lửa lập lòe đổ bóng thật lên rừng cây
    const fireLight = new THREE.PointLight(0xff5a1f, 0, 18, 1.4);
    fireLight.castShadow = true;
    fireLight.position.set(1.5, 2.2, 1.0);
    scene.add(fireLight);

    // Địa hình núi rừng khộp TK-293 + Đường băng cản lửa + Vùng than hồng
    const seg = 110;
    const terrainGeo = new THREE.PlaneGeometry(20, 18, seg, seg);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const tmpC = new THREE.Color();

    const getH = (x: number, z: number) => {
      let y = 0.3 + Math.exp(-(x * x + z * z) * 0.04) * 2.15;
      y += Math.sin(x * 0.65) * 0.38 + Math.cos(z * 0.55) * 0.32;
      y += Math.sin(x * 1.8 + z * 1.5) * 0.07;
      return y;
    };

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const vy = getH(vx, vz);
      pos.setY(i, vy);

      const onFirebreak = Math.abs(vx + vz * 0.65 - 0.5) < 0.58;
      const distFire = Math.hypot(vx - 1.5, vz - 1.0);
      if (distFire < 1.35) {
        tmpC.setRGB(0.16, 0.10, 0.08); // Đất cháy xém
      } else if (onFirebreak) {
        tmpC.setRGB(0.46, 0.31, 0.21); // Đất đỏ bazan
      } else {
        tmpC.setRGB(0.11, 0.33 + vy * 0.045, 0.15);
      }
      colors[i * 3] = tmpC.r;
      colors[i * 3 + 1] = tmpC.g;
      colors[i * 3 + 2] = tmpC.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();
    // Texture Bump địa hình vi mô (256x256) tạo độ sần sắc nét cho đất rừng & đường băng cản lửa
    const fBumpCanvas = document.createElement('canvas');
    fBumpCanvas.width = 256;
    fBumpCanvas.height = 256;
    const fbCtx = fBumpCanvas.getContext('2d')!;
    const fbImg = fbCtx.createImageData(256, 256);
    for (let i = 0; i < fbImg.data.length; i += 4) {
      const v = 90 + Math.floor(Math.random() * 120);
      fbImg.data[i] = v;
      fbImg.data[i + 1] = v;
      fbImg.data[i + 2] = v;
      fbImg.data[i + 3] = 255;
    }
    fbCtx.putImageData(fbImg, 0, 0);
    const fBumpTex = new THREE.CanvasTexture(fBumpCanvas);
    fBumpTex.wrapS = THREE.RepeatWrapping;
    fBumpTex.wrapT = THREE.RepeatWrapping;
    fBumpTex.repeat.set(14, 14);

    const terrain = new THREE.Mesh(
      terrainGeo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        bumpMap: fBumpTex,
        bumpScale: 0.09,
        roughness: 0.9,
      })
    );
    terrain.receiveShadow = true;
    scene.add(terrain);

    // Đế sa bàn kim loại tối màu bên dưới mô hình rừng TK-293
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(20.4, 0.5, 18.4),
      new THREE.MeshStandardMaterial({ color: 0x0b1322, roughness: 0.4, metalness: 0.65 })
    );
    plinth.position.y = -0.25;
    scene.add(plinth);

    // 320 cây rừng 2 tầng tán lá siêu thật
    const TREE_N = 320;
    const trunkGeo = new THREE.CylinderGeometry(0.035, 0.06, 0.45, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3d2817, roughness: 0.95 });
    const crownLowGeo = new THREE.ConeGeometry(0.32, 0.62, 7);
    const crownTopGeo = new THREE.ConeGeometry(0.22, 0.55, 7);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.82 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, TREE_N);
    const crownsLow = new THREE.InstancedMesh(crownLowGeo, crownMat, TREE_N);
    const crownsTop = new THREE.InstancedMesh(crownTopGeo, crownMat, TREE_N);
    trunks.castShadow = true;
    crownsLow.castShadow = true;
    crownsTop.castShadow = true;

    const dummy = new THREE.Object3D();
    const treeData: { x: number; y: number; z: number; sc: number; ph: number }[] = [];
    let count = 0;
    let seed = 293;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    while (count < TREE_N) {
      const tx = (rand() - 0.5) * 17.5;
      const tz = (rand() - 0.5) * 15.5;
      const onFirebreak = Math.abs(tx + tz * 0.65 - 0.5) < 0.78;
      const nearHotspot = Math.hypot(tx - 1.5, tz - 1.0) < 1.25;
      if (!onFirebreak && !nearHotspot) {
        const ty = getH(tx, tz);
        const sc = 0.78 + rand() * 0.72;
        treeData.push({ x: tx, y: ty, z: tz, sc, ph: rand() * Math.PI * 2 });
        dummy.position.set(tx, ty + 0.2 * sc, tz);
        dummy.scale.setScalar(sc);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.updateMatrix();
        trunks.setMatrixAt(count, dummy.matrix);

        dummy.position.set(tx, ty + 0.54 * sc, tz);
        dummy.updateMatrix();
        crownsLow.setMatrixAt(count, dummy.matrix);

        dummy.position.set(tx, ty + 0.88 * sc, tz);
        dummy.updateMatrix();
        crownsTop.setMatrixAt(count, dummy.matrix);
        count++;
      }
    }
    scene.add(trunks);
    scene.add(crownsLow);
    scene.add(crownsTop);

    // Chòi canh lửa Kiểm lâm TK-293
    const wtX = -2.4,
      wtZ = -1.6;
    const wtY = getH(wtX, wtZ);
    const watchtower = new THREE.Group();
    watchtower.position.set(wtX, wtY, wtZ);
    const wtLegs = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.38, 1.9, 4),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.65 })
    );
    wtLegs.position.y = 0.95;
    wtLegs.castShadow = true;
    watchtower.add(wtLegs);
    const wtCabin = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.48, 0.7),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
    );
    wtCabin.position.y = 2.05;
    wtCabin.castShadow = true;
    watchtower.add(wtCabin);
    const wtBeaconMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 2.2,
    });
    const wtBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), wtBeaconMat);
    wtBeacon.position.y = 2.52;
    watchtower.add(wtBeacon);
    scene.add(watchtower);

    // =========================================================
    // NGỌN LỬA GLSL SHADER SIÊU THẬT (Procedural Turbulence Fire)
    // =========================================================
    const hy = getH(1.5, 1.0);
    const fireUniforms = {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
    };
    const fireShaderMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: fireUniforms,
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          float sway = sin(uTime * 6.5 + uv.y * 5.0 + p.x * 2.0) * 0.22 * uv.y;
          p.x += sway;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        varying vec2 vUv;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float noise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
        }
        float fbm(vec2 p) {
          float v = 0.0; float a = 0.5;
          for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.05; a *= 0.5; }
          return v;
        }
        void main() {
          if (uIntensity <= 0.02) discard;
          vec2 uv = vUv;
          float n = fbm(vec2(uv.x * 4.2, uv.y * 3.5 - uTime * 3.6));
          float shape = (1.0 - uv.y) * (1.0 - abs(uv.x - 0.5) * 2.05);
          float flame = smoothstep(0.18, 0.72, shape + n * 0.48 - uv.y * 0.25);
          vec3 col = mix(vec3(0.95, 0.15, 0.02), vec3(1.0, 0.55, 0.05), flame);
          col = mix(col, vec3(1.0, 0.96, 0.65), smoothstep(0.62, 0.95, flame));
          gl_FragColor = vec4(col * 1.6, flame * uIntensity);
        }
      `,
    });

    const fireGroup = new THREE.Group();
    fireGroup.position.set(1.5, hy + 0.05, 1.0);
    [0, Math.PI / 3, (2 * Math.PI) / 3].forEach((ang) => {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.8, 8, 12), fireShaderMat);
      plane.position.y = 1.2;
      plane.rotation.y = ang;
      fireGroup.add(plane);
    });
    // Đĩa than hồng phát sáng dưới gốc đám cháy
    const emberGroundMat = new THREE.MeshBasicMaterial({
      color: 0xff4500,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const emberGround = new THREE.Mesh(new THREE.CircleGeometry(1.45, 24), emberGroundMat);
    emberGround.rotation.x = -Math.PI / 2;
    emberGround.position.y = 0.06;
    fireGroup.add(emberGround);
    scene.add(fireGroup);

    // Texture mềm cho tàn lửa, khói dày và nước dập lửa
    const emberTex = createSoftSpriteTexture('rgba(255,245,180,1)', 'rgba(255,110,20,0.85)', 'rgba(255,40,0,0)');
    const smokeTex = createSoftSpriteTexture('rgba(75,85,99,0.75)', 'rgba(51,65,85,0.45)', 'rgba(30,41,59,0)');
    const waterTex = createSoftSpriteTexture('rgba(224,247,255,0.9)', 'rgba(56,189,248,0.6)', 'rgba(14,165,233,0)');

    // 220 tàn lửa bay xoáy lên bầu trời
    const EMBER_N = 220;
    const emberPos = new Float32Array(EMBER_N * 3);
    const emberLife = Array.from({ length: EMBER_N }, () => Math.random());
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const emberMat = new THREE.PointsMaterial({
      map: emberTex,
      size: 0.36,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    scene.add(new THREE.Points(emberGeo, emberMat));

    // 180 đám khói cuồn cuộn bay theo hướng gió
    const SMOKE_N = 180;
    const smokePos = new Float32Array(SMOKE_N * 3);
    const smokeLife = Array.from({ length: SMOKE_N }, () => Math.random());
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
    const smokeMat = new THREE.PointsMaterial({
      map: smokeTex,
      size: 1.55,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    scene.add(new THREE.Points(smokeGeo, smokeMat));

    // Trực thăng chữa cháy & hạt nước xả từ trên cao khi cháy đỏ
    const heli = new THREE.Group();
    const heliBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.26, 1.05),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 })
    );
    heli.add(heliBody);
    const rotor = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.025, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0 })
    );
    rotor.position.y = 0.2;
    heli.add(rotor);
    scene.add(heli);

    const DROP_N = 120;
    const dropPos = new Float32Array(DROP_N * 3);
    const dropLife = Array.from({ length: DROP_N }, () => Math.random());
    const dropGeo = new THREE.BufferGeometry();
    dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
    const dropMat = new THREE.PointsMaterial({
      map: waterTex,
      size: 0.42,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    scene.add(new THREE.Points(dropGeo, dropMat));

    const handleResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 960;
      const nh = container.clientHeight || 520;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      composer.setSize(nw, nh);
      bloom.setSize(nw, nh);
    };
    window.addEventListener('resize', handleResize);

    let raf = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.getElapsedTime();
      const s = stateRef.current;

      const isFire = s.temp >= 45 || s.smoke >= 50;
      const isWarn = s.temp >= 36 || s.smoke >= 25;
      const fireLevel = isFire ? 1.0 : isWarn ? 0.55 : 0.0;

      // Sky & Sun
      skyUniforms.uSmoke.value += (fireLevel - skyUniforms.uSmoke.value) * 0.05;
      if (s.timeOfDay === 'DAY') {
        skyUniforms.uTop.value.setHex(0x1e64b8);
        skyUniforms.uHoriz.value.setHex(0x88c5ee);
        sun.color.setHex(0xfff5de);
        sun.intensity = 2.1;
        (scene.fog as THREE.FogExp2).color.setHex(isFire ? 0x45352c : 0x6ea6d4);
      } else if (s.timeOfDay === 'SUNSET') {
        skyUniforms.uTop.value.setHex(0x1b1938);
        skyUniforms.uHoriz.value.setHex(0xd96b38);
        sun.color.setHex(0xff9e44);
        sun.intensity = 1.85;
        (scene.fog as THREE.FogExp2).color.setHex(0x4a2c22);
      } else {
        skyUniforms.uTop.value.setHex(0x040712);
        skyUniforms.uHoriz.value.setHex(0x111b33);
        sun.color.setHex(0x6495ed);
        sun.intensity = 0.55;
        (scene.fog as THREE.FogExp2).color.setHex(0x080d1a);
      }

      // Gió thổi cây rừng
      const windAmp = 0.03 + s.wind * 0.015;
      for (let i = 0; i < treeData.length; i += 2) {
        const td = treeData[i];
        const sw = Math.sin(t * 2.2 + td.ph) * windAmp;
        dummy.position.set(td.x, td.y + 0.54 * td.sc, td.z);
        dummy.scale.setScalar(td.sc);
        dummy.rotation.set(sw, td.ph, sw * 0.6);
        dummy.updateMatrix();
        crownsLow.setMatrixAt(i, dummy.matrix);

        dummy.position.set(td.x, td.y + 0.88 * td.sc, td.z);
        dummy.updateMatrix();
        crownsTop.setMatrixAt(i, dummy.matrix);
      }
      crownsLow.instanceMatrix.needsUpdate = true;
      crownsTop.instanceMatrix.needsUpdate = true;

      // Ngọn lửa GLSL & Ánh sáng lửa lập lòe
      fireUniforms.uTime.value = t;
      fireUniforms.uIntensity.value += (fireLevel - fireUniforms.uIntensity.value) * 0.08;
      fireGroup.scale.setScalar(isFire ? 1.15 : 0.72);
      emberGroundMat.opacity = fireLevel * (0.65 + Math.sin(t * 11) * 0.2);

      if (isWarn) {
        fireLight.intensity = (isFire ? 16 : 6) + Math.sin(t * 17) * 3.5 + Math.cos(t * 23) * 2.0;
        wtBeaconMat.color.setHex(isFire ? 0xef4444 : 0xf59e0b);
        wtBeaconMat.emissive.setHex(isFire ? 0xef4444 : 0xf59e0b);
        wtBeaconMat.emissiveIntensity = isFire ? 2.5 + Math.sin(t * 10) * 1.5 : 2.0;
        emberMat.opacity = isFire ? 0.95 : 0.55;
        smokeMat.opacity = isFire ? 0.82 : 0.45;

        const eAttr = emberGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < EMBER_N; i++) {
          emberLife[i] += dt * (isFire ? 0.95 : 0.55);
          if (emberLife[i] >= 1) emberLife[i] = 0;
          const p = emberLife[i];
          eAttr.setXYZ(
            i,
            1.5 + Math.sin(i * 2.1 + t * 3.2) * (0.4 + p * 1.35) + p * s.wind * 0.25,
            hy + 0.2 + p * (isFire ? 4.4 : 2.2),
            1.0 + Math.cos(i * 1.7 + t * 2.8) * (0.4 + p * 1.15)
          );
        }
        eAttr.needsUpdate = true;

        const smAttr = smokeGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < SMOKE_N; i++) {
          smokeLife[i] += dt * 0.36;
          if (smokeLife[i] >= 1) smokeLife[i] = 0;
          const p = smokeLife[i];
          smAttr.setXYZ(
            i,
            1.5 + p * s.wind * 0.55 + Math.sin(i + t * 1.2) * (0.35 + p * 0.95),
            hy + 1.2 + p * 5.8,
            1.0 + Math.cos(i * 1.4 + t) * (0.35 + p * 0.85)
          );
        }
        smAttr.needsUpdate = true;
      } else {
        fireLight.intensity = 0;
        wtBeaconMat.color.setHex(0x22c55e);
        wtBeaconMat.emissive.setHex(0x22c55e);
        wtBeaconMat.emissiveIntensity = 1.6;
        emberMat.opacity = 0;
        smokeMat.opacity = 0;
      }

      // Trực thăng chữa cháy & xả nước dập lửa khi cháy đỏ
      const hx = isFire ? 1.5 + Math.cos(t * 0.7) * 1.2 : Math.cos(t * 0.5) * 4.5;
      const hz = isFire ? 1.0 + Math.sin(t * 0.7) * 1.2 : Math.sin(t * 0.5) * 4.0;
      heli.position.set(hx, 4.9 + Math.sin(t * 1.8) * 0.18, hz);
      heli.rotation.y = isFire ? -t * 0.7 : -t * 0.5;
      rotor.rotation.y += 0.75;

      dropMat.opacity = isFire ? 0.78 : 0;
      if (isFire) {
        const dAttr = dropGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < DROP_N; i++) {
          dropLife[i] += dt * 1.35;
          if (dropLife[i] >= 1) dropLife[i] = 0;
          const p = dropLife[i];
          dAttr.setXYZ(
            i,
            hx + Math.sin(i * 2.1) * (0.15 + p * 0.45),
            4.7 - p * (4.7 - hy),
            hz + Math.cos(i * 1.7) * (0.15 + p * 0.45)
          );
        }
        dAttr.needsUpdate = true;
      }

      if (flyRef.current.active) {
        camera.position.lerp(flyRef.current.pos, 0.08);
        controls.target.lerp(flyRef.current.look, 0.08);
        if (camera.position.distanceTo(flyRef.current.pos) < 0.08) flyRef.current.active = false;
      }

      controls.update();
      composer.render();
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      composer.dispose();
      terrainGeo.dispose();
      emberGeo.dispose();
      smokeGeo.dispose();
      dropGeo.dispose();
      emberTex.dispose();
      smokeTex.dispose();
      waterTex.dispose();
      skyGeo.dispose();
      renderer.dispose();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const isRed = iotData.tk293.temperature >= 45 || iotData.tk293.smokeCo >= 50;

  return (
    <div className="fixed inset-0 z-[2000] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-5xl bg-slate-900 border border-orange-500/45 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-gradient-to-r from-[#1c0f0a] via-[#7c2d12] to-[#064e3b] border-b border-orange-400/35 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-orange-500/25 border border-orange-300/50 flex items-center justify-center">
              <Trees className="w-5 h-5 text-orange-200" />
            </div>
            <div>
              <h2 className="font-bold text-sm sm:text-base flex items-center gap-2">
                MÔ HÌNH 3D RỪNG KHỘP &amp; CHÁY RỪNG SIÊU THẬT TK-293
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-orange-500/25 text-orange-200 border border-orange-300/40 inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> GLSL Fire + HDR Bloom
                </span>
              </h2>
              <p className="text-[11px] text-orange-100">
                Ngọn lửa Shader GLSL • Khói &amp; tàn lửa bay theo gió • Ánh sáng lửa đổ bóng rừng cây • Trực thăng thả nước dập cháy
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="flex bg-slate-900/75 rounded-lg p-0.5 border border-white/15">
              {(['DAY', 'SUNSET', 'NIGHT'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setTimeOfDay(m)}
                  className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                    timeOfDay === m ? 'bg-orange-500 text-slate-950 font-bold' : 'text-slate-200'
                  }`}
                >
                  {m === 'DAY' ? <Sun className="w-3 h-3" /> : m === 'SUNSET' ? <Sunset className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
                </button>
              ))}
            </div>
            <button
              onClick={handleSnap}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-800 text-orange-200 flex items-center gap-1 cursor-pointer"
              title="Chụp ảnh 3D PNG"
            >
              <Camera className="w-3.5 h-3.5" /> Chụp 3D
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="relative flex-1 min-h-[380px] sm:min-h-[470px] bg-slate-950">
          <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
          <div className="absolute top-3 right-3 flex gap-1.5">
            {[
              { id: 'ALL', label: 'Toàn cảnh TK-293' },
              { id: 'FIRE', label: 'Cận cảnh Đám cháy' },
              { id: 'TOWER', label: 'Chòi canh Kiểm lâm' },
            ].map((v) => (
              <button
                key={v.id}
                onClick={() => flyTo(v.id as 'ALL' | 'FIRE' | 'TOWER')}
                className="px-2.5 py-1 rounded-lg bg-slate-900/85 hover:bg-orange-500 hover:text-slate-950 text-slate-200 border border-orange-400/35 text-[11px] font-semibold cursor-pointer transition"
              >
                {v.label}
              </button>
            ))}
          </div>
          <div className="absolute top-3 left-3 bg-slate-900/85 border border-orange-400/40 rounded-xl px-3 py-2 text-[11px] text-slate-200 space-y-1">
            <div className="font-bold text-orange-300">CẢM BIẾN LÂM NGHIỆP TK-293</div>
            <div>Nhiệt độ: <strong className={isRed ? 'text-rose-400' : 'text-amber-300'}>{iotData.tk293.temperature.toFixed(1)}°C</strong></div>
            <div>Độ ẩm: <strong className="text-cyan-300">{iotData.tk293.humidity}%</strong></div>
            <div>Khói CO: <strong className="text-orange-300">{iotData.tk293.smokeCo} ppm</strong></div>
          </div>
        </div>

        <div className="px-4 py-3 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-[220px]">
            <Flame className="w-4 h-4 text-orange-400 shrink-0" />
            <input
              type="range"
              min={26}
              max={55}
              step={0.5}
              value={iotData.tk293.temperature}
              onChange={(e) => {
                const t = parseFloat(e.target.value);
                setIotData(
                  { ...iotData, tk293: { ...iotData.tk293, temperature: t, smokeCo: t >= 45 ? 65 : t >= 36 ? 32 : 11 } },
                  { broadcast: true }
                );
              }}
              className="w-full accent-orange-400 cursor-pointer"
            />
            <span className="text-xs font-bold text-orange-300 w-14 text-right">{iotData.tk293.temperature.toFixed(1)}°C</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { t: 32.4, s: 11, label: '32.4°C (Ổn định)' },
              { t: 41.5, s: 35, label: '41.5°C (Nguy cơ cao)' },
              { t: 48.0, s: 72, label: '48.0°C (Cháy rừng Đỏ)' },
            ].map((f) => (
              <button
                key={f.t}
                onClick={() =>
                  setIotData(
                    { ...iotData, tk293: { ...iotData.tk293, temperature: f.t, smokeCo: f.s } },
                    { broadcast: true }
                  )
                }
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  Math.abs(iotData.tk293.temperature - f.t) < 0.8 ? 'bg-orange-500 text-slate-950 font-bold' : 'bg-slate-800 text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
