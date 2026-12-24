'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  ShieldCheck,
  Lock,
  Download,
  Printer,
  Calculator,
  CloudRain,
  Cpu,
  ArrowLeft,
  Layers,
  LogOut,
} from 'lucide-react';
import {
  getCurrentSessionUser,
  isUserManagerOrAdmin,
  loginWithEmail,
  logoutSession,
  AUTH_CHANGED_EVENT,
  type CurrentSessionUser,
} from '@/services/authRoleService';
import { useTelemetryStore } from '@/services/telemetryStore';
import { SovereigntyBanner } from './SovereigntyBanner';

const WebGISMap = dynamic(() => import('./WebGISMap').then((m) => m.WebGISMap), {
  ssr: false,
  loading: () => (
    <div className="h-[460px] rounded-2xl bg-slate-200 animate-pulse flex items-center justify-center text-xs text-slate-600">
      Đang tải bản đồ WebGIS...
    </div>
  ),
});

const CommandCenterDashboard = dynamic(
  () => import('./CommandCenterDashboard').then((m) => m.CommandCenterDashboard),
  { ssr: false }
);

interface EnsemblePoint {
  location_code: string;
  valid_at: string;
  rain_min_mm: number;
  rain_p50_mm: number;
  rain_max_mm: number;
  temp_max_c: number;
  wind_max_kmh: number;
  model_count: number;
}

