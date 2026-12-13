'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Droplets,
  CloudRain,
  Mountain,
  Waves,
  Satellite,
  Brain,
  Info,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import { useTelemetryStore } from '@/services/telemetryStore';

type FloodRiskClass = 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';

export const FloodAiModule: React.FC = () => {
  const { iotData, hydraulicModel, updateHoThuongElevation } = useTelemetryStore();
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [rainfallMmH, setRainfallMmH] = useState<number>(18);
  const [demMode, setDemMode] = useState<boolean>(false);
  const [showFlowLayer, setShowFlowLayer] = useState<boolean>(true);
  const [showFloodLayer, setShowFloodLayer] = useState<boolean>(true);
  const [showVillagesLayer, setShowVillagesLayer] = useState<boolean>(true);

  const [forecastHistory, setForecastHistory] = useState<
    { time: string; z: number; q: number; prob: number; risk: FloodRiskClass; verifiedNote: string }[]
  >([
    {
      time: '08:00',
      z: 216.3,
      q: 45,
      prob: 12,
      risk: 'LOW',
      verifiedNote: 'Khớp số liệu thực tế Hồ Thượng (An toàn)',
    },
    {
      time: 'KB4.1 (P=10%)',
      z: 217.95,
      q: 766,
      prob: 84,
      risk: 'HIGH',
      verifiedNote: 'Kiểm chứng MIKE FLOOD: Ngập 1,413.17 ha (419 hộ)',
    },
  ]);

  const floodPrediction = useMemo(() => {
    const z = iotData.hoThuong.elevation;
    const q = iotData.hoThuong.discharge;
    const rise = iotData.hoThuong.riseRate;
    const soilSat = Math.min(99, Math.round(58 + rainfallMmH * 0.45 + (q > 100 ? 15 : 0)));
    const sentinel1Pct = Number(Math.min(18.5, (hydraulicModel.totalFloodedAreaHa / 2550) * 18).toFixed(1));

    const raw =
      (q / 1100) * 58 +
      Math.max(0, z - 215.5) * 6.5 +
      rainfallMmH * 0.42 +
      rise * 0.75;
    const prob = Math.max(5, Math.min(98, Math.round(raw)));

    let risk: FloodRiskClass = 'LOW';
    let badgeCls = 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50';
    if (prob >= 80 || q >= 600) {
      risk = 'CRITICAL';
      badgeCls = 'bg-rose-500/20 text-rose-300 border-rose-500/50';
    } else if (prob >= 55 || q >= 350) {
      risk = 'HIGH';
      badgeCls = 'bg-orange-500/20 text-orange-300 border-orange-500/50';
    } else if (prob >= 28 || q >= 100) {
      risk = 'MODERATE';
      badgeCls = 'bg-amber-500/20 text-amber-300 border-amber-500/50';
    }

    const trendDelta3h = Number(((rainfallMmH * 0.015 + rise * 0.025) - q * 0.0004).toFixed(2));

    return {
      prob,
      risk,
      badgeCls,
      soilSat,
      sentinel1Pct,
      trendDelta3h,
      forecastZ3h: Number((z + trendDelta3h).toFixed(2)),
    };
  }, [iotData, hydraulicModel, rainfallMmH]);

  const stateRef = useRef({
    z: iotData.hoThuong.elevation,
    q: iotData.hoThuong.discharge,
    demMode,
    showFlowLayer,
    showFloodLayer,
    showVillagesLayer,
  });
  stateRef.current = {
    z: iotData.hoThuong.elevation,
    q: iotData.hoThuong.discharge,
    demMode,
    showFlowLayer,
    showFloodLayer,
    showVillagesLayer,
  };

  // Three.js 3D Hydrological & DEM Terrain Model
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040b16);
    scene.fog = new THREE.FogExp2(0x040b16, 0.022);

    const w = container.clientWidth || 720;
    const h = container.clientHeight || 360;
    const camera = new THREE.PerspectiveCamera(45, w / h, 0.2, 120);
    camera.position.set(-10.5, 9.8, 12.0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.minDistance = 6;
    controls.maxDistance = 30;

    scene.add(new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.9));
    const dirLight = new THREE.DirectionalLight(0xe0f2fe, 1.45);
    dirLight.position.set(10, 15, -6);
    scene.add(dirLight);

    // Địa hình núi - đồi - đồng bằng - lòng sông
    const seg = 100;
    const terrainGeo = new THREE.PlaneGeometry(16, 14, seg, seg);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position as THREE.BufferAttribute;

    const elevAt = (x: number, z: number) => {
      let y = 0.55;
      // Núi biên Đông-Bắc & Nam
      y += Math.exp(-Math.pow((x - 5.5) / 3.2, 2) - Math.pow((z + 4.5) / 2.8, 2)) * 1.9;
      y += Math.exp(-Math.pow((x + 4.0) / 3.6, 2) - Math.pow((z - 4.8) / 2.6, 2)) * 1.6;
      // Lòng sông & vùng trũng đồng bằng chạy chéo từ Đông-Nam (5, 1) -> Tây-Bắc (-6, -4)
      const t = Math.max(0, Math.min(1, (5.5 - x) / 11.5));
      const riverZ = 1.2 - t * 5.2 + Math.sin(t * 4.0) * 0.5;
      const dist = Math.abs(z - riverZ);
      if (dist < 2.3) {
        const k = 1 - dist / 2.3;
        y -= k * k * 0.95;
      }
      y += Math.sin(x * 0.9 + z * 0.7) * 0.08;
      return y;
    };

    const naturalColors = new Float32Array(pos.count * 3);
    const demColors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const vy = elevAt(vx, vz);
      pos.setY(i, vy);

      // Màu địa hình tự nhiên
      if (vy < 0.05) c.setRGB(0.14, 0.24, 0.28);
      else if (vy < 0.45) c.setRGB(0.16, 0.42, 0.28);
      else if (vy < 1.1) c.setRGB(0.18, 0.48, 0.31);
      else c.setRGB(0.36, 0.30, 0.24);
      naturalColors[i * 3] = c.r;
      naturalColors[i * 3 + 1] = c.g;
      naturalColors[i * 3 + 2] = c.b;

      // Màu DEM Elevation Heatmap (Xanh dương thấp -> Lục -> Vàng -> Đỏ cao)
      const norm = Math.max(0, Math.min(1, (vy + 0.4) / 2.5));
      if (norm < 0.33) c.setRGB(0.05, 0.45 + norm, 0.9);
      else if (norm < 0.66) c.setRGB(0.1 + norm * 0.8, 0.85, 0.3);
      else c.setRGB(0.95, 1.1 - norm * 0.7, 0.15);
      demColors[i * 3] = c.r;
      demColors[i * 3 + 1] = c.g;
      demColors[i * 3 + 2] = c.b;
    }

    terrainGeo.setAttribute('color', new THREE.BufferAttribute(naturalColors, 3));
    terrainGeo.computeVertexNormals();
    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.08,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    scene.add(terrainMesh);

    // Lớp mặt nước ngập 3D
    const waterGeo = new THREE.PlaneGeometry(15.6, 13.6, 36, 36);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0284c7,
      emissiveIntensity: 0.28,
      transparent: true,
      opacity: 0.68,
      roughness: 0.2,
    });
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    scene.add(waterMesh);

    // Hạt dòng chảy minh họa theo tuyến sông
    const FLOW_COUNT = 160;
    const flowPos = new Float32Array(FLOW_COUNT * 3);
    const flowT = new Float32Array(FLOW_COUNT);
    for (let i = 0; i < FLOW_COUNT; i++) flowT[i] = Math.random();
    const flowGeo = new THREE.BufferGeometry();
    flowGeo.setAttribute('position', new THREE.BufferAttribute(flowPos, 3));
    const flowMat = new THREE.PointsMaterial({
      color: 0x67e8f9,
      size: 0.16,
      transparent: true,
      opacity: 0.85,
    });
    const flowPoints = new THREE.Points(flowGeo, flowMat);
    scene.add(flowPoints);

    // Mốc 3D các thôn vùng trũng hạ du
    const villagesGroup = new THREE.Group();
    [-1.5, -3.2, -4.8, -6.0].forEach((vx, idx) => {
      const vz = 0.2 - idx * 1.1;
      const vy = Math.max(0.15, elevAt(vx, vz));
      const pin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.55, 12),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.7 })
      );
      pin.position.set(vx, vy + 0.28, vz);
      villagesGroup.add(pin);
    });
    scene.add(villagesGroup);

    const handleResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 720;
      const nh = container.clientHeight || 360;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', handleResize);

    let raf = 0;
    let lastDem = false;
    const clock = new THREE.Clock();

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const s = stateRef.current;

      if (s.demMode !== lastDem) {
        lastDem = s.demMode;
        terrainGeo.setAttribute(
          'color',
          new THREE.BufferAttribute(s.demMode ? demColors : naturalColors, 3)
        );
      }

      const qNorm = Math.min(1, s.q / 1200);
      const waterY = -0.18 + qNorm * 0.72;
      waterMesh.position.y = waterY;
      waterMesh.visible = s.showFloodLayer;
      villagesGroup.visible = s.showVillagesLayer;
      flowPoints.visible = s.showFlowLayer;

      if (s.showFlowLayer) {
        const attr = flowGeo.attributes.position as THREE.BufferAttribute;
        const speed = 0.16 + qNorm * 0.45;
        for (let i = 0; i < FLOW_COUNT; i++) {
          flowT[i] += dt * speed;
          if (flowT[i] > 1) flowT[i] = 0;
          const t = flowT[i];
          const fx = 5.5 - t * 11.5;
          const fz = 1.2 - t * 5.2 + Math.sin(t * 4.0) * 0.5 + Math.sin(i * 2.1) * 0.35;
          attr.setXYZ(i, fx, Math.max(waterY + 0.06, elevAt(fx, fz) + 0.08), fz);
        }
        attr.needsUpdate = true;
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      terrainGeo.dispose();
      terrainMat.dispose();
      waterGeo.dispose();
      waterMat.dispose();
      flowGeo.dispose();
      flowMat.dispose();
      renderer.dispose();
    };
  }, []);

  const handleSaveForecast = () => {
    setForecastHistory((prev) => [
      {
        time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        z: Number(iotData.hoThuong.elevation.toFixed(2)),
        q: iotData.hoThuong.discharge,
        prob: floodPrediction.prob,
        risk: floodPrediction.risk,
        verifiedNote: `Dự báo AI (+3h: ${floodPrediction.forecastZ3h}m) • Mưa ${rainfallMmH}mm/h`,
      },
      ...prev.slice(0, 5),
    ]);
  };

  return (
    <div className="space-y-4 text-slate-200">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Cột trái: Mô hình 3D Thủy văn & DEM 3D */}
        <div className="lg:col-span-7 bg-[#081326] border border-cyan-500/30 rounded-xl overflow-hidden flex flex-col">
          <div className="px-3.5 py-2.5 border-b border-cyan-500/20 flex flex-wrap items-center justify-between gap-2 bg-[#040B16]">
            <div className="flex items-center gap-2">
              <Waves className="w-4 h-4 text-cyan-400" />
              <span className="text-xs font-bold text-cyan-300 uppercase tracking-wider">
                Mô hình 3D Thủy văn &amp; Địa hình DEM Ea Súp
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[10px]">
              <button
                type="button"
                onClick={() => setDemMode((v) => !v)}
                className={`px-2 py-0.5 rounded font-bold border cursor-pointer flex items-center gap-1 ${
                  demMode
                    ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                    : 'bg-slate-900 text-slate-300 border-slate-700'
                }`}
              >
                <Mountain className="w-3 h-3" /> DEM 3D
              </button>
              <button
                type="button"
                onClick={() => setShowFlowLayer((v) => !v)}
                className={`px-2 py-0.5 rounded font-bold border cursor-pointer ${
                  showFlowLayer
                    ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                    : 'bg-slate-900 text-slate-300 border-slate-700'
                }`}
              >
                Dòng chảy
              </button>
              <button
                type="button"
                onClick={() => setShowFloodLayer((v) => !v)}
                className={`px-2 py-0.5 rounded font-bold border cursor-pointer ${
                  showFloodLayer
                    ? 'bg-blue-500 text-white border-blue-300'
                    : 'bg-slate-900 text-slate-300 border-slate-700'
                }`}
              >
                Vùng ngập
              </button>
              <button
                type="button"
                onClick={() => setShowVillagesLayer((v) => !v)}
                className={`px-2 py-0.5 rounded font-bold border cursor-pointer ${
                  showVillagesLayer
                    ? 'bg-sky-400 text-slate-950 border-sky-200'
                    : 'bg-slate-900 text-slate-300 border-slate-700'
                }`}
              >
                Mốc thôn
              </button>
            </div>
          </div>

          <div className="relative h-[320px] sm:h-[360px] w-full">
            <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
            <div className="absolute bottom-2.5 left-2.5 bg-slate-950/85 border border-cyan-500/30 rounded-lg px-2.5 py-1.5 text-[10px] text-slate-300">
              {demMode ? 'Chế độ DEM 3D: Xanh dương (vùng trũng) → Đỏ (núi cao)' : 'Mô phỏng thủy văn minh họa • Kéo xoay / cuộn thu phóng'}
            </div>
          </div>

          <div className="px-3.5 py-2.5 bg-[#040B16] border-t border-cyan-500/20 flex items-center gap-3 text-[11px]">
            <span className="text-slate-300 whitespace-nowrap">Mô phỏng mực nước Hồ Thượng:</span>
            <input
              type="range"
              min={215.5}
              max={219.5}
              step={0.05}
              value={iotData.hoThuong.elevation}
              onChange={(e) => updateHoThuongElevation(parseFloat(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
            <span className="font-mono font-bold text-cyan-300 w-16 text-right">
              {iotData.hoThuong.elevation.toFixed(2)}m
            </span>
          </div>
        </div>

        {/* Cột phải: Flood AI Prediction */}
        <div className="lg:col-span-5 bg-[#081326] border border-cyan-500/30 rounded-xl p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Brain className="w-4 h-4 text-cyan-400" />
              <span className="text-xs font-bold text-white uppercase tracking-wider">
                Flood AI Prediction
              </span>
            </div>
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-black border ${floodPrediction.badgeCls}`}>
              {floodPrediction.risk} ({floodPrediction.prob}%)
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="bg-[#040B16] border border-slate-800 rounded-lg p-2">
              <div className="text-slate-400 flex items-center gap-1">
                <Droplets className="w-3 h-3 text-cyan-400" /> Hồ Thượng / Xả tràn
              </div>
              <div className="font-bold text-white mt-0.5">
                {iotData.hoThuong.elevation.toFixed(2)}m · {iotData.hoThuong.discharge} m³/s
              </div>
            </div>
            <div className="bg-[#040B16] border border-slate-800 rounded-lg p-2">
              <div className="text-slate-400 flex items-center gap-1">
                <Satellite className="w-3 h-3 text-emerald-400" /> Sentinel-1 SAR &amp; Ẩm đất
              </div>
              <div className="font-bold text-white mt-0.5">
                Phủ nước {floodPrediction.sentinel1Pct}% · Ẩm {floodPrediction.soilSat}%
              </div>
            </div>
          </div>

          <div className="bg-[#040B16] border border-slate-800 rounded-lg p-2.5 flex items-center gap-3 text-[11px]">
            <CloudRain className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="text-slate-300 whitespace-nowrap">Cường độ mưa (mm/h):</span>
            <input
              type="range"
              min={0}
              max={80}
              step={2}
              value={rainfallMmH}
              onChange={(e) => setRainfallMmH(Number(e.target.value))}
              className="w-full accent-sky-400 cursor-pointer"
            />
            <span className="font-mono font-bold text-sky-300 w-14 text-right">{rainfallMmH} mm/h</span>
          </div>

          <div className="bg-[#040B16] border border-slate-800 rounded-lg p-2.5 space-y-1.5 text-[11px]">
            <div className="font-semibold text-cyan-300">
              Xu hướng mực nước dự báo (+3h): {floodPrediction.forecastZ3h}m (
              {floodPrediction.trendDelta3h >= 0 ? `+${floodPrediction.trendDelta3h}` : floodPrediction.trendDelta3h}m)
            </div>
            <div className="text-slate-300">
              Khu vực trũng có nguy cơ: <strong>Thôn Đoàn Kết, Thôn 5, 6, 7, 8, 9, 10, 11, Thôn Bình Lợi</strong>.
            </div>
          </div>

          <div className="bg-blue-950/35 border border-blue-500/30 rounded-lg p-2.5 text-[11px] flex items-start gap-2">
            <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
            <div className="text-slate-300">
              <strong>Minh bạch khoa học:</strong> Số liệu ngập chi tiết ({hydraulicModel.totalFloodedAreaHa.toFixed(1)} ha) lấy từ kịch bản kiểm định <strong>MIKE FLOOD</strong>; mô hình 3D trên đây là mô phỏng địa hình minh họa kết hợp dự báo xu hướng AI.
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveForecast}
            className="w-full py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Lưu dự báo &amp; Đối chiếu kiểm chứng
          </button>
        </div>
      </div>

      {/* Bảng lịch sử dự báo & kiểm chứng */}
      <div className="bg-[#081326] border border-cyan-500/25 rounded-xl p-3">
        <div className="text-xs font-bold text-cyan-300 uppercase mb-2 flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5" />
          Lịch sử Dự báo Thủy văn &amp; Kết quả Kiểm chứng
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[11px] text-left">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-1.5">Thời điểm / Mốc</th>
                <th className="py-1.5">Hồ Thượng</th>
                <th className="py-1.5">Lưu lượng Q</th>
                <th className="py-1.5">Xác suất AI</th>
                <th className="py-1.5">Ghi chú kiểm chứng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {forecastHistory.map((item, idx) => (
                <tr key={idx} className="text-slate-300">
                  <td className="py-1.5 font-mono">{item.time}</td>
                  <td className="py-1.5 font-mono text-cyan-300">{item.z.toFixed(2)}m</td>
                  <td className="py-1.5 font-mono">{item.q} m³/s</td>
                  <td className="py-1.5 font-bold">{item.prob}% ({item.risk})</td>
                  <td className="py-1.5 text-slate-400">{item.verifiedNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

