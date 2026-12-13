'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { X, Flame, Trees, Sparkles, Sun, Moon } from 'lucide-react';
import { useTelemetryStore } from '@/services/telemetryStore';

interface LamNghiep3DFireModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LamNghiep3DFireModal: React.FC<LamNghiep3DFireModalProps> = ({ isOpen, onClose }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const { iotData, setIotData } = useTelemetryStore();
  const [nightMode, setNightMode] = useState<boolean>(false);

  const stateRef = useRef({
    temp: iotData.tk293.temperature,
    smoke: iotData.tk293.smokeCo,
    wind: iotData.tk293.windSpeed,
    nightMode,
  });
  stateRef.current = {
    temp: iotData.tk293.temperature,
    smoke: iotData.tk293.smokeCo,
    wind: iotData.tk293.windSpeed,
    nightMode,
  };

  useEffect(() => {
    if (!isOpen) return;
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c1c16);
    scene.fog = new THREE.FogExp2(0x0c1c16, 0.022);

    const w = container.clientWidth || 960;
    const h = container.clientHeight || 520;
    const camera = new THREE.PerspectiveCamera(44, w / h, 0.2, 130);
    camera.position.set(10.2, 7.6, 11.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.42, 0.55, 0.84);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.2, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.47;

    const hemi = new THREE.HemisphereLight(0xbbe2ff, 0x1a2e1a, 0.85);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.0);
    sun.position.set(12, 16, 8);
    sun.castShadow = true;
    scene.add(sun);

    const firePointLight = new THREE.PointLight(0xff5500, 0, 14);
    firePointLight.position.set(1.5, 2.2, 1.0);
    scene.add(firePointLight);

    // Địa hình đồi rừng khộp TK-293 + Đường băng cản lửa
    const seg = 90;
    const terrainGeo = new THREE.PlaneGeometry(18, 16, seg, seg);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const tmpC = new THREE.Color();

    const getH = (x: number, z: number) => {
      let y = 0.35 + Math.exp(-(x * x + z * z) * 0.045) * 2.2;
      y += Math.sin(x * 0.65) * 0.35 + Math.cos(z * 0.55) * 0.3;
      return y;
    };

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const vy = getH(vx, vz);
      pos.setY(i, vy);

      // Đường băng cản lửa chạy chéo qua trảng
      const onFirebreak = Math.abs(vx + vz * 0.65 - 0.5) < 0.55;
      if (onFirebreak) {
        tmpC.setRGB(0.45, 0.31, 0.21); // Đất đỏ bazan
      } else {
        tmpC.setRGB(0.12, 0.34 + vy * 0.05, 0.16);
      }
      colors[i * 3] = tmpC.r;
      colors[i * 3 + 1] = tmpC.g;
      colors[i * 3 + 2] = tmpC.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();
    const terrain = new THREE.Mesh(
      terrainGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })
    );
    terrain.receiveShadow = true;
    scene.add(terrain);

    // 320 cây rừng khộp 3D đung đưa theo gió
    const TREE_N = 320;
    const trunkGeo = new THREE.CylinderGeometry(0.04, 0.06, 0.4, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3321, roughness: 0.9 });
    const crownGeo = new THREE.ConeGeometry(0.28, 0.72, 7);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.8 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, TREE_N);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, TREE_N);
    trunks.castShadow = true;
    crowns.castShadow = true;

    const dummy = new THREE.Object3D();
    const treeData: { x: number; y: number; z: number; sc: number; ph: number }[] = [];
    let count = 0;
    let seed = 293;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    while (count < TREE_N) {
      const tx = (rand() - 0.5) * 16;
      const tz = (rand() - 0.5) * 14;
      const onFirebreak = Math.abs(tx + tz * 0.65 - 0.5) < 0.75;
      const nearHotspot = Math.hypot(tx - 1.5, tz - 1.0) < 1.1;
      if (!onFirebreak && !nearHotspot) {
        const ty = getH(tx, tz);
        const sc = 0.75 + rand() * 0.65;
        treeData.push({ x: tx, y: ty, z: tz, sc, ph: rand() * Math.PI * 2 });
        dummy.position.set(tx, ty + 0.18 * sc, tz);
        dummy.scale.setScalar(sc);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.updateMatrix();
        trunks.setMatrixAt(count, dummy.matrix);
        dummy.position.set(tx, ty + 0.56 * sc, tz);
        dummy.updateMatrix();
        crowns.setMatrixAt(count, dummy.matrix);
        count++;
      }
    }
    scene.add(trunks);
    scene.add(crowns);

    // Chòi canh lửa Kiểm lâm TK-293 trên đỉnh đồi
    const wtX = -2.2,
      wtZ = -1.8;
    const wtY = getH(wtX, wtZ);
    const watchtower = new THREE.Group();
    watchtower.position.set(wtX, wtY, wtZ);
    const wtLegs = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.35, 1.8, 4),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6 })
    );
    wtLegs.position.y = 0.9;
    watchtower.add(wtLegs);
    const wtCabin = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.45, 0.65),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
    );
    wtCabin.position.y = 1.95;
    watchtower.add(wtCabin);
    const wtBeaconMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 2.0,
    });
    const wtBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), wtBeaconMat);
    wtBeacon.position.y = 2.4;
    watchtower.add(wtBeacon);
    scene.add(watchtower);

    // Tia quét vệ tinh NASA FIRMS 375m chiếu xuống điểm nóng (1.5, 1.0)
    const hy = getH(1.5, 1.0);
    const satBeamMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const satBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 1.15, 9, 20, 1, true), satBeamMat);
    satBeam.position.set(1.5, hy + 4.5, 1.0);
    scene.add(satBeam);

    // Hạt lửa rực & khói bay lên tại điểm nóng
    const EMBER_N = 180;
    const emberPos = new Float32Array(EMBER_N * 3);
    const emberLife = new Float32Array(EMBER_N);
    for (let i = 0; i < EMBER_N; i++) emberLife[i] = Math.random();
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const emberMat = new THREE.PointsMaterial({
      color: 0xff6b1a,
      size: 0.28,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    scene.add(new THREE.Points(emberGeo, emberMat));

    const SMOKE_N = 140;
    const smokePos = new Float32Array(SMOKE_N * 3);
    const smokeLife = new Float32Array(SMOKE_N);
    for (let i = 0; i < SMOKE_N; i++) smokeLife[i] = Math.random();
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
    const smokeMat = new THREE.PointsMaterial({
      color: 0x94a3b8,
      size: 0.42,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    scene.add(new THREE.Points(smokeGeo, smokeMat));

    // Trực thăng / UAV tuần tra cháy rừng
    const heli = new THREE.Group();
    const heliBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.22, 0.85),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
    );
    heli.add(heliBody);
    const rotor = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.02, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0 })
    );
    rotor.position.y = 0.18;
    heli.add(rotor);
    scene.add(heli);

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

      scene.background = new THREE.Color(s.nightMode ? 0x050912 : 0x0c1c16);
      sun.intensity = s.nightMode ? 0.55 : 2.0;

      // Gió thổi tán cây
      const windAmp = 0.03 + s.wind * 0.015;
      for (let i = 0; i < treeData.length; i += 2) {
        const td = treeData[i];
        const sw = Math.sin(t * 2.2 + td.ph) * windAmp;
        dummy.position.set(td.x, td.y + 0.56 * td.sc, td.z);
        dummy.scale.setScalar(td.sc);
        dummy.rotation.set(sw, td.ph, sw * 0.6);
        dummy.updateMatrix();
        crowns.setMatrixAt(i, dummy.matrix);
      }
      crowns.instanceMatrix.needsUpdate = true;

      // Trạng thái cháy rừng
      const isFire = s.temp >= 45 || s.smoke >= 50;
      const isWarn = s.temp >= 36 || s.smoke >= 25;

      if (isFire) {
        firePointLight.intensity = 6.5 + Math.sin(t * 14) * 2.5;
        wtBeaconMat.color.setHex(0xef4444);
        wtBeaconMat.emissive.setHex(0xef4444);
        wtBeaconMat.emissiveIntensity = 2.2 + Math.sin(t * 10) * 1.6;
        satBeamMat.opacity = 0.24;
        emberMat.opacity = 0.92;
        smokeMat.opacity = 0.58;
      } else if (isWarn) {
        firePointLight.intensity = 2.5;
        wtBeaconMat.color.setHex(0xf59e0b);
        wtBeaconMat.emissive.setHex(0xf59e0b);
        wtBeaconMat.emissiveIntensity = 2.0;
        satBeamMat.opacity = 0.16;
        emberMat.opacity = 0.45;
        smokeMat.opacity = 0.35;
      } else {
        firePointLight.intensity = 0;
        wtBeaconMat.color.setHex(0x22c55e);
        wtBeaconMat.emissive.setHex(0x22c55e);
        wtBeaconMat.emissiveIntensity = 1.6;
        satBeamMat.opacity = 0.06;
        emberMat.opacity = 0;
        smokeMat.opacity = 0;
      }

      if (isWarn) {
        const eAttr = emberGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < EMBER_N; i++) {
          emberLife[i] += dt * (isFire ? 1.15 : 0.65);
          if (emberLife[i] >= 1) emberLife[i] = 0;
          const p = emberLife[i];
          eAttr.setXYZ(
            i,
            1.5 + Math.sin(i * 2.3 + t * 2) * (0.3 + p * 0.9),
            hy + p * (isFire ? 2.8 : 1.5),
            1.0 + Math.cos(i * 1.9 + t * 2) * (0.3 + p * 0.8)
          );
        }
        eAttr.needsUpdate = true;

        const smAttr = smokeGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < SMOKE_N; i++) {
          smokeLife[i] += dt * 0.45;
          if (smokeLife[i] >= 1) smokeLife[i] = 0;
          const p = smokeLife[i];
          smAttr.setXYZ(
            i,
            1.5 + p * s.wind * 0.35 + Math.sin(i + t) * 0.45,
            hy + 0.8 + p * 4.5,
            1.0 + Math.cos(i * 1.4 + t) * 0.45
          );
        }
        smAttr.needsUpdate = true;
      }

      // Trực thăng bay vòng quanh
      heli.position.set(Math.cos(t * 0.55) * 4.2, 4.6 + Math.sin(t * 1.5) * 0.2, Math.sin(t * 0.55) * 3.8);
      heli.rotation.y = -t * 0.55;
      rotor.rotation.y += 0.7;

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
      renderer.dispose();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const isRed = iotData.tk293.temperature >= 45 || iotData.tk293.smokeCo >= 50;

  return (
    <div className="fixed inset-0 z-[2000] bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-5xl bg-slate-900 border border-emerald-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-gradient-to-r from-[#052e16] via-[#15803D] to-[#064e3b] border-b border-emerald-400/30 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-400/25 border border-emerald-300/50 flex items-center justify-center">
              <Trees className="w-5 h-5 text-emerald-200" />
            </div>
            <div>
              <h2 className="font-bold text-sm sm:text-base flex items-center gap-2">
                MÔ HÌNH 3D RỪNG KHỘP &amp; CẢNH BÁO CHÁY RỪNG TK-293
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/40 inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> 3D Forest Fire
                </span>
              </h2>
              <p className="text-[11px] text-emerald-100">
                Đồi rừng khộp &amp; đường băng cản lửa • Chòi canh lửa Kiểm lâm • Trực thăng tuần tra • Tia NASA FIRMS 375m
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setNightMode((v) => !v)}
              className="px-2.5 py-1 rounded-lg bg-slate-900/70 text-xs font-semibold border border-white/20 flex items-center gap-1 cursor-pointer"
            >
              {nightMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {nightMode ? 'Ngày' : 'Đêm'}
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="relative flex-1 min-h-[380px] sm:min-h-[470px] bg-slate-950">
          <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
          <div className="absolute top-3 left-3 bg-slate-900/85 border border-emerald-400/40 rounded-xl px-3 py-2 text-[11px] text-slate-200 space-y-1">
            <div className="font-bold text-emerald-300">CẢM BIẾN LÂM NGHIỆP TK-293</div>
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
                  Math.abs(iotData.tk293.temperature - f.t) < 0.8 ? 'bg-orange-500 text-slate-950' : 'bg-slate-800 text-slate-200'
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

