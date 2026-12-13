'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X, RotateCcw, ZoomIn, ZoomOut, Play, Pause, Box, Waves, Flame } from 'lucide-react';
import { useTelemetryStore } from '@/services/telemetryStore';

interface EaSup3DTerrainModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface Point3D {
  x: number;
  y: number; // elevation
  z: number;
}

export const EaSup3DTerrainModal: React.FC<EaSup3DTerrainModalProps> = ({ isOpen, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { iotData, hydraulicModel, updateHoThuongElevation } = useTelemetryStore();

  const [yaw, setYaw] = useState<number>(-0.62);
  const [pitch, setPitch] = useState<number>(0.48);
  const [zoom, setZoom] = useState<number>(1.05);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    if (!isOpen || !autoRotate) return;
    let raf = 0;
    const tick = () => {
      setYaw((y) => y + 0.005);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isOpen, autoRotate]);

  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animFrame = 0;

    const renderScene = (timeMs: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
      }

      const w = canvas.width;
      const h = canvas.height;
      ctx.save();
      ctx.scale(dpr, dpr);
      const vw = rect.width;
      const vh = rect.height;

      // Nền bầu trời nghiên cứu 3D
      const skyGrad = ctx.createLinearGradient(0, 0, 0, vh);
      skyGrad.addColorStop(0, '#091B3A');
      skyGrad.addColorStop(0.55, '#0F3057');
      skyGrad.addColorStop(1, '#164E63');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, vw, vh);

      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);
      const scale = Math.min(vw, vh) * 0.032 * zoom;

      const project = (p: Point3D): { x: number; y: number; depth: number } => {
        const rx = p.x * cosY - p.z * sinY;
        const rz = p.x * sinY + p.z * cosY;
        const ry = p.y * cosP - rz * sinP;
        const depth = p.y * sinP + rz * cosP;
        const persp = 42 / Math.max(12, 42 - depth * 0.45);
        return {
          x: vw * 0.5 + rx * scale * persp,
          y: vh * 0.56 - ry * scale * persp,
          depth,
        };
      };

      // Hàm độ cao địa hình Ea Súp (x: -10..10 Đông->Tây, z: -10..10 Bắc->Nam)
      // Phía Đông (x > 2) là lòng Hồ Ea Súp Thượng cao hơn; x ~ 1.5 là đập; x < 1.5 là hạ du & Hồ Hạ; z > 3 là đồi rừng TK-293
      const getTerrainHeight = (gx: number, gz: number): number => {
        let elev = 0.6;
        // Dãy đồi rừng khộp Tiểu khu 293 ở phía Nam-Tây (z > 3.5)
        if (gz > 2.5) {
          const hill = Math.sin((gx + 4) * 0.45) * 0.8 + Math.cos(gz * 0.5) * 0.6;
          elev += Math.max(0, (gz - 2.5) * 0.72 + hill * 0.5);
        }
        // Lòng chảo Hồ Ea Súp Thượng ở phía Đông (x > 2)
        if (gx > 2.2) {
          const basinDepth = Math.exp(-Math.pow((gz + 1) / 4.2, 2)) * 1.4;
          elev += 2.2 - basinDepth;
          // Bờ núi thượng nguồn sát biên phải
          if (gx > 7.5) elev += (gx - 7.5) * 1.1;
        } else if (gx >= 1.2 && gx <= 2.2) {
          // Thân đập chính Hồ Ea Súp Thượng
          elev = Math.abs(gz + 1) < 3.6 ? 3.55 : 3.9;
        } else {
          // Vùng hạ du sông Ea Súp & Hồ Ea Súp Hạ (x < 1.2)
          const riverChannel = Math.exp(-Math.pow((gz + 0.5 + gx * 0.25) / 1.8, 2)) * 1.1;
          elev = 1.15 - riverChannel + Math.max(0, -gz - 4) * 0.28;
        }
        return elev;
      };

      // Tính mực nước 3D chuẩn hóa từ cao trình thực tế (205.40 -> 219.80m)
      const normZ = Math.max(0, Math.min(1, (iotData.hoThuong.elevation - 214.0) / (219.8 - 214.0)));
      const upperWaterY = 1.65 + normZ * 1.85; // Dâng tới gần đỉnh đập 3.55
      const floodRatio = Math.min(1, hydraulicModel.totalFloodedAreaHa / 2547.26);
      const lowerWaterY = 0.35 + floodRatio * 0.95;

      const isFireAlert = iotData.tk293.temperature > 45 || iotData.tk293.smokeCo > 50;

      // Vẽ lưới địa hình 3D (20x20 ô)
      const gridMin = -9;
      const gridMax = 9;
      const step = 1;
      const quads: Array<{
        pts: Array<{ x: number; y: number }>;
        depth: number;
        fill: string;
        stroke: string;
      }> = [];

      for (let gx = gridMin; gx < gridMax; gx += step) {
        for (let gz = gridMin; gz < gridMax; gz += step) {
          const p1 = { x: gx, y: getTerrainHeight(gx, gz), z: gz };
          const p2 = { x: gx + step, y: getTerrainHeight(gx + step, gz), z: gz };
          const p3 = { x: gx + step, y: getTerrainHeight(gx + step, gz + step), z: gz + step };
          const p4 = { x: gx, y: getTerrainHeight(gx, gz + step), z: gz + step };

          const avgH = (p1.y + p2.y + p3.y + p4.y) / 4;
          const pr1 = project(p1);
          const pr2 = project(p2);
          const pr3 = project(p3);
          const pr4 = project(p4);
          const avgDepth = (pr1.depth + pr2.depth + pr3.depth + pr4.depth) / 4;

          let fill = '#2D6A4F';
          let stroke = 'rgba(255,255,255,0.12)';

          if (gx >= 1.0 && gx <= 2.2 && Math.abs(gz + 1) < 4.0) {
            // Đập chính bê tông / đất
            fill = '#94A3B8';
            stroke = 'rgba(15,23,42,0.35)';
          } else if (gz > 3.2) {
            // Lâm phần Tiểu khu 293
            fill = isFireAlert ? '#DC2626' : '#1B4332';
          } else if (gx > 2.2 && avgH < upperWaterY + 0.15) {
            // Lòng Hồ Ea Súp Thượng
            fill = '#0284C7';
            stroke = 'rgba(186,230,253,0.35)';
          } else if (gx < 1.0 && avgH < lowerWaterY + 0.12) {
            // Dòng sông & vùng ngập hạ du
            fill = floodRatio > 0.25 ? '#0EA5E9' : '#0369A1';
            stroke = 'rgba(186,230,253,0.3)';
          } else if (avgH > 2.8) {
            fill = '#40916C';
          }

          quads.push({
            pts: [pr1, pr2, pr3, pr4],
            depth: avgDepth,
            fill,
            stroke,
          });
        }
      }

      // Sắp xếp theo độ sâu (Painter's algorithm)
      quads.sort((a, b) => a.depth - b.depth);
      for (const q of quads) {
        ctx.beginPath();
        ctx.moveTo(q.pts[0].x, q.pts[0].y);
        ctx.lineTo(q.pts[1].x, q.pts[1].y);
        ctx.lineTo(q.pts[2].x, q.pts[2].y);
        ctx.lineTo(q.pts[3].x, q.pts[3].y);
        ctx.closePath();
        ctx.fillStyle = q.fill;
        ctx.fill();
        ctx.strokeStyle = q.stroke;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      // Hiệu ứng dòng nước xả tràn khi Q > 0
      if (iotData.hoThuong.discharge > 0) {
        const waveShift = (timeMs * 0.004) % 1;
        for (let i = 0; i < 4; i++) {
          const sx = 1.4 - ((i * 0.25 + waveShift) % 1) * 1.1;
          const sp1 = project({ x: sx, y: upperWaterY - (1.4 - sx) * 0.9, z: -1.2 });
          const sp2 = project({ x: sx - 0.35, y: upperWaterY - (1.75 - sx) * 0.9, z: -0.6 });
          ctx.beginPath();
          ctx.moveTo(sp1.x, sp1.y);
          ctx.lineTo(sp2.x, sp2.y);
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
          ctx.lineWidth = iotData.hoThuong.discharge >= 600 ? 4 : 2;
          ctx.stroke();
        }
      }

      // Vẽ các nhãn địa danh 3D
      const landmarks: Array<{ label: string; pos: Point3D; color: string }> = [
        {
          label: `Hồ Thượng (${iotData.hoThuong.elevation}m • ${iotData.hoThuong.discharge}m³/s)`,
          pos: { x: 5.2, y: upperWaterY + 0.9, z: -1.0 },
          color: '#38BDF8',
        },
        {
          label: `Đập & Tràn xả lũ`,
          pos: { x: 1.7, y: 4.1, z: -1.0 },
          color: '#F8FAFC',
        },
        {
          label: `Hồ Hạ (${iotData.hoHa.capacityPct}%)`,
          pos: { x: -2.0, y: 1.8, z: -1.5 },
          color: '#7DD3FC',
        },
        {
          label: `Hạ du 9 thôn (${hydraulicModel.totalFloodedAreaHa} ha ngập)`,
          pos: { x: -5.8, y: lowerWaterY + 1.1, z: -0.5 },
          color: hydraulicModel.totalFloodedAreaHa > 0 ? '#FCA5A5' : '#86EFAC',
        },
        {
          label: `Rừng TK-293 (${iotData.tk293.temperature}°C)`,
          pos: { x: -1.5, y: 4.4, z: 6.5 },
          color: isFireAlert ? '#FCA5A5' : '#6EE7B7',
        },
      ];

      ctx.font = 'bold 11px sans-serif';
      for (const lm of landmarks) {
        const p = project(lm.pos);
        const tw = ctx.measureText(lm.label).width;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.beginPath();
        ctx.roundRect(p.x - tw / 2 - 6, p.y - 11, tw + 12, 18, 6);
        ctx.fill();
        ctx.fillStyle = lm.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lm.label, p.x, p.y - 2);
      }

      ctx.restore();
      animFrame = requestAnimationFrame(renderScene);
    };

    animFrame = requestAnimationFrame(renderScene);
    return () => cancelAnimationFrame(animFrame);
  }, [isOpen, yaw, pitch, zoom, iotData, hydraulicModel]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[9990] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="bg-white border-2 border-[#0A4393] rounded-2xl max-w-5xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[94vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0A4393] to-[#15803D] text-white px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Box className="w-5 h-5 text-sky-300 shrink-0" />
            <div>
              <h3 className="text-sm sm:text-base font-extrabold">
                MÔ HÌNH 3D ĐỊA HÌNH &amp; THỦY VĂN LƯU VỰC XÃ EA SÚP
              </h3>
              <p className="text-[11px] text-blue-100">
                Kéo chuột hoặc vuốt để xoay 360° • Cuộn để phóng to/thu nhỏ • Đồng bộ thời gian thực với dữ liệu thủy văn &amp; TK-293
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/20 text-white cursor-pointer"
            aria-label="Đóng Mô hình 3D"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Canvas 3D */}
        <div className="relative w-full h-[340px] sm:h-[430px] bg-slate-900 select-none">
          <canvas
            ref={canvasRef}
            className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
            onPointerDown={(e) => {
              dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
              (e.target as HTMLElement).setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.active) return;
              const dx = e.clientX - dragRef.current.lastX;
              const dy = e.clientY - dragRef.current.lastY;
              dragRef.current.lastX = e.clientX;
              dragRef.current.lastY = e.clientY;
              setYaw((y) => y + dx * 0.008);
              setPitch((p) => Math.max(0.15, Math.min(1.25, p + dy * 0.008)));
            }}
            onPointerUp={() => {
              dragRef.current.active = false;
            }}
            onWheel={(e) => {
              e.preventDefault();
              setZoom((z) => Math.max(0.6, Math.min(2.0, z - e.deltaY * 0.001)));
            }}
          />

          {/* Camera Controls */}
          <div className="absolute top-3 right-3 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-white text-[11px] font-bold flex items-center gap-1 border border-white/20 cursor-pointer"
            >
              {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{autoRotate ? 'Dừng xoay' : 'Tự xoay'}</span>
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.0, z + 0.15))}
              className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-white border border-white/20 cursor-pointer"
              title="Phóng to"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.6, z - 0.15))}
              className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-white border border-white/20 cursor-pointer"
              title="Thu nhỏ"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setYaw(-0.62);
                setPitch(0.48);
                setZoom(1.05);
              }}
              className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-white border border-white/20 cursor-pointer"
              title="Đặt lại góc nhìn"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Footer Điều khiển mô phỏng mực nước 3D trực tiếp */}
        <div className="p-3.5 bg-[#F4F8FD] border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-bold text-[#0A4393] flex items-center gap-1">
              <Waves className="w-4 h-4" />
              <span>Hồ Thượng: {iotData.hoThuong.elevation}m ({iotData.hoThuong.discharge} m³/s)</span>
            </span>
            <span className="font-bold text-[#15803D] flex items-center gap-1">
              <Flame className="w-4 h-4 text-orange-600" />
              <span>TK-293: {iotData.tk293.temperature}°C</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-600">Thử mực nước 3D:</span>
            {[
              { lvl: 216.30, label: '216.30m (An toàn)' },
              { lvl: 217.54, label: '217.54m (BĐ I)' },
              { lvl: 217.85, label: '217.85m (BĐ III)' },
              { lvl: 218.62, label: '218.62m (Lũ P=1%)' },
            ].map((m) => (
              <button
                key={m.lvl}
                type="button"
                onClick={() => updateHoThuongElevation(m.lvl)}
                className={`px-2 py-1 rounded-lg font-mono font-bold text-[11px] border cursor-pointer transition-all ${
                  Math.abs(iotData.hoThuong.elevation - m.lvl) < 0.05
                    ? 'bg-[#0A4393] text-white border-[#0A4393]'
                    : 'bg-white text-[#0A4393] border-[#0A4393]/30 hover:bg-[#E1EFFF]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

