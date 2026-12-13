'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Flame,
  Droplets,
  ShieldAlert,
  Camera,
  Video,
  Crosshair,
  Users,
  BarChart3,
  Brain,
  Volume2,
  ClipboardList,
  CheckCircle2,
  Clock,
  Send,
  Download,
  Sparkles,
  AlertTriangle,
  Upload,
} from 'lucide-react';
import { useTelemetryStore } from '@/services/telemetryStore';
import { EASUP_VILLAGES } from '@/data/administrative_boundaries';

type SuiteTab = 'ALERTS' | 'AI_VISION' | 'CITIZEN_REPORT' | 'OPERATIONS' | 'ANALYTICS';
type AlertLevelColor = 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED';
type IncidentStatus = 'NEW' | 'IN_PROGRESS' | 'RESOLVED';

interface IncidentLogItem {
  id: string;
  time: string;
  type: 'Cháy rừng' | 'Ngập lụt' | 'Sạt lở / Khẩn cấp' | 'Lồng bè Hồ Hạ';
  location: string;
  coords: string;
  description: string;
  source: 'Người dân (GPS)' | 'AI Camera' | 'NASA FIRMS / IoT';
  level: AlertLevelColor;
  status: IncidentStatus;
  assignedUnit: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
}

interface ForceDispatchItem {
  id: string;
  unit: string;
  task: string;
  area: string;
  progress: number;
  status: 'Chờ xuất phát' | 'Đang tiếp cận' | 'Đang xử lý' | 'Hoàn thành';
}

const ALERT_LEVEL_CONFIG: Record<
  AlertLevelColor,
  { label: string; title: string; badgeCls: string; cardCls: string; action: string }
> = {
  GREEN: {
    label: 'CẤP XANH',
    title: 'Bình thường / An toàn',
    badgeCls: 'bg-emerald-600 text-white',
    cardCls: 'bg-emerald-50 border-emerald-300 text-emerald-900',
    action: 'Duy trì quan trắc định kỳ 24/7 tại 4 trạm trọng điểm và 20 thôn buôn.',
  },
  YELLOW: {
    label: 'CẤP VÀNG',
    title: 'Cảnh báo Cấp 1 (BĐ I / Nguy cơ TB)',
    badgeCls: 'bg-amber-500 text-slate-950',
    cardCls: 'bg-amber-50 border-amber-300 text-amber-900',
    action: 'Thông báo trực ban các thôn vùng trũng, kiểm tra ngầm tràn và trực phòng cháy TK-293.',
  },
  ORANGE: {
    label: 'CẤP CAM',
    title: 'Cảnh báo Cấp 2 (BĐ II / Nguy cơ Cao)',
    badgeCls: 'bg-orange-600 text-white',
    cardCls: 'bg-orange-50 border-orange-400 text-orange-950',
    action: 'Kích hoạt Tổ xung kích PCTT, di dời gia súc, chuẩn bị sơ tán hộ dân sát bờ suối.',
  },
  RED: {
    label: 'CẤP ĐỎ',
    title: 'Khẩn cấp Cấp 3 (BĐ III / Cháy rừng)',
    badgeCls: 'bg-rose-600 text-white',
    cardCls: 'bg-rose-50 border-rose-400 text-rose-950',
    action: 'Phát lệnh khẩn cấp trên Cụm loa truyền thanh thông minh, huy động toàn lực lượng ứng cứu.',
  },
};

