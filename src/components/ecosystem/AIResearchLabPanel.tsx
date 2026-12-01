'use client';

import React, { useMemo, useState } from 'react';
import {
  BrainCircuit,
  Flame,
  Waves,
  Database,
  CheckCircle2,
  AlertTriangle,
  BookmarkPlus,
  Sparkles,
} from 'lucide-react';
import type { IoTTelemetryData } from '@/services/telemetryStore';
import {
  SAMPLE_FOREST_DATASET,
  runForestDataPreprocessing,
  evaluateForestModelsOnSample,
  evaluateHydroRegressionModels,
  saveExperimentRun,
} from '@/services/aiResearchLabService';
import { analyzeForestFireRisk } from '@/services/aiFireRiskService';
import { analyzeHydroFloodRisk } from '@/services/aiHydroAnalysisService';

interface AIResearchLabPanelProps {
  iotData: IoTTelemetryData;
}

export const AIResearchLabPanel: React.FC<AIResearchLabPanelProps> = ({ iotData }) => {
  const [labTab, setLabTab] = useState<'FOREST' | 'HYDRO'>('FOREST');
  const [selectedForestModelIdx, setSelectedForestModelIdx] = useState<number>(3);
  const [rainfall24h, setRainfall24h] = useState<number>(2);
  const [hotspots, setHotspots] = useState<number>(1);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const preprocessing = useMemo(() => runForestDataPreprocessing(SAMPLE_FOREST_DATASET), []);
  const forestModels = useMemo(() => evaluateForestModelsOnSample(SAMPLE_FOREST_DATASET), []);
  const selectedForestModel = forestModels[selectedForestModelIdx] || forestModels[0];

  const liveFirePrediction = useMemo(
    () =>
      analyzeForestFireRisk({
        temperatureC: iotData.tk293.temperature,
        humidityPct: iotData.tk293.humidity,
        rainfall24hMm: rainfall24h,
        windSpeedMs: iotData.tk293.windSpeed,
        smokeCoPpm: iotData.tk293.smokeCo,
        firmsHotspotCount: hotspots,
        firmsMaxFrpMw: hotspots > 0 ? 14.2 : 0,
        historicalFireCount: 2,
      }),
    [iotData.tk293, rainfall24h, hotspots]
  );

  const hydroModels = useMemo(
    () =>
      evaluateHydroRegressionModels(
        iotData.hoThuong.elevation,
        iotData.hoThuong.discharge,
        rainfall24h * 6
      ),
    [iotData.hoThuong.elevation, iotData.hoThuong.discharge, rainfall24h]
  );

  const liveHydroAnalysis = useMemo(
    () =>
      analyzeHydroFloodRisk({
        elevationM: iotData.hoThuong.elevation,
        riseRateCmPerHour: iotData.hoThuong.riseRate,
        rainfall24hMm: rainfall24h * 6,
        dischargeM3s: iotData.hoThuong.discharge,
        capacityMillionM3: iotData.hoThuong.capacity,
        maxNormalCapacityMillionM3: 146.9,
      }),
    [iotData.hoThuong, rainfall24h]
  );

  const handleSaveExperiment = () => {
    if (labTab === 'FOREST') {
      saveExperimentRun({
        labType: 'FOREST_AI',
        modelName: selectedForestModel.modelName,
        datasetVersion: 'Forest-Sample-v1.0 (15 rows)',
        primaryMetricLabel: 'F1-Score / ROC-AUC',
        primaryMetricValue: `${selectedForestModel.f1Score} / ${selectedForestModel.rocAuc}`,
        notes: `Recall=${selectedForestModel.recall}, Precision=${selectedForestModel.precision} (Chế độ thử nghiệm)`,
      });
      setSavedNotice(`Đã lưu kết quả thử nghiệm "${selectedForestModel.modelName}" vào Research Analytics.`);
    } else {
      const bestHydro = hydroModels[2];
      saveExperimentRun({
        labType: 'HYDRO_AI',
        modelName: bestHydro.modelName,
        datasetVersion: 'Hydro-EaSup-v1.0 (11 benchmarks)',
        primaryMetricLabel: 'MAE / RMSE / R²',
        primaryMetricValue: `${bestHydro.mae}m / ${bestHydro.rmse}m / ${bestHydro.r2}`,
        notes: `Z=${iotData.hoThuong.elevation}m, Q=${iotData.hoThuong.discharge} m³/s`,
      });
      setSavedNotice(`Đã lưu kết quả thử nghiệm "${bestHydro.modelName}" vào Research Analytics.`);
    }
    setTimeout(() => setSavedNotice(null), 4000);
  };

  return (
    <section className="space-y-4">
      {/* Header AI Research Lab */}
      <div className="bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#0A4393] flex items-center gap-2">
            <BrainCircuit className="w-5 h-5 text-[#14532D]" />
            <span>AI RESEARCH LAB — PHÒNG THÍ NGHIỆM MÔ HÌNH</span>
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Tiền xử lý dữ liệu, huấn luyện/so sánh thuật toán thử nghiệm, Explainable AI và đánh giá sai số trên tập dữ liệu mẫu.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-[#F0F5FC] p-1 rounded-lg border border-[#0A4393]/15">
            <button
              type="button"
              onClick={() => setLabTab('FOREST')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                labTab === 'FOREST' ? 'bg-[#14532D] text-white' : 'text-slate-700 hover:bg-white'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>D1. Forest AI (Cháy rừng)</span>
            </button>
            <button
              type="button"
              onClick={() => setLabTab('HYDRO')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                labTab === 'HYDRO' ? 'bg-[#0A4393] text-white' : 'text-slate-700 hover:bg-white'
              }`}
            >
              <Waves className="w-3.5 h-3.5" />
              <span>D2. Hydro AI (Thủy văn)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleSaveExperiment}
            className="px-3 py-1.5 rounded-lg bg-[#0A4393] hover:bg-[#083576] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>Lưu thử nghiệm</span>
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Disclaimer minh bạch khoa học */}
      <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <span>
          <strong>Minh bạch khoa học:</strong> Các chỉ số đánh giá (Accuracy, F1, ROC-AUC, MAE, RMSE, R²) dưới đây được tính trên <strong>tập dữ liệu mẫu thử nghiệm</strong> trong trình duyệt. Không tuyên bố độ chính xác thực tế khi chưa kiểm định trên bộ dữ liệu quan trắc độc lập nhiều năm tại Ea Súp.
        </span>
      </div>

      {labTab === 'FOREST' ? (
        <div className="space-y-4">
          {/* 1. Data Preprocessing */}
          <div className="bg-white border border-[#14532D]/20 rounded-xl p-4 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-[#14532D] flex items-center gap-1.5">
              <Database className="w-4 h-4" />
              <span>1. Data Preprocessing (Kiểm tra & Chuẩn hóa Dữ liệu Mẫu)</span>
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500 text-[10px]">Tổng bản ghi</div>
                <strong className="text-sm text-slate-900">{preprocessing.report.totalRows}</strong>
              </div>
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200">
                <div className="text-amber-800 text-[10px]">Dữ liệu thiếu</div>
                <strong className="text-sm text-amber-950">{preprocessing.report.missingCount}</strong>
              </div>
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200">
                <div className="text-rose-800 text-[10px]">Bất thường</div>
                <strong className="text-sm text-rose-950">{preprocessing.report.anomalyCount}</strong>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500 text-[10px]">Trùng lặp đã lọc</div>
                <strong className="text-sm text-slate-900">{preprocessing.report.duplicateCount}</strong>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                <div className="text-emerald-800 text-[10px]">Sau làm sạch</div>
                <strong className="text-sm text-emerald-950">{preprocessing.report.cleanedRows}</strong>
              </div>
              <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200">
                <div className="text-[#0A4393] text-[10px]">Train / Test (80/20)</div>
                <strong className="text-sm text-[#0A4393]">
                  {preprocessing.report.trainSize} / {preprocessing.report.testSize}
                </strong>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 col-span-2 sm:col-span-1">
                <div className="text-slate-500 text-[10px]">Chuẩn hóa</div>
                <strong className="text-[11px] text-slate-800">Min-Max [0,1]</strong>
              </div>
            </div>
          </div>

          {/* 2. So sánh 4 mô hình AI & Confusion Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 bg-white border border-[#14532D]/20 rounded-xl p-4 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-[#14532D]">
                2. AI Modeling & Model Evaluation (Nhấn vào mô hình để xem chi tiết)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse min-w-[540px]">
                  <thead>
                    <tr className="bg-[#F0FDF4] text-[#14532D] border-b border-[#14532D]/20">
                      <th className="p-2 font-bold">Thuật toán</th>
                      <th className="p-2 font-bold">Accuracy</th>
                      <th className="p-2 font-bold">Precision</th>
                      <th className="p-2 font-bold">Recall</th>
                      <th className="p-2 font-bold">F1-score</th>
                      <th className="p-2 font-bold">ROC-AUC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {forestModels.map((m, idx) => (
                      <tr
                        key={m.modelName}
                        onClick={() => setSelectedForestModelIdx(idx)}
                        className={`cursor-pointer transition-colors ${
                          selectedForestModelIdx === idx ? 'bg-emerald-50 font-bold' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="p-2 text-slate-900">{m.modelName}</td>
                        <td className="p-2">{m.accuracy}</td>
                        <td className="p-2">{m.precision}</td>
                        <td className="p-2 text-[#14532D]">{m.recall}</td>
                        <td className="p-2 text-[#0A4393]">{m.f1Score}</td>
                        <td className="p-2">{m.rocAuc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Confusion Matrix & PR Curve */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                  <div className="font-bold text-slate-800 mb-2">
                    Confusion Matrix: {selectedForestModel.modelName}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-center font-mono">
                    <div className="p-2 rounded bg-emerald-100 text-emerald-900">
                      <div className="text-[10px]">TP (Đúng nguy cơ cao)</div>
                      <strong className="text-base">{selectedForestModel.confusionMatrix.tp}</strong>
                    </div>
                    <div className="p-2 rounded bg-amber-100 text-amber-900">
                      <div className="text-[10px]">FP (Cảnh báo sai)</div>
                      <strong className="text-base">{selectedForestModel.confusionMatrix.fp}</strong>
                    </div>
                    <div className="p-2 rounded bg-rose-100 text-rose-900">
                      <div className="text-[10px]">FN (Bỏ sót nguy cơ)</div>
                      <strong className="text-base">{selectedForestModel.confusionMatrix.fn}</strong>
                    </div>
                    <div className="p-2 rounded bg-blue-100 text-[#0A4393]">
                      <div className="text-[10px]">TN (Đúng an toàn)</div>
                      <strong className="text-base">{selectedForestModel.confusionMatrix.tn}</strong>
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-2">
                  <div className="font-bold text-slate-800">Explainable AI — Feature Importance</div>
                  {selectedForestModel.featureImportance.map((fi) => (
                    <div key={fi.feature} className="space-y-0.5">
                      <div className="flex justify-between text-[11px]">
                        <span>{fi.feature}</span>
                        <strong className="text-[#14532D]">{fi.importancePct}%</strong>
                      </div>
                      <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#14532D] rounded-full"
                          style={{ width: `${fi.importancePct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. Live Experimental Risk Prediction */}
            <div className="lg:col-span-5 bg-white border border-[#14532D]/20 rounded-xl p-4 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-[#14532D] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                <span>3. Risk Prediction (Dữ liệu Trạm TK-293 hiện tại)</span>
              </h3>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2 rounded bg-slate-50 border border-slate-200">
                  Nhiệt độ: <strong>{iotData.tk293.temperature}°C</strong>
                </div>
                <div className="p-2 rounded bg-slate-50 border border-slate-200">
                  Độ ẩm: <strong>{iotData.tk293.humidity}%</strong>
                </div>
                <div className="p-2 rounded bg-slate-50 border border-slate-200">
                  Gió: <strong>{iotData.tk293.windSpeed} m/s</strong>
                </div>
                <div className="p-2 rounded bg-slate-50 border border-slate-200">
                  Khói CO: <strong>{iotData.tk293.smokeCo} ppm</strong>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <div className="flex justify-between mb-1">
                    <span>Lượng mưa 24h (mm):</span>
                    <strong>{rainfall24h} mm</strong>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={40}
                    value={rainfall24h}
                    onChange={(e) => setRainfall24h(Number(e.target.value))}
                    className="w-full accent-[#14532D]"
                  />
                </div>
                <div>
                  <div className="flex justify-between mb-1">
                    <span>Điểm nóng vệ tinh NASA FIRMS:</span>
                    <strong>{hotspots} điểm</strong>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={5}
                    value={hotspots}
                    onChange={(e) => setHotspots(Number(e.target.value))}
                    className="w-full accent-[#14532D]"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#F0FDF4] border border-[#14532D]/30 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700">Kết quả dự báo thử nghiệm:</span>
                  <span className="px-2.5 py-0.5 rounded bg-[#14532D] text-white font-black">
                    {liveFirePrediction.riskLevel} ({liveFirePrediction.riskScore}/100)
                  </span>
                </div>
                <p className="text-slate-700 leading-relaxed">{liveFirePrediction.explanation}</p>
                <p className="text-[11px] text-slate-500">
                  Nguồn: Trạm TK-293 (Mô phỏng) • Cập nhật theo phiên hiện tại
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* D2. Hydro AI */}
          <div className="bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-[#0A4393]">
              So sánh Thuật toán Dự báo Biến động Mực nước (MAE, RMSE, R²)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse min-w-[520px]">
                <thead>
                  <tr className="bg-[#F0F5FC] text-[#0A4393] border-b border-[#0A4393]/20">
                    <th className="p-2 font-bold">Thuật toán thử nghiệm</th>
                    <th className="p-2 font-bold">MAE (m)</th>
                    <th className="p-2 font-bold">RMSE (m)</th>
                    <th className="p-2 font-bold">R²</th>
                    <th className="p-2 font-bold">Mực nước hiện tại (Dự báo vs Thực tế mẫu)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {hydroModels.map((hm) => {
                    const lastPt = hm.predictions[hm.predictions.length - 1];
                    return (
                      <tr key={hm.modelName} className="hover:bg-slate-50">
                        <td className="p-2 font-bold text-slate-900">{hm.modelName}</td>
                        <td className="p-2">{hm.mae}</td>
                        <td className="p-2">{hm.rmse}</td>
                        <td className="p-2 text-[#14532D] font-bold">{hm.r2}</td>
                        <td className="p-2 font-mono">
                          {lastPt.predicted}m vs {lastPt.actual}m
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs space-y-1">
              <div className="font-bold text-[#0A4393]">
                Phân tích thủy văn hiện tại: {liveHydroAnalysis.riskLevel} (Xu hướng: {liveHydroAnalysis.trendDirection})
              </div>
              <p className="text-slate-700 leading-relaxed">{liveHydroAnalysis.explanation}</p>
              <p className="text-amber-900 font-medium">{liveHydroAnalysis.scientificLimitation}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

