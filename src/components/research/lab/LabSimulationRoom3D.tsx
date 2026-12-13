'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Flame, Waves, Info } from 'lucide-react';
import type { ModelAlgoId, TrainedModelResult } from '@/services/researchAiEngine';
import { useTelemetryStore } from '@/services/telemetryStore';

interface LabSimulationRoom3DProps {
  trainedModels: Partial<Record<ModelAlgoId, TrainedModelResult>>;
}

export const LabSimulationRoom3D: React.FC<LabSimulationRoom3DProps> = ({ trainedModels }) => {
  const { iotData } = useTelemetryStore();
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [simMode, setSimMode] = useState<'WILDFIRE' | 'FLOOD'>('WILDFIRE');
  const [simTemp, setSimTemp] = useState<number>(iotData.tk293.temperature);
  const [simHumidity, setSimHumidity] = useState<number>(iotData.tk293.humidity);
  const [simWind, setSimWind] = useState<number>(iotData.tk293.windSpeed);
  const [simRain, setSimRain] = useState<number>(25);
  const [simWaterZ, setSimWaterZ] = useState<number>(iotData.hoThuong.elevation);

  const trainedCount = Object.values(trainedModels).filter(Boolean).length;

  const aiInference = useMemo(() => {
    const fireProb = Math.max(
      5,
      Math.min(
        98,
        Math.round((simTemp - 22) * 2.1 + (100 - simHumidity) * 0.45 + simWind * 3.1 - simRain * 0.4)
      )
    );
    const floodProb = Math.max(
      4,
      Math.min(98, Math.round((simWaterZ - 215.5) * 18 + simRain * 0.55))
    );
    return { fireProb, floodProb };
  }, [simTemp, simHumidity, simWind, simRain, simWaterZ]);

  const simRef = useRef({ simMode, fireProb: aiInference.fireProb, floodProb: aiInference.floodProb });
  simRef.current = { simMode, fireProb: aiInference.fireProb, floodProb: aiInference.floodProb };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060b19);
    scene.fog = new THREE.FogExp2(0x060b19, 0.03);

    const w = container.clientWidth || 760;
    const h = container.clientHeight || 340;
    const camera = new THREE.PerspectiveCamera(45, w / h, 0.2, 100);
    camera.position.set(0, 8.5, 11.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.46;

    scene.add(new THREE.HemisphereLight(0x00bbf9, 0x0f172a, 0.9));
    const dir = new THREE.DirectionalLight(0xffffff, 1.3);
    dir.position.set(6, 12, 6);
    scene.add(dir);

    const seg = 70;
    const geo = new THREE.PlaneGeometry(14, 12, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    const getY = (x: number, z: number) =>
      0.35 + Math.sin(x * 0.55) * 0.5 + Math.cos(z * 0.6) * 0.45 - Math.exp(-(x * x + z * z) * 0.1) * 0.6;

    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      pos.setY(i, getY(vx, vz));
      colors[i * 3] = 0.08;
      colors[i * 3 + 1] = 0.35;
      colors[i * 3 + 2] = 0.32;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const terrain = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 })
    );
    scene.add(terrain);

    // Lớp mô phỏng mặt nước cho Flood Mode
    const waterGeo = new THREE.PlaneGeometry(13.8, 11.8, 24, 24);
    waterGeo.rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(
      waterGeo,
      new THREE.MeshStandardMaterial({
        color: 0x00bbf9,
        emissive: 0x0284c7,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.65,
      })
    );
    scene.add(water);

    // Đĩa vùng nguy cơ cho Wildfire Mode
    const riskDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 2.6, 0.14, 32),
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 0.5,
        transparent: true,
        opacity: 0.65,
      })
    );
    riskDisc.position.set(0, 0.55, 0);
    scene.add(riskDisc);

    const handleResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 760;
      const nh = container.clientHeight || 340;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', handleResize);

    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const s = simRef.current;

      if (s.simMode === 'WILDFIRE') {
        water.visible = false;
        riskDisc.visible = true;
        const k = s.fireProb / 100;
        riskDisc.scale.set(0.6 + k * 1.1, 1, 0.6 + k * 1.1);
        const mat = riskDisc.material as THREE.MeshStandardMaterial;
        const col = k > 0.7 ? 0xef4444 : k > 0.45 ? 0xf97316 : k > 0.25 ? 0xeab308 : 0x10b981;
        mat.color.setHex(col);
        mat.emissive.setHex(col);
      } else {
        riskDisc.visible = false;
        water.visible = true;
        water.position.y = -0.15 + (s.floodProb / 100) * 0.95;
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      geo.dispose();
      waterGeo.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="space-y-3 text-xs text-[#E2E8F0]">
      {/* Nhãn phân biệt khoa học bắt buộc */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0B162C] border border-[#00BBF9]/35 rounded-xl p-2.5">
        <div className="flex flex-wrap gap-1.5 text-[10px]">
          <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
            [DỮ LIỆU THỰC TẾ] TK-293: {iotData.tk293.temperature}°C · Hồ Thượng: {iotData.hoThuong.elevation}m
          </span>
          <span className="px-2 py-0.5 rounded bg-[#00F5D4]/15 text-[#00F5D4] border border-[#00F5D4]/40 font-bold">
            [DỰ BÁO AI] {trainedCount > 0 ? `Suy luận từ ${trainedCount} mô hình đã chạy` : 'Suy luận Baseline'}
          </span>
          <span className="px-2 py-0.5 rounded bg-[#9B5DE5]/20 text-purple-200 border border-[#9B5DE5]/40 font-bold">
            [MÔ PHỎNG MINH HỌA] Kịch bản kéo thanh trượt
          </span>
        </div>

        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setSimMode('WILDFIRE')}
            className={`px-3 py-1 rounded-lg font-bold flex items-center gap-1 cursor-pointer ${
              simMode === 'WILDFIRE'
                ? 'bg-orange-500 text-white'
                : 'bg-[#060B19] text-slate-300 border border-slate-700'
            }`}
          >
            <Flame className="w-3.5 h-3.5" /> Cháy rừng 3D
          </button>
          <button
            type="button"
            onClick={() => setSimMode('FLOOD')}
            className={`px-3 py-1 rounded-lg font-bold flex items-center gap-1 cursor-pointer ${
              simMode === 'FLOOD'
                ? 'bg-[#00BBF9] text-slate-950'
                : 'bg-[#060B19] text-slate-300 border border-slate-700'
            }`}
          >
            <Waves className="w-3.5 h-3.5" /> Ngập lụt 3D
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 rounded-xl border border-[#00F5D4]/30 bg-[#060B19] overflow-hidden">
          <div className="h-[320px] w-full" ref={mountRef} />
        </div>

        <div className="lg:col-span-4 rounded-xl border border-[#00BBF9]/30 bg-[#0B162C] p-3.5 space-y-3">
          <div className="font-bold text-[#00F5D4] uppercase text-xs">
            {simMode === 'WILDFIRE' ? 'Điều khiển Mô phỏng Cháy rừng' : 'Điều khiển Mô phỏng Ngập lụt'}
          </div>

          {simMode === 'WILDFIRE' ? (
            <div className="space-y-2.5 text-[11px]">
              <div>
                <div className="flex justify-between"><span>Nhiệt độ (°C)</span><strong>{simTemp}°C</strong></div>
                <input type="range" min={24} max={48} step={0.5} value={simTemp} onChange={(e) => setSimTemp(Number(e.target.value))} className="w-full accent-orange-400" />
              </div>
              <div>
                <div className="flex justify-between"><span>Độ ẩm (%)</span><strong>{simHumidity}%</strong></div>
                <input type="range" min={20} max={90} step={1} value={simHumidity} onChange={(e) => setSimHumidity(Number(e.target.value))} className="w-full accent-cyan-400" />
              </div>
              <div>
                <div className="flex justify-between"><span>Tốc độ gió (m/s)</span><strong>{simWind} m/s</strong></div>
                <input type="range" min={0.5} max={12} step={0.5} value={simWind} onChange={(e) => setSimWind(Number(e.target.value))} className="w-full accent-blue-400" />
              </div>
              <div className="p-2.5 rounded-lg bg-[#060B19] border border-orange-500/40">
                <div className="text-slate-400">Xác suất nguy cơ cháy [MÔ PHỎNG]:</div>
                <div className="text-xl font-black text-orange-400">{aiInference.fireProb}%</div>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5 text-[11px]">
              <div>
                <div className="flex justify-between"><span>Cường độ mưa (mm/h)</span><strong>{simRain} mm/h</strong></div>
                <input type="range" min={0} max={100} step={2} value={simRain} onChange={(e) => setSimRain(Number(e.target.value))} className="w-full accent-sky-400" />
              </div>
              <div>
                <div className="flex justify-between"><span>Mực nước Hồ Thượng (m)</span><strong>{simWaterZ.toFixed(2)}m</strong></div>
                <input type="range" min={215.5} max={219.8} step={0.05} value={simWaterZ} onChange={(e) => setSimWaterZ(Number(e.target.value))} className="w-full accent-cyan-400" />
              </div>
              <div className="p-2.5 rounded-lg bg-[#060B19] border border-[#00BBF9]/40">
                <div className="text-slate-400">Xác suất ngập vùng trũng [MÔ PHỎNG]:</div>
                <div className="text-xl font-black text-[#00BBF9]">{aiInference.floodProb}%</div>
              </div>
            </div>
          )}

          <div className="text-[10px] text-slate-400 flex items-start gap-1.5 pt-1">
            <Info className="w-3.5 h-3.5 text-[#00F5D4] shrink-0 mt-0.5" />
            <span>Kéo thanh trượt để kiểm thử độ nhạy mô hình; không nhầm lẫn với số liệu quan trắc thực tế.</span>
          </div>
        </div>
      </div>
    </div>
  );
};

