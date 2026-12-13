'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Cpu, Activity, HardDrive, Sparkles, X } from 'lucide-react';

export type LabZoneId =
  | 'LAB_3D'
  | 'MODELS'
  | 'DATASETS'
  | 'TRAINING'
  | 'EXPERIMENTS'
  | 'SIMULATION'
  | 'REPORT';

interface Lab3DCommandCenterProps {
  onNavigateZone: (zone: LabZoneId) => void;
  trainedCount: number;
  experimentCount: number;
}

const HOLOGRAM_STATIONS: {
  zone: Exclude<LabZoneId, 'LAB_3D'>;
  label: string;
  color: number;
  angle: number;
}[] = [
  { zone: 'MODELS', label: '02 · MODEL CENTER', color: 0x00f5d4, angle: -Math.PI * 0.72 },
  { zone: 'DATASETS', label: '03 · DATASET CENTER', color: 0x00bbf9, angle: -Math.PI * 0.44 },
  { zone: 'TRAINING', label: '04 · MODEL TRAINING', color: 0x9b5de5, angle: -Math.PI * 0.16 },
  { zone: 'EXPERIMENTS', label: '05 · EXPERIMENTS', color: 0x00f5d4, angle: Math.PI * 0.16 },
  { zone: 'SIMULATION', label: '06 · SIMULATION 3D', color: 0x00bbf9, angle: Math.PI * 0.44 },
  { zone: 'REPORT', label: '07 · RESEARCH REPORT', color: 0x9b5de5, angle: Math.PI * 0.72 },
];

