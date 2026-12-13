'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Cpu,
  Database,
  Play,
  BarChart2,
  FlaskConical,
  GitCompare,
  Sparkles,
  CheckCircle2,
  Globe2,
} from 'lucide-react';
import {
  MODEL_CATALOG,
  RESEARCH_DATASETS,
  runRealModelTraining,
  type DatasetId,
  type ExperimentRecord,
  type ModelAlgoId,
  type TrainedModelResult,
} from '@/services/researchAiEngine';

type LabSubTab = 'MODELS' | 'DATASETS' | 'TRAINING' | 'COMPARISON' | 'EXPERIMENTS' | 'PRED_VS_ACTUAL';
type LabStationId = 'CONSOLE' | 'GLOBE' | 'WILDFIRE_SIM' | 'FLOOD_SIM';

const STATION_INFO: Record<LabStationId, { title: string; detail: string; target: [number, number, number]; cam: [number, number, number] }> = {
  CONSOLE: {
    title: 'Bàn Điều khiển AI Trung tâm',
    detail: 'Trạm điều phối huấn luyện đa mô hình (Random Forest, XGBoost, Logistic Regression, EASUP Hybrid AI) với màn hình holographic.',
    target: [0, 1.0, 0],
    cam: [0, 4.6, 8.2],
  },
  GLOBE: {
    title: 'Mô hình Quả Địa Cầu 3D & Vệ tinh',
    detail: 'Đồng bộ luồng dữ liệu viễn thám NASA FIRMS VIIRS/MODIS & Sentinel-1 SAR phủ khu vực Tây Nguyên – Ea Súp.',
    target: [0, 2.5, -3.2],
    cam: [0, 3.8, 3.5],
  },
  WILDFIRE_SIM: {
    title: 'Khu vực Mô phỏng Cháy rừng',
    detail: 'Buồng thử nghiệm phân tích vi khí hậu TK-293, NDVI, độ ẩm đất và điểm nóng vệ tinh.',
    target: [-4.2, 1.1, -0.5],
    cam: [-1.5, 3.5, 4.8],
  },
  FLOOD_SIM: {
    title: 'Khu vực Mô phỏng Ngập lụt',
    detail: 'Buồng mô phỏng thủy lực MIKE FLOOD, cao trình DEM và lưu lượng xả Hồ Ea Súp Thượng.',
    target: [4.2, 1.1, -0.5],
    cam: [1.5, 3.5, 4.8],
  },
};

