'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { X, ShieldCheck, AlertTriangle, Sparkles, Droplets, Camera } from 'lucide-react';
import { useTelemetryStore } from '@/services/telemetryStore';

interface HoHa3DWaterModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HoHa3DWaterModal: React.FC<HoHa3DWaterModalProps> = ({ isOpen, onClose }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const { iotData, setIotData } = useTelemetryStore();
  const [nightView, setNightView] = useState<boolean>(false);
  const flyRef = useRef<{ active: boolean; pos: THREE.Vector3; look: THREE.Vector3 }>({
    active: false,
    pos: new THREE.Vector3(9.2, 7.2, 10.6),
    look: new THREE.Vector3(0, 0.8, 0),
  });

  const flyTo = (mode: 'ALL' | 'TOWER' | 'PLANT') => {
    if (mode === 'ALL') {
      flyRef.current = { active: true, pos: new THREE.Vector3(9.2, 7.2, 10.6), look: new THREE.Vector3(0, 0.8, 0) };
    } else if (mode === 'TOWER') {
      flyRef.current = { active: true, pos: new THREE.Vector3(3.8, 3.6, 4.4), look: new THREE.Vector3(0, 1.3, 0) };
    } else {
      flyRef.current = { active: true, pos: new THREE.Vector3(4.5, 4.0, -2.5), look: new THREE.Vector3(0, 0.9, -7.0) };
    }
  };

  const handleSnap = () => {
    if (!rendererRef.current) return;
    const a = document.createElement('a');
    a.href = rendererRef.current.domElement.toDataURL('image/png');
    a.download = `ho-ha-3d-${Date.now()}.png`;
    a.click();
  };

  const stateRef = useRef({
    illegalCages: iotData.hoHa.illegalCages,
    turbidity: iotData.hoHa.turbidity,
    z: iotData.hoHa.elevation,
    nightView,
  });
  stateRef.current = {
    illegalCages: iotData.hoHa.illegalCages,
    turbidity: iotData.hoHa.turbidity,
    z: iotData.hoHa.elevation,
    nightView,
  };

  useEffect(() => {
    if (!isOpen) return;
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x16395c, 0.015);

    const w = container.clientWidth || 960;
    const h = container.clientHeight || 520;
    const camera = new THREE.PerspectiveCamera(44, w / h, 0.2, 150);
    camera.position.set(9.2, 7.2, 10.6);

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
    controls.target.set(0, 0.8, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.addEventListener('start', () => {
      flyRef.current.active = false;
    });

    // Sky Dome Shader
    const skyUniforms = {
      uTop: { value: new THREE.Color(0x1e64b8) },
      uHoriz: { value: new THREE.Color(0x88c5ee) },
    };
    const skyGeo = new THREE.SphereGeometry(80, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `varying vec3 vPos; void main(){ vPos=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uTop, uHoriz; varying vec3 vPos;
        void main(){
          float h = clamp(normalize(vPos).y * 1.2, 0.0, 1.0);
          gl_FragColor = vec4(mix(uHoriz, uTop, pow(h, 0.65)), 1.0);
        }
      `,
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    const hemi = new THREE.HemisphereLight(0xbbe2ff, 0x1e293b, 0.9);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff5de, 2.25);
    sun.position.set(10, 15, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -13;
    sun.shadow.camera.right = 13;
    sun.shadow.camera.top = 13;
    sun.shadow.camera.bottom = -13;
    sun.shadow.bias = -0.0003;
    scene.add(sun);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.6);
    rim.position.set(-10, 7, -9);
    scene.add(rim);

    // Lòng hồ & bờ cỏ + 36 cây ven hồ
    const bankGeo = new THREE.RingGeometry(5.8, 13.0, 48);
    bankGeo.rotateX(-Math.PI / 2);
    const bank = new THREE.Mesh(
      bankGeo,
      new THREE.MeshStandardMaterial({ color: 0x1f5c35, roughness: 0.88 })
    );
    bank.position.y = 0.22;
    bank.receiveShadow = true;
    scene.add(bank);

    const treeCrownMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3321, roughness: 0.9 });
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      if (Math.abs(a + Math.PI / 2) < 0.35) continue; // Chừa lối cho trạm bơm
      const rad = 7.0 + (i % 3) * 1.1;
      const tx = Math.cos(a) * rad;
      const tz = Math.sin(a) * rad;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.4, 6), trunkMat);
      trunk.position.set(tx, 0.42, tz);
      scene.add(trunk);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.78, 7), treeCrownMat);
      crown.position.set(tx, 0.9, tz);
      crown.castShadow = true;
      scene.add(crown);
    }

    // Mặt nước GLSL Shader trong xanh của Hồ Ea Súp Hạ
    const waterUniforms = {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(0x0369a1) },
      uShallow: { value: new THREE.Color(0x22d3ee) },
    };
    const lakeGeo = new THREE.CircleGeometry(6.2, 64);
    lakeGeo.rotateX(-Math.PI / 2);
    const lakeMat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: waterUniforms,
      vertexShader: `
        uniform float uTime; varying vec3 vWPos; varying vec3 vNorm; varying float vW;
        void main(){
          vec3 p = position;
          float w = sin(p.x*2.2+uTime*2.1)*cos(p.z*2.0-uTime*1.7)*0.025;
          p.y += w; vW = w;
          vec4 wp = modelMatrix * vec4(p,1.0); vWPos = wp.xyz;
          vNorm = normalize(vec3(-cos(p.x*2.2+uTime*2.1)*0.05, 1.0, sin(p.z*2.0-uTime*1.7)*0.04));
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uDeep, uShallow; varying vec3 vWPos, vNorm; varying float vW;
        void main(){
          vec3 V = normalize(cameraPosition - vWPos);
          vec3 N = normalize(vNorm);
          vec3 L = normalize(vec3(0.55, 0.75, 0.45));
          float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);
          vec3 col = mix(uDeep, uShallow, clamp(0.52 + vW*10.0, 0.0, 1.0));
          col = mix(col, vec3(0.7, 0.92, 1.0), fr * 0.5);
          float spec = pow(max(dot(N, normalize(L + V)), 0.0), 96.0);
          col += vec3(1.0, 0.97, 0.88) * spec * 1.35;
          gl_FragColor = vec4(col, 0.87);
        }
      `,
    });
    const lake = new THREE.Mesh(lakeGeo, lakeMat);
    lake.position.y = 0.16;
    scene.add(lake);

    // Tháp thu nước sinh hoạt + Cầu dẫn
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.85, 2.3, 18),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 })
    );
    tower.position.set(0, 1.05, 0);
    tower.castShadow = true;
    scene.add(tower);

    const towerRoof = new THREE.Mesh(
      new THREE.ConeGeometry(0.88, 0.65, 18),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 })
    );
    towerRoof.position.set(0, 2.45, 0);
    scene.add(towerRoof);

    const towerBeacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 2.3 })
    );
    towerBeacon.position.set(0, 2.9, 0);
    scene.add(towerBeacon);

    const walkway = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.12, 6.5),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7 })
    );
    walkway.position.set(0, 1.15, -3.2);
    walkway.castShadow = true;
    scene.add(walkway);

    // Trạm xử lý nước sạch & 2 bể lắng tròn trên bờ Bắc
    const pumpHouse = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 1.25, 1.6),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 })
    );
    pumpHouse.position.set(0, 0.82, -7.0);
    pumpHouse.castShadow = true;
    scene.add(pumpHouse);

    const windowStrip = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.32, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xfbbf24, emissiveIntensity: 1.4 })
    );
    windowStrip.position.set(0, 0.95, -6.18);
    scene.add(windowStrip);

    // Tấm pin năng lượng mặt trời trên mái Trạm xử lý nước
    const solarMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a8a,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.2,
      metalness: 0.8,
      roughness: 0.2,
    });
    const solarPanel = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, 1.1), solarMat);
    solarPanel.position.set(0, 1.52, -7.0);
    solarPanel.rotation.x = 0.2;
    scene.add(solarPanel);

    // Vòng sóng nước lan tỏa quanh Tháp thu nước
    const rippleMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const rippleRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.08, 36), rippleMat);
    rippleRing.rotation.x = -Math.PI / 2;
    rippleRing.position.set(0, 0.2, 0);
    scene.add(rippleRing);

    [-2.2, 2.2].forEach((tx) => {
      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 0.85, 0.75, 24),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5 })
      );
      tank.position.set(tx, 0.55, -7.0);
      tank.castShadow = true;
      scene.add(tank);
      const tankWater = new THREE.Mesh(
        new THREE.CircleGeometry(0.75, 24),
        new THREE.MeshStandardMaterial({ color: 0x22d3ee, roughness: 0.15 })
      );
      tankWater.rotation.x = -Math.PI / 2;
      tankWater.position.set(tx, 0.94, -7.0);
      scene.add(tankWater);
    });

    // Hàng phao vàng bảo vệ vùng cấm lồng bè
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const buoy = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 1.0 })
      );
      buoy.position.set(Math.cos(a) * 3.4, 0.22, Math.sin(a) * 3.4);
      scene.add(buoy);
    }

    // Tàu tuần tra bảo vệ nguồn nước 3D + Vệt sóng rẽ nước
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.22, 1.1),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
    );
    hull.castShadow = true;
    boat.add(hull);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.26, 0.44),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9 })
    );
    cabin.position.y = 0.2;
    boat.add(cabin);
    const searchlight = new THREE.Mesh(
      new THREE.ConeGeometry(0.58, 1.9, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
    );
    searchlight.rotation.x = Math.PI / 2;
    searchlight.position.set(0, 0.2, 1.4);
    boat.add(searchlight);
    const wake = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 1.5, 4),
      new THREE.MeshBasicMaterial({ color: 0xe0f7ff, transparent: true, opacity: 0.45 })
    );
    wake.rotation.x = -Math.PI / 2;
    wake.scale.set(1, 1, 0.05);
    wake.position.set(0, -0.02, -1.2);
    boat.add(wake);
    scene.add(boat);

    // Lồng bè vi phạm 3D
    const cageGroup = new THREE.Group();
    const cageBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 2.5,
    });
    [
      [2.2, 1.6],
      [-2.1, 2.3],
    ].forEach(([cx, cz]) => {
      const raft = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.14, 0.92),
        new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.7 })
      );
      raft.position.set(cx, 0.2, cz);
      cageGroup.add(raft);

      const alarm = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), cageBeaconMat);
      alarm.position.set(cx, 0.56, cz);
      cageGroup.add(alarm);
    });
    scene.add(cageGroup);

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
      const t = clock.getElapsedTime();
      const s = stateRef.current;

      waterUniforms.uTime.value = t;
      if (s.nightView) {
        skyUniforms.uTop.value.setHex(0x040814);
        skyUniforms.uHoriz.value.setHex(0x0f1f3d);
        (scene.fog as THREE.FogExp2).color.setHex(0x071226);
        sun.intensity = 0.65;
      } else {
        skyUniforms.uTop.value.setHex(0x1e64b8);
        skyUniforms.uHoriz.value.setHex(0x88c5ee);
        (scene.fog as THREE.FogExp2).color.setHex(0x74b2db);
        sun.intensity = 2.15;
      }

      waterUniforms.uDeep.value.setHex(s.illegalCages > 0 ? 0x0e5a6f : 0x0369a1);

      const bx = Math.cos(t * 0.45) * 4.4;
      const bz = Math.sin(t * 0.45) * 4.4;
      boat.position.set(bx, 0.22, bz);
      boat.rotation.y = -t * 0.45;

      cageGroup.visible = s.illegalCages > 0;
      cageBeaconMat.emissiveIntensity = 1.6 + Math.sin(t * 9) * 1.4;

      const rPhase = (t * 0.5) % 1;
      rippleRing.scale.setScalar(1.0 + rPhase * 1.8);
      rippleMat.opacity = (1 - rPhase) * 0.45;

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
      bankGeo.dispose();
      lakeGeo.dispose();
      skyGeo.dispose();
      renderer.dispose();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const hasViolation = iotData.hoHa.illegalCages > 0;

  return (
    <div className="fixed inset-0 z-[2000] bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-5xl bg-slate-900 border border-sky-400/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-gradient-to-r from-[#082f49] via-[#0369a1] to-[#0c4a6e] border-b border-sky-400/30 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-400/25 border border-sky-300/50 flex items-center justify-center">
              <Droplets className="w-5 h-5 text-sky-200" />
            </div>
            <div>
              <h2 className="font-bold text-sm sm:text-base flex items-center gap-2">
                MÔ HÌNH 3D HỒ EA SÚP HẠ &amp; BẢO VỆ NGUỒN NƯỚC SINH HOẠT
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-300/20 text-sky-100 border border-sky-200/40 inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> GLSL Water + HDR Bloom
                </span>
              </h2>
              <p className="text-[11px] text-sky-100">
                Nước GLSL phản chiếu • Tháp thu nước &amp; 2 bể lắng • Tàu tuần tra rẽ sóng • Cấm lồng bè
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setNightView((v) => !v)}
              className="px-2.5 py-1 rounded-lg bg-slate-900/70 text-xs font-semibold border border-white/20 cursor-pointer"
            >
              {nightView ? 'Chế độ Ngày' : 'Tuần tra Đêm'}
            </button>
            <button
              onClick={handleSnap}
              className="px-2.5 py-1 rounded-lg bg-slate-900/70 text-xs font-semibold text-cyan-300 border border-white/20 flex items-center gap-1 cursor-pointer"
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
              { id: 'ALL', label: 'Toàn cảnh Hồ Hạ' },
              { id: 'TOWER', label: 'Tháp thu nước' },
              { id: 'PLANT', label: 'Trạm xử lý nước' },
            ].map((v) => (
              <button
                key={v.id}
                onClick={() => flyTo(v.id as 'ALL' | 'TOWER' | 'PLANT')}
                className="px-2.5 py-1 rounded-lg bg-slate-900/85 hover:bg-sky-500 hover:text-slate-950 text-slate-200 border border-sky-400/35 text-[11px] font-semibold cursor-pointer transition"
              >
                {v.label}
              </button>
            ))}
          </div>
          <div className="absolute top-3 left-3 bg-slate-900/85 border border-sky-400/40 rounded-xl px-3 py-2 text-[11px] text-slate-200 space-y-1">
            <div className="font-bold text-sky-300">GIÁM SÁT NGUỒN NƯỚC HỒ HẠ</div>
            <div>Cao trình: <strong className="text-white">{iotData.hoHa.elevation.toFixed(2)} m</strong></div>
            <div>Độ đục: <strong className="text-cyan-300">{iotData.hoHa.turbidity} NTU</strong></div>
            <div>Lồng bè vi phạm: <strong className={hasViolation ? 'text-rose-400' : 'text-emerald-400'}>{iotData.hoHa.illegalCages} lồng bè</strong></div>
          </div>
        </div>

        <div className="px-4 py-3 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-300 flex items-center gap-2">
            {hasViolation ? (
              <span className="text-rose-400 font-bold flex items-center gap-1">
                <AlertTriangle className="w-4 h-4" /> PHÁT HIỆN LỒNG BÈ XÂM PHẠM VÙNG CẤM HỒ HẠ!
              </span>
            ) : (
              <span className="text-emerald-400 font-bold flex items-center gap-1">
                <ShieldCheck className="w-4 h-4" /> Nguồn nước thô sinh hoạt an toàn tuyệt đối (0 lồng bè).
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() =>
                setIotData(
                  { ...iotData, hoHa: { ...iotData.hoHa, illegalCages: 0, status: 'An toàn' } },
                  { broadcast: true }
                )
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                !hasViolation ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-200'
              }`}
            >
              An toàn (0 lồng bè)
            </button>
            <button
              onClick={() =>
                setIotData(
                  { ...iotData, hoHa: { ...iotData.hoHa, illegalCages: 2, status: 'Vi phạm nghiêm trọng' } },
                  { broadcast: true }
                )
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                hasViolation ? 'bg-rose-600 text-white' : 'bg-rose-950/70 text-rose-300 border border-rose-500/40'
              }`}
            >
              Mô phỏng vi phạm (2 lồng bè)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