export const Lab3DCommandCenter: React.FC<Lab3DCommandCenterProps> = ({
  onNavigateZone,
  trainedCount,
  experimentCount,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [showCoreModal, setShowCoreModal] = useState<boolean>(false);
  const [hoveredLabel, setHoveredLabel] = useState<string>('Nhấn vào Lõi AI trung tâm hoặc 6 Màn hình Hologram để mở phân khu');

  const onNavigateRef = useRef(onNavigateZone);
  onNavigateRef.current = onNavigateZone;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060b19);
    scene.fog = new THREE.FogExp2(0x060b19, 0.038);

    const w = container.clientWidth || 900;
    const h = container.clientHeight || 420;
    const camera = new THREE.PerspectiveCamera(48, w / h, 0.2, 90);
    camera.position.set(0, 5.4, 10.6);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.minDistance = 4.5;
    controls.maxDistance = 18;
    controls.target.set(0, 1.3, -0.5);

    // Ánh sáng Cyan (#00F5D4), Electric Blue (#00BBF9), Tím (#9B5DE5)
    scene.add(new THREE.AmbientLight(0x1e293b, 0.9));
    const cyanLight = new THREE.PointLight(0x00f5d4, 5.0, 20);
    cyanLight.position.set(0, 4.5, 0);
    scene.add(cyanLight);
    const blueLight = new THREE.PointLight(0x00bbf9, 4.0, 18);
    blueLight.position.set(-5, 3.5, 2);
    scene.add(blueLight);
    const purpleLight = new THREE.PointLight(0x9b5de5, 3.8, 18);
    purpleLight.position.set(5, 3.5, 2);
    scene.add(purpleLight);

    // Sàn lưới mạch điện tử phát sáng nhẹ
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(14, 48),
      new THREE.MeshStandardMaterial({ color: 0x060b19, roughness: 0.35, metalness: 0.75 })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const grid = new THREE.GridHelper(24, 24, 0x00f5d4, 0x0f2544);
    grid.position.y = 0.01;
    scene.add(grid);

    const clickable: THREE.Object3D[] = [];

    // Bàn điều khiển AI trung tâm
    const consoleTable = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 2.05, 0.75, 12),
      new THREE.MeshStandardMaterial({ color: 0x0b162c, metalness: 0.8, roughness: 0.25 })
    );
    consoleTable.position.set(0, 0.38, 0);
    scene.add(consoleTable);

    const ringGlow = new THREE.Mesh(
      new THREE.TorusGeometry(1.78, 0.035, 12, 64),
      new THREE.MeshBasicMaterial({ color: 0x00f5d4 })
    );
    ringGlow.rotation.x = Math.PI / 2;
    ringGlow.position.set(0, 0.77, 0);
    scene.add(ringGlow);

    // Lõi AI Trung tâm (Quả cầu năng lượng 3D xoay ở giữa phòng)
    const coreGroup = new THREE.Group();
    coreGroup.position.set(0, 2.15, 0);
    const aiCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.82, 2),
      new THREE.MeshStandardMaterial({
        color: 0x00f5d4,
        emissive: 0x00bbf9,
        emissiveIntensity: 0.75,
        wireframe: true,
      })
    );
    aiCore.userData = { type: 'CORE', label: 'Lõi AI Trung tâm — Nhấn để xem Tài nguyên & Trạng thái' };
    coreGroup.add(aiCore);
    clickable.push(aiCore);

    const innerSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 24, 24),
      new THREE.MeshStandardMaterial({
        color: 0x9b5de5,
        emissive: 0x00f5d4,
        emissiveIntensity: 0.9,
      })
    );
    innerSphere.userData = { type: 'CORE', label: 'Lõi AI Trung tâm — Nhấn để xem Tài nguyên & Trạng thái' };
    coreGroup.add(innerSphere);
    clickable.push(innerSphere);

    const coreRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.025, 10, 48),
      new THREE.MeshBasicMaterial({ color: 0x00bbf9 })
    );
    coreRing1.rotation.x = 1.05;
    coreGroup.add(coreRing1);

    const coreRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.32, 0.02, 10, 48),
      new THREE.MeshBasicMaterial({ color: 0x9b5de5 })
    );
    coreRing2.rotation.y = 0.85;
    coreGroup.add(coreRing2);
    scene.add(coreGroup);

    // 02 Mô hình địa hình 3D thu nhỏ đặt trên bệ (Cháy rừng & Ngập lụt)
    const buildMiniPedestal = (x: number, z: number, color: number, zone: LabZoneId, label: string) => {
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(1.05, 1.2, 0.72, 16),
        new THREE.MeshStandardMaterial({ color: 0x0f1d36, metalness: 0.75, roughness: 0.3 })
      );
      ped.position.set(x, 0.36, z);
      scene.add(ped);

      const holoTerrain = new THREE.Mesh(
        new THREE.ConeGeometry(0.75, 0.6, 8),
        new THREE.MeshBasicMaterial({ color, wireframe: true })
      );
      holoTerrain.position.set(x, 1.1, z);
      holoTerrain.userData = { type: 'ZONE', zone, label };
      scene.add(holoTerrain);
      clickable.push(holoTerrain);
      return holoTerrain;
    };

    const miniFire = buildMiniPedestal(-3.4, 2.1, 0xf97316, 'SIMULATION', 'Bệ Địa hình Cháy rừng 3D → Mở Simulation Room');
    const miniFlood = buildMiniPedestal(3.4, 2.1, 0x00bbf9, 'SIMULATION', 'Bệ Địa hình Ngập lụt 3D → Mở Simulation Room');

    // 6 Màn hình Hologram xung quanh
    const holoScreens: THREE.Mesh[] = [];
    HOLOGRAM_STATIONS.forEach((st) => {
      const radius = 5.8;
      const sx = Math.sin(st.angle) * radius;
      const sz = -Math.cos(st.angle) * radius - 0.3;

      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.9, 1.15),
        new THREE.MeshBasicMaterial({
          color: st.color,
          transparent: true,
          opacity: 0.32,
          side: THREE.DoubleSide,
        })
      );
      screen.position.set(sx, 2.1, sz);
      screen.lookAt(0, 2.0, 0);
      screen.userData = { type: 'ZONE', zone: st.zone, label: `Mở ${st.label}` };
      scene.add(screen);
      holoScreens.push(screen);
      clickable.push(screen);

      // Khung viền phát sáng cho màn hình
      const border = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.PlaneGeometry(1.94, 1.19)),
        new THREE.LineBasicMaterial({ color: st.color })
      );
      border.position.copy(screen.position);
      border.rotation.copy(screen.rotation);
      scene.add(border);
    });

    // Hạt dữ liệu (Data Particles) luân chuyển nhẹ
    const PARTICLE_COUNT = 180;
    const pPos = new Float32Array(PARTICLE_COUNT * 3);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 16;
      pPos[i * 3 + 1] = 0.4 + Math.random() * 4.8;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0x00f5d4,
      size: 0.08,
      transparent: true,
      opacity: 0.72,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    // Raycaster tương tác click & hover
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const getHit = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickable);
      return hits[0]?.object;
    };

    const onPointerMove = (ev: PointerEvent) => {
      const obj = getHit(ev);
      if (obj?.userData?.label) {
        setHoveredLabel(obj.userData.label);
        renderer.domElement.style.cursor = 'pointer';
      } else {
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onPointerDown = (ev: PointerEvent) => {
      const obj = getHit(ev);
      if (!obj?.userData) return;
      if (obj.userData.type === 'CORE') {
        setShowCoreModal(true);
      } else if (obj.userData.type === 'ZONE' && obj.userData.zone) {
        onNavigateRef.current(obj.userData.zone as LabZoneId);
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    const handleResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 900;
      const nh = container.clientHeight || 420;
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

      aiCore.rotation.y = t * 0.45;
      aiCore.rotation.x = Math.sin(t * 0.4) * 0.2;
      coreRing1.rotation.z = t * 0.65;
      coreRing2.rotation.x = -t * 0.55;
      miniFire.rotation.y = t * 0.5;
      miniFlood.rotation.y = -t * 0.5;
      particles.rotation.y = t * 0.03;

      holoScreens.forEach((s, i) => {
        s.position.y = 2.1 + Math.sin(t * 1.5 + i) * 0.06;
      });

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      controls.dispose();
      pGeo.dispose();
      pMat.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="space-y-3">
      <div className="relative rounded-xl border border-[#00F5D4]/35 bg-[#060B19] overflow-hidden shadow-2xl">
        <div className="h-[360px] sm:h-[430px] w-full" ref={mountRef} />

        {/* Thanh hướng dẫn tương tác 3D */}
        <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="bg-[#060B19]/85 backdrop-blur-md border border-[#00F5D4]/40 rounded-lg px-3 py-1.5 text-[11px] text-[#E2E8F0]">
            <span className="text-[#00F5D4] font-bold">PHÒNG LAB 3D:</span> {hoveredLabel}
          </div>
          <div className="flex gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={() => setShowCoreModal(true)}
              className="px-2.5 py-1 rounded-lg bg-[#9B5DE5]/25 hover:bg-[#9B5DE5]/40 text-[#E2E8F0] border border-[#9B5DE5]/60 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Cpu className="w-3.5 h-3.5 text-[#00F5D4]" /> Lõi AI Trung tâm
            </button>
          </div>
        </div>

        {/* Phím tắt 6 màn hình Hologram phía dưới */}
        <div className="p-2.5 bg-[#040812]/90 border-t border-[#00BBF9]/25 flex flex-wrap items-center justify-center gap-1.5">
          {HOLOGRAM_STATIONS.map((st) => (
            <button
              key={st.zone}
              type="button"
              onClick={() => onNavigateZone(st.zone)}
              className="px-2.5 py-1 rounded-lg bg-[#0B162C] hover:bg-[#132547] border border-[#00BBF9]/35 text-[11px] font-semibold text-[#E2E8F0] transition cursor-pointer"
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Modal Trạng thái Hệ thống & Tài nguyên Tính toán khi bấm vào Lõi AI */}
      {showCoreModal && (
        <div className="rounded-xl border border-[#00F5D4]/45 bg-[#0B162C] p-3.5 text-xs text-[#E2E8F0] space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="font-bold text-[#00F5D4] flex items-center gap-1.5 text-sm">
              <Sparkles className="w-4 h-4" />
              Trạng thái Hệ thống &amp; Tài nguyên Tính toán (AI Core)
            </div>
            <button
              type="button"
              onClick={() => setShowCoreModal(false)}
              className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
            <div className="p-2.5 rounded-lg bg-[#060B19] border border-slate-800">
              <div className="text-slate-400 flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5 text-[#00F5D4]" /> Chế độ Thực thi ML
              </div>
              <div className="font-bold text-white mt-0.5">Client-side JS Engine (60 FPS WebGL)</div>
              <div className="text-[10px] text-amber-300 mt-0.5">[CHẾ ĐỘ GIAO DIỆN / CHƯA KẾT NỐI API FASTAPI]</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#060B19] border border-slate-800">
              <div className="text-slate-400 flex items-center gap-1">
                <Activity className="w-3.5 h-3.5 text-[#00BBF9]" /> Mô hình đã huấn luyện
              </div>
              <div className="font-bold text-white mt-0.5">{trainedCount} / 5 kiến trúc</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Không tạo chỉ số giả trước khi chạy</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#060B19] border border-slate-800">
              <div className="text-slate-400 flex items-center gap-1">
                <HardDrive className="w-3.5 h-3.5 text-[#9B5DE5]" /> Hồ sơ Thực nghiệm
              </div>
              <div className="font-bold text-white mt-0.5">{experimentCount} thí nghiệm đã lưu</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Sẵn sàng xuất báo cáo 9 phần PDF/CSV</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

