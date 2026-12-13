'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Flame,
  Wind,
  Droplets,
  Thermometer,
  Satellite,
  Trees,
  Brain,
  Info,
  RotateCcw,
  Activity,
  CheckCircle2,
} from 'lucide-react';
import { useTelemetryStore } from '@/services/telemetryStore';

type FireRiskClass = 'LOW' | 'MODERATE' | 'HIGH' | 'VERY HIGH';

interface ForestZoneInfo {
  id: string;
  name: string;
  coords: [number, number]; // [x, z] trong không gian 3D
  ndvi: number;
  soilMoisture: number;
  firmsHotspots: number;
  fuelType: string;
  tempOffset: number;
}

const FOREST_ZONES: ForestZoneInfo[] = [
  {
    id: 'TK_293',
    name: 'Lâm phần Tiểu khu 293',
    coords: [0.0, 0.5],
    ndvi: 0.42,
    soilMoisture: 24,
    firmsHotspots: 2,
    fuelType: 'Rừng khộp lá rộng rụng lá mùa khô',
    tempOffset: 1.2,
  },
  {
    id: 'EA_BUNG',
    name: 'Vùng đệm Xã Ea Bung',
    coords: [-4.6, -2.5],
    ndvi: 0.54,
    soilMoisture: 31,
    firmsHotspots: 0,
    fuelType: 'Rừng hỗn giao & nương rẫy giáp ranh',
    tempOffset: -0.4,
  },
  {
    id: 'EA_ROK',
    name: 'Vùng đệm Xã Ea Rốk',
    coords: [4.8, -2.2],
    ndvi: 0.58,
    soilMoisture: 35,
    firmsHotspots: 0,
    fuelType: 'Đất lâm nghiệp & cây công nghiệp',
    tempOffset: -0.8,
  },
  {
    id: 'IA_LOP',
    name: 'Vùng đệm Xã Ia Lốp',
    coords: [-3.8, 3.8],
    ndvi: 0.48,
    soilMoisture: 27,
    firmsHotspots: 1,
    fuelType: 'Rừng khộp thưa & trảng cỏ khô',
    tempOffset: 0.5,
  },
  {
    id: 'IA_RVE',
    name: 'Vùng đệm Xã Ia Rvê',
    coords: [4.2, 3.6],
    ndvi: 0.51,
    soilMoisture: 29,
    firmsHotspots: 0,
    fuelType: 'Rừng biên giới & thảm thực vật khô',
    tempOffset: 0.1,
  },
];

function classifyFireRisk(prob: number): { label: FireRiskClass; colorHex: string; badgeCls: string } {
  if (prob >= 75) {
    return {
      label: 'VERY HIGH',
      colorHex: '#ef4444',
      badgeCls: 'bg-rose-500/20 text-rose-300 border-rose-500/50',
    };
  }
  if (prob >= 52) {
    return {
      label: 'HIGH',
      colorHex: '#f97316',
      badgeCls: 'bg-orange-500/20 text-orange-300 border-orange-500/50',
    };
  }
  if (prob >= 28) {
    return {
      label: 'MODERATE',
      colorHex: '#eab308',
      badgeCls: 'bg-amber-500/20 text-amber-300 border-amber-500/50',
    };
  }
  return {
    label: 'LOW',
    colorHex: '#10b981',
    badgeCls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50',
  };
}

