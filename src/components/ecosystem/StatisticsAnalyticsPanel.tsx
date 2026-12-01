'use client';

import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  Printer,
  Calendar,
  TrendingUp,
  Flame,
  Waves,
  ShieldAlert,
} from 'lucide-react';
import {
  getStoredStructuredAlerts,
  exportAlertsToCsv,
} from '@/services/alertCenterService';
import type { IoTTelemetryData } from '@/services/telemetryStore';

interface StatisticsAnalyticsPanelProps {
  iotData: IoTTelemetryData;
}

type PeriodMode = 'DAY' | 'WEEK' | 'MONTH';

export const StatisticsAnalyticsPanel: React.FC<StatisticsAnalyticsPanelProps> = ({ iotData }) => {
  const [period, setPeriod] = useState<PeriodMode>('WEEK');
  const [comparePrev, setComparePrev] = useState<boolean>(true);

  const alerts = useMemo(() => getStoredStructuredAlerts(), []);

  const periodStats = useMemo(() => {
    if (period === 'DAY') {
      return {
        label: 'Hôm nay (24 giờ)',
        prevLabel: 'Hôm qua',
        totalAlerts: 1,
        prevTotalAlerts: 2,
        fireAlerts: 0,
        floodAlerts: 1,
        envAlerts: 0,
        avgTemp: iotData.tk293.temperature,
        prevAvgTemp: Number((iotData.tk293.temperature - 0.8).toFixed(1)),
        avgLevel: iotData.hoThuong.elevation,
        prevAvgLevel: Number((iotData.hoThuong.elevation - 0.04).toFixed(2)),
        tempSeries: [28.4, 30.1, 32.4, 34.0, 33.2, iotData.tk293.temperature],
        seriesLabels: ['04h', '08h', '12h', '14h', '16h', 'Hiện tại'],
      };
    }
    if (period === 'MONTH') {
      return {
        label: '30 ngày gần nhất',
        prevLabel: 'Tháng trước',
        totalAlerts: alerts.length + 5,
        prevTotalAlerts: 7,
        fireAlerts: 3,
        floodAlerts: 4,
        envAlerts: 2,
        avgTemp: 33.8,
        prevAvgTemp: 32.1,
        avgLevel: iotData.hoThuong.elevation,
        prevAvgLevel: 215.95,
        tempSeries: [31.2, 32.5, 33.0, 34.4, 35.1, iotData.tk293.temperature],
        seriesLabels: ['Tuần 1', 'Tuần 2', 'Tuần 3', 'Tuần 4', 'Tuần 5', 'Hiện tại'],
      };
    }
    return {
      label: '7 ngày gần nhất',
      prevLabel: 'Tuần trước',
      totalAlerts: alerts.length,
      prevTotalAlerts: 3,
      fireAlerts: alerts.filter((a) => a.hazardType === 'FOREST_FIRE').length,
      floodAlerts: alerts.filter((a) => a.hazardType === 'FLOOD').length,
      envAlerts: alerts.filter((a) => a.hazardType === 'ENVIRONMENT').length,
      avgTemp: Number((iotData.tk293.temperature - 0.3).toFixed(1)),
      prevAvgTemp: Number((iotData.tk293.temperature - 1.2).toFixed(1)),
      avgLevel: iotData.hoThuong.elevation,
      prevAvgLevel: Number((iotData.hoThuong.elevation - 0.12).toFixed(2)),
      tempSeries: [30.8, 31.4, 32.1, 33.5, 32.9, iotData.tk293.temperature],
      seriesLabels: ['T2', 'T3', 'T4', 'T5', 'T6', 'Hiện tại'],
    };
  }, [period, alerts, iotData]);

  const maxTemp = Math.max(...periodStats.tempSeries, 36);
  const minTemp = Math.min(...periodStats.tempSeries, 26);

  return (
    <section className="space-y-4">
      {/* Header + Bộ lọc Ngày / Tuần / Tháng + Xuất CSV / PDF */}
      <div className="bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#0A4393] flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#14532D]" />
            <span>THỐNG KÊ & PHÂN TÍCH XU HƯỚNG DỮ LIỆU</span>
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Tổng hợp cảnh báo, biến động nhiệt độ & mực nước (Chuỗi lịch sử minh họa từ dữ liệu mẫu nghiên cứu).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-[#F0F5FC] p-1 rounded-lg border border-[#0A4393]/15 text-xs">
            <Calendar className="w-3.5 h-3.5 text-[#0A4393] ml-1.5" />
            {(
              [
                { id: 'DAY', label: 'Ngày' },
                { id: 'WEEK', label: 'Tuần' },
                { id: 'MONTH', label: 'Tháng' },
              ] as Array<{ id: PeriodMode; label: string }>
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`px-2.5 py-1 rounded font-bold cursor-pointer ${
                  period === p.id ? 'bg-[#0A4393] text-white' : 'text-slate-700 hover:bg-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
            <input
              type="checkbox"
              checked={comparePrev}
              onChange={(e) => setComparePrev(e.target.checked)}
              className="accent-[#0A4393]"
            />
            <span>So sánh {periodStats.prevLabel}</span>
          </label>

          <button
            type="button"
            onClick={() => exportAlertsToCsv(alerts)}
            className="px-3 py-1.5 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Xuất CSV</span>
          </button>

          <button
            type="button"
            onClick={() => typeof window !== 'undefined' && window.print()}
            className="px-3 py-1.5 rounded-lg bg-[#0A4393] hover:bg-[#083576] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>In / Xuất PDF</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#0A4393]/20 rounded-xl p-3.5 shadow-sm">
          <div className="text-xs text-slate-500 font-semibold">Tổng cảnh báo ({periodStats.label})</div>
          <div className="text-2xl font-black text-[#0A4393] mt-1">{periodStats.totalAlerts}</div>
          {comparePrev && (
            <div className="text-[11px] text-slate-500 mt-1">
              {periodStats.prevLabel}: <strong>{periodStats.prevTotalAlerts}</strong>
            </div>
          )}
        </div>

        <div className="bg-white border border-[#0A4393]/20 rounded-xl p-3.5 shadow-sm">
          <div className="text-xs text-slate-500 font-semibold">Tình trạng 4 trạm</div>
          <div className="text-2xl font-black text-[#14532D] mt-1">4/4 Mô phỏng</div>
          <div className="text-[11px] text-amber-700 font-semibold mt-1">
            Chế độ DEMO / Kiểm thử
          </div>
        </div>

        <div className="bg-white border border-[#0A4393]/20 rounded-xl p-3.5 shadow-sm">
          <div className="text-xs text-slate-500 font-semibold">Nhiệt độ TB (TK-293)</div>
          <div className="text-2xl font-black text-orange-600 mt-1">{periodStats.avgTemp}°C</div>
          {comparePrev && (
            <div className="text-[11px] text-slate-500 mt-1">
              {periodStats.prevLabel}: <strong>{periodStats.prevAvgTemp}°C</strong>
            </div>
          )}
        </div>

        <div className="bg-white border border-[#0A4393]/20 rounded-xl p-3.5 shadow-sm">
          <div className="text-xs text-slate-500 font-semibold">Mực nước Hồ Thượng</div>
          <div className="text-2xl font-black text-[#0A4393] mt-1">{periodStats.avgLevel.toFixed(2)} m</div>
          {comparePrev && (
            <div className="text-[11px] text-slate-500 mt-1">
              {periodStats.prevLabel}: <strong>{periodStats.prevAvgLevel.toFixed(2)} m</strong>
            </div>
          )}
        </div>
      </div>

      {/* 2 Biểu đồ gọn gàng dễ đọc */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Phân loại cảnh báo */}
        <div className="bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-[#0A4393]">Phân loại Cảnh báo theo Nhóm Thiên tai</h3>
          <div className="space-y-2.5 text-xs">
            {[
              { label: 'Cháy rừng (TK-293)', count: periodStats.fireAlerts, color: 'bg-orange-500', icon: Flame },
              { label: 'Ngập lụt (Hồ Thượng & Hạ du)', count: periodStats.floodAlerts, color: 'bg-[#0A4393]', icon: Waves },
              { label: 'Bất thường môi trường (Hồ Hạ / Cá)', count: periodStats.envAlerts, color: 'bg-teal-600', icon: ShieldAlert },
            ].map((row) => {
              const Icon = row.icon;
              const pct = Math.round((row.count / Math.max(1, periodStats.totalAlerts)) * 100);
              return (
                <div key={row.label} className="space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                      <Icon className="w-3.5 h-3.5" />
                      <span>{row.label}</span>
                    </span>
                    <span className="font-bold text-slate-900">
                      {row.count} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full ${row.color} rounded-full`} style={{ width: `${Math.max(6, pct)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Biến động nhiệt độ */}
        <div className="bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#14532D] flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4" />
              <span>Biến động Nhiệt độ TK-293 ({periodStats.label})</span>
            </h3>
            <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-2 py-0.5 rounded">°C</span>
          </div>
          <svg viewBox="0 0 420 120" className="w-full h-36 overflow-visible">
            <line x1="30" y1="15" x2="30" y2="95" stroke="#CBD5E1" strokeWidth="1" />
            <line x1="30" y1="95" x2="405" y2="95" stroke="#CBD5E1" strokeWidth="1" />
            <polyline
              fill="none"
              stroke="#EA580C"
              strokeWidth="2.5"
              points={periodStats.tempSeries
                .map((val, idx) => {
                  const x = 45 + idx * 68;
                  const y = 88 - ((val - minTemp) / Math.max(1, maxTemp - minTemp)) * 65;
                  return `${x},${y.toFixed(1)}`;
                })
                .join(' ')}
            />
            {periodStats.tempSeries.map((val, idx) => {
              const x = 45 + idx * 68;
              const y = 88 - ((val - minTemp) / Math.max(1, maxTemp - minTemp)) * 65;
              return (
                <g key={periodStats.seriesLabels[idx]}>
                  <circle cx={x} cy={y} r="4" fill="#EA580C" />
                  <text x={x} y={y - 8} textAnchor="middle" fontSize="9.5" fill="#9A3412" fontWeight="bold">
                    {val}°C
                  </text>
                  <text x={x} y="112" textAnchor="middle" fontSize="9" fill="#64748B">
                    {periodStats.seriesLabels[idx]}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </section>
  );
};

