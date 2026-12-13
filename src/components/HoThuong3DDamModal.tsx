'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { X, Waves, Flame, Sun, Sunset, Moon, CloudRain, Sparkles, Droplets } from 'lucide-react';
import { useTelemetryStore } from '@/services/telemetryStore';

interface HoThuong3DDamModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HoThuong3DDamModal: React.FC<HoThuong3DDamModalProps> = ({ isOpen, onClose }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const { iotData, scenarioId, updateHoThuongElevation, applyMikeFloodScenario } =
    useTelemetryStore();

  const [timeOfDay, setTimeOfDay] = useState<'DAY' | 'SUNSET' | 'NIGHT'>('DAY');
  const [stormOn, setStormOn] = useState<boolean>(false);

  const stateRef = useRef({
    z: iotData.hoThuong.elevation,
    q: iotData.hoThuong.discharge,
    w: iotData.hoThuong.capacity,
    timeOfDay,
    stormOn,
  });
  stateRef.current = {
    z: iotData.hoThuong.elevation,
    q: iotData.hoThuong.discharge,
    w: iotData.hoThuong.capacity,
    timeOfDay,
    stormOn,
  };

  useEffect(() => {
    if (!isOpen) return;
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1a2e);
    scene.fog = new THREE.FogExp2(0x1b3654, 0.018);

    const w = container.clientWidth || 960;
    const h = container.clientHeight || 520;
    const camera = new THREE.PerspectiveCamera(44, w / h, 0.2, 140);
    camera.position.set(10.5, 7.2, 11.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const composer = new EffectComposer(renderer);
    composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.35, 0.5, 0.85);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.4, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.minDistance = 6;
    controls.maxDistance = 28;

    const hemi = new THREE.HemisphereLight(0xbbe2ff, 0x1e293b, 0.85);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff5de, 2.2);
    sun.position.set(14, 18, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    scene.add(sun);

    const lightning = new THREE.PointLight(0xdbeafe, 0, 45);
    lightning.position.set(0, 12, 4);
    scene.add(lightning);

    // Thung lũng đá hai bên đập chính
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7, metalness: 0.12 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8, metalness: 0.2 });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x3f4a3c, roughness: 0.92 });

    // Hai vách núi ôm lấy thân đập
    const leftBank = new THREE.Mesh(new THREE.ConeGeometry(6.5, 6.2, 7), rockMat);
    leftBank.position.set(-7.5, 1.8, -0.5);
    leftBank.scale.set(1.1, 1, 1.8);
    leftBank.receiveShadow = true;
    scene.add(leftBank);

    const rightBank = new THREE.Mesh(new THREE.ConeGeometry(6.5, 6.4, 7), rockMat);
    rightBank.position.set(7.5, 1.9, -0.5);
    rightBank.scale.set(1.1, 1, 1.8);
    rightBank.receiveShadow = true;
    scene.add(rightBank);

    // Đế bê tông & Bể tiêu năng hạ lưu
    const baseFloor = new THREE.Mesh(new THREE.BoxGeometry(22, 0.6, 22), darkMat);
    baseFloor.position.y = -0.3;
    baseFloor.receiveShadow = true;
    scene.add(baseFloor);

    // Thân Đập Chính Hồ Ea Súp Thượng
    const damWall = new THREE.Mesh(new THREE.BoxGeometry(10.6, 3.6, 2.2), concreteMat);
    damWall.position.set(0, 1.6, -0.5);
    damWall.castShadow = true;
    damWall.receiveShadow = true;
    scene.add(damWall);

    // Dốc tràn & Bể tiêu năng
    const chute = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.35, 3.2), concreteMat);
    chute.position.set(0, 1.1, 1.4);
    chute.rotation.x = 0.45;
    chute.receiveShadow = true;
    scene.add(chute);

    // Cầu giao thông trên đỉnh đập + lan can + đèn đường
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.25, 2.6), darkMat);
    bridgeDeck.position.set(0, 3.5, -0.5);
    bridgeDeck.castShadow = true;
    scene.add(bridgeDeck);

    // 4 Trụ pin & 3 Cửa van cung nâng hạ động
    const gates: THREE.Mesh[] = [];
    const gateXs = [-1.85, 0, 1.85];
    [-2.78, -0.92, 0.92, 2.78].forEach((px) => {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.4, 2.9), concreteMat);
      pier.position.set(px, 2.1, -0.3);
      pier.castShadow = true;
      scene.add(pier);
    });

    const gateMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.6 });
    gateXs.forEach((gx) => {
      const gate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.5, 0.28), gateMat);
      gate.position.set(gx, 2.2, 0.68);
      gate.castShadow = true;
      scene.add(gate);
      gates.push(gate);
    });

    // Tháp điều khiển & Radar Siêu Âm 2.4G trên đỉnh đập
    const tower = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.6, 1.1), concreteMat);
    tower.position.set(-4.1, 4.3, -0.5);
    tower.castShadow = true;
    scene.add(tower);

    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 2.2,
    });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 16), beaconMat);
    beacon.position.set(-4.1, 5.3, -0.5);
    scene.add(beacon);

    // Mặt nước Thượng lưu (phía sau đập z < -1.6)
    const upWaterGeo = new THREE.PlaneGeometry(14, 9.5, 32, 32);
    upWaterGeo.rotateX(-Math.PI / 2);
    const upWaterMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.25,
      roughness: 0.12,
      metalness: 0.3,
      transparent: true,
      opacity: 0.88,
    });
    const upWater = new THREE.Mesh(upWaterGeo, upWaterMat);
    upWater.position.set(0, 2.5, -6.3);
    scene.add(upWater);

    // Mặt nước Hạ lưu bể tiêu năng (z > 2.2)
    const downWaterGeo = new THREE.PlaneGeometry(14, 8.5, 32, 32);
    downWaterGeo.rotateX(-Math.PI / 2);
    const downWaterMat = upWaterMat.clone();
    const downWater = new THREE.Mesh(downWaterGeo, downWaterMat);
    downWater.position.set(0, 0.3, 6.2);
    scene.add(downWater);

    // 500 hạt bọt nước xả tràn 3D
    const SPRAY_N = 500;
    const sprayPos = new Float32Array(SPRAY_N * 3);
    const sprayLife = new Float32Array(SPRAY_N);
    for (let i = 0; i < SPRAY_N; i++) sprayLife[i] = Math.random();
    const sprayGeo = new THREE.BufferGeometry();
    sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
    const sprayMat = new THREE.PointsMaterial({
      color: 0xe0f7ff,
      size: 0.22,
      transparent: true,
      opacity: 0.85,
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

      // Ánh sáng Ngày / Hoàng hôn / Đêm
      if (s.timeOfDay === 'DAY') {
        scene.background = new THREE.Color(s.stormOn ? 0x1e293b : 0x0f2744);
        sun.color.setHex(0xfff5de);
        sun.intensity = s.stormOn ? 1.2 : 2.2;
      } else if (s.timeOfDay === 'SUNSET') {
        scene.background = new THREE.Color(0x2a1829);
        sun.color.setHex(0xff9e44);
        sun.intensity = 2.0;
      } else {
        scene.background = new THREE.Color(0x040814);
        sun.color.setHex(0x60a5fa);
        sun.intensity = 0.75;
      }

      const isStorm = s.stormOn || s.q >= 350;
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

      // Mực nước thượng lưu & hạ lưu
      const zNorm = Math.max(0, Math.min(1, (s.z - 205.4) / (219.8 - 205.4)));
      const qNorm = Math.min(1, s.q / 1628);
      upWater.position.y = 1.1 + zNorm * 2.15 + Math.sin(t * 2.2) * 0.025;
      downWater.position.y = 0.18 + qNorm * 0.85 + Math.sin(t * 3.1) * 0.03;

      downWaterMat.color.setHex(s.q >= 600 ? 0xb45309 : s.q >= 100 ? 0x0e7490 : 0x0284c7);

      // Mở 0/1/2/3 cửa van
      const openCount = s.q >= 600 ? 3 : s.q >= 350 ? 2 : s.q >= 20 ? 1 : 0;
      gates.forEach((g, idx) => {
        const targetY = idx < openCount ? 3.15 : 2.15;
        g.position.y += (targetY - g.position.y) * 0.12;
      });

      // Đèn báo đập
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

      // Hạt xả tràn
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
                  <Sparkles className="w-3 h-3" /> 3D Game Dam
                </span>
              </h2>
              <p className="text-[11px] text-blue-100">
                Đập chính 3 cửa van cung • Dốc tràn &amp; bể tiêu năng • Hạt xả lũ 3D • Mực nước thực tế {iotData.hoThuong.elevation.toFixed(2)}m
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
            <button onClick={onClose} className="p-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="relative flex-1 min-h-[380px] sm:min-h-[470px] bg-slate-950">
          <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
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