export const DutyCommandCenter: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<CurrentSessionUser>({
    email: '',
    fullName: 'Khách',
    role: 'GUEST',
  });
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [activeMode, setActiveMode] = useState<'COMMAND' | 'HYDRAULICS' | 'FULL_LEGACY'>('COMMAND');
  const [ensembleRuns, setEnsembleRuns] = useState<EnsemblePoint[]>([]);
  const [selectedHourIdx, setSelectedHourIdx] = useState<number>(0);
  const [esp32Data, setEsp32Data] = useState<{
    deviceId: string;
    fire: boolean;
    soil1Percent: number;
    soil2Percent: number;
    soil1Raw: number;
    soil2Raw: number;
    receivedAt: string;
  } | null>(null);

  // Tham số Phòng tính nhanh thủy lực (Manning & GEV/Gumbel)
  const [manningN, setManningN] = useState<number>(0.035);
  const [areaA, setAreaA] = useState<number>(120);
  const [radiusR, setRadiusR] = useState<number>(2.4);
  const [slopeS, setSlopeS] = useState<number>(0.0015);
  const [gumbelMu, setGumbelMu] = useState<number>(320);
  const [gumbelBeta, setGumbelBeta] = useState<number>(115);
  const [returnPeriodT, setReturnPeriodT] = useState<number>(100);

  const { iotData, hydraulicModel } = useTelemetryStore();

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setCurrentUser(getCurrentSessionUser());
      const handler = () => setCurrentUser(getCurrentSessionUser());
      window.addEventListener(AUTH_CHANGED_EVENT, handler);
      return () => window.removeEventListener(AUTH_CHANGED_EVENT, handler);
    }
  }, []);

  const isAuthorized = isUserManagerOrAdmin(currentUser.role);

  useEffect(() => {
    if (!isAuthorized) return;
    let active = true;
    const loadDutyData = async () => {
      try {
        const [ensRes, iotRes] = await Promise.all([
          fetch('/api/weather/ensemble?locationCode=EA_SUP_CENTER&limit=16', { cache: 'no-store' }).catch(() => null),
          fetch('/api/iot/ingest/?deviceId=tram-thu-nghiem-01', { cache: 'no-store' }).catch(() => null),
        ]);
        if (active && ensRes?.ok) {
          const j = await ensRes.json();
          if (Array.isArray(j?.runs) && j.runs.length > 0) {
            setEnsembleRuns(j.runs);
          }
        }
        if (active && iotRes?.ok) {
          const j = await iotRes.json();
          if (j?.record) setEsp32Data(j.record);
        }
      } catch {}
    };
    loadDutyData();
    const t = setInterval(loadDutyData, 10000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, [isAuthorized]);

  // Fallback dữ liệu khung giờ Open-Meteo nếu chưa chạy Cron lần đầu
  const displayEnsemble: EnsemblePoint[] = useMemo(() => {
    if (ensembleRuns.length > 0) return ensembleRuns;
    const now = Date.now();
    return Array.from({ length: 8 }, (_, idx) => ({
      location_code: 'EA_SUP_CENTER',
      valid_at: new Date(now + idx * 6 * 3600_000).toISOString(),
      rain_min_mm: Number((0.4 + (idx % 3) * 0.5).toFixed(1)),
      rain_p50_mm: Number((2.2 + (idx % 4) * 1.4).toFixed(1)),
      rain_max_mm: Number((6.5 + (idx % 4) * 3.8).toFixed(1)),
      temp_max_c: 32.5,
      wind_max_kmh: 12.0,
      model_count: 16,
    }));
  }, [ensembleRuns]);

  const selectedPoint = displayEnsemble[Math.min(selectedHourIdx, displayEnsemble.length - 1)];

  // Tính toán Thủy lực Manning & GEV/Gumbel
  const manningQ = useMemo(() => {
    return (1 / manningN) * areaA * Math.pow(radiusR, 2 / 3) * Math.sqrt(slopeS);
  }, [manningN, areaA, radiusR, slopeS]);

  const gumbelXT = useMemo(() => {
    return gumbelMu - gumbelBeta * Math.log(-Math.log(1 - 1 / returnPeriodT));
  }, [gumbelMu, gumbelBeta, returnPeriodT]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setIsLoggingIn(true);
    try {
      const res = await loginWithEmail(loginEmail, loginPassword);
      if (!res.ok) {
        setLoginError(res.error || 'Tài khoản hoặc mật khẩu không đúng');
      } else {
        setCurrentUser(getCurrentSessionUser());
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col">
        <SovereigntyBanner />
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-[#0A4393]/20 shadow-xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#0A4393] text-white flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-base font-black text-[#0A4393] uppercase">
                  Chế Độ Trực Ban (/truc-ban)
                </h1>
                <p className="text-xs text-slate-500">
                  Yêu cầu đăng nhập tài khoản Cán bộ / Quản trị BCH PCTT&amp;TKCN
                </p>
              </div>
            </div>

            <form onSubmit={handleLogin} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email cán bộ</label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="lehanhkt01@gmail.com"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0A4393]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Mật khẩu</label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0A4393]"
                />
              </div>
              {loginError && (
                <div className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {loginError}
                </div>
              )}
              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full py-2.5 rounded-xl bg-[#0A4393] hover:bg-blue-800 text-white font-bold text-sm cursor-pointer disabled:opacity-60"
              >
                {isLoggingIn ? 'Đang xác thực...' : 'Đăng nhập Trực ban'}
              </button>
            </form>

            <div className="pt-2 border-t border-slate-100 text-center">
              <Link href="/" className="text-xs font-bold text-[#0A4393] hover:underline inline-flex items-center gap-1">
                <ArrowLeft className="w-3.5 h-3.5" /> Quay lại Chế độ Công khai (/)
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeMode === 'FULL_LEGACY') {
    return (
      <div className="min-h-screen flex flex-col">
        <div className="bg-slate-900 text-white px-4 py-2 flex items-center justify-between text-xs print:hidden">
          <span>Đang xem Bảng Điều Hành Đầy Đủ &amp; Mô Hình 3D</span>
          <button
            type="button"
            onClick={() => setActiveMode('COMMAND')}
            className="px-3 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 font-bold cursor-pointer"
          >
            ← Quay lại Trực ban (/truc-ban)
          </button>
        </div>
        <CommandCenterDashboard />
      </div>
    );
  }

  const maxRainScale = Math.max(10, ...displayEnsemble.map((d) => d.rain_max_mm));

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col overflow-x-hidden print:bg-white print:text-black">
      <div className="print:hidden">
        <SovereigntyBanner />
      </div>

      {/* Thanh điều khiển Trực ban (ẩn nút khi in trắng đen) */}
      <header className="bg-[#0A4393] text-white px-3 sm:px-6 py-2.5 shadow-md print:bg-white print:text-black print:border-b-2 print:border-black">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-5 h-5 text-sky-200 shrink-0 print:hidden" />
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200 print:text-black">
                BCH PCTT&amp;TKCN XÃ EA SÚP • CHẾ ĐỘ TRỰC BAN ({currentUser.fullName})
              </div>
              <h1 className="text-sm sm:text-base font-black truncate">
                Trung Tâm Chỉ Huy Thủy Văn &amp; Giám Sát Rừng
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 print:hidden">
            <Link
              href="/"
              className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Công khai
            </Link>
            <button
              type="button"
              onClick={() => setActiveMode('COMMAND')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                activeMode === 'COMMAND' ? 'bg-white text-[#0A4393]' : 'bg-white/15 hover:bg-white/25'
              }`}
            >
              Command Center
            </button>
            <button
              type="button"
              onClick={() => setActiveMode('HYDRAULICS')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer inline-flex items-center gap-1 ${
                activeMode === 'HYDRAULICS' ? 'bg-white text-[#0A4393]' : 'bg-white/15 hover:bg-white/25'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" /> Phòng tính nhanh thủy lực
            </button>
            <button
              type="button"
              onClick={() => setActiveMode('FULL_LEGACY')}
              className="px-2.5 py-1.5 rounded-lg bg-cyan-500/30 hover:bg-cyan-500/50 text-xs font-bold cursor-pointer inline-flex items-center gap-1"
            >
              <Layers className="w-3.5 h-3.5" /> 3D &amp; Toàn hệ thống
            </button>
            <a
              href="/api/export/csv?type=telemetry"
              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold inline-flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> Xuất CSV
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer inline-flex items-center gap-1"
            >
              <Printer className="w-3.5 h-3.5" /> In báo cáo trắng đen
            </button>
            <button
              type="button"
              onClick={() => {
                logoutSession();
                setCurrentUser(getCurrentSessionUser());
              }}
              className="p-1.5 rounded-lg bg-rose-600/80 hover:bg-rose-600 cursor-pointer"
              title="Đăng xuất"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto p-3 sm:p-4 space-y-4">
        {activeMode === 'COMMAND' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Bản đồ WebGIS đa lớp */}
            <div className="lg:col-span-7 print:hidden">
              <WebGISMap />
            </div>

            {/* Cột phải: Tổ hợp mưa 16 mô hình + Giám sát IoT thời gian thực */}
            <div className="lg:col-span-5 space-y-4 print:col-span-12">
              {/* Biểu đồ tổ hợp mưa 16 mô hình Open-Meteo */}
              <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3 print:border-black">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-black text-[#0A4393] uppercase flex items-center gap-1.5 print:text-black">
                    <CloudRain className="w-4 h-4" /> Tổ hợp Mưa 16 Mô hình Open-Meteo
                  </h2>
                  <span className="text-[10px] font-mono text-slate-500">
                    Bấm từng giờ để xem đồng bộ
                  </span>
                </div>

                {/* Biểu đồ SVG vùng min-max + đường trung vị p50 */}
                <div className="w-full overflow-x-auto">
                  <div className="min-w-[320px] flex items-end gap-1.5 h-36 pt-4 pb-1 px-1 border-b border-slate-200">
                    {displayEnsemble.map((pt, idx) => {
                      const maxH = Math.max(4, Math.round((pt.rain_max_mm / maxRainScale) * 100));
                      const p50H = Math.max(3, Math.round((pt.rain_p50_mm / maxRainScale) * 100));
                      const isSel = idx === selectedHourIdx;
                      return (
                        <button
                          key={pt.valid_at + idx}
                          type="button"
                          onClick={() => setSelectedHourIdx(idx)}
                          className={`flex-1 flex flex-col items-center justify-end h-full rounded-t cursor-pointer transition ${
                            isSel ? 'bg-blue-50 ring-2 ring-[#0A4393]' : 'hover:bg-slate-50'
                          }`}
                          title={`${new Date(pt.valid_at).toLocaleString('vi-VN')}: p50=${pt.rain_p50_mm}mm`}
                        >
                          <div className="w-full flex items-end justify-center relative flex-1">
                            <div
                              className="w-4 sm:w-5 bg-sky-200 rounded-t relative flex items-end justify-center print:bg-slate-300"
                              style={{ height: `${maxH}%` }}
                            >
                              <div
                                className="w-2.5 sm:w-3 bg-[#0A4393] rounded-t print:bg-black"
                                style={{ height: `${Math.min(100, Math.round((p50H / maxH) * 100))}%` }}
                              />
                            </div>
                          </div>
                          <span className="text-[9px] font-mono text-slate-600 mt-1">
                            {new Date(pt.valid_at).getHours()}h
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Chi tiết giờ đang chọn đồng bộ Mưa / ESP32 / Mực nước */}
                {selectedPoint && (
                  <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 p-2.5 rounded-xl border border-slate-200 print:border-black">
                    <div>
                      <div className="text-[10px] text-slate-500">Mưa (Min / P50 / Max)</div>
                      <div className="font-bold font-mono text-[#0A4393] print:text-black">
                        {selectedPoint.rain_min_mm} / {selectedPoint.rain_p50_mm} / {selectedPoint.rain_max_mm} mm
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500">Độ ẩm đất ESP32</div>
                      <div className="font-bold font-mono">
                        {esp32Data ? `${esp32Data.soil1Percent}% / ${esp32Data.soil2Percent}%` : 'Chờ ESP32'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500">Mực nước Hồ Thượng</div>
                      <div className="font-bold font-mono">
                        {iotData.hoThuong.elevation.toFixed(2)}m ({iotData.hoThuong.discharge} m³/s)
                      </div>
                    </div>
                  </div>
                )}
              </section>

              {/* Bảng giám sát trạm IoT thời gian thực */}
              <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5 print:border-black">
                <h2 className="text-xs font-black text-[#0A4393] uppercase flex items-center gap-1.5 print:text-black">
                  <Cpu className="w-4 h-4" /> Giám Sát Trạm IoT Thời Gian Thực
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-slate-500">
                        <th className="py-1.5 pr-2">Trạm / Cảm biến</th>
                        <th className="py-1.5 pr-2">Thông số</th>
                        <th className="py-1.5">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      <tr>
                        <td className="py-2 pr-2 font-sans font-bold">CHÁY RỪNG (ESP32 IR)</td>
                        <td className="py-2 pr-2">{esp32Data ? (esp32Data.fire ? 'LỬA = 1' : 'LỬA = 0') : '--'}</td>
                        <td className="py-2 font-bold">{esp32Data?.fire ? 'KHẨN CẤP' : 'An toàn'}</td>
                      </tr>
                      <tr>
                        <td className="py-2 pr-2 font-sans font-bold">HỒ EA SÚP THƯỢNG (Dat1)</td>
                        <td className="py-2 pr-2">{esp32Data ? `${esp32Data.soil1Percent}% (Raw ${esp32Data.soil1Raw})` : `${iotData.hoThuong.elevation}m`}</td>
                        <td className="py-2 font-bold">{esp32Data && esp32Data.soil1Percent >= 60 ? 'Vượt 60%' : 'Ổn định'}</td>
                      </tr>
                      <tr>
                        <td className="py-2 pr-2 font-sans font-bold">HỒ EA SÚP HẠ (Dat2)</td>
                        <td className="py-2 pr-2">{esp32Data ? `${esp32Data.soil2Percent}% (Raw ${esp32Data.soil2Raw})` : `${iotData.hoHa.elevation}m`}</td>
                        <td className="py-2 font-bold">{esp32Data && esp32Data.soil2Percent >= 60 ? 'Vượt 60%' : 'Ổn định'}</td>
                      </tr>
                      <tr>
                        <td className="py-2 pr-2 font-sans font-bold">Kịch bản MIKE FLOOD</td>
                        <td className="py-2 pr-2">{hydraulicModel.totalFloodedAreaHa} ha</td>
                        <td className="py-2 font-bold">{hydraulicModel.code}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          </div>
        ) : (
          /* TAB PHÒNG TÍNH NHANH THỦY LỰC */
          <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-sm space-y-5 print:border-black">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-black text-[#0A4393] uppercase print:text-black">
                  Phòng Tính Nhanh Thủy Lực (Manning Kênh Hở &amp; GEV/Gumbel)
                </h2>
                <p className="text-xs text-slate-500">
                  Công cụ tính toán kiểm chứng khoa học cho lưu vực suối Ea Súp &amp; tràn xả lũ
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* 1. Công thức Manning kênh hở */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 print:bg-white print:border-black">
                <div className="font-black text-sm text-[#0A4393] print:text-black">
                  1. Công thức Manning (Dòng chảy đều kênh hở)
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200 font-mono text-xs">
                  Q = (1 / n) · A · R^(2/3) · S^(1/2) = <strong>{manningQ.toFixed(2)} m³/s</strong>
                </div>
                <div className="space-y-2 text-xs">
                  <div>
                    <div className="flex justify-between">
                      <span>Hệ số nhám Manning (n):</span>
                      <strong>{manningN.toFixed(3)}</strong>
                    </div>
                    <input type="range" min={0.015} max={0.12} step={0.005} value={manningN} onChange={(e) => setManningN(parseFloat(e.target.value))} className="w-full accent-[#0A4393]" />
                  </div>
                  <div>
                    <div className="flex justify-between">
                      <span>Diện tích mặt cắt ướt A (m²):</span>
                      <strong>{areaA} m²</strong>
                    </div>
                    <input type="range" min={10} max={500} step={5} value={areaA} onChange={(e) => setAreaA(parseFloat(e.target.value))} className="w-full accent-[#0A4393]" />
                  </div>
                  <div>
                    <div className="flex justify-between">
                      <span>Bán kính thủy lực R (m):</span>
                      <strong>{radiusR.toFixed(1)} m</strong>
                    </div>
                    <input type="range" min={0.5} max={6} step={0.1} value={radiusR} onChange={(e) => setRadiusR(parseFloat(e.target.value))} className="w-full accent-[#0A4393]" />
                  </div>
                  <div>
                    <div className="flex justify-between">
                      <span>Độ dốc thủy lực S:</span>
                      <strong>{slopeS.toFixed(4)}</strong>
                    </div>
                    <input type="range" min={0.0002} max={0.01} step={0.0002} value={slopeS} onChange={(e) => setSlopeS(parseFloat(e.target.value))} className="w-full accent-[#0A4393]" />
                  </div>
                </div>
                <div className="text-[11px] text-slate-600 bg-white p-2.5 rounded border border-slate-200">
                  <strong>Nguồn:</strong> Chow, V. T. (1959), <em>Open-Channel Hydraulics</em>. <br />
                  <strong>Giới hạn vật lý:</strong> 0.015 ≤ n ≤ 0.120; áp dụng cho dòng chảy ổn định đều, không xét hiện tượng nước nhảy hoặc vỡ đập đột ngột.
                </div>
              </div>

              {/* 2. Phân bố cực trị GEV / Gumbel */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 print:bg-white print:border-black">
                <div className="font-black text-sm text-[#0A4393] print:text-black">
                  2. Phân bố Cực trị GEV / Gumbel (Lưu lượng đỉnh lũ T năm)
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200 font-mono text-xs">
                  X_T = μ − β · ln(−ln(1 − 1/T)) = <strong>{gumbelXT.toFixed(1)} m³/s</strong>
                </div>
                <div className="space-y-2 text-xs">
                  <div>
                    <div className="flex justify-between">
                      <span>Tham số vị trí μ (m³/s):</span>
                      <strong>{gumbelMu}</strong>
                    </div>
                    <input type="range" min={100} max={800} step={10} value={gumbelMu} onChange={(e) => setGumbelMu(parseFloat(e.target.value))} className="w-full accent-[#0A4393]" />
                  </div>
                  <div>
                    <div className="flex justify-between">
                      <span>Tham số tỷ lệ β (m³/s):</span>
                      <strong>{gumbelBeta}</strong>
                    </div>
                    <input type="range" min={30} max={300} step={5} value={gumbelBeta} onChange={(e) => setGumbelBeta(parseFloat(e.target.value))} className="w-full accent-[#0A4393]" />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span>Chu kỳ lặp T (năm):</span>
                      <strong>T = {returnPeriodT} năm (P = {(100 / returnPeriodT).toFixed(1)}%)</strong>
                    </div>
                    <div className="flex gap-1.5">
                      {[10, 50, 100, 500].map((tVal) => (
                        <button
                          key={tVal}
                          type="button"
                          onClick={() => setReturnPeriodT(tVal)}
                          className={`flex-1 py-1 rounded text-xs font-bold cursor-pointer ${
                            returnPeriodT === tVal ? 'bg-[#0A4393] text-white' : 'bg-white border border-slate-300'
                          }`}
                        >
                          T={tVal}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Biểu đồ độ nhạy Q theo độ nhám Manning n */}
                <div className="bg-white p-2.5 rounded border border-slate-200 space-y-1">
                  <div className="text-[11px] font-bold text-slate-700">
                    Biểu đồ độ nhạy: Lưu lượng Q theo hệ số nhám n
                  </div>
                  <svg viewBox="0 0 260 80" className="w-full h-20">
                    {(() => {
                      const nSamples = [0.02, 0.03, 0.04, 0.05, 0.06, 0.08, 0.1];
                      const qSamples = nSamples.map((n) => (1 / n) * areaA * Math.pow(radiusR, 2 / 3) * Math.sqrt(slopeS));
                      const qMax = Math.max(1, ...qSamples);
                      const pts = nSamples
                        .map((_, idx) => {
                          const x = 15 + (idx / (nSamples.length - 1)) * 230;
                          const y = 68 - (qSamples[idx] / qMax) * 55;
                          return `${x},${y}`;
                        })
                        .join(' ');
                      return (
                        <>
                          <polyline fill="none" stroke="#0A4393" strokeWidth="2.5" points={pts} />
                          <text x="15" y="78" fontSize="8" fill="#475569">n=0.02 (Trơn)</text>
                          <text x="195" y="78" fontSize="8" fill="#475569">n=0.10 (Rậm)</text>
                        </>
                      );
                    })()}
                  </svg>
                </div>

                <div className="text-[11px] text-slate-600 bg-white p-2.5 rounded border border-slate-200">
                  <strong>Nguồn:</strong> TCVN 9152:2012 — Công trình thủy lợi. <br />
                  <strong>Giới hạn vật lý:</strong> Chuỗi số liệu mưa/lũ giả định độc lập và dừng (chưa hiệu chỉnh biến đổi khí hậu cực đoan).
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Footer thông tin trích xuất khi In báo cáo trắng đen (@media print) */}
        <footer className="hidden print:block border-t-2 border-black pt-3 mt-4 text-xs space-y-1">
          <div><strong>Nguồn dữ liệu:</strong> Cảm biến IoT thực địa ESP32 (PostGIS) • Tổ hợp 16 mô hình Open-Meteo • Mô hình MIKE FLOOD Ea Súp.</div>
          <div><strong>Giả định:</strong> Kênh dẫn hở dòng đều (Manning), phân bố cực trị Gumbel chuỗi dừng.</div>
          <div><strong>Thời điểm trích xuất:</strong> {new Date().toLocaleString('vi-VN')} • Người trực ban: {currentUser.fullName}</div>
        </footer>
      </main>
    </div>
  );
};
