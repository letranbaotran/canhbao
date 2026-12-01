'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  Printer,
  FlaskConical,
  AlertTriangle,
} from 'lucide-react';
import {
  SAMPLE_FOREST_DATASET,
  evaluateForestModelsOnSample,
  evaluateHydroRegressionModels,
  getSavedExperiments,
  type ResearchExperimentRun,
} from '@/services/aiResearchLabService';
import type { IoTTelemetryData } from '@/services/telemetryStore';
import { getStoredStructuredAlerts, exportAlertsToCsv } from '@/services/alertCenterService';

interface ResearchAnalyticsPanelProps {
  iotData: IoTTelemetryData;
}

export const ResearchAnalyticsPanel: React.FC<ResearchAnalyticsPanelProps> = ({ iotData }) => {
  const [savedExperiments, setSavedExperiments] = useState<ResearchExperimentRun[]>([]);

  useEffect(() => {
    setSavedExperiments(getSavedExperiments());
  }, []);

  const forestModels = useMemo(() => evaluateForestModelsOnSample(SAMPLE_FOREST_DATASET), []);
  const hydroModels = useMemo(
    () => evaluateHydroRegressionModels(iotData.hoThuong.elevation, iotData.hoThuong.discharge, 15),
    [iotData.hoThuong.elevation, iotData.hoThuong.discharge]
  );
  const alerts = useMemo(() => getStoredStructuredAlerts(), []);

  return (
    <section className="space-y-4">
      <div className="bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#0A4393] flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#14532D]" />
            <span>RESEARCH ANALYTICS — ĐÁNH GIÁ HIỆU SUẤT &amp; SO SÁNH MÔ HÌNH</span>
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            So sánh mô hình AI, đối chiếu dự báo vs thực tế mẫu, phân tích sai số và lưu nhật ký các lần thử nghiệm.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => exportAlertsToCsv(alerts, 'Bao_cao_nghiem_thu_EaSup')}
            className="px-3 py-1.5 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Xuất báo cáo CSV</span>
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

      <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <span>
          <strong>Nguyên tắc trung thực dữ liệu:</strong> Không tạo chỉ số kiểm định giả. Toàn bộ bảng so sánh được tính trên tập dữ liệu mẫu thử nghiệm trong hệ thống.
        </span>
      </div>

      {/* So sánh Forest AI & Hydro AI */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-[#14532D]/20 rounded-xl p-4 shadow-sm space-y-2.5">
          <h3 className="text-sm font-bold text-[#14532D]">So sánh 4 Mô hình Forest AI (Tập mẫu)</h3>
          <div className="space-y-2 text-xs">
            {forestModels.map((m) => (
              <div key={m.modelName} className="space-y-1">
                <div className="flex justify-between">
                  <span className="font-semibold text-slate-800">{m.modelName}</span>
                  <span className="font-mono font-bold text-[#14532D]">
                    F1={m.f1Score} • AUC={m.rocAuc}
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#14532D] rounded-full"
                    style={{ width: `${Math.round(m.f1Score * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm space-y-2.5">
          <h3 className="text-sm font-bold text-[#0A4393]">Phân tích Sai số Hydro AI (MAE / RMSE / R²)</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-[#F0F5FC] text-[#0A4393] border-b border-slate-200">
                  <th className="p-2">Mô hình</th>
                  <th className="p-2">MAE (m)</th>
                  <th className="p-2">RMSE (m)</th>
                  <th className="p-2">R²</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                {hydroModels.map((h) => (
                  <tr key={h.modelName}>
                    <td className="p-2 font-sans font-semibold text-slate-900">{h.modelName}</td>
                    <td className="p-2">{h.mae}</td>
                    <td className="p-2">{h.rmse}</td>
                    <td className="p-2 font-bold text-[#14532D]">{h.r2}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Nhật ký các lần thử nghiệm đã lưu */}
      <div className="bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-[#0A4393] flex items-center gap-1.5">
          <FlaskConical className="w-4 h-4" />
          <span>Nhật ký các lần thử nghiệm đã lưu ({savedExperiments.length})</span>
        </h3>
        {savedExperiments.length === 0 ? (
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
            Chưa có thử nghiệm nào được lưu. Hãy vào <strong>AI Research Lab</strong> và nhấn nút <strong>Lưu thử nghiệm</strong> để ghi lại kết quả.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse min-w-[540px]">
              <thead>
                <tr className="bg-[#F0F5FC] text-[#0A4393] border-b border-slate-200">
                  <th className="p-2">Mã</th>
                  <th className="p-2">Phân hệ</th>
                  <th className="p-2">Mô hình</th>
                  <th className="p-2">Chỉ số chính</th>
                  <th className="p-2">Thời gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {savedExperiments.map((exp) => (
                  <tr key={exp.id}>
                    <td className="p-2 font-mono">{exp.id}</td>
                    <td className="p-2 font-bold">{exp.labType}</td>
                    <td className="p-2">{exp.modelName}</td>
                    <td className="p-2 font-mono text-[#14532D] font-bold">
                      {exp.primaryMetricLabel}: {exp.primaryMetricValue}
                    </td>
                    <td className="p-2 text-slate-500">
                      {new Date(exp.timestamp).toLocaleString('vi-VN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};

