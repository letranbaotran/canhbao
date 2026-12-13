'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Play,
  Pause,
  Box,
  Waves,
  Flame,
  Compass,
  Camera,
} from 'lucide-react';
import { useTelemetryStore } from '@/services/telemetryStore';

interface EaSup3DTerrainModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function lerpColor(c1: [number, number, number], c2: [number, number, number], t: number): string {
  const k = Math.max(0, Math.min(1, t));
  const r = Math.round(c1[0] + (c2[0] - c1[0]) * k);
  const g = Math.round(c1[1] + (c2[1] - c1[1]) * k);
  const b = Math.round(c1[2] + (c2[2] - c1[2]) * k);
  return `rgb(${r},${g},${b})`;
}

export const EaSup3DTerrainModal: React.FC<EaSup3DTerrainModalProps> = ({ isOpen, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { iotData, hydraulicModel, scenarioId, updateHoThuongElevation, applyMikeFloodScenario } =
    useTelemetryStore();

  const [yaw, setYaw] = useState<number>(-0.72);
  const [pitch, setPitch] = useState<number>(0.52);
  const [zoom, setZoom] = useState<number>(1.08);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [activePreset, setActivePreset] = useState<'ALL' | 'DAM' | 'DOWNSTREAM' | 'FOREST'>('ALL');
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const applyCameraPreset = (preset: 'ALL' | 'DAM' | 'DOWNSTREAM' | 'FOREST') => {
    setActivePreset(preset);
    setAutoRotate(false);
    if (preset === 'ALL') {
      setYaw(-0.72);
      setPitch(0.52);
      setZoom(1.08);
    } else if (preset === 'DAM') {
      setYaw(-0.35);
      setPitch(0.42);
      setZoom(1.48);
    } else if (preset === 'DOWNSTREAM') {
      setYaw(-1.05);
      setPitch(0.58);
      setZoom(1.38);
    } else if (preset === 'FOREST') {
      setYaw(0.45);
      setPitch(0.46);
      setZoom(1.35);
    }
  };

  useEffect(() => {
    if (!isOpen || !autoRotate) return;
    let raf = 0;
    const tick = () => {
      setYaw((y) => y + 0.004);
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
    const sunDir = normalize({ x: 0.55, y: 0.78, z: -0.35 });

    // Tọa độ chuẩn hóa theo bản đồ thực tế Ea Súp:
    // X: Tây (-11) -> Đông (+11) | Z: Bắc (-11) -> Nam (+11)
    // Hồ Ea Súp Thượng ở Đông-Nam (x: 3..10, z: -2..5)
    // Đập chính nằm ở x ~ 2.5, z ~ -2.5..3.5
    // Sông Ea Súp chảy từ Đập (2.5, 0.2) -> Hồ Hạ (-1.5, -1.8) -> Hồ Trung Chuyển (-3.5, -3.5) -> Hạ du (-9.5, -8.5)
    // Rừng khộp TK-293 nằm ở phía Nam (z: 4.5..10.5, x: -7..3)
    const getTerrainHeight = (gx: number, gz: number): number => {
      // Nền đồng bằng dốc nhẹ từ Đông-Nam xuống Tây-Bắc
      let h = 1.45 + gx * 0.06 + gz * 0.04;

      // 1. Dãy đồi rừng khộp Tiểu khu 293 (phía Nam)
      const forestDist = Math.hypot((gx + 1.5) / 5.5, (gz - 7.5) / 3.2);
      if (forestDist < 1.35) {
        const ridge = Math.max(0, 1 - forestDist / 1.35);
        h += ridge * 2.8 + Math.sin(gx * 0.7) * Math.cos(gz * 0.6) * 0.35 * ridge;
      }

      // 2. Dãy núi thượng nguồn phía Đông-Bắc & Đông-Nam ôm lấy lòng Hồ Thượng
      if (gx > 6.5) {
        h += (gx - 6.5) * 0.48 + Math.sin(gz * 0.5) * 0.25;
      }

      // 3. Lòng chảo Hồ Ea Súp Thượng (x: 2.8..8.8, z: -2.2..3.8)
      const upperBasin = Math.hypot((gx - 5.6) / 3.2, (gz - 0.6) / 3.1);
      if (upperBasin < 1.15) {
        h -= (1 - upperBasin / 1.15) * 1.45;
      }

      // 4. Lòng Hồ Ea Súp Hạ (x: -2.5..-0.2, z: -3.0..-0.8)
      const lowerBasin = Math.hypot((gx + 1.3) / 1.5, (gz + 1.8) / 1.3);
      if (lowerBasin < 1.1) {
        h -= (1 - lowerBasin / 1.1) * 0.85;
      }

      // 5. Lòng dẫn Sông Ea Súp chảy chéo từ Đập (2.4, 0.2) qua (-9, -7.5)
      if (gx < 2.4) {
        const riverLineZ = -0.3 + (gx - 2.4) * 0.62;
        const distToRiver = Math.abs(gz - riverLineZ);
        if (distToRiver < 2.2) {
          h -= Math.exp(-Math.pow(distToRiver / 1.05, 2)) * 0.78;
        }
      }

      return Math.max(0.25, h);
    };

    const renderScene = (timeMs: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (
        canvas.width !== Math.round(rect.width * dpr) ||
        canvas.height !== Math.round(rect.height * dpr)
      ) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
      }

      const vw = rect.width;
      const vh = rect.height;
      ctx.save();
      ctx.scale(dpr, dpr);

      // Bầu trời gradient khí quyển
      const sky = ctx.createLinearGradient(0, 0, 0, vh);
      sky.addColorStop(0, '#040B1C');
      sky.addColorStop(0.5, '#0A254D');
      sky.addColorStop(1, '#103B5C');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, vw, vh);

      // Hiệu ứng quầng sáng khí quyển
      const glow = ctx.createRadialGradient(vw * 0.75, vh * 0.2, 10, vw * 0.75, vh * 0.2, vw * 0.55);
      glow.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
      glow.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, vw, vh);

      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);
      const scale = Math.min(vw, vh) * 0.032 * zoom;

      const project = (p: Vec3): { x: number; y: number; depth: number } => {
        const rx = p.x * cosY - p.z * sinY;
        const rz = p.x * sinY + p.z * cosY;
        const ry = p.y * cosP - rz * sinP;
        const depth = p.y * sinP + rz * cosP;
        const persp = 48 / Math.max(14, 48 - depth * 0.55);
        return {
          x: vw * 0.5 + rx * scale * persp,
          y: vh * 0.58 - ry * scale * persp,
          depth,
        };
      };

      // Mực nước 3D chuẩn hóa theo thực tế
      const zNorm = Math.max(0, Math.min(1, (iotData.hoThuong.elevation - 213.5) / (219.8 - 213.5)));
      const upperWaterY = 1.45 + zNorm * 1.45; // Mực nước Hồ Thượng
      const floodRatio = Math.min(1, hydraulicModel.totalFloodedAreaHa / 2547.26);
      const lowerRiverWaterY = 0.72 + floodRatio * 0.85; // Mực nước sông & ngập hạ du
      const isFireAlert = iotData.tk293.temperature > 45 || iotData.tk293.smokeCo > 50;

      const gridMin = -10;
      const gridMax = 10;
      const step = 0.8;

      interface DrawPoly {
        pts: Array<{ x: number; y: number }>;
        depth: number;
        fill: string;
        stroke?: string;
        lineWidth?: number;
      }

      const polygons: DrawPoly[] = [];

      // 1. Vẽ khối địa hình + ánh sáng Phong + lớp nước bán trong suốt
      for (let gx = gridMin; gx < gridMax - 0.01; gx += step) {
        for (let gz = gridMin; gz < gridMax - 0.01; gz += step) {
          const x1 = Number(gx.toFixed(2));
          const x2 = Number((gx + step).toFixed(2));
          const z1 = Number(gz.toFixed(2));
          const z2 = Number((gz + step).toFixed(2));

          const p1: Vec3 = { x: x1, y: getTerrainHeight(x1, z1), z: z1 };
          const p2: Vec3 = { x: x2, y: getTerrainHeight(x2, z1), z: z1 };
          const p3: Vec3 = { x: x2, y: getTerrainHeight(x2, z2), z: z2 };
          const p4: Vec3 = { x: x1, y: getTerrainHeight(x1, z2), z: z2 };

          const n = normalize(cross(sub(p2, p1), sub(p4, p1)));
          const light = Math.max(0.28, Math.min(1.0, n.x * sunDir.x + n.y * sunDir.y + n.z * sunDir.z));
          const avgH = (p1.y + p2.y + p3.y + p4.y) / 4;

          const pr1 = project(p1);
          const pr2 = project(p2);
          const pr3 = project(p3);
          const pr4 = project(p4);
          const avgDepth = (pr1.depth + pr2.depth + pr3.depth + pr4.depth) / 4;

          // Tô màu đất/rừng theo độ cao & ánh sáng
          let baseRgb: [number, number, number] = [45, 106, 79]; // Đồng bằng xanh
          if (z1 > 4.0 && x1 < 3.5) {
            baseRgb = isFireAlert ? [185, 28, 28] : [27, 67, 50]; // Rừng khộp TK-293
          } else if (avgH > 2.6) {
            baseRgb = [64, 145, 108]; // Đồi cao
          } else if (avgH < 1.1) {
            baseRgb = [92, 130, 88]; // Bãi bồi ven sông
          }

          const shaded = lerpColor([14, 28, 24], baseRgb, 0.35 + light * 0.65);

          polygons.push({
            pts: [pr1, pr2, pr3, pr4],
            depth: avgDepth,
            fill: shaded,
            stroke: 'rgba(255,255,255,0.06)',
            lineWidth: 0.5,
          });

          // Lớp nước Hồ Thượng (phía Đông đập x >= 2.5)
          if (x1 >= 2.4 && z1 >= -2.5 && z2 <= 4.0 && avgH < upperWaterY) {
            const wPts = [
              project({ x: x1, y: upperWaterY, z: z1 }),
              project({ x: x2, y: upperWaterY, z: z1 }),
              project({ x: x2, y: upperWaterY, z: z2 }),
              project({ x: x1, y: upperWaterY, z: z2 }),
            ];
            const ripple = Math.sin(timeMs * 0.003 + x1 * 0.8 + z1 * 0.6) * 0.5 + 0.5;
            polygons.push({
              pts: wPts,
              depth: (wPts[0].depth + wPts[1].depth + wPts[2].depth + wPts[3].depth) / 4 + 0.05,
              fill: `rgba(14, 165, 233, ${0.72 + ripple * 0.16})`,
              stroke: 'rgba(224, 242, 254, 0.25)',
              lineWidth: 0.5,
            });
          }

          // Lớp nước Hồ Hạ & Vùng ngập hạ du (phía Tây đập x < 2.2)
          if (x2 <= 2.2 && avgH < lowerRiverWaterY) {
            const isDeepFlood = lowerRiverWaterY - avgH > 0.55;
            const wPts = [
              project({ x: x1, y: lowerRiverWaterY, z: z1 }),
              project({ x: x2, y: lowerRiverWaterY, z: z1 }),
              project({ x: x2, y: lowerRiverWaterY, z: z2 }),
              project({ x: x1, y: lowerRiverWaterY, z: z2 }),
            ];
            polygons.push({
              pts: wPts,
              depth: (wPts[0].depth + wPts[1].depth + wPts[2].depth + wPts[3].depth) / 4 + 0.05,
              fill:
                floodRatio > 0.15
                  ? isDeepFlood
                    ? 'rgba(2, 132, 199, 0.82)'
                    : 'rgba(56, 189, 248, 0.65)'
                  : 'rgba(3, 105, 161, 0.78)',
              stroke: 'rgba(186, 230, 253, 0.22)',
              lineWidth: 0.4,
            });
          }
        }
      }

      // 2. Vẽ Thành Cắt Địa Tầng 3D (Terrain Skirt) tạo khối Sa Bàn
      const baseDepthY = -0.8;
      const drawSkirtEdge = (coords: Array<[number, number]>, shade: string) => {
        for (let i = 0; i < coords.length - 1; i++) {
          const [ax, az] = coords[i];
          const [bx, bz] = coords[i + 1];
          const pTopA = project({ x: ax, y: getTerrainHeight(ax, az), z: az });
          const pTopB = project({ x: bx, y: getTerrainHeight(bx, bz), z: bz });
          const pBotB = project({ x: bx, y: baseDepthY, z: bz });
          const pBotA = project({ x: ax, y: baseDepthY, z: az });
          polygons.push({
            pts: [pTopA, pTopB, pBotB, pBotA],
            depth: (pTopA.depth + pTopB.depth + pBotA.depth + pBotB.depth) / 4 - 0.1,
            fill: shade,
            stroke: 'rgba(15, 23, 42, 0.4)',
            lineWidth: 0.6,
          });
        }
      };

      const edgeCoordsNegZ: Array<[number, number]> = [];
      const edgeCoordsPosZ: Array<[number, number]> = [];
      const edgeCoordsNegX: Array<[number, number]> = [];
      const edgeCoordsPosX: Array<[number, number]> = [];
      for (let v = gridMin; v <= gridMax + 0.01; v += step) {
        const cv = Number(v.toFixed(2));
        edgeCoordsNegZ.push([cv, gridMin]);
        edgeCoordsPosZ.push([cv, gridMax - 0.4]);
        edgeCoordsNegX.push([gridMin, cv]);
        edgeCoordsPosX.push([gridMax - 0.4, cv]);
      }
      drawSkirtEdge(edgeCoordsNegZ, '#4A3222');
      drawSkirtEdge(edgeCoordsPosZ, '#5C3D2E');
      drawSkirtEdge(edgeCoordsNegX, '#3E2723');
      drawSkirtEdge(edgeCoordsPosX, '#6D4C41');

      // 3. Công trình Đập chính & 3 Cửa Van Tràn Hồ Ea Súp Thượng (x: 2.0..2.6, z: -2.2..3.2)
      const damH = 3.25;
      const damSegments = [
        { z1: -2.2, z2: -0.6, isGate: false },
        { z1: -0.6, z2: 1.0, isGate: true }, // Khu vực 3 cửa van tràn
        { z1: 1.0, z2: 3.2, isGate: false },
      ];
      for (const seg of damSegments) {
        const dx1 = 2.05;
        const dx2 = 2.55;
        const topY = seg.isGate ? damH - 0.35 : damH;
        const corners = [
          { x: dx1, y: topY, z: seg.z1 },
          { x: dx2, y: topY, z: seg.z1 },
          { x: dx2, y: topY, z: seg.z2 },
          { x: dx1, y: topY, z: seg.z2 },
          { x: dx1, y: 0.9, z: seg.z1 },
          { x: dx2, y: 0.9, z: seg.z1 },
          { x: dx2, y: 0.9, z: seg.z2 },
          { x: dx1, y: 0.9, z: seg.z2 },
        ].map(project);

        const damColor = seg.isGate ? '#E2E8F0' : '#94A3B8';
        const wallColor = seg.isGate ? '#CBD5E1' : '#64748B';
        // Mặt trên đập
        polygons.push({
          pts: [corners[0], corners[1], corners[2], corners[3]],
          depth: (corners[0].depth + corners[2].depth) / 2 + 0.15,
          fill: damColor,
          stroke: '#334155',
          lineWidth: 1,
        });
        // Mặt trước (phía hạ lưu)
        polygons.push({
          pts: [corners[0], corners[3], corners[7], corners[4]],
          depth: (corners[0].depth + corners[7].depth) / 2 + 0.12,
          fill: wallColor,
          stroke: '#334155',
          lineWidth: 0.8,
        });
        // Mặt sau (phía thượng lưu)
        polygons.push({
          pts: [corners[1], corners[2], corners[6], corners[5]],
          depth: (corners[1].depth + corners[6].depth) / 2 + 0.12,
          fill: wallColor,
          stroke: '#334155',
          lineWidth: 0.8,
        });
      }

      // 4. Cây rừng khộp 3D trên đồi Tiểu khu 293
      const treeSpots: Array<[number, number]> = [
        [-4.5, 6.2],
        [-3.0, 7.8],
        [-1.2, 6.8],
        [0.4, 8.2],
        [-2.2, 5.5],
        [1.5, 6.9],
        [-5.2, 7.9],
        [-0.2, 5.8],
      ];
      for (const [tx, tz] of treeSpots) {
        const ty = getTerrainHeight(tx, tz);
        const top = project({ x: tx, y: ty + 1.05, z: tz });
        const b1 = project({ x: tx - 0.35, y: ty + 0.15, z: tz - 0.2 });
        const b2 = project({ x: tx + 0.35, y: ty + 0.15, z: tz - 0.2 });
        const b3 = project({ x: tx, y: ty + 0.15, z: tz + 0.38 });
        polygons.push({
          pts: [top, b1, b2],
          depth: top.depth + 0.1,
          fill: isFireAlert ? '#EF4444' : '#15803D',
          stroke: isFireAlert ? '#7F1D1D' : '#052E16',
          lineWidth: 0.6,
        });
        polygons.push({
          pts: [top, b2, b3],
          depth: top.depth + 0.1,
          fill: isFireAlert ? '#DC2626' : '#166534',
          stroke: isFireAlert ? '#7F1D1D' : '#052E16',
          lineWidth: 0.6,
        });
      }

      // 5. Cụm Thôn hạ du 3D (Thôn Đoàn Kết, Thôn 5-8, Thôn Bình Lợi)
      const villageNodes: Array<{ name: string; x: number; z: number }> = [
        { name: 'T. Đoàn Kết', x: -3.4, z: -2.8 },
        { name: 'Thôn 5 & 6', x: -5.2, z: -4.2 },
        { name: 'Thôn 7 & 8', x: -7.0, z: -5.8 },
        { name: 'T. Bình Lợi', x: -8.6, z: -7.2 },
      ];
      const isFloodWarn = iotData.hoThuong.discharge >= 100 || hydraulicModel.totalFloodedAreaHa > 0;
      const isFloodCrit = iotData.hoThuong.discharge >= 600;

      for (const vn of villageNodes) {
        const vy = getTerrainHeight(vn.x, vn.z);
        const hBox = 0.48;
        const c1 = project({ x: vn.x - 0.3, y: vy + hBox, z: vn.z - 0.3 });
        const c2 = project({ x: vn.x + 0.3, y: vy + hBox, z: vn.z - 0.3 });
        const c3 = project({ x: vn.x + 0.3, y: vy + hBox, z: vn.z + 0.3 });
        const c4 = project({ x: vn.x - 0.3, y: vy + hBox, z: vn.z + 0.3 });
        polygons.push({
          pts: [c1, c2, c3, c4],
          depth: c1.depth + 0.25,
          fill: isFloodCrit ? '#EF4444' : isFloodWarn ? '#F59E0B' : '#F8FAFC',
          stroke: '#0F172A',
          lineWidth: 1,
        });
      }

      // Sắp xếp toàn bộ đa giác theo độ sâu (Painter's Algorithm)
      polygons.sort((a, b) => a.depth - b.depth);
      for (const poly of polygons) {
        ctx.beginPath();
        ctx.moveTo(poly.pts[0].x, poly.pts[0].y);
        for (let i = 1; i < poly.pts.length; i++) {
          ctx.lineTo(poly.pts[i].x, poly.pts[i].y);
        }
        ctx.closePath();
        ctx.fillStyle = poly.fill;
        ctx.fill();
        if (poly.stroke) {
          ctx.strokeStyle = poly.stroke;
          ctx.lineWidth = poly.lineWidth ?? 0.6;
          ctx.stroke();
        }
      }

      // 6. Hiệu ứng dòng xả lũ qua số cửa van mở thực tế (0, 1, 2, hoặc 3 cửa)
      const qVal = iotData.hoThuong.discharge;
      const openGates = qVal >= 600 ? 3 : qVal >= 350 ? 2 : qVal > 0 ? 1 : 0;
      if (openGates > 0) {
        const phase = (timeMs * 0.005) % 1;
        for (let g = 0; g < openGates; g++) {
          const gz = -0.35 + g * 0.52;
          for (let s = 0; s < 3; s++) {
            const t = (s * 0.33 + phase) % 1;
            const sx = 2.0 - t * 1.4;
            const sy = upperWaterY - t * 1.25;
            const pA = project({ x: sx, y: sy, z: gz });
            const pB = project({ x: sx - 0.35, y: sy - 0.28, z: gz - 0.15 });
            ctx.beginPath();
            ctx.moveTo(pA.x, pA.y);
            ctx.lineTo(pB.x, pB.y);
            ctx.strokeStyle = 'rgba(224, 242, 254, 0.92)';
            ctx.lineWidth = qVal >= 600 ? 4.5 : 2.5;
            ctx.lineCap = 'round';
            ctx.stroke();
          }
        }
      }

      // 7. Nhãn 3D nổi sắc nét cho các điểm trọng yếu
      const labels: Array<{ text: string; pos: Vec3; bg: string; fg: string }> = [
        {
          text: `Hồ Thượng: ${iotData.hoThuong.elevation}m • Xả ${qVal}m³/s (${openGates} cửa)`,
          pos: { x: 5.8, y: upperWaterY + 1.15, z: 0.6 },
          bg: 'rgba(10, 67, 147, 0.92)',
          fg: '#FFFFFF',
        },
        {
          text: 'Đập Chính & Tràn Xả Lũ',
          pos: { x: 2.3, y: damH + 0.8, z: 0.2 },
          bg: 'rgba(30, 41, 59, 0.9)',
          fg: '#F8FAFC',
        },
        {
          text: `Hồ Hạ (${iotData.hoHa.capacityPct}% • Cấm lồng bè)`,
          pos: { x: -1.3, y: lowerRiverWaterY + 1.0, z: -1.8 },
          bg: 'rgba(14, 116, 144, 0.92)',
          fg: '#E0F2FE',
        },
        {
          text:
            hydraulicModel.totalFloodedAreaHa > 0
              ? `Hạ du: Ngập ${hydraulicModel.totalFloodedAreaHa} ha (${hydraulicModel.affectedHouseholds} hộ)`
              : 'Hạ du 9 thôn: An toàn (0 ha ngập)',
          pos: { x: -6.0, y: lowerRiverWaterY + 1.25, z: -5.0 },
          bg: hydraulicModel.totalFloodedAreaHa > 0 ? 'rgba(185, 28, 28, 0.92)' : 'rgba(21, 128, 61, 0.9)',
          fg: '#FFFFFF',
        },
        {
          text: `Rừng TK-293 (${iotData.tk293.temperature}°C • Khói ${iotData.tk293.smokeCo}ppm)`,
          pos: { x: -1.5, y: 4.9, z: 7.2 },
          bg: isFireAlert ? 'rgba(220, 38, 38, 0.95)' : 'rgba(20, 83, 45, 0.92)',
          fg: '#FFFFFF',
        },
      ];

      ctx.font = 'bold 11px sans-serif';
      for (const lb of labels) {
        const p = project(lb.pos);
        const tw = ctx.measureText(lb.text).width;
        ctx.fillStyle = lb.bg;
        ctx.beginPath();
        ctx.roundRect(p.x - tw / 2 - 7, p.y - 11, tw + 14, 20, 6);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.fillStyle = lb.fg;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lb.text, p.x, p.y - 1);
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
      className="fixed inset-0 z-[9990] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="bg-white border-2 border-[#0A4393] rounded-2xl max-w-6xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[95vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#091B3A] via-[#0A4393] to-[#14532D] text-white px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Box className="w-5 h-5 text-sky-300 shrink-0" />
            <div>
              <h3 className="text-sm sm:text-base font-extrabold">
                SA BÀN 3D ĐỊA HÌNH, ĐẬP THỦY NÔNG &amp; NGẬP LỤT XÃ EA SÚP
              </h3>
              <p className="text-[11px] text-blue-100">
                Chuẩn hướng Đông-Nam (Hồ Thượng &amp; Đập 3 cửa tràn) → Tây-Bắc (Hồ Hạ &amp; 9 thôn hạ du) • Nam (Đồi rừng TK-293)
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
        <div className="relative w-full h-[360px] sm:h-[460px] bg-slate-950 select-none">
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
              setPitch((p) => Math.max(0.18, Math.min(1.25, p + dy * 0.008)));
            }}
            onPointerUp={() => {
              dragRef.current.active = false;
            }}
            onWheel={(e) => {
              e.preventDefault();
              setZoom((z) => Math.max(0.65, Math.min(2.1, z - e.deltaY * 0.001)));
            }}
          />

          {/* Preset Góc nhìn 3D (Top Left) */}
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 max-w-[65%]">
            <span className="px-2 py-1 rounded-lg bg-slate-900/80 text-sky-300 text-[10px] font-bold flex items-center gap-1 border border-white/15">
              <Camera className="w-3 h-3" /> Góc nhìn:
            </span>
            {(
              [
                { id: 'ALL', label: 'Toàn lưu vực' },
                { id: 'DAM', label: 'Đập 3 cửa tràn' },
                { id: 'DOWNSTREAM', label: 'Hạ du 9 thôn' },
                { id: 'FOREST', label: 'Đồi rừng TK-293' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyCameraPreset(p.id)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition-all ${
                  activePreset === p.id
                    ? 'bg-[#0A4393] text-white border-sky-300'
                    : 'bg-slate-900/75 text-slate-200 border-white/20 hover:bg-slate-800'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Camera Controls (Top Right) */}
          <div className="absolute top-3 right-3 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-white text-[11px] font-bold flex items-center gap-1 border border-white/20 cursor-pointer"
            >
              {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{autoRotate ? 'Dừng' : 'Tự xoay'}</span>
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.1, z + 0.15))}
              className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-white border border-white/20 cursor-pointer"
              title="Phóng to"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.65, z - 0.15))}
              className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-white border border-white/20 cursor-pointer"
              title="Thu nhỏ"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => applyCameraPreset('ALL')}
              className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-white border border-white/20 cursor-pointer"
              title="Đặt lại góc nhìn"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {/* HUD Trạng thái & La bàn (Bottom Left) */}
          <div className="absolute bottom-3 left-3 bg-slate-900/85 text-white px-3 py-2 rounded-xl border border-white/15 text-[11px] space-y-0.5 backdrop-blur-xs">
            <div className="font-bold text-sky-300 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" />
              <span>Trạng thái: {scenarioId === 'NONE' ? 'Vận hành bình thường' : hydraulicModel.code}</span>
            </div>
            <div>
              MBL Ea Súp: <strong>{hydraulicModel.mblEaSup}m</strong> • Ngập:{' '}
              <strong className={hydraulicModel.totalFloodedAreaHa > 0 ? 'text-rose-300' : 'text-emerald-300'}>
                {hydraulicModel.totalFloodedAreaHa} ha
              </strong>{' '}
              ({hydraulicModel.affectedHouseholds} hộ)
            </div>
          </div>
        </div>

        {/* Footer Điều khiển mực nước & kịch bản MIKE FLOOD trực tiếp trên 3D */}
        <div className="p-3.5 bg-[#F4F8FD] border-t border-slate-200 space-y-2.5 text-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-bold text-[#0A4393] flex items-center gap-1">
                <Waves className="w-4 h-4" />
                <span>
                  Hồ Thượng: {iotData.hoThuong.elevation}m ({iotData.hoThuong.discharge} m³/s)
                </span>
              </span>
              <span className="font-bold text-[#15803D] flex items-center gap-1">
                <Flame className="w-4 h-4 text-orange-600" />
                <span>TK-293: {iotData.tk293.temperature}°C</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-600">Mốc vận hành:</span>
              {[
                { lvl: 216.3, label: '216.30m (45m³/s)' },
                { lvl: 217.54, label: '217.54m (BĐ I)' },
                { lvl: 217.85, label: '217.85m (3 cửa)' },
                { lvl: 218.62, label: '218.62m (P=1%)' },
              ].map((m) => (
                <button
                  key={m.lvl}
                  type="button"
                  onClick={() => updateHoThuongElevation(m.lvl)}
                  className={`px-2 py-1 rounded-lg font-mono font-bold text-[10px] border cursor-pointer transition-all ${
                    Math.abs(iotData.hoThuong.elevation - m.lvl) < 0.05
                      ? 'bg-[#0A4393] text-white border-[#0A4393]'
                      : 'bg-white text-[#0A4393] border-[#0A4393]/30 hover:bg-[#E1EFFF]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => applyMikeFloodScenario('KB2_1')}
                className="px-2 py-1 rounded-lg font-mono font-bold text-[10px] border bg-rose-600 hover:bg-rose-700 text-white border-rose-700 cursor-pointer"
              >
                KB2.1 Vỡ đập
              </button>
            </div>
          </div>

          {/* Thanh trượt mịn để thấy nước dâng 3D mượt mà */}
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-bold text-slate-600 shrink-0">Kéo mực nước 3D:</span>
            <input
              type="range"
              min={214.0}
              max={219.8}
              step={0.05}
              value={Math.max(214.0, iotData.hoThuong.elevation)}
              onChange={(e) => updateHoThuongElevation(parseFloat(e.target.value))}
              className="flex-1 accent-[#0A4393] cursor-pointer"
            />
            <span className="font-mono font-bold text-[#0A4393] w-16 text-right">
              {iotData.hoThuong.elevation.toFixed(2)}m
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