export const AiResearchLabModule: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [subTab, setSubTab] = useState<LabSubTab>('TRAINING');
  const [activeStation, setActiveStation] = useState<LabStationId>('CONSOLE');

  // State thực nghiệm AI (KHÔNG tạo chỉ số giả trước khi huấn luyện)
  const [selectedDataset, setSelectedDataset] = useState<DatasetId>('WILDFIRE_EASUP');
  const [selectedAlgo, setSelectedAlgo] = useState<ModelAlgoId>('EASUP_HYBRID');
  const [trainRatio, setTrainRatio] = useState<number>(0.75);
  const [iterations, setIterations] = useState<number>(120);
  const [learningRate, setLearningRate] = useState<number>(0.15);

  const [trainedModels, setTrainedModels] = useState<Partial<Record<ModelAlgoId, TrainedModelResult>>>({});
  const [activeModelView, setActiveModelView] = useState<ModelAlgoId>('EASUP_HYBRID');
  const [experiments, setExperiments] = useState<ExperimentRecord[]>([]);
  const [trainingStatus, setTrainingStatus] = useState<string>('');

  const cameraFlyRef = useRef<{ active: boolean; pos: THREE.Vector3; look: THREE.Vector3 }>({
    active: false,
    pos: new THREE.Vector3(0, 4.6, 8.2),
    look: new THREE.Vector3(0, 1.0, 0),
  });

  const focusLabStation = (id: LabStationId) => {
    setActiveStation(id);
    const info = STATION_INFO[id];
    cameraFlyRef.current = {
      active: true,
      pos: new THREE.Vector3(...info.cam),
      look: new THREE.Vector3(...info.target),
    };
  };

  // Three.js 3D Futuristic AI Research Lab
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030812);
    scene.fog = new THREE.FogExp2(0x030812, 0.045);

    const w = container.clientWidth || 800;
    const h = container.clientHeight || 350;
    const camera = new THREE.PerspectiveCamera(48, w / h, 0.2, 80);
    camera.position.set(0, 4.6, 8.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.minDistance = 3.5;
    controls.maxDistance = 16;
    controls.target.set(0, 1.0, 0);

    controls.addEventListener('start', () => {
      cameraFlyRef.current.active = false;
    });

    // Ánh sáng Neon Cyan & Electric Blue phòng Lab
    scene.add(new THREE.AmbientLight(0x1e3a8a, 0.7));
    const cyanLight = new THREE.PointLight(0x06b6d4, 4.5, 18);
    cyanLight.position.set(0, 4.5, 0);
    scene.add(cyanLight);
    const blueLight = new THREE.PointLight(0x3b82f6, 3.5, 16);
    blueLight.position.set(-4, 3, 2);
    scene.add(blueLight);
    const greenLight = new THREE.PointLight(0x10b981, 3.0, 14);
    greenLight.position.set(4, 3, 2);
    scene.add(greenLight);

    // Sàn phòng Lab có chiều sâu & lưới ánh sáng
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 20),
      new THREE.MeshStandardMaterial({ color: 0x050d1c, roughness: 0.35, metalness: 0.7 })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const grid = new THREE.GridHelper(22, 22, 0x06b6d4, 0x0f294a);
    grid.position.y = 0.01;
    scene.add(grid);

    // Tường cong hậu cảnh phòng Lab
    const backWall = new THREE.Mesh(
      new THREE.CylinderGeometry(11, 11, 6, 32, 1, true, Math.PI * 0.7, Math.PI * 0.6),
      new THREE.MeshStandardMaterial({ color: 0x07142b, side: THREE.BackSide, roughness: 0.6 })
    );
    backWall.position.set(0, 3, 2);
    scene.add(backWall);

    const clickableMeshes: THREE.Object3D[] = [];

    // 1. Bàn điều khiển AI trung tâm
    const consoleBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.8, 0.85, 8),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.25 })
    );
    consoleBase.position.set(0, 0.42, 0);
    consoleBase.userData = { stationId: 'CONSOLE' };
    scene.add(consoleBase);
    clickableMeshes.push(consoleBase);

    const holoRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.03, 12, 48),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee })
    );
    holoRing.rotation.x = Math.PI / 2;
    holoRing.position.set(0, 0.9, 0);
    scene.add(holoRing);

    // Màn hình holographic & các bảng dữ liệu nổi
    const holoScreens: THREE.Mesh[] = [];
    [-1.6, 0, 1.6].forEach((sx, idx) => {
      const scr = new THREE.Mesh(
        new THREE.PlaneGeometry(1.25, 0.75),
        new THREE.MeshBasicMaterial({
          color: idx === 1 ? 0x06b6d4 : 0x3b82f6,
          transparent: true,
          opacity: 0.35,
          side: THREE.DoubleSide,
        })
      );
      scr.position.set(sx, 1.65, -0.9 + Math.abs(sx) * 0.25);
      scr.rotation.y = -sx * 0.25;
      scr.userData = { stationId: 'CONSOLE' };
      scene.add(scr);
      holoScreens.push(scr);
      clickableMeshes.push(scr);
    });

    // 2. Quả địa cầu 3D (Earth Globe Hologram)
    const globeGroup = new THREE.Group();
    globeGroup.position.set(0, 2.65, -3.2);
    const globeCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 24, 24),
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        emissive: 0x0369a1,
        emissiveIntensity: 0.5,
        wireframe: true,
      })
    );
    globeCore.userData = { stationId: 'GLOBE' };
    globeGroup.add(globeCore);
    clickableMeshes.push(globeCore);

    const orbitRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.28, 0.02, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    orbitRing.rotation.x = 1.1;
    globeGroup.add(orbitRing);
    scene.add(globeGroup);

    // 3. Khu vực mô phỏng cháy rừng (trái)
    const firePedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.4, 0.6, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 })
    );
    firePedestal.position.set(-4.2, 0.3, -0.5);
    firePedestal.userData = { stationId: 'WILDFIRE_SIM' };
    scene.add(firePedestal);
    clickableMeshes.push(firePedestal);

    const fireHolo = new THREE.Mesh(
      new THREE.ConeGeometry(0.85, 0.75, 6),
      new THREE.MeshBasicMaterial({ color: 0xf97316, wireframe: true })
    );
    fireHolo.position.set(-4.2, 1.05, -0.5);
    fireHolo.userData = { stationId: 'WILDFIRE_SIM' };
    scene.add(fireHolo);
    clickableMeshes.push(fireHolo);

    // 4. Khu vực mô phỏng ngập lụt (phải)
    const floodPedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.4, 0.6, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 })
    );
    floodPedestal.position.set(4.2, 0.3, -0.5);
    floodPedestal.userData = { stationId: 'FLOOD_SIM' };
    scene.add(floodPedestal);
    clickableMeshes.push(floodPedestal);

    const floodHolo = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.45, 1.3),
      new THREE.MeshBasicMaterial({ color: 0x06b6d4, wireframe: true })
    );
    floodHolo.position.set(4.2, 0.95, -0.5);
    floodHolo.userData = { stationId: 'FLOOD_SIM' };
    scene.add(floodHolo);
    clickableMeshes.push(floodHolo);

    // Raycaster tương tác click từng khu vực trong phòng Lab
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerDown = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes);
      if (hits.length > 0 && hits[0].object.userData?.stationId) {
        focusLabStation(hits[0].object.userData.stationId as LabStationId);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    const handleResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 800;
      const nh = container.clientHeight || 350;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', handleResize);

    let raf = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      globeCore.rotation.y = t * 0.35;
      orbitRing.rotation.z = t * 0.5;
      fireHolo.rotation.y = t * 0.45;
      floodHolo.rotation.y = -t * 0.4;
      holoScreens.forEach((s, i) => {
        s.position.y = 1.65 + Math.sin(t * 1.8 + i) * 0.05;
      });

      if (cameraFlyRef.current.active) {
        camera.position.lerp(cameraFlyRef.current.pos, 0.08);
        controls.target.lerp(cameraFlyRef.current.look, 0.08);
        if (camera.position.distanceTo(cameraFlyRef.current.pos) < 0.08) {
          cameraFlyRef.current.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  const handleTrainModel = () => {
    const res = runRealModelTraining({
      datasetId: selectedDataset,
      algoId: selectedAlgo,
      trainRatio,
      iterations,
      learningRate,
    });
    setTrainedModels((prev) => ({ ...prev, [selectedAlgo]: res }));
    setActiveModelView(selectedAlgo);
    setTrainingStatus(
      `Đã huấn luyện ${res.algoName} trên ${res.datasetName} (${res.trainingTimeMs}ms) — F1=${res.f1Score}`
    );
    setExperiments((prev) => [
      {
        id: `EXP-${String(prev.length + 1).padStart(3, '0')}`,
        date: new Date().toLocaleString('vi-VN'),
        algoName: res.algoName,
        datasetName: selectedDataset === 'WILDFIRE_EASUP' ? 'Wildfire Ea Súp' : 'Flood Ea Súp',
        paramsSummary: `split=${Math.round(trainRatio * 100)}%, iter=${iterations}, lr=${learningRate}`,
        f1Score: res.f1Score,
        accuracy: res.accuracy,
        prAuc: res.prAuc,
      },
      ...prev,
    ]);
  };

  const activeTrainedResult = trainedModels[activeModelView];
  const trainedList = Object.values(trainedModels).filter(Boolean) as TrainedModelResult[];
  const ds = RESEARCH_DATASETS[selectedDataset];

  return (
    <div className="space-y-4 text-slate-200">
      {/* 1. Mô hình Phòng Lab 3D */}
      <div className="bg-[#081326] border border-cyan-500/30 rounded-xl overflow-hidden">
        <div className="px-3.5 py-2.5 bg-[#040B16] border-b border-cyan-500/20 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-400" />
            <span className="text-xs font-bold text-cyan-300 uppercase tracking-wider">
              Phòng Thí Nghiệm AI 3D Tương Tác (EASUP AI Research Lab)
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[10px]">
            {(
              [
                { id: 'CONSOLE', label: 'Bàn AI Trung tâm' },
                { id: 'GLOBE', label: 'Quả địa cầu 3D' },
                { id: 'WILDFIRE_SIM', label: 'Khu Cháy rừng' },
                { id: 'FLOOD_SIM', label: 'Khu Ngập lụt' },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => focusLabStation(st.id)}
                className={`px-2 py-0.5 rounded font-semibold border cursor-pointer transition ${
                  activeStation === st.id
                    ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-500/50'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative h-[300px] sm:h-[340px] w-full">
          <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
          <div className="absolute bottom-2.5 left-2.5 right-2.5 sm:right-auto sm:max-w-md bg-slate-950/88 border border-cyan-500/35 rounded-lg px-3 py-2 backdrop-blur-md">
            <div className="text-xs font-bold text-cyan-300">{STATION_INFO[activeStation].title}</div>
            <div className="text-[11px] text-slate-300 mt-0.5">{STATION_INFO[activeStation].detail}</div>
          </div>
        </div>
      </div>

      {/* Thanh điều hướng 6 khu vực nghiên cứu trong Lab */}
      <div className="flex flex-wrap gap-1.5 text-xs">
        {(
          [
            { id: 'TRAINING', label: 'Huấn luyện Mô hình', icon: Play },
            { id: 'MODELS', label: 'AI Model Center', icon: Cpu },
            { id: 'DATASETS', label: 'Dataset Center', icon: Database },
            { id: 'COMPARISON', label: `So sánh & Confusion Matrix (${trainedList.length})`, icon: BarChart2 },
            { id: 'EXPERIMENTS', label: `Experiment Center (${experiments.length})`, icon: FlaskConical },
            { id: 'PRED_VS_ACTUAL', label: 'Prediction vs Actual', icon: GitCompare },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 border cursor-pointer transition ${
                subTab === t.id
                  ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                  : 'bg-[#081326] text-slate-300 border-slate-700 hover:border-cyan-500/50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 2. AI MODEL CENTER */}
      {subTab === 'MODELS' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(Object.keys(MODEL_CATALOG) as ModelAlgoId[]).map((id) => {
            const m = MODEL_CATALOG[id];
            const res = trainedModels[id];
            return (
              <div
                key={id}
                onClick={() => setActiveModelView(id)}
                className={`p-3.5 rounded-xl border cursor-pointer transition ${
                  activeModelView === id
                    ? 'bg-cyan-950/40 border-cyan-400'
                    : 'bg-[#081326] border-slate-800 hover:border-cyan-500/40'
                }`}
              >
                <div className="font-bold text-white text-sm">{m.name}</div>
                <div className="text-[10px] text-cyan-300 font-mono mb-1.5">{m.family}</div>
                <p className="text-[11px] text-slate-400 mb-3">{m.description}</p>
                {res ? (
                  <div className="bg-[#040B16] rounded p-2 text-[11px] space-y-0.5 border border-emerald-500/30">
                    <div className="text-emerald-400 font-bold">● Đã huấn luyện ({res.trainingTimeMs}ms)</div>
                    <div>Accuracy: <strong>{res.accuracy}</strong> • F1: <strong>{res.f1Score}</strong></div>
                    <div>PR-AUC: <strong>{res.prAuc}</strong></div>
                  </div>
                ) : (
                  <div className="bg-[#040B16] rounded p-2 text-[11px] text-slate-500 border border-slate-800">
                    Chưa huấn luyện — vào mục Huấn luyện để chạy thực nghiệm.
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 3. DATASET CENTER */}
      {subTab === 'DATASETS' && (
        <div className="bg-[#081326] border border-cyan-500/25 rounded-xl p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              {(Object.keys(RESEARCH_DATASETS) as DatasetId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedDataset(id)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                    selectedDataset === id
                      ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                      : 'bg-[#040B16] text-slate-300 border-slate-700'
                  }`}
                >
                  {id === 'WILDFIRE_EASUP' ? 'Dataset Cháy rừng' : 'Dataset Ngập lụt'}
                </button>
              ))}
            </div>
            <div className="text-[11px] text-slate-400">
              Cập nhật: <strong className="text-cyan-300">{ds.updatedAt}</strong> • Dòng thiếu:{' '}
              <strong className="text-emerald-400">{ds.missingCount}</strong> / {ds.totalRows} mẫu
            </div>
          </div>
          <div className="text-[11px] text-slate-300">
            Nguồn: <strong className="text-white">{ds.source}</strong> — {ds.note}
          </div>
          <div className="overflow-x-auto max-h-60 border border-slate-800 rounded-lg">
            <table className="w-full text-[11px] text-left">
              <thead className="bg-[#040B16] text-cyan-300 sticky top-0">
                <tr>
                  {Object.keys(ds.rows[0]).map((col) => (
                    <th key={col} className="px-2.5 py-1.5 font-mono">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {ds.rows.slice(0, 10).map((row, i) => (
                  <tr key={i} className="text-slate-300">
                    {Object.values(row).map((val, j) => (
                      <td key={j} className="px-2.5 py-1 font-mono">{String(val)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. MODEL TRAINING */}
      {subTab === 'TRAINING' && (
        <div className="bg-[#081326] border border-cyan-500/25 rounded-xl p-4 space-y-3">
          <div className="text-xs font-bold text-cyan-300 uppercase">
            Huấn luyện Mô hình AI Thực nghiệm (Client-side ML Training)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Bộ dữ liệu</label>
              <select
                value={selectedDataset}
                onChange={(e) => setSelectedDataset(e.target.value as DatasetId)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#040B16] border border-slate-700 text-white"
              >
                <option value="WILDFIRE_EASUP">Wildfire Ea Súp (36 mẫu)</option>
                <option value="FLOOD_EASUP">Flood Ea Súp (36 mẫu)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Thuật toán</label>
              <select
                value={selectedAlgo}
                onChange={(e) => setSelectedAlgo(e.target.value as ModelAlgoId)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#040B16] border border-slate-700 text-white"
              >
                <option value="EASUP_HYBRID">EASUP Hybrid AI</option>
                <option value="XGBOOST">XGBoost</option>
                <option value="RANDOM_FOREST">Random Forest</option>
                <option value="LOGISTIC_REGRESSION">Logistic Regression</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Tỉ lệ Train ({Math.round(trainRatio * 100)}%)</label>
              <input
                type="range"
                min={0.6}
                max={0.85}
                step={0.05}
                value={trainRatio}
                onChange={(e) => setTrainRatio(Number(e.target.value))}
                className="w-full accent-cyan-400 mt-1.5"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Số vòng / Cây ({iterations})</label>
              <input
                type="range"
                min={40}
                max={240}
                step={20}
                value={iterations}
                onChange={(e) => setIterations(Number(e.target.value))}
                className="w-full accent-cyan-400 mt-1.5"
              />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={handleTrainModel}
                className="w-full py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Huấn luyện AI
              </button>
            </div>
          </div>

          {trainingStatus && (
            <div className="p-2.5 rounded-lg bg-emerald-950/50 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{trainingStatus}</span>
            </div>
          )}
        </div>
      )}

      {/* 5. MODEL COMPARISON & CONFUSION MATRIX */}
      {subTab === 'COMPARISON' && (
        <div className="bg-[#081326] border border-cyan-500/25 rounded-xl p-4 space-y-4">
          {trainedList.length === 0 ? (
            <div className="text-center py-6 text-slate-400 text-xs">
              Chưa có mô hình nào được huấn luyện trong phiên này. Hãy vào tab <strong>Huấn luyện Mô hình</strong> để chạy thực nghiệm trước khi so sánh (không hiển thị chỉ số giả).
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-slate-800 text-cyan-300">
                      <th className="py-1.5">Mô hình</th>
                      <th className="py-1.5">Accuracy</th>
                      <th className="py-1.5">Precision</th>
                      <th className="py-1.5">Recall</th>
                      <th className="py-1.5">F1-score</th>
                      <th className="py-1.5">PR-AUC</th>
                      <th className="py-1.5">Thời gian</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {trainedList.map((m) => (
                      <tr key={m.algoId} className="text-slate-200">
                        <td className="py-1.5 font-bold text-white">{m.algoName}</td>
                        <td className="py-1.5 font-mono">{m.accuracy}</td>
                        <td className="py-1.5 font-mono">{m.precision}</td>
                        <td className="py-1.5 font-mono">{m.recall}</td>
                        <td className="py-1.5 font-mono text-emerald-400 font-bold">{m.f1Score}</td>
                        <td className="py-1.5 font-mono text-cyan-300">{m.prAuc}</td>
                        <td className="py-1.5 font-mono">{m.trainingTimeMs} ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {activeTrainedResult && (
                <div className="bg-[#040B16] border border-slate-800 rounded-lg p-3 max-w-sm">
                  <div className="text-xs font-bold text-cyan-300 mb-2">
                    Confusion Matrix — {activeTrainedResult.algoName}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-center text-xs font-mono">
                    <div className="p-2 rounded bg-emerald-950/60 border border-emerald-500/40">
                      <div className="text-[10px] text-emerald-300">TP (Đúng Có)</div>
                      <div className="text-lg font-black text-white">{activeTrainedResult.confusionMatrix.tp}</div>
                    </div>
                    <div className="p-2 rounded bg-amber-950/60 border border-amber-500/40">
                      <div className="text-[10px] text-amber-300">FP (Báo nhầm)</div>
                      <div className="text-lg font-black text-white">{activeTrainedResult.confusionMatrix.fp}</div>
                    </div>
                    <div className="p-2 rounded bg-rose-950/60 border border-rose-500/40">
                      <div className="text-[10px] text-rose-300">FN (Bỏ sót)</div>
                      <div className="text-lg font-black text-white">{activeTrainedResult.confusionMatrix.fn}</div>
                    </div>
                    <div className="p-2 rounded bg-blue-950/60 border border-blue-500/40">
                      <div className="text-[10px] text-blue-300">TN (Đúng Không)</div>
                      <div className="text-lg font-black text-white">{activeTrainedResult.confusionMatrix.tn}</div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* 6. EXPERIMENT CENTER */}
      {subTab === 'EXPERIMENTS' && (
        <div className="bg-[#081326] border border-cyan-500/25 rounded-xl p-4">
          {experiments.length === 0 ? (
            <div className="text-center py-6 text-slate-400 text-xs">
              Chưa có thí nghiệm nào được lưu. Mỗi lần nhấn <strong>Huấn luyện AI</strong>, hệ thống sẽ tự động lưu nhật ký thí nghiệm tại đây.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] text-left">
                <thead>
                  <tr className="border-b border-slate-800 text-cyan-300">
                    <th className="py-1.5">Mã</th>
                    <th className="py-1.5">Mô hình</th>
                    <th className="py-1.5">Dataset</th>
                    <th className="py-1.5">Tham số</th>
                    <th className="py-1.5">Kết quả</th>
                    <th className="py-1.5">Ngày thực hiện</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {experiments.map((ex) => (
                    <tr key={ex.id} className="text-slate-300">
                      <td className="py-1.5 font-mono text-cyan-300">{ex.id}</td>
                      <td className="py-1.5 font-bold text-white">{ex.algoName}</td>
                      <td className="py-1.5">{ex.datasetName}</td>
                      <td className="py-1.5 font-mono">{ex.paramsSummary}</td>
                      <td className="py-1.5 font-mono text-emerald-400">Acc={ex.accuracy} · F1={ex.f1Score}</td>
                      <td className="py-1.5 font-mono">{ex.date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 7. PREDICTION VS ACTUAL */}
      {subTab === 'PRED_VS_ACTUAL' && (
        <div className="bg-[#081326] border border-cyan-500/25 rounded-xl p-4">
          {!activeTrainedResult ? (
            <div className="text-center py-6 text-slate-400 text-xs">
              Chưa có dữ liệu đối chiếu. Hãy huấn luyện mô hình trước để xem sai số dự báo vs thực tế trên tập kiểm tra.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="text-xs font-bold text-cyan-300">
                Đối chiếu Dự báo vs Quan sát Thực tế — {activeTrainedResult.algoName} ({activeTrainedResult.predictions.length} mẫu Test)
              </div>
              <div className="overflow-x-auto max-h-60">
                <table className="w-full text-[11px] text-left">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-1">Mẫu</th>
                      <th className="py-1">Thực tế (Actual)</th>
                      <th className="py-1">Xác suất AI</th>
                      <th className="py-1">Dự báo (Class)</th>
                      <th className="py-1">Sai số |y - ŷ|</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {activeTrainedResult.predictions.map((p) => (
                      <tr key={p.label} className="text-slate-300">
                        <td className="py-1 font-mono text-white">{p.label}</td>
                        <td className="py-1 font-mono">{p.actual}</td>
                        <td className="py-1 font-mono text-cyan-300">{p.predictedProb}</td>
                        <td className="py-1 font-mono">{p.predictedClass}</td>
                        <td className="py-1 font-mono text-amber-300">{p.error}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
