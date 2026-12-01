'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  Flame,
  Waves,
  ShieldAlert,
  Fish,
  Clock,
  AlertTriangle,
  CheckCircle2,
  GitCompare,
} from 'lucide-react';
import type { IoTTelemetryData } from '@/services/telemetryStore';

interface IoTMonitoringCenterProps {
  iotData: IoTTelemetryData;
  lastSyncTime: string;
}

type TimeRangeFilter = '1h' | '6h' | '24h' | '7d';
type StationId = 'TK293' | 'HO_THUONG' | 'HO_HA' | 'HO_TRUNG_CHUYEN';

export const IoTMonitoringCenter: React.FC<IoTMonitoringCenterProps> = ({
  iotData,
  lastSyncTime,
}) => {
  const [timeRange, setTimeRange] = useState<TimeRangeFilter>('24h');
  const [selectedStation, setSelectedStation] = useState<StationId>('TK293');
  const [showCompareTable, setShowCompareTable] = useState<boolean>(true);

  const stations = useMemo(
    () => [
      {
        id: 'TK293' as const,
        name: 'Trạm giám sát lâm nghiệp TK-293',
        modeLabel: 'MÔ PHỎNG / DEMO',
        connectionStatus: 'Đang chạy dữ liệu mô phỏng (chưa gắn cảm biến thực tế)',
        temp: `${iotData.tk293.temperature}°C`,
        humidity: `${iotData.tk293.humidity}%`,
        gas: `${iotData.tk293.smokeCo} ppm CO`,
        waterLevel: 'Không áp dụng',
        isAnomaly: iotData.tk293.temperature > 45 || iotData.tk293.smokeCo > 50,
        anomalyText:
          iotData.tk293.temperature > 45 || iotData.tk293.smokeCo > 50
            ? 'Nhiệt độ hoặc khói CO vượt ngưỡng cháy rừng'
            : null,
        icon: Flame,
        accent: 'text-[#14532D] bg-[#F0FDF4] border-[#14532D]/25',
      },
      {
        id: 'HO_THUONG' as const,
        name: 'Trạm thủy văn Hồ Ea Súp Thượng',
        modeLabel: 'MÔ PHỎNG / DEMO',
        connectionStatus: 'Đang chạy dữ liệu mô phỏng theo 11 mốc Chi nhánh Thủy lợi',
        temp: 'Không gắn cảm biến nhiệt',
        humidity: 'Không áp dụng',
        gas: 'Không áp dụng',
        waterLevel: `${iotData.hoThuong.elevation.toFixed(2)} m (Xả ${iotData.hoThuong.discharge} m³/s)`,
        isAnomaly: iotData.hoThuong.discharge >= 100 || iotData.hoThuong.riseRate > 30,
        anomalyText:
          iotData.hoThuong.riseRate > 30
            ? `Tốc độ dâng nhanh bất thường +${iotData.hoThuong.riseRate} cm/h`
            : iotData.hoThuong.discharge >= 100
            ? `Lưu lượng xả đạt ${iotData.hoThuong.discharge} m³/s (>= Báo động I)`
            : null,
        icon: Waves,
        accent: 'text-[#0A4393] bg-[#EFF6FF] border-[#0A4393]/25',
      },
      {
        id: 'HO_HA' as const,
        name: 'Trạm Hồ Ea Súp Hạ',
        modeLabel: 'MÔ PHỎNG / DEMO',
        connectionStatus: 'Đang chạy dữ liệu mô phỏng nguồn nước sinh hoạt',
        temp: 'Không áp dụng',
        humidity: 'Không áp dụng',
        gas: `Độ đục: ${iotData.hoHa.turbidity} NTU`,
        waterLevel: `${(iotData.hoHa.elevation ?? 196.35).toFixed(2)} m (${iotData.hoHa.capacityPct}%)`,
        isAnomaly: iotData.hoHa.illegalCages > 0 || iotData.hoHa.turbidity > 6,
        anomalyText:
          iotData.hoHa.illegalCages > 0
            ? `Cảnh báo vi phạm: Phát hiện ${iotData.hoHa.illegalCages} lồng bè trái phép`
            : iotData.hoHa.turbidity > 6
            ? `Độ đục tăng cao ${iotData.hoHa.turbidity} NTU`
            : null,
        icon: ShieldAlert,
        accent: 'text-sky-900 bg-sky-50 border-sky-200',
      },
      {
        id: 'HO_TRUNG_CHUYEN' as const,
        name: 'Trạm Hồ Trung Chuyển',
        modeLabel: 'MÔ PHỎNG / DEMO',
        connectionStatus: 'Đang chạy dữ liệu mô phỏng thủy sản Thôn Đoàn Kết',
        temp: 'Không áp dụng',
        humidity: 'Không áp dụng',
        gas: `Oxy DO: ${iotData.hoTrungChuyen.dissolvedOxygen} mg/L • pH ${iotData.hoTrungChuyen.ph}`,
        waterLevel: `Nguy cơ tràn: ${iotData.hoTrungChuyen.overflowRisk}`,
        isAnomaly:
          iotData.hoTrungChuyen.dissolvedOxygen < 4.0 ||
          iotData.hoTrungChuyen.overflowRisk === 'Cao' ||
          iotData.hoTrungChuyen.dykeStatus === 'Tràn bờ',
        anomalyText:
          iotData.hoTrungChuyen.dissolvedOxygen < 4.0
            ? `Oxy hòa tan thấp ${iotData.hoTrungChuyen.dissolvedOxygen} mg/L (< 4.0 mg/L)`
            : iotData.hoTrungChuyen.overflowRisk === 'Cao'
            ? 'Nguy cơ tràn bờ hồ thủy sản'
            : null,
        icon: Fish,
        accent: 'text-teal-900 bg-teal-50 border-teal-200',
      },
    ],
    [iotData]
  );

  // Tạo chuỗi lịch sử minh họa theo khung thời gian được chọn
  const historyPoints = useMemo(() => {
    const labelsMap: Record<TimeRangeFilter, string[]> = {
      '1h': ['-50p', '-40p', '-30p', '-20p', '-10p', 'Hiện tại'],
      '6h': ['-5h', '-4h', '-3h', '-2h', '-1h', 'Hiện tại'],
      '24h': ['-20h', '-16h', '-12h', '-8h', '-4h', 'Hiện tại'],
      '7d': ['T-5', 'T-4', 'T-3', 'T-2', 'Hôm qua', 'Hôm nay'],
    };
    const labels = labelsMap[timeRange];
    const baseVal =
      selectedStation === 'TK293'
        ? iotData.tk293.temperature
        : selectedStation === 'HO_THUONG'
        ? iotData.hoThuong.elevation
        : selectedStation === 'HO_HA'
        ? iotData.hoHa.turbidity
        : iotData.hoTrungChuyen.dissolvedOxygen;

    const offsets =
      selectedStation === 'TK293'
        ? [-2.1, -1.5, -0.8, -0.4, -0.2, 0]
        : selectedStation === 'HO_THUONG'
        ? [-0.15, -0.12, -0.08, -0.05, -0.02, 0]
        : selectedStation === 'HO_HA'
        ? [-0.4, -0.3, -0.1, 0.2, 0.1, 0]
        : [0.3, 0.2, 0.1, -0.1, 0.0, 0];

    return labels.map((lbl, idx) => ({
      label: lbl,
      value: Number((baseVal + offsets[idx]).toFixed(2)),
    }));
  }, [timeRange, selectedStation, iotData]);

  const minChart = Math.min(...historyPoints.map((p) => p.value));
  const maxChart = Math.max(...historyPoints.map((p) => p.value));
  const spanChart = Math.max(0.1, maxChart - minChart);
  const activeStationObj = stations.find((s) => s.id === selectedStation) || stations[0];

  return (
    <section className="space-y-4">
      {/* Banner cảnh báo minh bạch dữ liệu DEMO/MÔ PHỎNG */}
      <div className="bg-amber-50 border border-amber-300 rounded-xl p-3.5 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-xs">
        <div className="flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <span className="font-extrabold uppercase">Lưu ý minh bạch dữ liệu quan trắc (DEMO / MÔ PHỎNG): </span>
            Hệ thống hiện sử dụng bộ dữ liệu mô phỏng và kịch bản kiểm thử trên WebApp vì chưa kết nối phần cứng trạm cảm biến vật lý thực địa tại xã Ea Súp.
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-md bg-amber-200 text-amber-950 font-mono font-bold text-[10px] shrink-0 self-start sm:self-center">
          4 TRẠM MÔ PHỎNG • {lastSyncTime}
        </span>
      </div>

      {/* Bộ lọc thời gian & nút so sánh */}
      <div className="bg-white border border-[#0A4393]/20 rounded-xl p-3.5 shadow-sm flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#0A4393]" />
          <h2 className="text-sm font-extrabold text-[#0A4393] uppercase">
            Trung tâm Quan trắc 4 Trạm Trọng điểm
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-[#F0F5FC] p-1 rounded-lg border border-[#0A4393]/15 text-xs">
            {(['1h', '6h', '24h', '7d'] as TimeRangeFilter[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setTimeRange(r)}
                className={`px-2.5 py-1 rounded font-bold cursor-pointer transition-all ${
                  timeRange === r ? 'bg-[#0A4393] text-white' : 'text-slate-700 hover:bg-white'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowCompareTable((v) => !v)}
            className="px-3 py-1.5 rounded-lg border border-[#0A4393]/30 bg-white hover:bg-[#F0F5FC] text-[#0A4393] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span>{showCompareTable ? 'Ẩn bảng so sánh' : 'So sánh các trạm'}</span>
          </button>
        </div>
      </div>

      {/* 4 Card trạm quan trắc */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {stations.map((st) => {
          const Icon = st.icon;
          const isSelected = selectedStation === st.id;
          return (
            <div
              key={st.id}
              onClick={() => setSelectedStation(st.id)}
              className={`rounded-xl border p-4 shadow-sm transition-all cursor-pointer ${
                isSelected ? 'ring-2 ring-[#0A4393] bg-white' : 'bg-white hover:border-[#0A4393]/50'
              } ${st.isAnomaly ? 'border-rose-400' : 'border-[#0A4393]/20'}`}
            >
              <div className="flex items-start justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div className={`p-2 rounded-lg border ${st.accent}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 truncate">{st.name}</h3>
                    <div className="text-[11px] text-slate-500 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>Cập nhật: {lastSyncTime}</span>
                    </div>
                  </div>
                </div>

                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-mono font-bold text-[10px] shrink-0">
                  {st.modeLabel}
                </span>
              </div>

              <div className="text-[11px] text-slate-600 mb-2.5 italic">{st.connectionStatus}</div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2 rounded bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block text-[10px]">Nhiệt độ:</span>
                  <strong className="text-slate-900">{st.temp}</strong>
                </div>
                <div className="p-2 rounded bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block text-[10px]">Độ ẩm:</span>
                  <strong className="text-slate-900">{st.humidity}</strong>
                </div>
                <div className="p-2 rounded bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block text-[10px]">Khói / Chất lượng nước:</span>
                  <strong className="text-slate-900">{st.gas}</strong>
                </div>
                <div className="p-2 rounded bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block text-[10px]">Mực nước:</span>
                  <strong className="text-[#0A4393]">{st.waterLevel}</strong>
                </div>
              </div>

              {st.isAnomaly && st.anomalyText ? (
                <div className="mt-2.5 p-2 rounded-lg bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Bất thường: {st.anomalyText}</span>
                </div>
              ) : (
                <div className="mt-2.5 p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Không phát hiện dữ liệu bất thường</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Biểu đồ lịch sử trạm đang chọn */}
      <div className="bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-bold text-[#0A4393]">
              Biểu đồ Lịch sử ({timeRange}): {activeStationObj.name}
            </h3>
            <p className="text-[11px] text-slate-500">
              Chuỗi dữ liệu mô phỏng theo khung thời gian {timeRange} (nhấn vào từng thẻ trạm phía trên để đổi biểu đồ).
            </p>
          </div>
          <span className="text-[10px] font-mono bg-slate-100 text-slate-700 px-2 py-1 rounded font-bold">
            Dữ liệu mẫu thử nghiệm
          </span>
        </div>

        <svg viewBox="0 0 420 120" className="w-full h-36 overflow-visible">
          <line x1="30" y1="15" x2="30" y2="95" stroke="#CBD5E1" strokeWidth="1" />
          <line x1="30" y1="95" x2="405" y2="95" stroke="#CBD5E1" strokeWidth="1" />
          <polyline
            fill="none"
            stroke="#14532D"
            strokeWidth="2.5"
            points={historyPoints
              .map((pt, idx) => {
                const x = 45 + idx * 68;
                const y = 88 - ((pt.value - minChart) / spanChart) * 65;
                return `${x},${y.toFixed(1)}`;
              })
              .join(' ')}
          />
          {historyPoints.map((pt, idx) => {
            const x = 45 + idx * 68;
            const y = 88 - ((pt.value - minChart) / spanChart) * 65;
            return (
              <g key={pt.label}>
                <circle cx={x} cy={y} r="4" fill="#14532D" />
                <text x={x} y={y - 8} textAnchor="middle" fontSize="9.5" fill="#14532D" fontWeight="bold">
                  {pt.value}
                </text>
                <text x={x} y="112" textAnchor="middle" fontSize="9" fill="#64748B">
                  {pt.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Bảng so sánh 4 trạm - cuộn ngang an toàn trên điện thoại */}
      {showCompareTable && (
        <div className="bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm">
          <h3 className="text-sm font-bold text-[#0A4393] mb-2.5">Bảng So sánh Dữ liệu Các Trạm</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="bg-[#F0F5FC] text-[#0A4393] border-b border-[#0A4393]/20">
                  <th className="p-2.5 font-bold">Tên trạm</th>
                  <th className="p-2.5 font-bold">Trạng thái nguồn</th>
                  <th className="p-2.5 font-bold">Chỉ số chính</th>
                  <th className="p-2.5 font-bold">Phát hiện bất thường</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stations.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="p-2.5 font-bold text-slate-900">{s.name}</td>
                    <td className="p-2.5">
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-mono text-[10px] font-bold">
                        {s.modeLabel}
                      </span>
                    </td>
                    <td className="p-2.5 text-slate-700">
                      {s.id === 'TK293' ? `${s.temp} • ${s.humidity} • ${s.gas}` : `${s.waterLevel} • ${s.gas}`}
                    </td>
                    <td className="p-2.5">
                      {s.isAnomaly ? (
                        <span className="text-rose-700 font-bold">{s.anomalyText}</span>
                      ) : (
                        <span className="text-emerald-700 font-semibold">Bình thường</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};

