'use client';

import React, { useMemo, useState } from 'react';
import {
  Database,
  Upload,
  Download,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Eye,
  GitBranch,
} from 'lucide-react';
import {
  INITIAL_RESEARCH_DATASETS,
  type ResearchDataset,
  type DatasetCategory,
  type DatasetAuthenticity,
  parseCsvText,
  validateDataset,
  cleanDataset,
  exportDatasetToCsv,
} from '@/services/researchDataCenterService';

export const DataCenterPanel: React.FC = () => {
  const [datasets, setDatasets] = useState<ResearchDataset[]>(INITIAL_RESEARCH_DATASETS);
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | DatasetCategory>('ALL');
  const [selectedId, setSelectedId] = useState<string>(INITIAL_RESEARCH_DATASETS[0].id);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const filteredDatasets = useMemo(
    () =>
      categoryFilter === 'ALL'
        ? datasets
        : datasets.filter((d) => d.category === categoryFilter),
    [datasets, categoryFilter]
  );

  const activeDataset =
    datasets.find((d) => d.id === selectedId) || filteredDatasets[0] || datasets[0];
  const validation = useMemo(() => validateDataset(activeDataset), [activeDataset]);

  const authBadge: Record<DatasetAuthenticity, { label: string; cls: string }> = {
    REAL: { label: 'DỮ LIỆU THẬT / VĂN BẢN', cls: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
    EXPERIMENTAL: { label: 'DỮ LIỆU THỬ NGHIỆM', cls: 'bg-blue-100 text-[#0A4393] border-blue-300' },
    SIMULATED: { label: 'DỮ LIỆU MÔ PHỎNG', cls: 'bg-amber-100 text-amber-900 border-amber-300' },
  };

  const handleUploadCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseCsvText(text);
      if (parsed.headers.length === 0 || parsed.rows.length === 0) {
        setActionMsg('Tệp CSV trống hoặc sai định dạng (cần ít nhất 1 dòng tiêu đề và 1 dòng dữ liệu).');
        return;
      }
      const newDs: ResearchDataset = {
        id: `DS-CSV-${Date.now().toString().slice(-4)}`,
        name: file.name.replace(/\.csv$/i, ''),
        category: categoryFilter === 'ALL' ? 'METEOROLOGICAL' : categoryFilter,
        source: `Tải lên từ máy (${file.name})`,
        unit: 'Theo tệp CSV',
        collectionPeriod: new Date().toLocaleDateString('vi-VN'),
        updateFrequency: 'Tải lên thủ công',
        recordCount: parsed.rows.length,
        authenticity: 'EXPERIMENTAL',
        usageTerms: 'Dữ liệu nghiên cứu tải lên cục bộ trong phiên làm việc',
        version: 'v1.0',
        headers: parsed.headers,
        rows: parsed.rows,
      };
      setDatasets((prev) => [newDs, ...prev]);
      setSelectedId(newDs.id);
      setActionMsg(`Đã nạp thành công tệp "${file.name}" (${parsed.rows.length} bản ghi, phiên bản v1.0).`);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleCleanDataset = () => {
    const cleaned = cleanDataset(activeDataset);
    setDatasets((prev) => prev.map((d) => (d.id === activeDataset.id ? cleaned : d)));
    setActionMsg(
      `Đã làm sạch dữ liệu "${cleaned.name}" và nâng cấp phiên bản lên ${cleaned.version} (${cleaned.recordCount} bản ghi hợp lệ).`
    );
  };

  return (
    <section className="space-y-4">
      {/* Header + Upload CSV */}
      <div className="bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#0A4393] flex items-center gap-2">
            <Database className="w-5 h-5 text-[#14532D]" />
            <span>DATA CENTER — TRUNG TÂM DỮ LIỆU NGHIÊN CỨU</span>
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Quản lý 5 nhóm dữ liệu, phân biệt rõ Dữ liệu Thật / Thử nghiệm / Mô phỏng, kiểm tra lỗi, làm sạch và quản lý phiên bản.
          </p>
        </div>

        <label className="px-3.5 py-2 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 self-start md:self-center">
          <Upload className="w-4 h-4" />
          <span>Upload CSV</span>
          <input type="file" accept=".csv,text/csv" onChange={handleUploadCsv} className="hidden" />
        </label>
      </div>

      {actionMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{actionMsg}</span>
        </div>
      )}

      {/* Bộ lọc 5 nhóm dữ liệu */}
      <div className="flex flex-wrap gap-1.5 text-xs">
        {[
          { id: 'ALL', label: 'Tất cả (5 nhóm)' },
          { id: 'METEOROLOGICAL', label: 'Meteorological Data' },
          { id: 'HYDROLOGICAL', label: 'Hydrological Data' },
          { id: 'FOREST', label: 'Forest Data' },
          { id: 'SATELLITE', label: 'Satellite Data' },
          { id: 'HISTORICAL', label: 'Historical Records' },
        ].map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategoryFilter(cat.id as 'ALL' | DatasetCategory)}
            className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer ${
              categoryFilter === cat.id
                ? 'bg-[#0A4393] text-white border-[#0A4393]'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Grid danh sách dataset & Preview + Validation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Danh sách Dataset */}
        <div className="lg:col-span-5 space-y-2.5">
          {filteredDatasets.map((ds) => {
            const badge = authBadge[ds.authenticity];
            const isSelected = ds.id === activeDataset.id;
            return (
              <div
                key={ds.id}
                onClick={() => setSelectedId(ds.id)}
                className={`p-3.5 rounded-xl border bg-white shadow-xs cursor-pointer transition-all space-y-1.5 ${
                  isSelected ? 'ring-2 ring-[#0A4393] border-[#0A4393]' : 'border-slate-200 hover:border-[#0A4393]/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-xs sm:text-sm text-slate-900">{ds.name}</div>
                  <span className={`px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 ${badge.cls}`}>
                    {badge.label}
                  </span>
                </div>
                <div className="text-[11px] text-slate-600">
                  <strong>Nguồn:</strong> {ds.source}
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500 font-mono">
                  <span>Đơn vị: {ds.unit}</span>
                  <span>Thời gian: {ds.collectionPeriod}</span>
                  <span>Bản ghi: {ds.recordCount}</span>
                  <span className="text-[#0A4393] font-bold">{ds.version}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Chi tiết Metadata + Validation + Preview Data */}
        <div className="lg:col-span-7 bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-extrabold text-[#0A4393] flex items-center gap-1.5">
                <Eye className="w-4 h-4" />
                <span>Preview &amp; Validation: {activeDataset.name}</span>
              </h3>
              <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2">
                <span className="flex items-center gap-1 font-mono font-bold text-[#14532D]">
                  <GitBranch className="w-3.5 h-3.5" />
                  Phiên bản {activeDataset.version}
                </span>
                <span>• Tần suất: {activeDataset.updateFrequency}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={handleCleanDataset}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Data Cleaning</span>
              </button>
              <button
                type="button"
                onClick={() => exportDatasetToCsv(activeDataset)}
                className="px-3 py-1.5 rounded-lg bg-[#0A4393] hover:bg-[#083576] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Metadata chi tiết */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div>
              <strong>Trạng thái nguồn:</strong> {authBadge[activeDataset.authenticity].label}
            </div>
            <div>
              <strong>Số lượng bản ghi:</strong> {activeDataset.recordCount}
            </div>
            <div className="sm:col-span-2">
              <strong>Điều kiện sử dụng:</strong> {activeDataset.usageTerms}
            </div>
          </div>

          {/* Kết quả Data Validation */}
          <div
            className={`p-3 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2 ${
              validation.isValid
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            <div className="flex items-center gap-2 font-bold">
              {validation.isValid ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-700" />
              )}
              <span>
                {validation.isValid
                  ? 'Data Validation: Dữ liệu đạt chuẩn (không có ô trống hoặc dòng trùng lặp)'
                  : `Data Validation: Phát hiện ${validation.missingCells} ô trống, ${validation.duplicateRows} dòng trùng lặp`}
              </span>
            </div>
            {!validation.isValid && (
              <span className="text-[11px] font-semibold">Bấm &quot;Data Cleaning&quot; để chuẩn hóa</span>
            )}
          </div>

          {/* Bảng Preview CSV */}
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left border-collapse min-w-[480px]">
              <thead>
                <tr className="bg-[#F0F5FC] text-[#0A4393] border-b border-slate-200">
                  {activeDataset.headers.map((h) => (
                    <th key={h} className="p-2 font-mono font-bold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                {activeDataset.rows.slice(0, 12).map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    {activeDataset.headers.map((_, cIdx) => {
                      const cell = row[cIdx] ?? '';
                      return (
                        <td
                          key={cIdx}
                          className={`p-2 ${cell === '' ? 'bg-rose-100 text-rose-800 font-bold' : 'text-slate-800'}`}
                        >
                          {cell === '' ? '(MISSING)' : cell}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};