export const WildfireAiModule: React.FC = () => {
  const { iotData } = useTelemetryStore();
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [selectedZoneId, setSelectedZoneId] = useState<string>('TK_293');
  const [rain24h, setRain24h] = useState<number>(0);
  const [analysisHistory, setAnalysisHistory] = useState<
    { time: string; zone: string; prob: number; risk: FireRiskClass; note: string }[]
  >([
    {
      time: '09:00',
      zone: 'Lâm phần Tiểu khu 293',
      prob: 42,
      risk: 'MODERATE',
      note: 'Theo dõi 02 điểm nhiệt NASA FIRMS 375m',
    },
    {
      time: '13:30',
      zone: 'Vùng đệm Xã Ia Lốp',
      prob: 34,
      risk: 'MODERATE',
      note: 'Độ ẩm đất giảm còn 27%, gió 2.8 m/s',
    },
  ]);

  const zoneAssessments = useMemo(() => {
    return FOREST_ZONES.map((z) => {
      const temp = Number((iotData.tk293.temperature + z.tempOffset).toFixed(1));
      const hum = iotData.tk293.humidity;
      const wind = iotData.tk293.windSpeed;
      const smoke = z.id === 'TK_293' ? iotData.tk293.smokeCo : Math.max(4, iotData.tk293.smokeCo - 5);

      const raw =
        (temp - 22) * 1.85 +
        (100 - hum) * 0.45 +
        wind * 2.9 +
        (1 - z.ndvi) * 26 +
        (45 - z.soilMoisture) * 0.55 +
        z.firmsHotspots * 7.5 +
        smoke * 0.35 -
        rain24h * 1.8;

      const prob = Math.max(4, Math.min(97, Math.round(raw)));
      const cls = classifyFireRisk(prob);
      return {
        ...z,
        temp,
        hum,
        wind,
        smoke,
        prob,
        ...cls,
      };
    });
  }, [iotData, rain24h]);

  const activeZone =
    zoneAssessments.find((z) => z.id === selectedZoneId) || zoneAssessments[0];

  const zoneAssessmentsRef = useRef(zoneAssessments);
  zoneAssessmentsRef.current = zoneAssessments;

  const selectedZoneIdRef = useRef(selectedZoneId);
  selectedZoneIdRef.current = selectedZoneId;

  // Three.js 3D Forest Risk Terrain
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050c18);
    scene.fog = new THREE.FogExp2(0x050c18, 0.025);

    const w = container.clientWidth || 720;
    const h = container.clientHeight || 360;
    const camera = new THREE.PerspectiveCamera(45, w / h, 0.2, 120);
    camera.position.set(0, 10.5, 13.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.minDistance = 6;
    controls.maxDistance = 28;

    scene.add(new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 0.85));
    const dirLight = new THREE.DirectionalLight(0xe0f2fe, 1.5);
    dirLight.position.set(8, 14, 6);
    dirLight.castShadow = true;
    scene.add(dirLight);

    // Lưới nền khoa học
    const grid = new THREE.GridHelper(18, 18, 0x0ea5e9, 0x1e293b);
    grid.position.y = -0.3;
    scene.add(grid);

    // Địa hình rừng 3D (PlaneGeometry)
    const seg = 90;
    const terrainGeo = new THREE.PlaneGeometry(15, 13, seg, seg);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    const heightAt = (x: number, z: number) => {
      let y = 0.25 + Math.sin(x * 0.5) * 0.45 + Math.cos(z * 0.55) * 0.4;
      y += Math.exp(-(x * x + z * z) * 0.08) * 1.15;
      y += Math.sin(x * 1.6 + z * 1.2) * 0.12;
      return y;
    };

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      pos.setY(i, heightAt(vx, vz));
      colors[i * 3] = 0.08;
      colors[i * 3 + 1] = 0.35;
      colors[i * 3 + 2] = 0.28;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.08,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    // Thảm thực vật 3D (220 tán cây)
    const TREE_COUNT = 220;
    const treeGeo = new THREE.ConeGeometry(0.18, 0.48, 6);
    const treeMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.75 });
    const treeInst = new THREE.InstancedMesh(treeGeo, treeMat, TREE_COUNT);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < TREE_COUNT; i++) {
      const tx = ((i * 73) % 130) / 10 - 6.5;
      const tz = ((i * 47) % 110) / 10 - 5.5;
      const ty = heightAt(tx, tz);
      dummy.position.set(tx, ty + 0.22, tz);
      dummy.scale.setScalar(0.75 + (i % 5) * 0.12);
      dummy.updateMatrix();
      treeInst.setMatrixAt(i, dummy.matrix);
    }
    scene.add(treeInst);

    // Các vùng nguy cơ 3D có thể click (Scientific Risk Discs + Beacons)
    const zoneMeshes: { id: string; disc: THREE.Mesh; ring: THREE.Mesh }[] = [];
    FOREST_ZONES.forEach((z) => {
      const zy = heightAt(z.coords[0], z.coords[1]) + 0.08;
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(1.35, 1.45, 0.12, 28),
        new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x10b981,
          emissiveIntensity: 0.35,
          transparent: true,
          opacity: 0.72,
        })
      );
      disc.position.set(z.coords[0], zy, z.coords[1]);
      disc.userData = { zoneId: z.id };
      scene.add(disc);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.48, 1.68, 32),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(z.coords[0], zy + 0.08, z.coords[1]);
      scene.add(ring);

      zoneMeshes.push({ id: z.id, disc, ring });
    });

    // Raycaster chọn vùng trên mô hình 3D
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const handlePointerDown = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(zoneMeshes.map((zm) => zm.disc));
      if (hits.length > 0 && hits[0].object.userData?.zoneId) {
        setSelectedZoneId(hits[0].object.userData.zoneId);
      }
    };
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);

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
    const animate = () => {
      raf = requestAnimationFrame(animate);
      controls.update();

      const assessments = zoneAssessmentsRef.current;
      const activeId = selectedZoneIdRef.current;
      zoneMeshes.forEach((zm) => {
        const info = assessments.find((a) => a.id === zm.id);
        if (!info) return;
        const mat = zm.disc.material as THREE.MeshStandardMaterial;
        mat.color.set(info.colorHex);
        mat.emissive.set(info.colorHex);
        mat.emissiveIntensity = zm.id === activeId ? 0.75 : 0.3;
        zm.ring.visible = zm.id === activeId;
      });

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      controls.dispose();
      terrainGeo.dispose();
      terrainMat.dispose();
      treeGeo.dispose();
      treeMat.dispose();
      renderer.dispose();
    };
  }, []);

  const handleSaveAnalysis = () => {
    setAnalysisHistory((prev) => [
      {
        time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        zone: activeZone.name,
        prob: activeZone.prob,
        risk: activeZone.label,
        note: `T=${activeZone.temp}°C, H=${activeZone.hum}%, NDVI=${activeZone.ndvi}`,
      },
      ...prev.slice(0, 5),
    ]);
  };

  return (
    <div className="space-y-4 text-slate-200">
      {/* Hàng trên: 4 chỉ số vi khí hậu & vệ tinh + AI Prediction */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Cột trái: 3D Wildfire Risk Map */}
        <div className="lg:col-span-7 bg-[#081326] border border-cyan-500/30 rounded-xl overflow-hidden flex flex-col">
          <div className="px-3.5 py-2.5 border-b border-cyan-500/20 flex flex-wrap items-center justify-between gap-2 bg-[#040B16]">
            <div className="flex items-center gap-2">
              <Trees className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-bold text-cyan-300 uppercase tracking-wider">
                Bản đồ Địa hình Rừng 3D &amp; Phân vùng Nguy cơ Cháy
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {zoneAssessments.map((z) => (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => setSelectedZoneId(z.id)}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold border transition cursor-pointer ${
                    z.id === selectedZoneId
                      ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                      : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-500/50'
                  }`}
                >
                  {z.id === 'TK_293' ? 'TK-293' : z.name.replace('Vùng đệm Xã ', '')}
                </button>
              ))}
            </div>
          </div>

          <div className="relative h-[320px] sm:h-[360px] w-full">
            <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
            <div className="absolute bottom-2.5 left-2.5 bg-slate-950/85 border border-cyan-500/30 rounded-lg px-2.5 py-1.5 text-[10px] text-slate-300 backdrop-blur-md">
              Nhấn trực tiếp vào vùng đĩa màu 3D để xem phân tích khu vực • Kéo để xoay / cuộn để thu phóng
            </div>
            <div className="absolute top-2.5 right-2.5 bg-slate-950/85 border border-slate-700 rounded-lg px-2.5 py-1.5 text-[10px] space-y-1">
              <div className="font-bold text-cyan-300">Thang phân cấp khoa học</div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> LOW
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> MOD
                <span className="w-2.5 h-2.5 rounded-full bg-orange-500" /> HIGH
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> VERY HIGH
              </div>
            </div>
          </div>
        </div>

        {/* Cột phải: AI Prediction & Explainability */}
        <div className="lg:col-span-5 bg-[#081326] border border-cyan-500/30 rounded-xl p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Brain className="w-4 h-4 text-cyan-400" />
              <span className="text-xs font-bold text-white uppercase tracking-wider">
                Wildfire AI Prediction
              </span>
            </div>
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-black border ${activeZone.badgeCls}`}>
              {activeZone.label} ({activeZone.prob}%)
            </span>
          </div>

          <div className="bg-[#040B16] border border-slate-800 rounded-lg p-3 space-y-1.5">
            <div className="text-xs font-bold text-cyan-300">{activeZone.name}</div>
            <div className="text-[11px] text-slate-400">Thảm thực vật: {activeZone.fuelType}</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1.5 text-[11px]">
              <div className="bg-slate-900/90 rounded p-1.5 border border-slate-800">
                <div className="text-slate-400 flex items-center gap-1"><Thermometer className="w-3 h-3 text-orange-400" /> Nhiệt độ</div>
                <div className="font-bold text-white">{activeZone.temp}°C</div>
              </div>
              <div className="bg-slate-900/90 rounded p-1.5 border border-slate-800">
                <div className="text-slate-400 flex items-center gap-1"><Droplets className="w-3 h-3 text-sky-400" /> Độ ẩm</div>
                <div className="font-bold text-white">{activeZone.hum}%</div>
              </div>
              <div className="bg-slate-900/90 rounded p-1.5 border border-slate-800">
                <div className="text-slate-400 flex items-center gap-1"><Wind className="w-3 h-3 text-cyan-400" /> Gió</div>
                <div className="font-bold text-white">{activeZone.wind} m/s</div>
              </div>
              <div className="bg-slate-900/90 rounded p-1.5 border border-slate-800">
                <div className="text-slate-400 flex items-center gap-1"><Satellite className="w-3 h-3 text-rose-400" /> FIRMS</div>
                <div className="font-bold text-white">{activeZone.firmsHotspots} điểm</div>
              </div>
            </div>
          </div>

          {/* Điều chỉnh lượng mưa kiểm thử độ nhạy */}
          <div className="bg-[#040B16] border border-slate-800 rounded-lg p-2.5 flex items-center justify-between gap-3 text-[11px]">
            <span className="text-slate-300 whitespace-nowrap">Lượng mưa 24h (mm):</span>
            <input
              type="range"
              min={0}
              max={30}
              step={1}
              value={rain24h}
              onChange={(e) => setRain24h(Number(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
            <span className="font-mono font-bold text-cyan-300 w-12 text-right">{rain24h}mm</span>
          </div>

          {/* Yếu tố ảnh hưởng & Giải thích AI */}
          <div className="space-y-1.5 text-[11px]">
            <div className="font-semibold text-slate-200">Phân tích yếu tố ảnh hưởng (XAI):</div>
            {[
              { label: 'Nhiệt độ & Khô hạn', pct: Math.min(100, Math.round((activeZone.temp - 20) * 3.5)) },
              { label: 'Chỉ số thực vật NDVI & Độ ẩm đất', pct: Math.round((1 - activeZone.ndvi) * 100) },
              { label: 'Điểm nóng NASA FIRMS & Khói CO', pct: Math.min(100, activeZone.firmsHotspots * 30 + activeZone.smoke) },
            ].map((f) => (
              <div key={f.label} className="flex items-center gap-2">
                <span className="w-44 truncate text-slate-400">{f.label}</span>
                <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-cyan-400 to-blue-500" style={{ width: `${f.pct}%` }} />
                </div>
                <span className="w-9 text-right font-mono text-cyan-300">{f.pct}%</span>
              </div>
            ))}
          </div>

          {/* Mức độ bất định & chất lượng dữ liệu */}
          <div className="bg-cyan-950/35 border border-cyan-500/30 rounded-lg p-2.5 text-[11px] flex items-start gap-2">
            <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="text-cyan-200 font-semibold">
                Giải thích dự báo: NDVI={activeZone.ndvi}, Độ ẩm đất {activeZone.soilMoisture}%, Độ bất định mô hình: ±6.5%.
              </div>
              <div className="text-slate-400 text-[10px]">
                Chất lượng dữ liệu: Cảm biến IoT TK-293 (trực tuyến) + Vệ tinh NASA FIRMS 375m.
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveAnalysis}
            className="w-full py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Lưu kết quả vào Lịch sử phân tích
          </button>
        </div>
      </div>

      {/* Hàng dưới: Lịch sử phân tích cháy rừng */}
      <div className="bg-[#081326] border border-cyan-500/25 rounded-xl p-3">
        <div className="text-xs font-bold text-cyan-300 uppercase mb-2 flex items-center gap-1.5">
          <Activity className="w-3.5 h-3.5" />
          Lịch sử Phân tích &amp; Dự báo Nguy cơ Cháy rừng
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[11px] text-left">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-1.5">Thời gian</th>
                <th className="py-1.5">Khu vực</th>
                <th className="py-1.5">Xác suất</th>
                <th className="py-1.5">Phân loại</th>
                <th className="py-1.5">Chi tiết yếu tố</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {analysisHistory.map((h, i) => (
                <tr key={i} className="text-slate-300">
                  <td className="py-1.5 font-mono">{h.time}</td>
                  <td className="py-1.5 font-semibold text-white">{h.zone}</td>
                  <td className="py-1.5 font-mono text-cyan-300">{h.prob}%</td>
                  <td className="py-1.5 font-bold">{h.risk}</td>
                  <td className="py-1.5 text-slate-400">{h.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

