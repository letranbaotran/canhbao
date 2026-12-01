'use client';

import React, { useMemo, useState } from 'react';
import {
  Flame,
  Waves,
  BrainCircuit,
  AlertTriangle,
  Info,
  TrendingUp,
  CheckCircle2,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import type { IoTTelemetryData } from '@/services/telemetryStore';
import { analyzeForestFireRisk, type FireRiskInput } from '@/services/aiFireRiskService';
import { analyzeHydroFloodRisk } from '@/services/aiHydroAnalysisService';

interface AIAnalysisPanelProps {
  iotData: IoTTelemetryData;
}

export const AIAnalysisPanel: React.FC<AIAnalysisPanelProps> = ({ iotData }) => {
  const [activeSubTab, setActiveSubTab] = useState<'FIRE' | 'HYDRO'>('FIRE');

  // Tham số nghiên cứu bổ sung cho mô hình cháy rừng
  const [rainfall24h, setRainfall24h] = useState<number>(2);
  const [firmsHotspots, setFirmsHotspots] = useState<number>(1);
  const [firmsMaxFrp, setFirmsMaxFrp] = useState<number>(14.2);
  const [historicalFireCount, setHistoricalFireCount] = useState<number>(2);

  // Tham số nghiên cứu bổ sung cho mô hình thủy văn
  const [basinRainfall24h, setBasinRainfall24h] = useState<number>(18);

  const fireInput: FireRiskInput = useMemo(
    () => ({
      temperatureC: iotData.tk293.temperature,
      humidityPct: iotData.tk293.humidity,
      rainfall24hMm: rainfall24h,
      windSpeedMs: iotData.tk293.windSpeed,
      smokeCoPpm: iotData.tk293.smokeCo,
      firmsHotspotCount: firmsHotspots,
      firmsMaxFrpMw: firmsMaxFrp,
      historicalFireCount,
    }),
    [iotData.tk293, rainfall24h, firmsHotspots, firmsMaxFrp, historicalFireCount]
  );

  const fireResult = useMemo(() => analyzeForestFireRisk(fireInput), [fireInput]);

  const hydroResult = useMemo(
    () =>
      analyzeHydroFloodRisk({
        elevationM: iotData.hoThuong.elevation,
        riseRateCmPerHour: iotData.hoThuong.riseRate,
        rainfall24hMm: basinRainfall24h,
        dischargeM3s: iotData.hoThuong.discharge,
        capacityMillionM3: iotData.hoThuong.capacity,
        maxNormalCapacityMillionM3: 146.9,
      }),
    [iotData.hoThuong, basinRainfall24h]
  );

  const fireBadgeColor =
    fireResult.riskLevel === 'RẤT CAO'
      ? 'bg-rose-600 text-white'
      : fireResult.riskLevel === 'CAO'
      ? 'bg-orange-600 text-white'
      : fireResult.riskLevel === 'TRUNG BÌNH'
      ? 'bg-amber-500 text-slate-950'
      : 'bg-emerald-600 text-white';

  const hydroBadgeColor =
    hydroResult.riskLevel === 'NGUY HIỂM (BĐ III+)'
      ? 'bg-rose-600 text-white'
      : hydroResult.riskLevel === 'CẢNH BÁO (BĐ II)'
      ? 'bg-orange-600 text-white'
      : hydroResult.riskLevel === 'THEO DÕI (BĐ I)'
      ? 'bg-amber-500 text-slate-950'
      : 'bg-emerald-600 text-white';

  // Chuẩn bị SVG chart mực nước
  const chartPoints = hydroResult.historySeries;
  const minZ = Math.min(...chartPoints.map((p) => p.elevationM), 215.0);
  const maxZ = Math.max(...chartPoints.map((p) => p.elevationM), 218.5);
  const spanZ = Math.max(0.5, maxZ - minZ);

  return (
    <section className="space-y-4">
      {/* Header giới thiệu module AI */}
      <div className="bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#0A4393] flex items-center gap-2">
            <BrainCircuit className="w-5 h-5 text-[#14532D]" />
            <span>PHÂN TÍCH AI & MÔ HÌNH CẢNH BÁO ĐA BIẾN</span>
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Kết hợp dữ liệu cảm biến hiện tại với biến khí tượng - thủy văn để giải thích căn cứ cảnh báo.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-[#F0F5FC] p-1 rounded-lg border border-[#0A4393]/15 shrink-0">
          <button
            type="button"
            onClick={() => setActiveSubTab('FIRE')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
              activeSubTab === 'FIRE'
                ? 'bg-[#14532D] text-white shadow-xs'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>AI Nguy cơ Cháy rừng</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('HYDRO')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
              activeSubTab === 'HYDRO'
                ? 'bg-[#0A4393] text-white shadow-xs'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            <Waves className="w-3.5 h-3.5" />
            <span>AI Thủy văn & Ngập lụt</span>
          </button>
        </div>
      </div>

      {activeSubTab === 'FIRE' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Cột trái: Tham số đầu vào */}
          <div className="lg:col-span-5 bg-white border border-[#14532D]/20 rounded-xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-[#14532D] flex items-center gap-1.5">
                <SlidersHorizontal className="w-4 h-4" />
                <span>Dữ liệu Đầu vào Đa biến (TK-293)</span>
              </h3>
              <span className="text-[10px] font-mono bg-amber-50 text-amber-800 border border-amber-300 px-2 py-0.5 rounded font-bold">
                MÔ HÌNH THỬ NGHIỆM
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Nhiệt độ trạm:</div>
                <div className="font-extrabold text-slate-900 text-sm">{fireInput.temperatureC}°C</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Độ ẩm không khí:</div>
                <div className="font-extrabold text-slate-900 text-sm">{fireInput.humidityPct}%</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Tốc độ gió:</div>
                <div className="font-extrabold text-slate-900 text-sm">{fireInput.windSpeedMs} m/s</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Khói CO:</div>
                <div className="font-extrabold text-slate-900 text-sm">{fireInput.smokeCoPpm} ppm</div>
              </div>
            </div>

            <div className="space-y-2.5 pt-1 text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-semibold text-slate-700">Lượng mưa 24h (giả lập nghiên cứu):</span>
                  <strong className="text-[#0A4393]">{rainfall24h} mm</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  step={1}
                  value={rainfall24h}
                  onChange={(e) => setRainfall24h(Number(e.target.value))}
                  className="w-full accent-[#14532D] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-semibold text-slate-700">Điểm nóng NASA FIRMS (5km):</span>
                  <strong className="text-[#0A4393]">{firmsHotspots} điểm</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={5}
                  step={1}
                  value={firmsHotspots}
                  onChange={(e) => setFirmsHotspots(Number(e.target.value))}
                  className="w-full accent-[#14532D] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-semibold text-slate-700">Công suất bức xạ FRP max:</span>
                  <strong className="text-[#0A4393]">{firmsMaxFrp} MW</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={40}
                  step={0.5}
                  value={firmsMaxFrp}
                  onChange={(e) => setFirmsMaxFrp(Number(e.target.value))}
                  className="w-full accent-[#14532D] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-semibold text-slate-700">Lịch sử cháy khu vực (số vụ):</span>
                  <strong className="text-[#0A4393]">{historicalFireCount} vụ</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={6}
                  step={1}
                  value={historicalFireCount}
                  onChange={(e) => setHistoricalFireCount(Number(e.target.value))}
                  className="w-full accent-[#14532D] cursor-pointer"
                />
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
              <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{fireResult.modelDisclaimer}</span>
            </div>
          </div>

          {/* Cột phải: Kết quả phân tích & Giải thích */}
          <div className="lg:col-span-7 bg-white border border-[#14532D]/20 rounded-xl p-4 shadow-sm space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <div className="text-xs font-semibold text-slate-500">KẾT QUẢ ĐÁNH GIÁ NGUY CƠ CHÁY RỪNG</div>
                <div className="text-xl font-black text-slate-900 mt-0.5">
                  Chỉ số tổng hợp: {fireResult.riskScore}/100 điểm
                </div>
              </div>
              <span className={`px-3.5 py-1.5 rounded-lg text-sm font-black tracking-wide ${fireBadgeColor}`}>
                NGUY CƠ: {fireResult.riskLevel}
              </span>
            </div>

            {/* Phân biệt 3 tầng tín hiệu */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200">
                <div className="font-bold text-[#0A4393] mb-1">1. Dự báo mô hình thử nghiệm</div>
                <p className="text-slate-700 leading-relaxed">{fireResult.signalClassification.aiExperimentalForecast}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200">
                <div className="font-bold text-amber-900 mb-1">2. Cảnh báo theo ngưỡng</div>
                <p className="text-slate-700 leading-relaxed">{fireResult.signalClassification.thresholdBasedAlert}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                <div className="font-bold text-[#14532D] mb-1">3. Sự kiện đã xác minh</div>
                <p className="text-slate-700 leading-relaxed">{fireResult.signalClassification.verifiedEventStatus}</p>
              </div>
            </div>

            {/* Các yếu tố ảnh hưởng */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-800 uppercase">Đóng góp của các yếu tố ảnh hưởng</div>
              {fireResult.factors.map((f) => (
                <div key={f.factor} className="space-y-1 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold text-slate-700">
                      {f.factor} <span className="text-slate-400">({f.weightPct}%)</span>
                    </span>
                    <span className="font-mono font-bold text-[#14532D]">{f.score}/100</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#14532D] rounded-full transition-all duration-300"
                      style={{ width: `${f.score}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-slate-500">{f.note}</div>
                </div>
              ))}
            </div>

            {/* Xu hướng & Giải thích */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="font-bold text-[#0A4393] flex items-center gap-1.5 mb-1">
                  <TrendingUp className="w-4 h-4" />
                  <span>Phân tích xu hướng</span>
                </div>
                <p className="text-slate-700 leading-relaxed">{fireResult.trendAnalysis}</p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="font-bold text-[#0A4393] flex items-center gap-1.5 mb-1">
                  <ShieldAlert className="w-4 h-4" />
                  <span>Giải thích căn cứ cảnh báo</span>
                </div>
                <p className="text-slate-700 leading-relaxed">{fireResult.explanation}</p>
              </div>
            </div>

            {/* Khuyến nghị phòng ngừa */}
            <div className="p-3 rounded-lg bg-[#F0FDF4] border border-[#14532D]/25 text-xs">
              <div className="font-bold text-[#14532D] mb-1.5 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Khuyến nghị phòng ngừa</span>
              </div>
              <ul className="list-disc list-inside space-y-1 text-slate-700">
                {fireResult.recommendations.map((rec, i) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Cột trái: Đầu vào thủy văn */}
          <div className="lg:col-span-5 bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-[#0A4393] flex items-center gap-1.5">
                <Waves className="w-4 h-4" />
                <span>Thông số Thủy văn Hồ Ea Súp Thượng</span>
              </h3>
              <span className="text-[10px] font-mono bg-blue-50 text-[#0A4393] border border-blue-200 px-2 py-0.5 rounded font-bold">
                ĐỒNG BỘ STORE
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Mực nước hồ (Z):</div>
                <div className="font-extrabold text-[#0A4393] text-sm">
                  {iotData.hoThuong.elevation.toFixed(2)} m
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Tốc độ thay đổi:</div>
                <div className="font-extrabold text-[#0A4393] text-sm">
                  {iotData.hoThuong.riseRate >= 0 ? `+${iotData.hoThuong.riseRate}` : iotData.hoThuong.riseRate} cm/h
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Lưu lượng xả (Q):</div>
                <div className="font-extrabold text-[#0A4393] text-sm">{iotData.hoThuong.discharge} m³/s</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Dung tích hồ (W):</div>
                <div className="font-extrabold text-[#0A4393] text-sm">
                  {iotData.hoThuong.capacity}M m³ ({hydroResult.capacityPct}%)
                </div>
              </div>
            </div>

            <div className="text-xs pt-1">
              <div className="flex justify-between mb-1">
                <span className="font-semibold text-slate-700">Lượng mưa lưu vực 24h (giả lập):</span>
                <strong className="text-[#0A4393]">{basinRainfall24h} mm</strong>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                step={2}
                value={basinRainfall24h}
                onChange={(e) => setBasinRainfall24h(Number(e.target.value))}
                className="w-full accent-[#0A4393] cursor-pointer"
              />
            </div>

            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{hydroResult.scientificLimitation}</span>
            </div>
          </div>

          {/* Cột phải: Phân tích thủy văn & Biểu đồ lịch sử */}
          <div className="lg:col-span-7 bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <div className="text-xs font-semibold text-slate-500">TRẠNG THÁI PHÂN TÍCH THỦY VĂN</div>
                <div className="text-base font-extrabold text-slate-900 mt-0.5">
                  Xu hướng mực nước: {hydroResult.trendDirection}
                </div>
              </div>
              <span className={`px-3.5 py-1.5 rounded-lg text-xs font-black tracking-wide ${hydroBadgeColor}`}>
                {hydroResult.riskLevel}
              </span>
            </div>

            {hydroResult.anomalyDetected && hydroResult.anomalyReason && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-300 text-xs text-rose-900 font-semibold flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Phát hiện biến động bất thường: </span>
                  {hydroResult.anomalyReason}
                </div>
              </div>
            )}

            {/* Biểu đồ lịch sử SVG */}
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-bold text-[#0A4393]">Biểu đồ biến động mực nước 6 giờ gần nhất (Mô phỏng)</span>
                <span className="text-[11px] font-mono text-slate-500">Ngưỡng BĐ I: 217.54m</span>
              </div>
              <svg viewBox="0 0 420 120" className="w-full h-32 overflow-visible">
                <line x1="35" y1="15" x2="35" y2="95" stroke="#CBD5E1" strokeWidth="1" />
                <line x1="35" y1="95" x2="405" y2="95" stroke="#CBD5E1" strokeWidth="1" />
                <polyline
                  fill="none"
                  stroke="#0A4393"
                  strokeWidth="2.5"
                  points={chartPoints
                    .map((pt, idx) => {
                      const x = 45 + idx * 68;
                      const y = 90 - ((pt.elevationM - minZ) / spanZ) * 70;
                      return `${x},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
                {chartPoints.map((pt, idx) => {
                  const x = 45 + idx * 68;
                  const y = 90 - ((pt.elevationM - minZ) / spanZ) * 70;
                  return (
                    <g key={pt.timeLabel}>
                      <circle cx={x} cy={y} r="4" fill="#0A4393" />
                      <text x={x} y={y - 8} textAnchor="middle" fontSize="9" fill="#0A4393" fontWeight="bold">
                        {pt.elevationM}m
                      </text>
                      <text x={x} y="110" textAnchor="middle" fontSize="9" fill="#64748B">
                        {pt.timeLabel}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
              <div className="font-bold text-[#0A4393] mb-1">Căn cứ phân tích & Dự báo chạm ngưỡng</div>
              <p className="text-slate-700 leading-relaxed">{hydroResult.explanation}</p>
            </div>

            <div className="p-3 rounded-lg bg-[#EFF6FF] border border-[#0A4393]/25 text-xs">
              <div className="font-bold text-[#0A4393] mb-1.5">Khuyến nghị điều hành</div>
              <ul className="list-disc list-inside space-y-1 text-slate-700">
                {hydroResult.recommendations.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

