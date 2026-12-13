'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { X, ShieldCheck, AlertTriangle, Sparkles, Droplets } from 'lucide-react';
import { useTelemetryStore } from '@/services/telemetryStore';

interface HoHa3DWaterModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HoHa3DWaterModal: React.FC<HoHa3DWaterModalProps> = ({ isOpen, onClose }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const { iotData, setIotData } = useTelemetryStore();
  const [nightView, setNightView] = useState<boolean>(false);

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
    scene.background = new THREE.Color(0x0c243c);
    scene.fog = new THREE.FogExp2(0x0c243c, 0.02);

    const w = container.clientWidth || 960;
    const h = container.clientHeight || 520;
    const camera = new THREE.PerspectiveCamera(44, w / h, 0.2, 130);
    camera.position.set(8.8, 6.8, 10.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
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
    controls.target.set(0, 0.8, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.47;

    const hemi = new THREE.HemisphereLight(0xbbe2ff, 0x1e293b, 0.9);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff5de, 2.1);
    sun.position.set(10, 15, 8);
    sun.castShadow = true;
    scene.add(sun);

    // Lòng hồ & bờ cỏ bao quanh Hồ Ea Súp Hạ
    const bankGeo = new THREE.RingGeometry(5.8, 12.5, 48);
    bankGeo.rotateX(-Math.PI / 2);
    const bank = new THREE.Mesh(
      bankGeo,
      new THREE.MeshStandardMaterial({ color: 0x1f5c35, roughness: 0.88 })
    );
    bank.position.y = 0.22;
    bank.receiveShadow = true;
    scene.add(bank);

    // Mặt nước Hồ Ea Súp Hạ trong xanh
    const lakeGeo = new THREE.CircleGeometry(6.2, 48);
    lakeGeo.rotateX(-Math.PI / 2);
    const lakeMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0284c7,
      emissiveIntensity: 0.25,
      roughness: 0.1,
      metalness: 0.35,
      transparent: true,
      opacity: 0.88,
    });
    const lake = new THREE.Mesh(lakeGeo, lakeMat);
    lake.position.y = 0.15;
    scene.add(lake);

    // Tháp thu nước sinh hoạt (Water Intake Tower) ở giữa hồ + cầu dẫn vào bờ
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.82, 2.2, 16),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 })
    );
    tower.position.set(0, 1.0, 0);
    tower.castShadow = true;
    scene.add(tower);

    const towerRoof = new THREE.Mesh(
      new THREE.ConeGeometry(0.85, 0.65, 16),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 })
    );
    towerRoof.position.set(0, 2.4, 0);
    scene.add(towerRoof);

    const towerBeacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 2.2 })
    );
    towerBeacon.position.set(0, 2.85, 0);
    scene.add(towerBeacon);

    const walkway = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.12, 6.5),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7 })
    );
    walkway.position.set(0, 1.15, -3.2);
    scene.add(walkway);

    // Trạm bơm xử lý nước sạch trên bờ Bắc
    const pumpHouse = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.2, 1.6),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 })
    );
    pumpHouse.position.set(0, 0.8, -6.8);
    pumpHouse.castShadow = true;
    scene.add(pumpHouse);

    // Hàng phao vàng bảo vệ vùng cấm nuôi trồng thủy sản lồng bè
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const buoy = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.8 })
      );
      buoy.position.set(Math.cos(a) * 3.4, 0.22, Math.sin(a) * 3.4);
      scene.add(buoy);
    }

    // Tàu tuần tra bảo vệ nguồn nước 3D
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.22, 1.05),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    boat.add(hull);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.25, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9 })
    );
    cabin.position.y = 0.2;
    boat.add(cabin);
    const searchlight = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 1.8, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.2, side: THREE.DoubleSide })
    );
    searchlight.rotation.x = Math.PI / 2;
    searchlight.position.set(0, 0.2, 1.35);
    boat.add(searchlight);
    scene.add(boat);

    // Lồng bè vi phạm 3D (chỉ hiện khi illegalCages > 0)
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
        new THREE.BoxGeometry(1.1, 0.14, 0.9),
        new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.7 })
      );
      raft.position.set(cx, 0.2, cz);
      cageGroup.add(raft);

      const alarm = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), cageBeaconMat);
      alarm.position.set(cx, 0.55, cz);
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

      scene.background = new THREE.Color(s.nightView ? 0x040b18 : 0x0c243c);
      sun.intensity = s.nightView ? 0.65 : 2.1;

      lake.position.y = 0.14 + Math.sin(t * 2.0) * 0.015;
      lakeMat.color.setHex(s.illegalCages > 0 ? 0x0e7490 : 0x06b6d4);

      // Tàu tuần tra chạy vòng quanh tháp thu nước
      const bx = Math.cos(t * 0.45) * 4.4;
      const bz = Math.sin(t * 0.45) * 4.4;
      boat.position.set(bx, 0.22, bz);
      boat.rotation.y = -t * 0.45;

      cageGroup.visible = s.illegalCages > 0;
      cageBeaconMat.emissiveIntensity = 1.6 + Math.sin(t * 9) * 1.4;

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
                  <Sparkles className="w-3 h-3" /> 3D Water Protection
                </span>
              </h2>
              <p className="text-[11px] text-sky-100">
                Tháp thu nước sinh hoạt • Trạm bơm • Phao vùng cấm • Tàu tuần tra 3D • Quy tắc bất biến: Cấm lồng bè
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
            <button onClick={onClose} className="p-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="relative flex-1 min-h-[380px] sm:min-h-[470px] bg-slate-950">
          <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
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

