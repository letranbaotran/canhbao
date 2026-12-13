'use client';

import React, { useMemo, useState } from 'react';
import {
  Cpu,
  Database,
  Play,
  FlaskConical,
  Box,
  FileText,
  ArrowLeft,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import {
  DEFAULT_RESEARCH_DATASETS,
  MODEL_CATALOG,
  parseCsvDataset,
  runRealModelTraining,
  type ExperimentRecord,
  type ModelAlgoId,
  type ResearchDatasetMeta,
  type ScalerType,
  type SplitRatios,
  type TrainedModelResult,
} from '@/services/researchAiEngine';
import { Lab3DCommandCenter, type LabZoneId } from './lab/Lab3DCommandCenter';
import { LabSimulationRoom3D } from './lab/LabSimulationRoom3D';
import { LabReportExporter } from './lab/LabReportExporter';

export const AiResearchLabModule: React.FC = () => {
  const [activeZone, setActiveZone] = useState<LabZoneId>('LAB_3D');

  // Datasets (mặc định + CSV người dùng tải lên)
  const [datasets, setDatasets] = useState<Record<string, ResearchDatasetMeta>>(DEFAULT_RESEARCH_DATASETS);
  const [selectedDatasetId, setSelectedDatasetId] = useState<string>('WILDFIRE_EASUP');
  const activeDataset = datasets[selectedDatasetId] || datasets.WILDFIRE_EASUP;

  // Tiền xử lý & Chia tập chống rò rỉ
  const [scaler, setScaler] = useState<ScalerType>('MIN_MAX');
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>(activeDataset.features);
  const [targetCol, setTargetCol] = useState<string>(activeDataset.targetLabel);
  const [split, setSplit] = useState<SplitRatios>({ train: 70, val: 15, test: 15 });
  const [csvError, setCsvError] = useState<string>('');

  // Model Center & Training
  const [selectedAlgo, setSelectedAlgo] = useState<ModelAlgoId>('EASUP_HYBRID');
  const [maxDepth, setMaxDepth] = useState<number>(6);
  const [nEstimators, setNEstimators] = useState<number>(60);
  const [learningRate, setLearningRate] = useState<number>(0.15);
  const [randomState, setRandomState] = useState<number>(42);

  const [isTrainingAnim, setIsTrainingAnim] = useState<boolean>(false);
  const [trainProgress, setTrainProgress] = useState<number>(0);
  const [trainedModels, setTrainedModels] = useState<Partial<Record<ModelAlgoId, TrainedModelResult>>>({});
  const [lastTrained, setLastTrained] = useState<TrainedModelResult | null>(null);

  // Experiment Center
  const [experiments, setExperiments] = useState<ExperimentRecord[]>([]);
  const [expTitle, setExpTitle] = useState<string>('Đánh giá mô hình dự báo nguy cơ tại Ea Súp');
  const [expObjective, setExpObjective] = useState<string>(
    'Kiểm chứng độ chính xác phân loại nguy cơ thiên tai trên tập Test độc lập.'
  );
  const [expHypothesis, setExpHypothesis] = useState<string>(
    'Mô hình tổ hợp EASUP Hybrid AI cân bằng tốt Precision và Recall so với mô hình tuyến tính.'
  );
  const [expConclusion, setExpConclusion] = useState<string>(
    'Kết quả thực nghiệm xác nhận mô hình đạt khả năng tách lớp ổn định và giải thích được tầm quan trọng đặc trưng.'
  );
  const [benchmarkIds, setBenchmarkIds] = useState<string[]>([]);

  const handleSelectDataset = (id: string) => {
    const ds = datasets[id];
    if (!ds) return;
    setSelectedDatasetId(id);
    setSelectedFeatures(ds.features);
    setTargetCol(ds.targetLabel);
    setCsvError('');
  };

  const handleUploadCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || '');
        const parsed = parseCsvDataset(file.name, text);
        setDatasets((prev) => ({ ...prev, [parsed.id]: parsed }));
        setSelectedDatasetId(parsed.id);
        setSelectedFeatures(parsed.features);
        setTargetCol(parsed.targetLabel);
        setCsvError('');
      } catch (err) {
        setCsvError(err instanceof Error ? err.message : 'Không đọc được file CSV.');
      }
    };
    reader.readAsText(file);
  };

  const handleRunTraining = () => {
    if (isTrainingAnim) return;
    setIsTrainingAnim(true);
    setTrainProgress(10);

    const steps = [35, 65, 88, 100];
    steps.forEach((pct, idx) => {
      setTimeout(() => {
        setTrainProgress(pct);
        if (pct === 100) {
          const result = runRealModelTraining(activeDataset, {
            datasetId: activeDataset.id,
            algoId: selectedAlgo,
            selectedFeatures,
            targetCol,
            scaler,
            split,
            maxDepth,
            nEstimators,
            learningRate,
            randomState,
          });
          setTrainedModels((prev) => ({ ...prev, [selectedAlgo]: result }));
          setLastTrained(result);
          setIsTrainingAnim(false);
        }
      }, (idx + 1) * 140);
    });
  };

  const handleSaveExperiment = () => {
    const targetResult = lastTrained || trainedModels[selectedAlgo];
    if (!targetResult) return;
    const newExp: ExperimentRecord = {
      id: `EXP-${String(experiments.length + 1).padStart(3, '0')}`,
      title: expTitle.trim() || `Thí nghiệm ${targetResult.algoName}`,
      objective: expObjective.trim(),
      hypothesis: expHypothesis.trim(),
      conclusion: expConclusion.trim(),
      date: new Date().toLocaleString('vi-VN'),
      algoId: targetResult.algoId,
      algoName: targetResult.algoName,
      datasetName: targetResult.datasetName,
      surveyedFeatures: targetResult.params.selectedFeatures,
      paramsSummary: `depth=${targetResult.params.maxDepth}, trees=${targetResult.params.nEstimators}, lr=${targetResult.params.learningRate}, scaler=${targetResult.params.scaler}`,
      result: targetResult,
    };
    setExperiments((prev) => [newExp, ...prev]);
    setBenchmarkIds((prev) => [...prev, newExp.id]);
  };

  const trainedCount = Object.values(trainedModels).filter(Boolean).length;
  const activeModelInfo = MODEL_CATALOG[selectedAlgo];
  const activeModelTrained = trainedModels[selectedAlgo];

  const benchmarkExps = useMemo(
    () => experiments.filter((e) => benchmarkIds.includes(e.id)),
    [experiments, benchmarkIds]
  );

  return (
    <div className="space-y-4 text-[#E2E8F0]">
      {/* Header điều hướng 7 Khu vực + Nút Quay về Phòng Lab 3D cố định */}
      <div className="rounded-xl border border-[#00F5D4]/30 bg-[#0B162C]/90 backdrop-blur-md p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-[#9B5DE5]/20 border border-[#9B5DE5]/50 text-[10px] font-bold text-purple-200">
            [CHẾ ĐỘ GIAO DIỆN / CHƯA KẾT NỐI API] — JS ML Thực tế
          </span>
          {activeZone !== 'LAB_3D' && (
            <button
              type="button"
              onClick={() => setActiveZone('LAB_3D')}
              className="px-3 py-1.5 rounded-lg bg-[#00F5D4] hover:brightness-110 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-lg shadow-[#00F5D4]/20 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Quay về Phòng Lab 3D
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5 text-[11px]">
          {(
            [
              { id: 'LAB_3D', label: '01 · Phòng Lab 3D', icon: Sparkles },
              { id: 'MODELS', label: '02 · Model Center', icon: Cpu },
              { id: 'DATASETS', label: '03 · Dataset CSV', icon: Database },
              { id: 'TRAINING', label: '04 · Training', icon: Play },
              { id: 'EXPERIMENTS', label: `05 · Experiments (${experiments.length})`, icon: FlaskConical },
              { id: 'SIMULATION', label: '06 · Simulation 3D', icon: Box },
              { id: 'REPORT', label: '07 · Report PDF/CSV', icon: FileText },
            ] as const
          ).map((z) => {
            const Icon = z.icon;
            const active = activeZone === z.id;
            return (
              <button
                key={z.id}
                type="button"
                onClick={() => setActiveZone(z.id)}
                className={`px-2.5 py-1.5 rounded-lg font-bold flex items-center gap-1 border transition cursor-pointer ${
                  active
                    ? 'bg-[#00BBF9] text-slate-950 border-cyan-200'
                    : 'bg-[#060B19] text-slate-300 border-slate-700 hover:border-[#00F5D4]/50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{z.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* KHU VỰC 01: PHÒNG LAB 3D COMMAND CENTER */}
      {activeZone === 'LAB_3D' && (
        <Lab3DCommandCenter
          onNavigateZone={(z) => setActiveZone(z)}
          trainedCount={trainedCount}
          experimentCount={experiments.length}
        />
      )}

      {/* KHU VỰC 02: AI MODEL CENTER (5 THẺ HOLOGRAM + FEATURE IMPORTANCE) */}
      {activeZone === 'MODELS' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {(Object.keys(MODEL_CATALOG) as ModelAlgoId[]).map((id) => {
              const m = MODEL_CATALOG[id];
              const res = trainedModels[id];
              const active = selectedAlgo === id;
              return (
                <div
                  key={id}
                  onClick={() => setSelectedAlgo(id)}
                  className={`p-3 rounded-xl border cursor-pointer transition backdrop-blur-md ${
                    active
                      ? 'bg-[#0B162C] border-[#00F5D4] shadow-lg shadow-[#00F5D4]/15'
                      : 'bg-[#060B19] border-slate-800 hover:border-[#00BBF9]/50'
                  }`}
                >
                  <div className="font-bold text-white text-xs">{m.name}</div>
                  <div className="text-[10px] text-[#00F5D4] font-mono mb-2">{m.family}</div>
                  {res ? (
                    <div className="text-[10px] text-emerald-300 font-mono bg-emerald-950/40 border border-emerald-500/30 rounded p-1.5">
                      ● Đã huấn luyện · F1={res.f1Score}
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-400 bg-slate-900/70 border border-slate-800 rounded p-1.5">
                      Chưa huấn luyện
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-xl border border-[#00BBF9]/30 bg-[#0B162C] p-4 space-y-2.5 text-xs">
              <div className="font-bold text-[#00F5D4] text-sm">{activeModelInfo.name}</div>
              <div><strong className="text-slate-300">Nguyên lý hoạt động:</strong> {activeModelInfo.principle}</div>
              <div><strong className="text-slate-300">Cấu trúc Input / Output:</strong> {activeModelInfo.ioSpec}</div>
              <div><strong className="text-slate-300">Ứng dụng tại Ea Súp:</strong> {activeModelInfo.applicability}</div>
              {!activeModelTrained ? (
                <div className="p-2.5 rounded-lg bg-[#060B19] border border-amber-500/40 text-amber-200 text-[11px]">
                  Trạng thái mặc định: <strong>Chưa huấn luyện</strong>. Vui lòng chuyển sang Khu vực 04 (Training) để chạy thực nghiệm trước khi xem chỉ số đánh giá.
                </div>
              ) : (
                <div className="p-2.5 rounded-lg bg-emerald-950/35 border border-emerald-500/40 text-emerald-200 text-[11px] font-mono">
                  Đã huấn luyện lúc {activeModelTrained.trainedAt} • Acc={activeModelTrained.accuracy} · Prec={activeModelTrained.precision} · Rec={activeModelTrained.recall} · F1={activeModelTrained.f1Score} · PR-AUC={activeModelTrained.prAuc}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 rounded-xl border border-[#9B5DE5]/35 bg-[#0B162C] p-4 space-y-2">
              <div className="font-bold text-[#9B5DE5] text-xs uppercase">Feature Importance (Từ trọng số đã huấn luyện)</div>
              {!activeModelTrained ? (
                <div className="text-[11px] text-slate-400 py-6 text-center">
                  Chưa có dữ liệu Feature Importance — hãy huấn luyện mô hình này ở Khu vực 04.
                </div>
              ) : (
                <div className="space-y-2">
                  {activeModelTrained.featureImportance.map((fi) => (
                    <div key={fi.feature} className="flex items-center gap-2 text-[11px]">
                      <span className="w-28 font-mono text-slate-300 truncate">{fi.feature}</span>
                      <div className="flex-1 h-2 bg-[#060B19] rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-[#00F5D4] to-[#9B5DE5]" style={{ width: `${fi.importance}%` }} />
                      </div>
                      <span className="w-10 text-right font-mono text-[#00F5D4]">{fi.importance}%</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* KHU VỰC 03: DATASET CENTER (ĐỌC CSV THẬT, CHẨN ĐOÁN MISSING/OUTLIERS, CHIA TẬP CHỐNG RÒ RỈ) */}
      {activeZone === 'DATASETS' && (
        <div className="rounded-xl border border-[#00BBF9]/30 bg-[#0B162C] p-4 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {Object.values(datasets).map((ds) => (
                <button
                  key={ds.id}
                  type="button"
                  onClick={() => handleSelectDataset(ds.id)}
                  className={`px-3 py-1.5 rounded-lg font-bold border cursor-pointer ${
                    selectedDatasetId === ds.id
                      ? 'bg-[#00F5D4] text-slate-950 border-cyan-200'
                      : 'bg-[#060B19] text-slate-300 border-slate-700'
                  }`}
                >
                  {ds.name}
                </button>
              ))}
            </div>

            <label className="px-3 py-1.5 rounded-lg bg-[#9B5DE5] hover:brightness-110 text-white font-bold flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Tải file .CSV thực tế</span>
              <input type="file" accept=".csv" onChange={handleUploadCsv} className="hidden" />
            </label>
          </div>

          {csvError && (
            <div className="p-2 rounded bg-rose-950/60 border border-rose-500 text-rose-200 text-[11px]">{csvError}</div>
          )}

          {/* Chẩn đoán chất lượng dữ liệu */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
            <div className="p-2.5 rounded-lg bg-[#060B19] border border-slate-800">
              <div className="text-slate-400">Tổng số mẫu</div>
              <div className="text-lg font-black text-white">{activeDataset.totalRows}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#060B19] border border-slate-800">
              <div className="text-slate-400">Dữ liệu thiếu (Missing)</div>
              <div className={`text-lg font-black ${activeDataset.missingCount > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                {activeDataset.missingCount} ô
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#060B19] border border-slate-800">
              <div className="text-slate-400">Giá trị ngoại lai (Outliers)</div>
              <div className={`text-lg font-black ${activeDataset.outlierCount > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                {activeDataset.outlierCount} ô
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#060B19] border border-slate-800">
              <div className="text-slate-400">Nguồn &amp; Cập nhật</div>
              <div className="font-bold text-[#00F5D4] truncate">{activeDataset.updatedAt}</div>
            </div>
          </div>

          {/* Tiền xử lý & Chia tập Train/Val/Test chống rò rỉ */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 bg-[#060B19] border border-slate-800 rounded-xl p-3">
            <div className="space-y-2">
              <div className="font-bold text-[#00BBF9]">Chọn biến đầu vào (Features X) &amp; Target Y</div>
              <div className="flex flex-wrap gap-1.5">
                {activeDataset.features.map((f) => {
                  const checked = selectedFeatures.includes(f);
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() =>
                        setSelectedFeatures((prev) =>
                          prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]
                        )
                      }
                      className={`px-2 py-0.5 rounded text-[11px] font-mono border cursor-pointer ${
                        checked
                          ? 'bg-[#00F5D4]/20 border-[#00F5D4] text-[#00F5D4]'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      {checked ? '✓ ' : ''}{f}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2 text-[11px] pt-1">
                <span className="text-slate-400">Chuẩn hóa:</span>
                <button
                  type="button"
                  onClick={() => setScaler('MIN_MAX')}
                  className={`px-2 py-0.5 rounded font-bold cursor-pointer ${scaler === 'MIN_MAX' ? 'bg-[#00BBF9] text-slate-950' : 'bg-slate-800 text-slate-300'}`}
                >
                  Min-Max [0..1]
                </button>
                <button
                  type="button"
                  onClick={() => setScaler('STANDARD')}
                  className={`px-2 py-0.5 rounded font-bold cursor-pointer ${scaler === 'STANDARD' ? 'bg-[#00BBF9] text-slate-950' : 'bg-slate-800 text-slate-300'}`}
                >
                  Standard Scaler (Z-score)
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-bold text-[#00BBF9]">
                Chia tập chống rò rỉ (No Data Leakage): Train {split.train}% / Val {split.val}% / Test {split.test}%
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <span className="text-slate-400">Tỉ lệ Train:</span>
                <input
                  type="range"
                  min={60}
                  max={80}
                  step={5}
                  value={split.train}
                  onChange={(e) => {
                    const tr = Number(e.target.value);
                    const rem = 100 - tr;
                    setSplit({ train: tr, val: Math.floor(rem / 2), test: Math.ceil(rem / 2) });
                  }}
                  className="flex-1 accent-[#00F5D4]"
                />
                <span className="font-mono text-[#00F5D4]">Test khóa: {split.test}%</span>
              </div>
              <div className="text-[10px] text-emerald-300">
                ✓ Thống kê Scaler chỉ tính trên tập Train; tập Test bị khóa hoàn toàn trong quá trình huấn luyện.
              </div>
            </div>
          </div>

          {/* Data Preview tô màu Missing & Outliers */}
          <div className="overflow-x-auto max-h-56 border border-slate-800 rounded-lg">
            <table className="w-full text-[11px] text-left">
              <thead className="bg-[#060B19] text-[#00F5D4] sticky top-0">
                <tr>
                  {Object.keys(activeDataset.rows[0] || {}).map((col) => (
                    <th key={col} className="px-2.5 py-1.5 font-mono">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {activeDataset.rows.slice(0, 12).map((row, rIdx) => (
                  <tr key={rIdx}>
                    {Object.entries(row).map(([col, val]) => {
                      const isMiss = activeDataset.missingCells[`${rIdx}-${col}`];
                      const isOut = activeDataset.outlierCells[`${rIdx}-${col}`];
                      return (
                        <td
                          key={col}
                          className={`px-2.5 py-1 font-mono ${
                            isMiss
                              ? 'bg-rose-500/30 text-rose-200 font-bold'
                              : isOut
                              ? 'bg-amber-500/25 text-amber-200 font-bold'
                              : 'text-slate-300'
                          }`}
                          title={isMiss ? 'Missing Value' : isOut ? 'Outlier' : undefined}
                        >
                          {isMiss ? 'MISSING' : String(val)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* KHU VỰC 04: MODEL TRAINING CENTER */}
      {activeZone === 'TRAINING' && (
        <div className="rounded-xl border border-[#00F5D4]/30 bg-[#0B162C] p-4 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
            <div className="lg:col-span-2">
              <label className="block text-[10px] text-slate-400 mb-1">1. Chọn Dataset</label>
              <select
                value={selectedDatasetId}
                onChange={(e) => handleSelectDataset(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#060B19] border border-slate-700 text-white"
              >
                {Object.values(datasets).map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">2. Chọn Thuật toán</label>
              <select
                value={selectedAlgo}
                onChange={(e) => setSelectedAlgo(e.target.value as ModelAlgoId)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#060B19] border border-slate-700 text-white"
              >
                {(Object.keys(MODEL_CATALOG) as ModelAlgoId[]).map((id) => (
                  <option key={id} value={id}>{MODEL_CATALOG[id].name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Max Depth: {maxDepth}</label>
              <input type="range" min={2} max={12} value={maxDepth} onChange={(e) => setMaxDepth(Number(e.target.value))} className="w-full accent-[#00F5D4] mt-1.5" />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">N_Estimators: {nEstimators}</label>
              <input type="range" min={10} max={150} step={10} value={nEstimators} onChange={(e) => setNEstimators(Number(e.target.value))} className="w-full accent-[#00BBF9] mt-1.5" />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={handleRunTraining}
                disabled={isTrainingAnim}
                className="w-full py-2 rounded-lg bg-gradient-to-r from-[#00F5D4] to-[#00BBF9] text-slate-950 font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                {isTrainingAnim ? 'Đang chạy...' : 'Huấn luyện AI'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-300">
            <span>Learning Rate: <strong>{learningRate}</strong></span>
            <input type="range" min={0.05} max={0.5} step={0.05} value={learningRate} onChange={(e) => setLearningRate(Number(e.target.value))} className="w-32 accent-[#9B5DE5]" />
            <span>Random State: <strong>{randomState}</strong></span>
            <input type="number" value={randomState} onChange={(e) => setRandomState(Number(e.target.value) || 42)} className="w-16 px-2 py-0.5 rounded bg-[#060B19] border border-slate-700 font-mono" />
          </div>

          {(isTrainingAnim || trainProgress > 0) && (
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-mono text-[#00F5D4]">
                <span>{isTrainingAnim ? 'Luồng dữ liệu đang truyền vào Lõi AI...' : 'Hoàn tất huấn luyện & đánh giá trên tập Test!'}</span>
                <span>{trainProgress}%</span>
              </div>
              <div className="w-full h-2 bg-[#060B19] rounded-full overflow-hidden border border-slate-800">
                <div className="h-full bg-gradient-to-r from-[#00F5D4] via-[#00BBF9] to-[#9B5DE5] transition-all duration-150" style={{ width: `${trainProgress}%` }} />
              </div>
            </div>
          )}

          {lastTrained && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2">
              <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                {[
                  { label: 'Accuracy', val: lastTrained.accuracy },
                  { label: 'Precision', val: lastTrained.precision },
                  { label: 'Recall', val: lastTrained.recall },
                  { label: 'F1-Score', val: lastTrained.f1Score },
                  { label: 'PR-AUC', val: lastTrained.prAuc },
                  { label: 'ROC-AUC', val: lastTrained.rocAuc },
                  { label: 'MAE / RMSE', val: `${lastTrained.mae} / ${lastTrained.rmse}` },
                  { label: 'Thời gian', val: `${lastTrained.trainingTimeSec}s` },
                ].map((m) => (
                  <div key={m.label} className="p-2.5 rounded-lg bg-[#060B19] border border-slate-800">
                    <div className="text-slate-400">{m.label}</div>
                    <div className="text-base font-black text-[#00F5D4] font-mono">{m.val}</div>
                  </div>
                ))}
              </div>

              <div className="lg:col-span-5 p-3 rounded-xl bg-[#060B19] border border-slate-800">
                <div className="text-[11px] font-bold text-[#00BBF9] mb-2">
                  Confusion Matrix — {lastTrained.algoName}
                </div>
                <div className="grid grid-cols-2 gap-2 text-center font-mono">
                  <div className="p-2 rounded bg-emerald-950/60 border border-emerald-500/40">
                    <div className="text-[10px] text-emerald-300">TP</div>
                    <div className="text-base font-black">{lastTrained.confusionMatrix.tp}</div>
                  </div>
                  <div className="p-2 rounded bg-amber-950/60 border border-amber-500/40">
                    <div className="text-[10px] text-amber-300">FP</div>
                    <div className="text-base font-black">{lastTrained.confusionMatrix.fp}</div>
                  </div>
                  <div className="p-2 rounded bg-rose-950/60 border border-rose-500/40">
                    <div className="text-[10px] text-rose-300">FN</div>
                    <div className="text-base font-black">{lastTrained.confusionMatrix.fn}</div>
                  </div>
                  <div className="p-2 rounded bg-blue-950/60 border border-blue-500/40">
                    <div className="text-[10px] text-blue-300">TN</div>
                    <div className="text-base font-black">{lastTrained.confusionMatrix.tn}</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* KHU VỰC 05: EXPERIMENT CENTER & BENCHMARKING */}
      {activeZone === 'EXPERIMENTS' && (
        <div className="space-y-4 text-xs">
          <div className="rounded-xl border border-[#9B5DE5]/35 bg-[#0B162C] p-4 space-y-3">
            <div className="font-bold text-[#00F5D4] uppercase">Tạo &amp; Lưu Hồ sơ Thí nghiệm Khoa học</div>
            {!lastTrained ? (
              <div className="text-[11px] text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                Hãy chạy huấn luyện ở Khu vực 04 trước để có kết quả thực nghiệm lưu vào hồ sơ.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px]">
                <input value={expTitle} onChange={(e) => setExpTitle(e.target.value)} placeholder="Tên thí nghiệm" className="px-2.5 py-1.5 rounded bg-[#060B19] border border-slate-700 text-white" />
                <input value={expObjective} onChange={(e) => setExpObjective(e.target.value)} placeholder="Mục tiêu nghiên cứu" className="px-2.5 py-1.5 rounded bg-[#060B19] border border-slate-700 text-white" />
                <input value={expHypothesis} onChange={(e) => setExpHypothesis(e.target.value)} placeholder="Giả thuyết khoa học" className="px-2.5 py-1.5 rounded bg-[#060B19] border border-slate-700 text-white" />
                <div className="flex gap-2">
                  <input value={expConclusion} onChange={(e) => setExpConclusion(e.target.value)} placeholder="Nhận xét / Kết luận" className="flex-1 px-2.5 py-1.5 rounded bg-[#060B19] border border-slate-700 text-white" />
                  <button
                    type="button"
                    onClick={handleSaveExperiment}
                    className="px-3 py-1.5 rounded bg-[#00F5D4] text-slate-950 font-black flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Lưu EXP
                  </button>
                </div>
              </div>
            )}
          </div>

          {experiments.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0B162C] p-3 overflow-x-auto">
                <div className="font-bold text-[#00BBF9] mb-2">Bảng Tổng hợp Hiệu suất &amp; Chọn So sánh (Benchmarking)</div>
                <table className="w-full text-[11px] text-left">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-1">Chọn</th>
                      <th className="py-1">Mã</th>
                      <th className="py-1">Mô hình</th>
                      <th className="py-1">Acc</th>
                      <th className="py-1">F1</th>
                      <th className="py-1">PR-AUC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {experiments.map((ex) => {
                      const checked = benchmarkIds.includes(ex.id);
                      return (
                        <tr key={ex.id}>
                          <td className="py-1">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setBenchmarkIds((prev) =>
                                  prev.includes(ex.id) ? prev.filter((x) => x !== ex.id) : [...prev, ex.id]
                                )
                              }
                            />
                          </td>
                          <td className="py-1 font-mono text-[#00F5D4]">{ex.id}</td>
                          <td className="py-1 font-bold">{ex.algoName}</td>
                          <td className="py-1 font-mono">{ex.result.accuracy}</td>
                          <td className="py-1 font-mono text-emerald-400">{ex.result.f1Score}</td>
                          <td className="py-1 font-mono">{ex.result.prAuc}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Biểu đồ ROC Curve & So sánh */}
              <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0B162C] p-3">
                <div className="font-bold text-[#9B5DE5] mb-2">Đường cong ROC (Benchmarking)</div>
                <svg viewBox="0 0 220 150" className="w-full h-36 bg-[#060B19] rounded border border-slate-800">
                  <line x1="20" y1="130" x2="200" y2="15" stroke="#334155" strokeDasharray="3 3" strokeWidth="1" />
                  {benchmarkExps.map((ex, idx) => {
                    const colors = ['#00F5D4', '#00BBF9', '#9B5DE5', '#f59e0b'];
                    const pts = ex.result.rocCurve
                      .map((p) => `${20 + p.x * 180},${130 - p.y * 115}`)
                      .join(' ');
                    return (
                      <polyline
                        key={ex.id}
                        fill="none"
                        stroke={colors[idx % colors.length]}
                        strokeWidth="2"
                        points={pts}
                      />
                    );
                  })}
                </svg>
              </div>
            </div>
          )}
        </div>
      )}

      {/* KHU VỰC 06: AI SIMULATION ROOM 3D */}
      {activeZone === 'SIMULATION' && <LabSimulationRoom3D trainedModels={trainedModels} />}

      {/* KHU VỰC 07: RESEARCH REPORT (PDF / CSV) */}
      {activeZone === 'REPORT' && <LabReportExporter experiments={experiments} />}
    </div>
  );
};