export const SmartOperationsSuite: React.FC = () => {
  const { iotData, hydraulicModel, applyMikeFloodScenario, updateHoThuongElevation } =
    useTelemetryStore();

  const [activeTab, setActiveTab] = useState<SuiteTab>('ALERTS');
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  // Nhật ký tiếp nhận & xử lý sự cố
  const [incidents, setIncidents] = useState<IncidentLogItem[]>([
    {
      id: 'SC-2026-01',
      time: 'Hôm nay 09:15',
      type: 'Cháy rừng',
      location: 'Lâm phần Tiểu khu 293',
      coords: '12.9822, 107.8870',
      description: 'Vệ tinh NASA FIRMS VIIRS ghi nhận 02 điểm dị thường nhiệt độ cao vùng giáp ranh nương rẫy.',
      source: 'NASA FIRMS / IoT',
      level: 'YELLOW',
      status: 'IN_PROGRESS',
      assignedUnit: 'Kiểm lâm TK-293 & Dân quân',
    },
    {
      id: 'SC-2026-02',
      time: 'Hôm nay 14:30',
      type: 'Ngập lụt',
      location: 'Thôn Đoàn Kết (Ngầm suối Ea Pốp)',
      coords: '13.0693, 107.8815',
      description: 'Theo dõi mực nước hồi lưu từ Hồ Ea Súp Thượng điều tiết qua tràn cửa van.',
      source: 'NASA FIRMS / IoT',
      level: 'GREEN',
      status: 'RESOLVED',
      assignedUnit: 'Thủy nông Ea Súp',
    },
  ]);
  const [incidentFilter, setIncidentFilter] = useState<'ALL' | IncidentStatus>('ALL');

  // Điều hành lực lượng
  const [dispatches, setDispatches] = useState<ForceDispatchItem[]>([
    {
      id: 'LD-01',
      unit: 'Tổ Kiểm lâm Tiểu khu 293',
      task: 'Tuần tra thực địa xác minh điểm nhiệt NASA FIRMS',
      area: 'Tiểu khu 293',
      progress: 75,
      status: 'Đang xử lý',
    },
    {
      id: 'LD-02',
      unit: 'Chi nhánh Thủy lợi Ea Súp',
      task: 'Giám sát cao trình & đóng/mở cửa tràn Hồ Thượng',
      area: 'Hồ Ea Súp Thượng',
      progress: 100,
      status: 'Hoàn thành',
    },
    {
      id: 'LD-03',
      unit: 'Tổ Xung kích Thôn Đoàn Kết - Thôn 5',
      task: 'Kiểm tra chốt chặn ngầm tràn, sẵn sàng sơ tán khi Q >= 100 m³/s',
      area: 'Hạ du Sông Ea Súp',
      progress: 50,
      status: 'Đang tiếp cận',
    },
  ]);
  const [newUnit, setNewUnit] = useState('Dân quân tự vệ xã Ea Súp');
  const [newTask, setNewTask] = useState('');
  const [newArea, setNewArea] = useState<string>('Thôn Đoàn Kết');

  // Tin báo người dân (Ảnh / Video / GPS)
  const [reportType, setReportType] = useState<IncidentLogItem['type']>('Ngập lụt');
  const [reportVillage, setReportVillage] = useState<string>('Thôn Đoàn Kết');
  const [reportCoords, setReportCoords] = useState<string>('13.0693, 107.8815');
  const [reportDesc, setReportDesc] = useState<string>('');
  const [reportMediaUrl, setReportMediaUrl] = useState<string>('');
  const [reportMediaType, setReportMediaType] = useState<'image' | 'video' | undefined>(undefined);
  const [isLocatingReport, setIsLocatingReport] = useState<boolean>(false);
  const [reportSuccessMsg, setReportSuccessMsg] = useState<string>('');

  // AI nhận diện khói / lửa qua hình ảnh
  const aiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [aiResult, setAiResult] = useState<{
    firePct: number;
    smokePct: number;
    fireProb: number;
    smokeProb: number;
    verdict: string;
    level: AlertLevelColor;
  } | null>(null);

  // Tính cấp độ Xanh - Vàng - Cam - Đỏ thời gian thực
  const currentAlertLevel: AlertLevelColor = useMemo(() => {
    const q = iotData.hoThuong.discharge;
    const temp = iotData.tk293.temperature;
    const smoke = iotData.tk293.smokeCo;
    if (q >= 600 || temp > 45 || smoke > 50 || iotData.hoHa.illegalCages > 0) return 'RED';
    if (q >= 350 || temp >= 40 || smoke >= 35) return 'ORANGE';
    if (q >= 100 || temp >= 36 || smoke >= 22) return 'YELLOW';
    return 'GREEN';
  }, [iotData]);

  // Chỉ số AI phân tích nguy cơ thiên tai đa biến
  const aiRiskAnalysis = useMemo(() => {
    const t = iotData.tk293.temperature;
    const h = iotData.tk293.humidity;
    const w = iotData.tk293.windSpeed;
    const s = iotData.tk293.smokeCo;
    const fireScore = Math.min(
      100,
      Math.max(
        0,
        Math.round((t - 22) * 1.9 + (100 - h) * 0.48 + w * 2.8 + s * 0.65)
      )
    );

    const q = iotData.hoThuong.discharge;
    const rise = iotData.hoThuong.riseRate;
    const z = iotData.hoThuong.elevation;
    const floodScore = Math.min(
      100,
      Math.max(
        0,
        Math.round((q / 1200) * 60 + rise * 0.9 + Math.max(0, z - 215.5) * 6.5)
      )
    );

    return {
      fireScore,
      floodScore,
      fireFactors: [
        { name: 'Nhiệt độ không khí', val: `${t.toFixed(1)}°C`, weight: Math.round(((t - 20) / 30) * 100) },
        { name: 'Khô hạn (100% - Độ ẩm)', val: `${100 - h}%`, weight: Math.round(100 - h) },
        { name: 'Nồng độ khói CO', val: `${s} ppm`, weight: Math.min(100, Math.round((s / 60) * 100)) },
        { name: 'Tốc độ gió rừng khộp', val: `${w.toFixed(1)} m/s`, weight: Math.min(100, Math.round((w / 10) * 100)) },
      ],
      floodFactors: [
        { name: 'Lưu lượng xả tràn (Q)', val: `${q} m³/s`, weight: Math.min(100, Math.round((q / 1075) * 100)) },
        { name: 'Cao trình Hồ Thượng (Z)', val: `${z.toFixed(2)} m`, weight: Math.min(100, Math.max(5, Math.round(((z - 214) / 5.5) * 100))) },
        { name: 'Tốc độ nước dâng', val: `+${rise} cm/h`, weight: Math.min(100, Math.round((rise / 35) * 100)) },
      ],
    };
  }, [iotData]);

  // Phát thanh thông minh qua Loa AI (SpeechSynthesis tiếng Việt)
  const speakSmartAlert = (customText?: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const cfg = ALERT_LEVEL_CONFIG[currentAlertLevel];
    const text =
      customText ||
      `Thông báo từ Trung tâm Điều hành Cảnh báo sớm xã Ea Súp. Trạng thái hiện tại: ${cfg.label}, ${cfg.title}. Mực nước Hồ Ea Súp Thượng ${iotData.hoThuong.elevation.toFixed(
        2
      )} mét, lưu lượng xả ${iotData.hoThuong.discharge} mét khối trên giây. Lâm phần Tiểu khu 293 nhiệt độ ${iotData.tk293.temperature} độ C. ${cfg.action}`;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'vi-VN';
    utter.rate = 1.02;
    utter.onstart = () => setIsSpeaking(true);
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utter);
  };

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Phân tích ảnh nhận diện khói & lửa bằng Canvas Pixel Vision
  const analyzeCanvasImage = (drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const canvas = aiCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = 360;
    const h = 210;
    canvas.width = w;
    canvas.height = h;
    drawFn(ctx, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    let firePixels = 0;
    let smokePixels = 0;
    let minFx = w,
      minFy = h,
      maxFx = 0,
      maxFy = 0;
    let minSx = w,
      minSy = h,
      maxSx = 0,
      maxSy = 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;

        // Nhận diện vùng lửa (cam/đỏ/vàng rực)
        if (r > 195 && g >= 55 && g <= 185 && b < 95 && r - b > 105) {
          firePixels++;
          if (x < minFx) minFx = x;
          if (y < minFy) minFy = y;
          if (x > maxFx) maxFx = x;
          if (y > maxFy) maxFy = y;
        }
        // Nhận diện vùng khói (xám/trắng đục khuếch tán ở nửa trên)
        else if (
          lum > 135 &&
          lum < 235 &&
          Math.abs(r - g) < 18 &&
          Math.abs(g - b) < 18 &&
          y < h * 0.78
        ) {
          smokePixels++;
          if (x < minSx) minSx = x;
          if (y < minSy) minSy = y;
          if (x > maxSx) maxSx = x;
          if (y > maxSy) maxSy = y;
        }
      }
    }

    const total = w * h;
    const firePct = (firePixels / total) * 100;
    const smokePct = (smokePixels / total) * 100;
    const fireProb = Math.min(99, Math.round(firePct * 9.5));
    const smokeProb = Math.min(98, Math.round(smokePct * 2.8));

    // Vẽ khung AI bounding-box trực tiếp lên ảnh
    if (firePixels > 60 && maxFx > minFx) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(minFx, minFy, maxFx - minFx, maxFy - minFy);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.fillRect(minFx, Math.max(0, minFy - 18), 118, 18);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(`LỬA ${fireProb}%`, minFx + 5, Math.max(13, minFy - 5));
    }
    if (smokePixels > 180 && maxSx > minSx) {
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 3]);
      ctx.strokeRect(minSx, minSy, maxSx - minSx, maxSy - minSy);
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.9)';
      ctx.fillRect(minSx, Math.max(0, minSy - 18), 118, 18);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(`KHÓI ${smokeProb}%`, minSx + 5, Math.max(13, minSy - 5));
    }

    let verdict = 'An toàn — Không phát hiện dấu hiệu cháy/khói bất thường';
    let level: AlertLevelColor = 'GREEN';
    if (fireProb >= 40) {
      verdict = 'PHÁT HIỆN ĐÁM CHÁY RÕ RỆT — Cần báo động đỏ và điều động Kiểm lâm TK-293!';
      level = 'RED';
    } else if (smokeProb >= 35 || fireProb >= 15) {
      verdict = 'Cảnh báo cột khói / tia lửa nghi vấn — Đề nghị xác minh hiện trường!';
      level = 'ORANGE';
    }

    setAiResult({
      firePct: Number(firePct.toFixed(2)),
      smokePct: Number(smokePct.toFixed(2)),
      fireProb,
      smokeProb,
      verdict,
      level,
    });
  };

  const handleUploadAiImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      analyzeCanvasImage((ctx, w, h) => {
        ctx.drawImage(img, 0, 0, w, h);
      });
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const handleRunSampleScene = (hasFire: boolean) => {
    analyzeCanvasImage((ctx, w, h) => {
      // Nền trời & rừng khộp
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.55);
      skyGrad.addColorStop(0, hasFire ? '#64748b' : '#38bdf8');
      skyGrad.addColorStop(1, hasFire ? '#94a3b8' : '#bae6fd');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#14532d';
      ctx.fillRect(0, h * 0.52, w, h * 0.48);

      // Tán cây rừng
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#166534' : '#15803d';
        ctx.beginPath();
        ctx.arc(15 + i * 20, h * 0.56 + (i % 3) * 8, 20, 0, Math.PI * 2);
        ctx.fill();
      }

      if (hasFire) {
        // Cột khói xám khuếch tán
        for (let i = 0; i < 9; i++) {
          ctx.fillStyle = 'rgba(210, 214, 220, 0.72)';
          ctx.beginPath();
          ctx.arc(170 + i * 7, 115 - i * 11, 18 + i * 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        // Ngọn lửa cam đỏ
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.moveTo(145, 165);
        ctx.quadraticCurveTo(175, 90, 205, 165);
        ctx.fill();
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.moveTo(158, 165);
        ctx.quadraticCurveTo(175, 112, 194, 165);
        ctx.fill();
      }
    });
  };

  // Lấy GPS cho form tin báo
  const handleGetGpsForReport = () => {
    if (!navigator.geolocation) return;
    setIsLocatingReport(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setReportCoords(`${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`);
        setIsLocatingReport(false);
      },
      () => {
        setIsLocatingReport(false);
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  // Tải ảnh/video cho tin báo
  const handleReportMediaChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    const url = URL.createObjectURL(file);
    setReportMediaUrl(url);
    setReportMediaType(isVideo ? 'video' : 'image');
  };

  const handleSubmitCitizenReport = (e: React.FormEvent) => {
    e.preventDefault();
    const newItem: IncidentLogItem = {
      id: `SC-${String(incidents.length + 1).padStart(2, '0')}`,
      time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      type: reportType,
      location: reportVillage,
      coords: reportCoords,
      description: reportDesc.trim() || `Tin báo ${reportType.toLowerCase()} từ hiện trường ${reportVillage}`,
      source: 'Người dân (GPS)',
      level: reportType === 'Cháy rừng' ? 'RED' : 'ORANGE',
      status: 'NEW',
      assignedUnit: 'Chờ điều phối',
      mediaUrl: reportMediaUrl || undefined,
      mediaType: reportMediaType,
    };
    setIncidents((prev) => [newItem, ...prev]);
    setReportDesc('');
    setReportMediaUrl('');
    setReportMediaType(undefined);
    setReportSuccessMsg(`Đã ghi nhận tin báo ${newItem.id} vào Nhật ký sự cố!`);
    setTimeout(() => setReportSuccessMsg(''), 4000);
  };

  // Xuất CSV lịch sử thiên tai & sự cố
  const handleExportCsv = () => {
    const headers = ['Ma su co', 'Thoi gian', 'Loai', 'Dia diem', 'Toa do', 'Cap do', 'Trang thai', 'Don vi xu ly', 'Mo ta'];
    const rows = incidents.map((it) => [
      it.id,
      it.time,
      it.type,
      it.location,
      it.coords,
      it.level,
      it.status,
      it.assignedUnit,
      `"${it.description.replace(/"/g, '""')}"`,
    ]);
    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nhat-ky-thien-tai-ea-sup-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredIncidents =
    incidentFilter === 'ALL' ? incidents : incidents.filter((i) => i.status === incidentFilter);

  const depthData = [
    { label: '< 0.5m', val: hydraulicModel.depthDistribution.under0_5m, color: '#38bdf8' },
    { label: '0.5-1m', val: hydraulicModel.depthDistribution.from0_5to1m, color: '#0284c7' },
    { label: '1-2m', val: hydraulicModel.depthDistribution.from1to2m, color: '#f59e0b' },
    { label: '2-3m', val: hydraulicModel.depthDistribution.from2to3m, color: '#ea580c' },
    { label: '> 3m', val: hydraulicModel.depthDistribution.over3m, color: '#dc2626' },
  ];
  const maxDepthHa = Math.max(100, ...depthData.map((d) => d.val));

  return (
    <section className="bg-white rounded-xl border border-[#0A4393]/25 shadow-md overflow-hidden mt-3">
      {/* Header + 5 Tabs */}
      <div className="bg-gradient-to-r from-[#0A4393] via-[#0B52B3] to-[#15803D] text-white px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
          <div>
            <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wide">
              Trung tâm Điều hành Ứng phó, AI Phân tích &amp; Nhật ký Sự cố Ea Súp
            </h2>
            <p className="text-[10px] text-blue-100 hidden sm:block">
              Phân cấp Xanh–Vàng–Cam–Đỏ • AI Khói/Lửa &amp; Rủi ro • Tin báo Ảnh/Video/GPS • Điều hành lực lượng • Thống kê
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => speakSmartAlert()}
          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer ${
            isSpeaking
              ? 'bg-amber-400 text-slate-950 animate-pulse'
              : 'bg-white/15 hover:bg-white/25 text-white border border-white/30'
          }`}
        >
          <Volume2 className="w-3.5 h-3.5" />
          <span>{isSpeaking ? 'Đang phát Loa AI...' : 'Phát Loa AI Thông Minh'}</span>
        </button>
      </div>

      {/* Thanh Tabs */}
      <div className="bg-[#F4F8FD] border-b border-[#0A4393]/15 px-2 sm:px-4 py-1.5 flex flex-wrap gap-1.5 text-xs">
        {(
          [
            { id: 'ALERTS', label: '1. Cháy rừng · Lũ lụt · Phân cấp 4 màu', icon: ShieldAlert },
            { id: 'AI_VISION', label: '2. AI Khói/Lửa & Phân tích Rủi ro', icon: Brain },
            { id: 'CITIZEN_REPORT', label: '3. Tin báo Ảnh/Video/GPS', icon: Camera },
            { id: 'OPERATIONS', label: `4. Điều hành & Nhật ký (${incidents.length})`, icon: ClipboardList },
            { id: 'ANALYTICS', label: '5. Thống kê & Dự báo', icon: BarChart3 },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                active
                  ? 'bg-[#0A4393] text-white shadow-sm'
                  : 'bg-white text-slate-700 hover:bg-blue-50 border border-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Nội dung từng Tab */}
      <div className="p-3 sm:p-4 text-xs text-slate-800">
        {/* TAB 1: CHÁY RỪNG + NGẬP LỤT + PHÂN CẤP XANH VÀNG CAM ĐỎ */}
        {activeTab === 'ALERTS' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Cảnh báo cháy rừng */}
              <div className="rounded-xl border border-emerald-300 bg-emerald-50/50 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-emerald-900 flex items-center gap-1.5 text-sm">
                    <Flame className="w-4 h-4 text-orange-600" />
                    1. Cảnh báo Cháy rừng (NASA FIRMS &amp; TK-293)
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-700 text-white">
                    Điểm nóng: {iotData.tk293.temperature > 45 ? '03 cháy' : '02 nhiệt'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] bg-white rounded-lg p-2.5 border border-emerald-200">
                  <div>Nhiệt độ TK-293: <strong>{iotData.tk293.temperature}°C</strong></div>
                  <div>Độ ẩm: <strong>{iotData.tk293.humidity}%</strong></div>
                  <div>Khói CO: <strong>{iotData.tk293.smokeCo} ppm</strong></div>
                  <div>Gió: <strong>{iotData.tk293.windSpeed} m/s</strong></div>
                </div>
                <p className="text-[11px] text-slate-700">
                  Khu vực trọng điểm: <strong>Lâm phần Tiểu khu 293</strong> (rừng khộp giáp nương rẫy) và vùng đệm 4 xã Ea Bung, Ea Rốk, Ia Lốp, Ia Rvê.
                </p>
              </div>

              {/* Cảnh báo ngập lụt */}
              <div className="rounded-xl border border-blue-300 bg-blue-50/50 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#0A4393] flex items-center gap-1.5 text-sm">
                    <Droplets className="w-4 h-4 text-blue-600" />
                    2. Cảnh báo Ngập lụt (Hồ Thượng – Hạ – Sông Ea Súp)
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0A4393] text-white">
                    Q = {iotData.hoThuong.discharge} m³/s
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] bg-white rounded-lg p-2.5 border border-blue-200">
                  <div>Hồ Thượng (Z): <strong>{iotData.hoThuong.elevation.toFixed(2)} m</strong></div>
                  <div>Hồ Hạ (Cấm bè): <strong>{iotData.hoHa.elevation.toFixed(2)} m</strong></div>
                  <div>Ngập hạ du: <strong>{hydraulicModel.totalFloodedAreaHa.toFixed(1)} ha</strong></div>
                  <div>Dân cư: <strong>{hydraulicModel.affectedHouseholds} hộ</strong></div>
                </div>
                <p className="text-[11px] text-slate-700">
                  Vùng nguy cơ ngập: <strong>Thôn Đoàn Kết, Thôn 5, 6, 7, 8, 9, 10, 11, Thôn Bình Lợi</strong> dọc tuyến sông Ea Súp.
                </p>
              </div>
            </div>

            {/* 3. Phân cấp Xanh - Vàng - Cam - Đỏ */}
            <div>
              <div className="font-bold text-[#0A4393] mb-2 flex items-center justify-between">
                <span>3. Hệ thống Phân cấp Cảnh báo Khẩn cấp (Xanh – Vàng – Cam – Đỏ)</span>
                <span className="text-[11px] font-mono">
                  Trạng thái hiện tại:{' '}
                  <strong className={`px-2 py-0.5 rounded ${ALERT_LEVEL_CONFIG[currentAlertLevel].badgeCls}`}>
                    {ALERT_LEVEL_CONFIG[currentAlertLevel].label}
                  </strong>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {(['GREEN', 'YELLOW', 'ORANGE', 'RED'] as const).map((lvl) => {
                  const c = ALERT_LEVEL_CONFIG[lvl];
                  const isCurrent = currentAlertLevel === lvl;
                  return (
                    <div
                      key={lvl}
                      className={`rounded-xl border-2 p-2.5 transition ${c.cardCls} ${
                        isCurrent ? 'ring-2 ring-offset-1 ring-[#0A4393] shadow-md' : 'opacity-80'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black ${c.badgeCls}`}>
                          {c.label}
                        </span>
                        {isCurrent && (
                          <span className="text-[10px] font-bold uppercase text-[#0A4393]">● Đang kích hoạt</span>
                        )}
                      </div>
                      <div className="font-bold text-xs mb-1">{c.title}</div>
                      <p className="text-[11px] leading-snug mb-2">{c.action}</p>
                      <button
                        type="button"
                        onClick={() => {
                          if (lvl === 'GREEN') updateHoThuongElevation(216.3);
                          else if (lvl === 'YELLOW') updateHoThuongElevation(217.54);
                          else if (lvl === 'ORANGE') applyMikeFloodScenario('KB4_1');
                          else applyMikeFloodScenario('KB1_1');
                        }}
                        className="w-full py-1 rounded bg-white/90 hover:bg-white border border-current/25 text-[10px] font-bold cursor-pointer"
                      >
                        Kiểm thử mức {c.label}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: AI NHẬN DIỆN KHÓI/LỬA & PHÂN TÍCH RỦI RO */}
        {activeTab === 'AI_VISION' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* AI nhận diện khói lửa qua ảnh */}
            <div className="rounded-xl border border-[#0A4393]/25 bg-slate-50 p-3 space-y-2.5">
              <div className="font-bold text-[#0A4393] flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-sm">
                  <Camera className="w-4 h-4 text-rose-600" />
                  AI Nhận diện Khói &amp; Lửa qua Hình ảnh
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-blue-100 text-[#0A4393] font-mono">
                  Canvas Vision
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <label className="px-3 py-1.5 rounded-lg bg-[#0A4393] hover:bg-[#083576] text-white font-bold text-[11px] flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Tải ảnh hiện trường</span>
                  <input type="file" accept="image/*" onChange={handleUploadAiImage} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={() => handleRunSampleScene(true)}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] cursor-pointer"
                >
                  Thử ảnh mẫu: Có khói &amp; lửa
                </button>
                <button
                  type="button"
                  onClick={() => handleRunSampleScene(false)}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer"
                >
                  Thử ảnh mẫu: Rừng an toàn
                </button>
              </div>

              <div className="bg-slate-900 rounded-lg overflow-hidden border border-slate-300 flex items-center justify-center min-h-[210px]">
                <canvas ref={aiCanvasRef} className="max-w-full h-auto block" />
                {!aiResult && (
                  <span className="text-slate-400 text-[11px] p-4 text-center">
                    Tải lên ảnh hiện trường hoặc bấm nút thử ảnh mẫu để AI quét &amp; khoanh vùng khói, lửa.
                  </span>
                )}
              </div>

              {aiResult && (
                <div className={`rounded-lg border p-2.5 space-y-1.5 ${ALERT_LEVEL_CONFIG[aiResult.level].cardCls}`}>
                  <div className="flex items-center justify-between font-bold">
                    <span>{aiResult.verdict}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] ${ALERT_LEVEL_CONFIG[aiResult.level].badgeCls}`}>
                      Lửa {aiResult.fireProb}% · Khói {aiResult.smokeProb}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span>Diện tích điểm ảnh lửa: {aiResult.firePct}% • Khói: {aiResult.smokePct}%</span>
                    <button
                      type="button"
                      onClick={() => {
                        setIncidents((prev) => [
                          {
                            id: `AI-${String(prev.length + 1).padStart(2, '0')}`,
                            time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
                            type: 'Cháy rừng',
                            location: 'Tiểu khu 293 (Camera AI)',
                            coords: '12.9822, 107.8870',
                            description: `AI phát hiện lửa ${aiResult.fireProb}%, khói ${aiResult.smokeProb}% qua ảnh hiện trường.`,
                            source: 'AI Camera',
                            level: aiResult.level,
                            status: 'NEW',
                            assignedUnit: 'Kiểm lâm TK-293',
                          },
                          ...prev,
                        ]);
                        setActiveTab('OPERATIONS');
                      }}
                      className="px-2.5 py-1 rounded bg-[#0A4393] text-white font-bold text-[10px] cursor-pointer"
                    >
                      + Ghi vào Nhật ký sự cố
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* AI phân tích nguy cơ thiên tai đa biến */}
            <div className="rounded-xl border border-[#0A4393]/25 bg-slate-50 p-3 space-y-3">
              <div className="font-bold text-[#0A4393] flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-sm">
                  <Brain className="w-4 h-4 text-purple-600" />
                  AI Phân tích Nguy cơ Thiên tai Đa biến
                </span>
                <button
                  type="button"
                  onClick={() =>
                    speakSmartAlert(
                      `Phân tích AI Ea Súp: Chỉ số nguy cơ cháy rừng đạt ${aiRiskAnalysis.fireScore} trên 100 điểm. Chỉ số nguy cơ ngập lụt đạt ${aiRiskAnalysis.floodScore} trên 100 điểm.`
                    )
                  }
                  className="px-2 py-1 rounded bg-purple-600 hover:bg-purple-700 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Volume2 className="w-3 h-3" /> Đọc kết quả AI
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-white rounded-lg border border-orange-200 p-2.5">
                  <div className="text-[11px] text-slate-500">Chỉ số Nguy cơ Cháy rừng</div>
                  <div className="text-xl font-black text-orange-600">{aiRiskAnalysis.fireScore} / 100</div>
                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden mt-1">
                    <div className="h-full bg-orange-500" style={{ width: `${aiRiskAnalysis.fireScore}%` }} />
                  </div>
                </div>
                <div className="bg-white rounded-lg border border-blue-200 p-2.5">
                  <div className="text-[11px] text-slate-500">Chỉ số Nguy cơ Ngập lụt</div>
                  <div className="text-xl font-black text-blue-700">{aiRiskAnalysis.floodScore} / 100</div>
                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden mt-1">
                    <div className="h-full bg-blue-600" style={{ width: `${aiRiskAnalysis.floodScore}%` }} />
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg border border-slate-200 p-2.5 space-y-1.5">
                <div className="font-bold text-[11px] text-slate-700">Yếu tố ảnh hưởng chính (Explainable AI):</div>
                {[...aiRiskAnalysis.fireFactors, ...aiRiskAnalysis.floodFactors].map((f) => (
                  <div key={f.name} className="flex items-center gap-2 text-[11px]">
                    <span className="w-40 truncate text-slate-600">{f.name}:</span>
                    <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div className="h-full bg-[#0A4393]" style={{ width: `${f.weight}%` }} />
                    </div>
                    <span className="w-16 text-right font-mono font-bold text-slate-800">{f.val}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: NGƯỜI DÂN GỬI TIN BÁO (ẢNH, VIDEO, GPS) */}
        {activeTab === 'CITIZEN_REPORT' && (
          <form onSubmit={handleSubmitCitizenReport} className="max-w-2xl mx-auto space-y-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div className="font-bold text-[#0A4393] text-sm flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              Cổng Tiếp nhận Tin báo Người dân (Gửi Ảnh, Video &amp; Tọa độ GPS)
            </div>

            {reportSuccessMsg && (
              <div className="p-2.5 rounded-lg bg-emerald-100 border border-emerald-400 text-emerald-900 font-bold text-xs flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                {reportSuccessMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Loại sự cố</label>
                <select
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value as IncidentLogItem['type'])}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                >
                  <option value="Ngập lụt">Ngập lụt</option>
                  <option value="Cháy rừng">Cháy rừng / Khói rừng</option>
                  <option value="Sạt lở / Khẩn cấp">Sạt lở / Khẩn cấp</option>
                  <option value="Lồng bè Hồ Hạ">Vi phạm lồng bè Hồ Hạ</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Thôn / Buôn</label>
                <select
                  value={reportVillage}
                  onChange={(e) => setReportVillage(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                >
                  {EASUP_VILLAGES.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Vị trí GPS</label>
                <div className="flex gap-1">
                  <input
                    type="text"
                    value={reportCoords}
                    onChange={(e) => setReportCoords(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleGetGpsForReport}
                    className="px-2.5 py-1.5 rounded-lg bg-[#0A4393] text-white font-bold text-[11px] flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Crosshair className={`w-3.5 h-3.5 ${isLocatingReport ? 'animate-spin' : ''}`} />
                    GPS
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="px-3 py-1.5 rounded-lg border border-dashed border-[#0A4393] bg-white hover:bg-blue-50 text-[#0A4393] font-bold text-[11px] flex items-center gap-1.5 cursor-pointer">
                <Camera className="w-3.5 h-3.5" />
                <Video className="w-3.5 h-3.5" />
                <span>Chọn Ảnh hoặc Video hiện trường</span>
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={handleReportMediaChange}
                  className="hidden"
                />
              </label>
              {reportMediaUrl && (
                <span className="text-[11px] text-emerald-700 font-bold">
                  ✓ Đã đính kèm {reportMediaType === 'video' ? 'Video' : 'Hình ảnh'}
                </span>
              )}
            </div>

            {reportMediaUrl && (
              <div className="w-56 h-32 rounded-lg overflow-hidden border border-slate-300 bg-black">
                {reportMediaType === 'video' ? (
                  <video src={reportMediaUrl} controls className="w-full h-full object-cover" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={reportMediaUrl} alt="Ảnh hiện trường" className="w-full h-full object-cover" />
                )}
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Mô tả chi tiết</label>
              <textarea
                rows={2}
                value={reportDesc}
                onChange={(e) => setReportDesc(e.target.value)}
                placeholder="Nhập mức độ ngập, đám cháy hoặc điểm sạt lở..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
              />
            </div>

            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Gửi tin báo về Trung tâm Điều hành
            </button>
          </form>
        )}

        {/* TAB 4: ĐIỀU HÀNH ỨNG PHÓ & NHẬT KÝ TIẾP NHẬN XỬ LÝ SỰ CỐ */}
        {activeTab === 'OPERATIONS' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Phân công lực lượng & Tiến độ */}
            <div className="space-y-2.5">
              <div className="font-bold text-[#0A4393] flex items-center gap-1.5 text-sm">
                <Users className="w-4 h-4" />
                5. Điều hành Ứng phó &amp; Phân công Lực lượng
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex flex-wrap gap-1.5">
                <select
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  className="px-2 py-1 rounded border border-slate-300 bg-white text-[11px]"
                >
                  <option>Kiểm lâm Tiểu khu 293</option>
                  <option>Dân quân tự vệ xã Ea Súp</option>
                  <option>Công an xã Ea Súp</option>
                  <option>Chi nhánh Thủy lợi Ea Súp</option>
                  <option>Tổ xung kích 20 thôn buôn</option>
                </select>
                <select
                  value={newArea}
                  onChange={(e) => setNewArea(e.target.value)}
                  className="px-2 py-1 rounded border border-slate-300 bg-white text-[11px]"
                >
                  <option>Tiểu khu 293</option>
                  <option>Hồ Ea Súp Thượng</option>
                  {EASUP_VILLAGES.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newTask}
                  onChange={(e) => setNewTask(e.target.value)}
                  placeholder="Nội dung nhiệm vụ..."
                  className="flex-1 min-w-[140px] px-2 py-1 rounded border border-slate-300 bg-white text-[11px]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newTask.trim()) return;
                    setDispatches((prev) => [
                      {
                        id: `LD-${String(prev.length + 1).padStart(2, '0')}`,
                        unit: newUnit,
                        task: newTask.trim(),
                        area: newArea,
                        progress: 20,
                        status: 'Chờ xuất phát',
                      },
                      ...prev,
                    ]);
                    setNewTask('');
                  }}
                  className="px-2.5 py-1 rounded bg-[#0A4393] text-white font-bold text-[11px] cursor-pointer"
                >
                  + Giao việc
                </button>
              </div>

              <div className="space-y-2 max-h-[290px] overflow-y-auto pr-1">
                {dispatches.map((d) => (
                  <div key={d.id} className="border border-slate-200 rounded-lg p-2.5 bg-white space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0A4393]">{d.unit}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-blue-50 text-[#0A4393] font-semibold">
                        {d.area}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-700">{d.task}</p>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${d.progress >= 100 ? 'bg-emerald-600' : 'bg-blue-600'}`}
                          style={{ width: `${d.progress}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-mono font-bold">{d.progress}%</span>
                      <button
                        type="button"
                        onClick={() =>
                          setDispatches((prev) =>
                            prev.map((item) =>
                              item.id === d.id
                                ? {
                                    ...item,
                                    progress: Math.min(100, item.progress + 25),
                                    status: item.progress + 25 >= 100 ? 'Hoàn thành' : 'Đang xử lý',
                                  }
                                : item
                            )
                          )
                        }
                        className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                      >
                        +25%
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Nhật ký tiếp nhận & xử lý sự cố */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0A4393] flex items-center gap-1.5 text-sm">
                  <ClipboardList className="w-4 h-4" />
                  Nhật ký Tiếp nhận &amp; Xử lý Sự cố
                </span>
                <div className="flex gap-1 text-[10px]">
                  {(['ALL', 'NEW', 'IN_PROGRESS', 'RESOLVED'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setIncidentFilter(st)}
                      className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                        incidentFilter === st ? 'bg-[#0A4393] text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {st === 'ALL' ? 'Tất cả' : st === 'NEW' ? 'Mới' : st === 'IN_PROGRESS' ? 'Đang xử lý' : 'Đã xong'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                {filteredIncidents.map((inc) => (
                  <div key={inc.id} className="border border-slate-200 rounded-lg p-2.5 bg-white space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">
                        {inc.id} • {inc.type} ({inc.location})
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${ALERT_LEVEL_CONFIG[inc.level].badgeCls}`}>
                        {ALERT_LEVEL_CONFIG[inc.level].label}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">{inc.description}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {inc.time} • {inc.source} • {inc.coords}
                      </span>
                      <select
                        value={inc.status}
                        onChange={(e) =>
                          setIncidents((prev) =>
                            prev.map((x) =>
                              x.id === inc.id ? { ...x, status: e.target.value as IncidentStatus } : x
                            )
                          )
                        }
                        className="px-1.5 py-0.5 rounded border border-slate-300 bg-slate-50 font-bold text-slate-800"
                      >
                        <option value="NEW">Mới tiếp nhận</option>
                        <option value="IN_PROGRESS">Đang xử lý</option>
                        <option value="RESOLVED">Đã xử lý</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: THỐNG KÊ, DỰ BÁO & LỊCH SỬ THIÊN TAI */}
        {activeTab === 'ANALYTICS' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-[#0A4393] text-sm">
                6. Thống kê Phân tích Thủy văn – Cháy rừng &amp; Lịch sử Thiên tai
              </div>
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Xuất báo cáo CSV
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Biểu đồ Phân bố 5 mức ngập hạ du */}
              <div className="border border-slate-200 rounded-xl p-3 bg-slate-50">
                <div className="font-bold text-xs text-slate-800 mb-2">
                  Phân bố Diện tích Ngập theo Độ sâu (Tổng: {hydraulicModel.totalFloodedAreaHa.toFixed(1)} ha)
                </div>
                <div className="space-y-2">
                  {depthData.map((d) => (
                    <div key={d.label} className="flex items-center gap-2 text-[11px]">
                      <span className="w-12 font-mono text-slate-600">{d.label}</span>
                      <div className="flex-1 h-4 bg-white rounded border border-slate-200 overflow-hidden">
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${Math.min(100, (d.val / maxDepthHa) * 100)}%`,
                            backgroundColor: d.color,
                          }}
                        />
                      </div>
                      <span className="w-16 text-right font-mono font-bold">{d.val.toFixed(1)} ha</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bảng lịch sử thiên tai tiêu biểu */}
              <div className="border border-slate-200 rounded-xl p-3 bg-slate-50">
                <div className="font-bold text-xs text-slate-800 mb-2">
                  Lịch sử Thiên tai &amp; Mốc Kiểm định tại xã Ea Súp
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-300 text-slate-600">
                        <th className="py-1">Sự kiện</th>
                        <th className="py-1">Khu vực</th>
                        <th className="py-1">Thông số đỉnh</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      <tr>
                        <td className="py-1.5 font-semibold">Lũ lịch sử T11/2023</td>
                        <td className="py-1.5">Hạ du sông Ea Súp</td>
                        <td className="py-1.5 font-mono">MBL 189.11m · 419 hộ</td>
                      </tr>
                      <tr>
                        <td className="py-1.5 font-semibold">Cảnh báo khô hạn mùa khô</td>
                        <td className="py-1.5">Tiểu khu 293</td>
                        <td className="py-1.5 font-mono">39.5°C · 2 điểm nhiệt</td>
                      </tr>
                      <tr>
                        <td className="py-1.5 font-semibold">Kịch bản MIKE FLOOD P=1%</td>
                        <td className="py-1.5">Toàn lưu vực Ea Súp</td>
                        <td className="py-1.5 font-mono">Q=1,075 m³/s · 1,613.8 ha</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

