'use client';

import React, { useState } from 'react';
import { FileText, Download, Printer } from 'lucide-react';
import type { ExperimentRecord } from '@/services/researchAiEngine';

interface LabReportExporterProps {
  experiments: ExperimentRecord[];
}

export const LabReportExporter: React.FC<LabReportExporterProps> = ({ experiments }) => {
  const [selectedExpId, setSelectedExpId] = useState<string>(experiments[0]?.id || '');
  const activeExp = experiments.find((e) => e.id === selectedExpId) || experiments[0];

  const handleExportCsv = () => {
    if (!activeExp) return;
    const headers = ['Mau_Test', 'Thuc_Te', 'Xac_Suat_Du_Bao', 'Phan_Lop_Du_Bao', 'Sai_So'];
    const rows = activeExp.result.predictions.map((p) => [
      p.label,
      p.actual,
      p.predictedProb,
      p.predictedClass,
      p.error,
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bao-cao-${activeExp.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    if (!activeExp) return;
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) return;
    const r = activeExp.result;
    win.document.write(`
      <html><head><title>Báo cáo KHKT - ${activeExp.id}</title>
      <style>body{font-family:Arial,sans-serif;padding:28px;color:#0f172a;line-height:1.55}h1{color:#0A4393;font-size:18px}h2{color:#0e7490;font-size:14px;margin-top:16px}table{border-collapse:collapse;width:100%;margin-top:8px}th,td{border:1px solid #cbd5e1;padding:6px 8px;font-size:12px;text-align:left}</style>
      </head><body>
      <h1>BÁO CÁO NGHIÊN CỨU KHOA HỌC — EASUP AI RESEARCH LAB</h1>
      <p><b>Mã thí nghiệm:</b> ${activeExp.id} | <b>Tên:</b> ${activeExp.title} | <b>Ngày:</b> ${activeExp.date}</p>
      <h2>1. Mục tiêu nghiên cứu</h2><p>${activeExp.objective}</p>
      <h2>2. Phương pháp &amp; Giả thuyết khoa học</h2><p>${activeExp.hypothesis}</p>
      <h2>3. Dữ liệu sử dụng</h2><p>${activeExp.datasetName} (Biến khảo sát: ${activeExp.surveyedFeatures.join(', ')})</p>
      <h2>4. Mô hình &amp; Tham số</h2><p>${activeExp.algoName} — ${activeExp.paramsSummary}</p>
      <h2>5. Kết quả thực nghiệm trên tập Test độc lập</h2>
      <table><tr><th>Accuracy</th><th>Precision</th><th>Recall</th><th>F1-Score</th><th>PR-AUC</th><th>ROC-AUC</th><th>Thời gian (s)</th></tr>
      <tr><td>${r.accuracy}</td><td>${r.precision}</td><td>${r.recall}</td><td>${r.f1Score}</td><td>${r.prAuc}</td><td>${r.rocAuc}</td><td>${r.trainingTimeSec}</td></tr></table>
      <h2>6. Biểu đồ &amp; Ma trận nhầm lẫn</h2><p>TP=${r.confusionMatrix.tp}, FP=${r.confusionMatrix.fp}, FN=${r.confusionMatrix.fn}, TN=${r.confusionMatrix.tn}</p>
      <h2>7. Đánh giá sai số</h2><p>MAE = ${r.mae} | RMSE = ${r.rmse}</p>
      <h2>8. Hạn chế</h2><p>Cỡ mẫu thực nghiệm trên trình duyệt còn hạn chế; cần bổ sung chuỗi thời gian dài hạn và kiểm định ngoài thực địa liên tục.</p>
      <h2>9. Kết luận</h2><p>${activeExp.conclusion}</p>
      <script>window.print();</script></body></html>
    `);
    win.document.close();
  };

  if (!activeExp) {
    return (
      <div className="rounded-xl border border-[#00BBF9]/30 bg-[#0B162C] p-6 text-center text-xs text-slate-400">
        Chưa có thí nghiệm nào được lưu. Hãy hoàn thành ít nhất 1 lần huấn luyện ở <strong>Khu vực 04 (Training)</strong> hoặc tạo hồ sơ ở <strong>Khu vực 05 (Experiment Center)</strong> để tự động sinh Báo cáo 9 phần chuẩn KHKT.
      </div>
    );
  }

  const r = activeExp.result;

  return (
    <div className="space-y-3 text-xs text-[#E2E8F0]">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0B162C] border border-[#00F5D4]/30 rounded-xl p-3">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#00F5D4]" />
          <span className="font-bold text-white uppercase">Báo cáo Nghiên cứu Khoa học (9 Phần Chuẩn KHKT)</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeExp.id}
            onChange={(e) => setSelectedExpId(e.target.value)}
            className="px-2.5 py-1 rounded-lg bg-[#060B19] border border-slate-700 text-white text-xs"
          >
            {experiments.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.id} — {ex.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="px-3 py-1.5 rounded-lg bg-[#9B5DE5] hover:brightness-110 text-white font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Xuất PDF / In
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-1.5 rounded-lg bg-[#00F5D4] hover:brightness-110 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Xuất CSV
          </button>
        </div>
      </div>

      {/* 9 Phần Báo Cáo */}
      <div className="rounded-xl border border-slate-800 bg-[#0B162C] p-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
        <div className="p-2.5 rounded-lg bg-[#060B19] border border-slate-800">
          <div className="font-bold text-[#00F5D4]">1. Mục tiêu nghiên cứu</div>
          <p className="text-slate-300 mt-1">{activeExp.objective}</p>
        </div>
        <div className="p-2.5 rounded-lg bg-[#060B19] border border-slate-800">
          <div className="font-bold text-[#00F5D4]">2. Phương pháp &amp; Giả thuyết</div>
          <p className="text-slate-300 mt-1">{activeExp.hypothesis}</p>
        </div>
        <div className="p-2.5 rounded-lg bg-[#060B19] border border-slate-800">
          <div className="font-bold text-[#00BBF9]">3. Dữ liệu &amp; Tiền xử lý</div>
          <p className="text-slate-300 mt-1">{activeExp.datasetName} • Biến: {activeExp.surveyedFeatures.join(', ')}</p>
        </div>
        <div className="p-2.5 rounded-lg bg-[#060B19] border border-slate-800">
          <div className="font-bold text-[#00BBF9]">4. Mô hình &amp; Tham số</div>
          <p className="text-slate-300 mt-1">{activeExp.algoName} ({activeExp.paramsSummary})</p>
        </div>
        <div className="p-2.5 rounded-lg bg-[#060B19] border border-slate-800">
          <div className="font-bold text-emerald-400">5. Kết quả thực nghiệm</div>
          <p className="text-slate-300 mt-1 font-mono">
            Acc={r.accuracy} | Prec={r.precision} | Rec={r.recall} | F1={r.f1Score} | PR-AUC={r.prAuc} | ROC-AUC={r.rocAuc}
          </p>
        </div>
        <div className="p-2.5 rounded-lg bg-[#060B19] border border-slate-800">
          <div className="font-bold text-emerald-400">6. Biểu đồ &amp; Ma trận nhầm lẫn</div>
          <p className="text-slate-300 mt-1 font-mono">
            TP={r.confusionMatrix.tp} · FP={r.confusionMatrix.fp} · FN={r.confusionMatrix.fn} · TN={r.confusionMatrix.tn}
          </p>
        </div>
        <div className="p-2.5 rounded-lg bg-[#060B19] border border-slate-800">
          <div className="font-bold text-[#9B5DE5]">7. Đánh giá sai số</div>
          <p className="text-slate-300 mt-1 font-mono">MAE = {r.mae} | RMSE = {r.rmse} | Thời gian = {r.trainingTimeSec}s</p>
        </div>
        <div className="p-2.5 rounded-lg bg-[#060B19] border border-slate-800">
          <div className="font-bold text-[#9B5DE5]">8. Hạn chế</div>
          <p className="text-slate-300 mt-1">Chế độ trình duyệt độc lập xử lý trên tập mẫu vừa; cần kết nối FastAPI backend khi mở rộng dữ liệu lớn.</p>
        </div>
        <div className="md:col-span-2 p-2.5 rounded-lg bg-[#060B19] border border-[#00F5D4]/30">
          <div className="font-bold text-[#00F5D4]">9. Kết luận</div>
          <p className="text-slate-200 mt-1">{activeExp.conclusion}</p>
        </div>
      </div>
    </div>
  );
};

