'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { X, Waves, Flame, Sun, Sunset, Moon, CloudRain, Sparkles, Droplets, Camera } from 'lucide-react';
import { useTelemetryStore } from '@/services/telemetryStore';

interface HoThuong3DDamModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HoThuong3DDamModal: React.FC<HoThuong3DDamModalProps> = ({ isOpen, onClose }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const { iotData, scenarioId, updateHoThuongElevation, applyMikeFloodScenario } =
    useTelemetryStore();

  const [timeOfDay, setTimeOfDay] = useState<'DAY' | 'SUNSET' | 'NIGHT'>('DAY');
  const [stormOn, setStormOn] = useState<boolean>(false);
  const flyRef = useRef<{ active: boolean; pos: THREE.Vector3; look: THREE.Vector3 }>({
    active: false,
    pos: new THREE.Vector3(10.8, 7.6, 11.8),
    look: new THREE.Vector3(0, 1.5, 0),
  });

  const flyTo = (mode: 'OVERVIEW' | 'GATES' | 'RESERVOIR') => {
    if (mode === 'OVERVIEW') {
      flyRef.current = { active: true, pos: new THREE.Vector3(10.8, 7.6, 11.8), look: new THREE.Vector3(0, 1.5, 0) };
    } else if (mode === 'GATES') {
      flyRef.current = { active: true, pos: new THREE.Vector3(2.8, 3.8, 6.2), look: new THREE.Vector3(0, 1.8, 0.5) };
    } else {
      flyRef.current = { active: true, pos: new THREE.Vector3(-8.5, 7.2, -9.2), look: new THREE.Vector3(0, 2.2, -4.5) };
    }
  };

  const handleSnap = () => {
    if (!rendererRef.current) return;
    const a = document.createElement('a');
    a.href = rendererRef.current.domElement.toDataURL('image/png');
    a.download = `ho-thuong-3d-${Date.now()}.png`;
    a.click();
  };

  const stateRef = useRef({
    z: iotData.hoThuong.elevation,
    q: iotData.hoThuong.discharge,
    timeOfDay,
    stormOn,
  });
  stateRef.current = {
    z: iotData.hoThuong.elevation,
    q: iotData.hoThuong.discharge,
    timeOfDay,
    stormOn,
  };

  useEffect(() => {
    if (!isOpen) return;
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x1b3654, 0.015);

    const w = container.clientWidth || 960;
    const h = container.clientHeight || 520;
    const camera = new THREE.PerspectiveCamera(44, w / h, 0.2, 160);
    camera.position.set(10.8, 7.6, 11.8);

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
    const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.36, 0.45, 0.88);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.5, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.minDistance = 6;
    controls.maxDistance = 30;
    controls.addEventListener('start', () => {
      flyRef.current.active = false;
    });

    // Đám mây 3D & Vòng sóng bọt nước bể tiêu năng
    const damClouds: { mesh: THREE.Group; baseX: number; sp: number }[] = [];
    const cMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.72, roughness: 0.95 });
    for (let i = 0; i < 4; i++) {
      const cg = new THREE.Group();
      for (let p = 0; p < 3; p++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.7 + p * 0.15, 10, 10), cMat);
        puff.position.set((p - 1) * 0.7, (p % 2) * 0.15, 0);
        puff.scale.set(1.4, 0.55, 1.0);
        cg.add(puff);
      }
      const bx = -8 + i * 5.2;
      cg.position.set(bx, 8.2 + (i % 2) * 0.8, -5 + i * 3);
      scene.add(cg);
      damClouds.push({ mesh: cg, baseX: bx, sp: 0.3 + i * 0.08 });
    }

    const foamRings: THREE.Mesh[] = [];
    const foamRingMat = new THREE.MeshBasicMaterial({
      color: 0xe0f7ff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    [-1.85, 0, 1.85].forEach((fx) => {
      const fr = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.75, 24), foamRingMat);
      fr.rotation.x = -Math.PI / 2;
      fr.position.set(fx, 0.25, 3.3);
      scene.add(fr);
      foamRings.push(fr);
    });

    // Sky Dome Shader
    const skyUniforms = {
      uTop: { value: new THREE.Color(0x1e64b8) },
      uHoriz: { value: new THREE.Color(0x88c5ee) },
      uSunDir: { value: new THREE.Vector3(0.55, 0.65, 0.4).normalize() },
      uTime: { value: 0 },
    };
    const skyGeo = new THREE.SphereGeometry(85, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `varying vec3 vPos; void main(){ vPos=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uTop, uHoriz, uSunDir; uniform float uTime; varying vec3 vPos;
        void main(){
          vec3 d = normalize(vPos);
          float h = clamp(d.y * 1.2, 0.0, 1.0);
          vec3 col = mix(uHoriz, uTop, pow(h, 0.65));
          float s = max(dot(d, normalize(uSunDir)), 0.0);
          col += vec3(1.0, 0.94, 0.8) * (pow(s, 16.0)*0.35 + smoothstep(0.996, 0.999, s)*1.5);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    const hemi = new THREE.HemisphereLight(0xbbe2ff, 0x1e293b, 0.85);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff5de, 2.35);
    sun.position.set(14, 18, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -14;
    sun.shadow.camera.right = 14;
    sun.shadow.camera.top = 14;
    sun.shadow.camera.bottom = -14;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 55;
    sun.shadow.bias = -0.0003;
    scene.add(sun);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.65);
    rim.position.set(-12, 8, -10);
    scene.add(rim);

    const lightning = new THREE.PointLight(0xdbeafe, 0, 45);
    lightning.position.set(0, 12, 4);
    scene.add(lightning);

    // Bump texture cho bê tông & núi đá
    const bCanvas = document.createElement('canvas');
    bCanvas.width = 128;
    bCanvas.height = 128;
    const bCtx = bCanvas.getContext('2d')!;
    const bImg = bCtx.createImageData(128, 128);
    for (let i = 0; i < bImg.data.length; i += 4) {
      const v = 100 + Math.floor(Math.random() * 100);
      bImg.data[i] = v;
      bImg.data[i + 1] = v;
      bImg.data[i + 2] = v;
      bImg.data[i + 3] = 255;
    }
    bCtx.putImageData(bImg, 0, 0);
    const bumpTex = new THREE.CanvasTexture(bCanvas);
    bumpTex.wrapS = THREE.RepeatWrapping;
    bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(8, 8);

    // Texture tấm bê tông kiến trúc đập sắc nét
    const cCanvas = document.createElement('canvas');
    cCanvas.width = 256;
    cCanvas.height = 256;
    const cc = cCanvas.getContext('2d')!;
    cc.fillStyle = '#9aa6b8';
    cc.fillRect(0, 0, 256, 256);
    cc.strokeStyle = 'rgba(30,41,59,0.28)';
    cc.lineWidth = 3;
    for (let y = 0; y < 256; y += 64) {
      cc.beginPath();
      cc.moveTo(0, y);
      cc.lineTo(256, y);
      cc.stroke();
    }
    for (let x = 0; x < 256; x += 64) {
      cc.beginPath();
      cc.moveTo(x, 0);
      cc.lineTo(x, 256);
      cc.stroke();
    }
    const concreteTex = new THREE.CanvasTexture(cCanvas);
    concreteTex.wrapS = THREE.RepeatWrapping;
    concreteTex.wrapT = THREE.RepeatWrapping;
    concreteTex.repeat.set(4, 2);

    const concreteMat = new THREE.MeshStandardMaterial({
      map: concreteTex,
      bumpMap: bumpTex,
      bumpScale: 0.05,
      roughness: 0.68,
      metalness: 0.16,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8, metalness: 0.2 });
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x2d4a2d,
      bumpMap: bumpTex,
      bumpScale: 0.12,
      roughness: 0.9,
    });

    // Hai sườn núi xanh hai bên đập + cây rừng 3D
    const leftBank = new THREE.Mesh(new THREE.ConeGeometry(6.8, 6.4, 9), rockMat);
    leftBank.position.set(-7.6, 1.8, -0.5);
    leftBank.scale.set(1.1, 1, 1.8);
    leftBank.receiveShadow = true;
    scene.add(leftBank);

    const rightBank = new THREE.Mesh(new THREE.ConeGeometry(6.8, 6.6, 9), rockMat);
    rightBank.position.set(7.6, 1.9, -0.5);
    rightBank.scale.set(1.1, 1, 1.8);
    rightBank.receiveShadow = true;
    scene.add(rightBank);

    // 40 cây thông/khộp trên 2 sườn núi
    const treeMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
    for (let i = 0; i < 40; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const tx = side * (5.6 + (i % 5) * 0.75);
      const tz = -5 + (i % 10) * 1.1;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 7), treeMat);
      cone.position.set(tx, 2.3 + (i % 4) * 0.45, tz);
      cone.castShadow = true;
      scene.add(cone);
    }

    // Đế bê tông & Sa bàn kim loại
    const baseFloor = new THREE.Mesh(new THREE.BoxGeometry(22, 0.7, 22), darkMat);
    baseFloor.position.y = -0.35;
    baseFloor.receiveShadow = true;
    scene.add(baseFloor);

    // Thân đập chính + Dốc tràn + Cầu đỉnh đập
    const damWall = new THREE.Mesh(new THREE.BoxGeometry(10.8, 3.6, 2.2), concreteMat);
    damWall.position.set(0, 1.6, -0.5);
    damWall.castShadow = true;
    damWall.receiveShadow = true;
    scene.add(damWall);

    const chute = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.35, 3.2), concreteMat);
    chute.position.set(0, 1.1, 1.4);
    chute.rotation.x = 0.45;
    chute.receiveShadow = true;
    scene.add(chute);

    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.25, 2.6), darkMat);
    bridgeDeck.position.set(0, 3.5, -0.5);
    bridgeDeck.castShadow = true;
    scene.add(bridgeDeck);

    // Đèn đường phát sáng trên cầu đập
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfff3b0,
      emissive: 0xffb703,
      emissiveIntensity: 1.9,
    });
    [-4.5, -2.5, -0.5, 1.5, 3.5].forEach((lx) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.65, 6), darkMat);
      pole.position.set(lx, 3.92, 0.6);
      scene.add(pole);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), lampMat);
      bulb.position.set(lx, 4.26, 0.6);
      scene.add(bulb);
    });

    // 4 Trụ pin & 3 Cửa van cung
    const gates: THREE.Mesh[] = [];
    const gateXs = [-1.85, 0, 1.85];
    [-2.78, -0.92, 0.92, 2.78].forEach((px) => {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.4, 2.9), concreteMat);
      pier.position.set(px, 2.1, -0.3);
      pier.castShadow = true;
      scene.add(pier);
    });

    const gateMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.65 });
    gateXs.forEach((gx) => {
      const gate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.5, 0.28), gateMat);
      gate.position.set(gx, 2.2, 0.68);
      gate.castShadow = true;
      scene.add(gate);
      gates.push(gate);
    });

    // Tháp điều khiển & Đèn hiệu
    const tower = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.65, 1.15), concreteMat);
    tower.position.set(-4.3, 4.3, -0.5);
    tower.castShadow = true;
    scene.add(tower);

    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 2.2,
    });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 16), beaconMat);
    beacon.position.set(-4.3, 5.35, -0.5);
    scene.add(beacon);

    // Mặt nước GLSL Shader phản chiếu bầu trời & ánh nắng
    const waterUniforms = {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.55, 0.65, 0.4).normalize() },
      uDeep: { value: new THREE.Color(0x064e6e) },
      uShallow: { value: new THREE.Color(0x18a2c8) },
    };
    const makeWaterMat = () =>
      new THREE.ShaderMaterial({
        transparent: true,
        uniforms: {
          uTime: waterUniforms.uTime,
          uSunDir: waterUniforms.uSunDir,
          uDeep: { value: waterUniforms.uDeep.value.clone() },
          uShallow: { value: waterUniforms.uShallow.value.clone() },
        },
        vertexShader: `
          uniform float uTime; varying vec3 vWPos; varying vec3 vNorm; varying float vW;
          void main(){
            vec3 p = position;
            float w = sin(p.x*1.8+uTime*2.4)*cos(p.z*1.6-uTime*1.8)*0.035;
            p.y += w; vW = w;
            vec4 wp = modelMatrix * vec4(p,1.0); vWPos = wp.xyz;
            vNorm = normalize(vec3(-cos(p.x*1.8+uTime*2.4)*0.06, 1.0, sin(p.z*1.6-uTime*1.8)*0.05));
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uSunDir, uDeep, uShallow; varying vec3 vWPos, vNorm; varying float vW;
          void main(){
            vec3 V = normalize(cameraPosition - vWPos);
            vec3 N = normalize(vNorm);
            vec3 L = normalize(uSunDir);
            float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);
            vec3 col = mix(uDeep, uShallow, clamp(0.5 + vW*8.0, 0.0, 1.0));
            col = mix(col, vec3(0.65, 0.88, 1.0), fr * 0.5);
            float spec = pow(max(dot(N, normalize(L + V)), 0.0), 90.0);
            col += vec3(1.0, 0.96, 0.85) * spec * 1.4;
            gl_FragColor = vec4(col, 0.86);
          }
        `,
      });

    const upWaterGeo = new THREE.PlaneGeometry(14, 9.5, 36, 36);
    upWaterGeo.rotateX(-Math.PI / 2);
    const upWater = new THREE.Mesh(upWaterGeo, makeWaterMat());
    upWater.position.set(0, 2.5, -6.3);
    scene.add(upWater);

    const downWaterGeo = new THREE.PlaneGeometry(14, 8.5, 36, 36);
    downWaterGeo.rotateX(-Math.PI / 2);
    const downWaterMat = makeWaterMat();
    const downWater = new THREE.Mesh(downWaterGeo, downWaterMat);
    downWater.position.set(0, 0.3, 6.2);
    scene.add(downWater);

    // Texture mềm cho bọt nước xả tràn 3D
    const spCanvas = document.createElement('canvas');
    spCanvas.width = 64;
    spCanvas.height = 64;
    const spCtx = spCanvas.getContext('2d')!;
    const spGrad = spCtx.createRadialGradient(32, 32, 2, 32, 32, 31);
    spGrad.addColorStop(0, 'rgba(255,255,255,0.95)');
    spGrad.addColorStop(0.5, 'rgba(186,230,253,0.55)');
    spGrad.addColorStop(1, 'rgba(14,165,233,0)');
    spCtx.fillStyle = spGrad;
    spCtx.fillRect(0, 0, 64, 64);
    const sprayTex = new THREE.CanvasTexture(spCanvas);

    const SPRAY_N = 520;
    const sprayPos = new Float32Array(SPRAY_N * 3);
    const sprayLife = Array.from({ length: SPRAY_N }, () => Math.random());
    const sprayGeo = new THREE.BufferGeometry();
    sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
    const sprayMat = new THREE.PointsMaterial({
      map: sprayTex,
      color: 0xe0f7ff,
      size: 0.48,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    scene.add(new THREE.Points(sprayGeo, sprayMat));

    // Mưa giông 3D
    const RAIN_N = 600;
    const rainPos = new Float32Array(RAIN_N * 6);
    const rainData = Array.from({ length: RAIN_N }, () => ({
      x: (Math.random() - 0.5) * 20,
      y: Math.random() * 12,
      z: (Math.random() - 0.5) * 20,
      sp: 10 + Math.random() * 5,
    }));
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.LineBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0 });
    scene.add(new THREE.LineSegments(rainGeo, rainMat));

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
    let nextBolt = 2.0;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.getElapsedTime();
      const s = stateRef.current;

      waterUniforms.uTime.value = t;
      skyUniforms.uTime.value = t;

      const isStorm = s.stormOn || s.q >= 350;
      if (s.timeOfDay === 'DAY') {
        skyUniforms.uTop.value.setHex(isStorm ? 0x1e293b : 0x1e64b8);
        skyUniforms.uHoriz.value.setHex(isStorm ? 0x475569 : 0x88c5ee);
        sun.color.setHex(0xfff5de);
        sun.intensity = isStorm ? 1.2 : 2.25;
        (scene.fog as THREE.FogExp2).color.setHex(isStorm ? 0x334155 : 0x7db7de);
      } else if (s.timeOfDay === 'SUNSET') {
        skyUniforms.uTop.value.setHex(0x2a183b);
        skyUniforms.uHoriz.value.setHex(0xf97316);
        sun.color.setHex(0xff9e44);
        sun.intensity = 2.0;
        (scene.fog as THREE.FogExp2).color.setHex(0xb85e35);
      } else {
        skyUniforms.uTop.value.setHex(0x040814);
        skyUniforms.uHoriz.value.setHex(0x0f1f3d);
        sun.color.setHex(0x60a5fa);
        sun.intensity = 0.75;
        (scene.fog as THREE.FogExp2).color.setHex(0x081224);
      }

      if (isStorm) {
        rainMat.opacity = 0.45;
        const rAttr = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < RAIN_N; i++) {
          const rd = rainData[i];
          rd.y -= rd.sp * dt;
          if (rd.y < 0) rd.y = 12;
          rAttr.setXYZ(i * 2, rd.x, rd.y, rd.z);
          rAttr.setXYZ(i * 2 + 1, rd.x - 0.1, rd.y - 0.42, rd.z);
        }
        rAttr.needsUpdate = true;
        if (t > nextBolt) {
          lightning.intensity = 14;
          nextBolt = t + 2.2 + Math.random() * 4;
        }
      } else {
        rainMat.opacity = 0;
      }
      lightning.intensity *= 0.85;

      const zNorm = Math.max(0, Math.min(1, (s.z - 205.4) / (219.8 - 205.4)));
      const qNorm = Math.min(1, s.q / 1628);
      upWater.position.y = 1.1 + zNorm * 2.15;
      downWater.position.y = 0.18 + qNorm * 0.85;

      if (s.q >= 600) {
        downWaterMat.uniforms.uDeep.value.setHex(0x7c4a1e);
        downWaterMat.uniforms.uShallow.value.setHex(0xd97706);
      } else if (s.q >= 100) {
        downWaterMat.uniforms.uDeep.value.setHex(0x0e5a6f);
        downWaterMat.uniforms.uShallow.value.setHex(0xca8a04);
      } else {
        downWaterMat.uniforms.uDeep.value.setHex(0x064e6e);
        downWaterMat.uniforms.uShallow.value.setHex(0x18a2c8);
      }

      const openCount = s.q >= 600 ? 3 : s.q >= 350 ? 2 : s.q >= 20 ? 1 : 0;
      gates.forEach((g, idx) => {
        const targetY = idx < openCount ? 3.15 : 2.15;
        g.position.y += (targetY - g.position.y) * 0.12;
      });

      if (s.q >= 600) {
        beaconMat.color.setHex(0xef4444);
        beaconMat.emissive.setHex(0xef4444);
        beaconMat.emissiveIntensity = 2.0 + Math.sin(t * 10) * 1.5;
      } else if (s.q >= 100) {
        beaconMat.color.setHex(0xf59e0b);
        beaconMat.emissive.setHex(0xf59e0b);
        beaconMat.emissiveIntensity = 2.0;
      } else {
        beaconMat.color.setHex(0x22c55e);
        beaconMat.emissive.setHex(0x22c55e);
        beaconMat.emissiveIntensity = 1.6;
      }

      const sAttr = sprayGeo.attributes.position as THREE.BufferAttribute;
      if (openCount > 0 && s.q > 0) {
        sprayMat.opacity = Math.min(0.95, 0.4 + qNorm * 0.6);
        for (let i = 0; i < SPRAY_N; i++) {
          const gIdx = i % 3;
          if (gIdx >= openCount) {
            sAttr.setXYZ(i, 0, -50, 0);
            continue;
          }
          sprayLife[i] += dt * (1.1 + qNorm * 2.4);
          if (sprayLife[i] >= 1) sprayLife[i] = 0;
          const p = sprayLife[i];
          const px = gateXs[gIdx] + Math.sin(i * 1.9) * (0.35 + p * 0.55);
          const py = 2.05 - p * p * 1.9 + Math.sin(p * 14 + i) * 0.08;
          const pz = 0.75 + p * (2.6 + qNorm * 2.5);
          sAttr.setXYZ(i, px, Math.max(downWater.position.y + 0.05, py), pz);
        }
      } else {
        sprayMat.opacity = 0;
      }
      sAttr.needsUpdate = true;

      // Mây trôi & Vòng bọt nước tại chân dốc tràn
      damClouds.forEach((c) => {
        c.mesh.position.x = ((c.baseX + t * c.sp + 12) % 24) - 12;
      });
      foamRings.forEach((fr, idx) => {
        const active = idx < openCount && s.q > 0;
        fr.visible = active;
        if (active) {
          const ph = ((t * 1.4 + idx * 0.3) % 1);
          fr.position.y = downWater.position.y + 0.04;
          fr.scale.setScalar(0.6 + ph * (1.2 + qNorm * 1.4));
        }
      });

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
      upWaterGeo.dispose();
      downWaterGeo.dispose();
      sprayGeo.dispose();
      rainGeo.dispose();
      sprayTex.dispose();
      bumpTex.dispose();
      skyGeo.dispose();
      renderer.dispose();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const openGates =
    iotData.hoThuong.discharge >= 600 ? 3 : iotData.hoThuong.discharge >= 350 ? 2 : iotData.hoThuong.discharge >= 20 ? 1 : 0;

  return (
    <div className="fixed inset-0 z-[2000] bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-5xl bg-slate-900 border border-cyan-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-gradient-to-r from-[#06152c] via-[#0A4393] to-[#082f49] border-b border-cyan-400/30 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/25 border border-cyan-300/50 flex items-center justify-center">
              <Droplets className="w-5 h-5 text-cyan-300" />
            </div>
            <div>
              <h2 className="font-bold text-sm sm:text-base flex items-center gap-2">
                MÔ HÌNH 3D ĐẬP THỦY LỢI &amp; XẢ LŨ HỒ EA SÚP THƯỢNG
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-400/20 text-cyan-200 border border-cyan-300/40 inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> GLSL Water + HDR Bloom
                </span>
              </h2>
              <p className="text-[11px] text-blue-100">
                Đập chính 3 cửa van cung • Nước GLSL phản chiếu • Bọt nước mịn xả tràn • Mực nước {iotData.hoThuong.elevation.toFixed(2)}m
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="flex bg-slate-900/70 rounded-lg p-0.5 border border-white/15">
              {(['DAY', 'SUNSET', 'NIGHT'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setTimeOfDay(m)}
                  className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                    timeOfDay === m ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-200'
                  }`}
                >
                  {m === 'DAY' ? <Sun className="w-3 h-3" /> : m === 'SUNSET' ? <Sunset className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
                </button>
              ))}
            </div>
            <button
              onClick={() => setStormOn((v) => !v)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                stormOn ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-200'
              }`}
            >
              <CloudRain className="w-3.5 h-3.5" /> Mưa bão
            </button>
            <button
              onClick={handleSnap}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-800 text-cyan-300 flex items-center gap-1 cursor-pointer"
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
              { id: 'OVERVIEW', label: 'Toàn cảnh Đập' },
              { id: 'GATES', label: '3 Cửa tràn' },
              { id: 'RESERVOIR', label: 'Hồ Thượng lưu' },
            ].map((v) => (
              <button
                key={v.id}
                onClick={() => flyTo(v.id as 'OVERVIEW' | 'GATES' | 'RESERVOIR')}
                className="px-2.5 py-1 rounded-lg bg-slate-900/85 hover:bg-cyan-500 hover:text-slate-950 text-slate-200 border border-cyan-500/35 text-[11px] font-semibold cursor-pointer transition"
              >
                {v.label}
              </button>
            ))}
          </div>
          <div className="absolute top-3 left-3 bg-slate-900/85 border border-cyan-500/40 rounded-xl px-3 py-2 text-[11px] text-slate-200 space-y-1">
            <div className="font-bold text-cyan-300">TRẠNG THÁI ĐẬP HỒ THƯỢNG</div>
            <div>Cao trình (Z): <strong className="text-white">{iotData.hoThuong.elevation.toFixed(2)} m</strong></div>
            <div>Lưu lượng xả (Q): <strong className="text-amber-300">{iotData.hoThuong.discharge} m³/s ({openGates}/3 cửa)</strong></div>
            <div>Dung tích (W): <strong className="text-cyan-200">{iotData.hoThuong.capacity} / 146.9 triệu m³</strong></div>
          </div>
        </div>

        <div className="px-4 py-3 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-[220px]">
            <Waves className="w-4 h-4 text-cyan-400 shrink-0" />
            <input
              type="range"
              min={205.4}
              max={219.8}
              step={0.01}
              value={iotData.hoThuong.elevation}
              onChange={(e) => updateHoThuongElevation(parseFloat(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
            <span className="text-xs font-bold text-cyan-300 w-16 text-right">{iotData.hoThuong.elevation.toFixed(2)}m</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { z: 216.3, label: '216.30m (An toàn)' },
              { z: 217.54, label: '217.54m (BĐ I)' },
              { z: 217.85, label: '217.85m (BĐ III)' },
              { z: 218.62, label: '218.62m (P=1%)' },
            ].map((m) => (
              <button
                key={m.z}
                onClick={() => updateHoThuongElevation(m.z)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  Math.abs(iotData.hoThuong.elevation - m.z) < 0.03 ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
            <button
              onClick={() => applyMikeFloodScenario('KB2_1')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                scenarioId === 'KB2_1' ? 'bg-red-600 text-white' : 'bg-red-950/70 text-red-300 border border-red-500/40'
              }`}
            >
              <Flame className="w-3.5 h-3.5" /> KB2.1 Vỡ đập
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
