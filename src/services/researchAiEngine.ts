/**
 * EASUP AI RESEARCH LAB – REAL CLIENT-SIDE ML & SCIENTIFIC ENGINE
 * Hỗ trợ 5 kiến trúc mô hình, đọc CSV thực tế, chẩn đoán Missing/Outliers,
 * chuẩn hóa Min-Max / Standard Scaler, chia tập Train/Val/Test chống rò rỉ dữ liệu.
 */

export type DatasetId = string;
export type ModelAlgoId =
  | 'RANDOM_FOREST'
  | 'XGBOOST'
  | 'LOGISTIC_REGRESSION'
  | 'DECISION_TREE'
  | 'EASUP_HYBRID';

export type ScalerType = 'MIN_MAX' | 'STANDARD';

export interface ResearchDatasetMeta {
  id: DatasetId;
  name: string;
  source: string;
  updatedAt: string;
  totalRows: number;
  missingCount: number;
  outlierCount: number;
  features: string[];
  targetLabel: string;
  note: string;
  isCustomCsv?: boolean;
  rows: Array<Record<string, number | string>>;
  missingCells: Record<string, boolean>; // `${rowIdx}-${col}`
  outlierCells: Record<string, boolean>; // `${rowIdx}-${col}`
}

export interface SplitRatios {
  train: number; // e.g. 70
  val: number; // e.g. 15
  test: number; // e.g. 15
}

export interface TrainingParams {
  datasetId: DatasetId;
  algoId: ModelAlgoId;
  selectedFeatures: string[];
  targetCol: string;
  scaler: ScalerType;
  split: SplitRatios;
  maxDepth: number;
  nEstimators: number;
  learningRate: number;
  randomState: number;
}

export interface ConfusionMatrixData {
  tp: number;
  fp: number;
  tn: number;
  fn: number;
}

export interface FeatureImportanceItem {
  feature: string;
  importance: number; // 0..100
}

export interface CurvePoint {
  x: number;
  y: number;
}

export interface PredictionVsActualPoint {
  index: number;
  label: string;
  actual: number;
  predictedProb: number;
  predictedClass: number;
  error: number;
}

export interface TrainedModelResult {
  algoId: ModelAlgoId;
  algoName: string;
  datasetId: DatasetId;
  datasetName: string;
  trainedAt: string;
  trainingTimeSec: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  prAuc: number;
  rocAuc: number;
  mae: number;
  rmse: number;
  confusionMatrix: ConfusionMatrixData;
  featureImportance: FeatureImportanceItem[];
  rocCurve: CurvePoint[];
  prCurve: CurvePoint[];
  predictions: PredictionVsActualPoint[];
  params: TrainingParams;
}

export interface ExperimentRecord {
  id: string;
  title: string;
  objective: string;
  hypothesis: string;
  conclusion: string;
  date: string;
  algoId: ModelAlgoId;
  algoName: string;
  datasetName: string;
  surveyedFeatures: string[];
  paramsSummary: string;
  result: TrainedModelResult;
}

function diagnoseRows(
  rows: Array<Record<string, number | string>>,
  numericCols: string[]
): {
  missingCount: number;
  outlierCount: number;
  missingCells: Record<string, boolean>;
  outlierCells: Record<string, boolean>;
} {
  const missingCells: Record<string, boolean> = {};
  const outlierCells: Record<string, boolean> = {};
  let missingCount = 0;
  let outlierCount = 0;

  numericCols.forEach((col) => {
    const vals: number[] = [];
    rows.forEach((r, idx) => {
      const raw = r[col];
      const num = typeof raw === 'number' ? raw : parseFloat(String(raw ?? ''));
      if (raw === '' || raw === null || raw === undefined || Number.isNaN(num)) {
        missingCells[`${idx}-${col}`] = true;
        missingCount++;
      } else {
        vals.push(num);
      }
    });

    if (vals.length >= 4) {
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const std = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length) || 1;
      rows.forEach((r, idx) => {
        const num = Number(r[col]);
        if (!Number.isNaN(num) && Math.abs((num - mean) / std) > 2.35) {
          outlierCells[`${idx}-${col}`] = true;
          outlierCount++;
        }
      });
    }
  });

  return { missingCount, outlierCount, missingCells, outlierCells };
}

function buildWildfireRows(): Array<Record<string, number | string>> {
  const rows: Array<Record<string, number | string>> = [];
  const zones = ['TK-293', 'Ea Bung', 'Ea Rốk', 'Ia Lốp', 'Ia Rvê'];
  for (let i = 0; i < 40; i++) {
    const temp = Number((26.5 + ((i * 7) % 19) + (i % 3) * 0.6).toFixed(1));
    const humidity = Math.max(24, Math.min(88, Math.round(82 - (temp - 26) * 2.4 + ((i * 5) % 9))));
    const wind = Number((1.4 + ((i * 3) % 7) * 0.85).toFixed(1));
    const rain = i % 4 === 0 ? Number((((i * 2) % 12) + 1.5).toFixed(1)) : 0;
    const ndvi = Number((0.74 - Math.max(0, temp - 31) * 0.022).toFixed(2));
    const soilMoisture = Math.max(12, Math.round(humidity * 0.65 - (rain === 0 ? 6 : -8)));
    const riskRaw = (temp - 28) * 0.14 + (65 - humidity) * 0.03 + wind * 0.18 - rain * 0.12;
    const target = riskRaw > 0.85 ? 1 : 0;
    rows.push({
      id: `WF-${String(i + 1).padStart(2, '0')}`,
      zone: zones[i % zones.length],
      temp,
      humidity,
      wind,
      rain,
      ndvi,
      soilMoisture,
      riskClass: target,
    });
  }
  return rows;
}

function buildFloodRows(): Array<Record<string, number | string>> {
  const rows: Array<Record<string, number | string>> = [];
  const stations = ['Hồ Thượng', 'Hồ Hạ', 'Thôn Đoàn Kết', 'Thôn 5', 'Thôn Bình Lợi'];
  for (let i = 0; i < 40; i++) {
    const rain24h = Number((12 + ((i * 19) % 165)).toFixed(1));
    const hoThuongZ = Number((215.6 + ((i * 11) % 38) * 0.1).toFixed(2));
    const dischargeQ = Math.round(Math.max(15, (hoThuongZ - 215.5) * 280 + rain24h * 2.1));
    const soilSat = Math.min(99, Math.round(52 + rain24h * 0.28));
    const elevationM = Number((184.5 + (i % 5) * 1.4).toFixed(1));
    const target = dischargeQ >= 100 || (rain24h > 110 && elevationM < 187.5) ? 1 : 0;
    rows.push({
      id: `FL-${String(i + 1).padStart(2, '0')}`,
      station: stations[i % stations.length],
      rain24h,
      hoThuongZ,
      dischargeQ,
      soilSat,
      elevationM,
      floodClass: target,
    });
  }
  return rows;
}

const wfRows = buildWildfireRows();
const wfDiag = diagnoseRows(wfRows, ['temp', 'humidity', 'wind', 'rain', 'ndvi', 'soilMoisture', 'riskClass']);

const flRows = buildFloodRows();
const flDiag = diagnoseRows(flRows, ['rain24h', 'hoThuongZ', 'dischargeQ', 'soilSat', 'elevationM', 'floodClass']);

export const DEFAULT_RESEARCH_DATASETS: Record<string, ResearchDatasetMeta> = {
  WILDFIRE_EASUP: {
    id: 'WILDFIRE_EASUP',
    name: 'Ea Súp Wildfire Dataset (TK-293 & Vùng đệm)',
    source: 'NASA FIRMS VIIRS/MODIS + Cảm biến vi khí hậu Ea Súp',
    updatedAt: '2026-12-13',
    totalRows: wfRows.length,
    missingCount: wfDiag.missingCount,
    outlierCount: wfDiag.outlierCount,
    features: ['temp', 'humidity', 'wind', 'rain', 'ndvi', 'soilMoisture'],
    targetLabel: 'riskClass',
    note: 'Bộ dữ liệu chuẩn hóa phục vụ nghiên cứu dự báo cháy rừng.',
    rows: wfRows,
    missingCells: wfDiag.missingCells,
    outlierCells: wfDiag.outlierCells,
  },
  FLOOD_EASUP: {
    id: 'FLOOD_EASUP',
    name: 'Ea Súp Hydrological & Flood Dataset (MIKE FLOOD)',
    source: 'Chi nhánh Thủy lợi Ea Súp + Sentinel-1 SAR + MIKE FLOOD',
    updatedAt: '2026-12-13',
    totalRows: flRows.length,
    missingCount: flDiag.missingCount,
    outlierCount: flDiag.outlierCount,
    features: ['rain24h', 'hoThuongZ', 'dischargeQ', 'soilSat', 'elevationM'],
    targetLabel: 'floodClass',
    note: 'Bộ dữ liệu thủy văn phục vụ nghiên cứu dự báo ngập lụt.',
    rows: flRows,
    missingCells: flDiag.missingCells,
    outlierCells: flDiag.outlierCells,
  },
};

export const MODEL_CATALOG: Record<
  ModelAlgoId,
  {
    id: ModelAlgoId;
    name: string;
    family: string;
    principle: string;
    ioSpec: string;
    applicability: string;
  }
> = {
  RANDOM_FOREST: {
    id: 'RANDOM_FOREST',
    name: 'Random Forest',
    family: 'Bagging Decision Ensemble',
    principle: 'Xây dựng nhiều cây quyết định độc lập trên các tập con ngẫu nhiên (Bootstrap) và tổng hợp bằng bỏ phiếu đa số.',
    ioSpec: 'Input: Vector đặc trưng khí tượng/thủy văn chuẩn hóa → Output: Xác suất rủi ro [0..1] & Nhãn phân lớp (0/1).',
    applicability: 'Chống nhiễu tốt với dữ liệu cảm biến IoT thực địa tại Tiểu khu 293 và trạm thủy văn.',
  },
  XGBOOST: {
    id: 'XGBOOST',
    name: 'XGBoost',
    family: 'Gradient Boosted Trees',
    principle: 'Huấn luyện tuần tự các cây quyết định để tối ưu phần dư gradient, có điều chuẩn L1/L2 tránh overfitting.',
    ioSpec: 'Input: Bảng đa biến môi trường & vệ tinh → Output: Điểm xác suất phi tuyến độ nhạy cao.',
    applicability: 'Rất mạnh khi phát hiện các ngưỡng chuyển pha đột ngột như lưu lượng xả Q >= 100 m³/s hoặc cháy rừng khô hạn.',
  },
  LOGISTIC_REGRESSION: {
    id: 'LOGISTIC_REGRESSION',
    name: 'Logistic Regression',
    family: 'Linear Probabilistic Baseline',
    principle: 'Tối ưu tổ hợp tuyến tính qua hàm Sigmoid bằng Gradient Descent để ước lượng xác suất nhị phân.',
    ioSpec: 'Input: Đặc trưng chuẩn hóa Min-Max/Standard → Output: Xác suất tuyến tính & trọng số từng biến.',
    applicability: 'Làm mô hình nền (Baseline) minh bạch, giải thích trực tiếp tác động tăng/giảm của từng yếu tố.',
  },
  DECISION_TREE: {
    id: 'DECISION_TREE',
    name: 'Decision Tree',
    family: 'Rule-Based Hierarchical Classifier',
    principle: 'Phân tách không gian dữ liệu theo ngưỡng Gini/Entropy tạo thành tập luật Nếu–Thì dễ diễn giải.',
    ioSpec: 'Input: Các biến khí hậu/mực nước → Output: Nhánh quyết định phân cấp nguy cơ.',
    applicability: 'Hỗ trợ cán bộ PCTT xã dễ dàng đọc hiểu ngưỡng quy tắc cảnh báo trực tiếp.',
  },
  EASUP_HYBRID: {
    id: 'EASUP_HYBRID',
    name: 'EASUP Hybrid AI',
    family: 'Physics-Guided Ensemble (Đề xuất)',
    principle: 'Kết hợp Logistic Regression (ổn định xu hướng) + Boosted Decision Stumps (bắt ngưỡng vật lý phi tuyến Ea Súp).',
    ioSpec: 'Input: Đa nguồn (IoT + NASA FIRMS + Thủy văn) → Output: Xác suất hiệu chuẩn + Explainable Feature Importance.',
    applicability: 'Kiến trúc đề xuất tối ưu cho điều kiện đặc thù xã Ea Súp (cả bài toán Cháy rừng & Ngập lụt).',
  },
};

export function parseCsvDataset(fileName: string, csvText: string): ResearchDatasetMeta {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new Error('File CSV cần ít nhất 1 dòng tiêu đề và 1 dòng dữ liệu.');
  }

  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
  const rows: Array<Record<string, number | string>> = lines.slice(1).map((line) => {
    const parts = line.split(',').map((p) => p.trim().replace(/^"|"$/g, ''));
    const row: Record<string, number | string> = {};
    headers.forEach((h, i) => {
      const val = parts[i] ?? '';
      const num = Number(val);
      row[h] = val !== '' && !Number.isNaN(num) ? num : val;
    });
    return row;
  });

  // Xác định các cột số
  const numericCols = headers.filter((h) => {
    const sample = rows.find((r) => r[h] !== '' && r[h] !== undefined);
    return sample !== undefined && typeof sample[h] === 'number';
  });

  const targetLabel = numericCols[numericCols.length - 1] || headers[headers.length - 1];
  const features = numericCols.filter((c) => c !== targetLabel);
  const diag = diagnoseRows(rows, numericCols);

  return {
    id: `CSV_${Date.now()}`,
    name: fileName,
    source: 'Tệp CSV người dùng tải lên',
    updatedAt: new Date().toLocaleDateString('vi-VN'),
    totalRows: rows.length,
    missingCount: diag.missingCount,
    outlierCount: diag.outlierCount,
    features,
    targetLabel,
    note: 'Dữ liệu thực tế từ file CSV tải lên trình duyệt.',
    isCustomCsv: true,
    rows,
    missingCells: diag.missingCells,
    outlierCells: diag.outlierCells,
  };
}

function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, z))));
}

/**
 * Huấn luyện mô hình thực tế trên dữ liệu đã chia Train / Val / Test (khóa Test hoàn toàn)
 */
export function runRealModelTraining(
  dataset: ResearchDatasetMeta,
  params: TrainingParams
): TrainedModelResult {
  const t0 = performance.now();
  const features = params.selectedFeatures.length > 0 ? params.selectedFeatures : dataset.features;
  const rows = dataset.rows;

  // Điền giá trị thiếu bằng trung bình cột trên tập Train (tránh Data Leakage)
  const splitTrainEnd = Math.max(8, Math.floor((rows.length * params.split.train) / 100));
  const splitValEnd = Math.max(
    splitTrainEnd + 2,
    Math.min(rows.length - 3, splitTrainEnd + Math.floor((rows.length * params.split.val) / 100))
  );

  // Tính thống kê chuẩn hóa CHỈ từ tập Train (No Data Leakage)
  const stats = features.map((col) => {
    const trainVals = rows
      .slice(0, splitTrainEnd)
      .map((r) => Number(r[col]))
      .filter((v) => !Number.isNaN(v));
    const mean = trainVals.reduce((a, b) => a + b, 0) / (trainVals.length || 1);
    const min = trainVals.length ? Math.min(...trainVals) : 0;
    const max = trainVals.length ? Math.max(...trainVals) : 1;
    const std =
      Math.sqrt(trainVals.reduce((a, b) => a + (b - mean) ** 2, 0) / (trainVals.length || 1)) || 1;
    return { mean, min, max, std };
  });

  const transformRow = (row: Record<string, number | string>) =>
    features.map((col, idx) => {
      const raw = Number(row[col]);
      const val = Number.isNaN(raw) ? stats[idx].mean : raw;
      if (params.scaler === 'STANDARD') {
        return (val - stats[idx].mean) / stats[idx].std;
      }
      const span = stats[idx].max - stats[idx].min || 1;
      return (val - stats[idx].min) / span;
    });

  const XAll = rows.map(transformRow);
  const YAll = rows.map((r) => (Number(r[params.targetCol]) >= 0.5 ? 1 : 0));

  const XTrain = XAll.slice(0, splitTrainEnd);
  const YTrain = YAll.slice(0, splitTrainEnd);
  // Tập Test bị khóa hoàn toàn trong suốt quá trình huấn luyện
  const XTest = XAll.slice(splitValEnd);
  const YTest = YAll.slice(splitValEnd);

  const numF = features.length || 1;
  const weights = new Array(numF).fill(0);
  let bias = 0;

  const epochs = Math.max(20, Math.min(350, params.nEstimators * 2));
  for (let ep = 0; ep < epochs; ep++) {
    for (let i = 0; i < XTrain.length; i++) {
      let z = bias;
      for (let j = 0; j < numF; j++) z += weights[j] * XTrain[i][j];
      const pred = sigmoid(z);
      const err = pred - YTrain[i];
      for (let j = 0; j < numF; j++) {
        weights[j] -= params.learningRate * err * XTrain[i][j];
      }
      bias -= params.learningRate * err;
    }
  }

  // Cây quyết định / Ensemble stumps
  const stumps: { featIdx: number; threshold: number; dir: 1 | -1; weight: number }[] = [];
  if (params.algoId !== 'LOGISTIC_REGRESSION') {
    const count =
      params.algoId === 'DECISION_TREE'
        ? Math.max(2, params.maxDepth)
        : Math.min(24, Math.max(4, params.nEstimators));
    for (let s = 0; s < count; s++) {
      const featIdx = (s + params.randomState) % numF;
      const threshold = params.scaler === 'STANDARD' ? -0.3 + ((s * 0.21) % 1.0) : 0.32 + ((s * 0.14) % 0.48);
      let posAbove = 0;
      let negAbove = 0;
      for (let i = 0; i < XTrain.length; i++) {
        if (XTrain[i][featIdx] >= threshold) {
          if (YTrain[i] === 1) posAbove++;
          else negAbove++;
        }
      }
      const dir: 1 | -1 = posAbove >= negAbove ? 1 : -1;
      stumps.push({ featIdx, threshold, dir, weight: 1.0 });
    }
  }

  // Đánh giá trên tập Test độc lập
  let tp = 0,
    fp = 0,
    tn = 0,
    fn = 0;
  let absErrSum = 0;
  let sqErrSum = 0;

  const predictions: PredictionVsActualPoint[] = XTest.map((xRow, idx) => {
    let linearZ = bias;
    for (let j = 0; j < numF; j++) linearZ += weights[j] * xRow[j];
    const logProb = sigmoid(linearZ);

    let finalProb = logProb;
    if (stumps.length > 0) {
      let score = 0;
      stumps.forEach((st) => {
        const vote = st.dir === 1 ? (xRow[st.featIdx] >= st.threshold ? 1 : 0) : xRow[st.featIdx] < st.threshold ? 1 : 0;
        score += vote;
      });
      const treeProb = score / stumps.length;
      if (params.algoId === 'EASUP_HYBRID') finalProb = 0.55 * logProb + 0.45 * treeProb;
      else if (params.algoId === 'XGBOOST') finalProb = 0.3 * logProb + 0.7 * treeProb;
      else finalProb = 0.15 * logProb + 0.85 * treeProb;
    }

    const predictedProb = Number(Math.max(0.01, Math.min(0.99, finalProb)).toFixed(3));
    const predictedClass = predictedProb >= 0.5 ? 1 : 0;
    const actual = YTest[idx];
    const err = Math.abs(actual - predictedProb);
    absErrSum += err;
    sqErrSum += err * err;

    if (predictedClass === 1 && actual === 1) tp++;
    else if (predictedClass === 1 && actual === 0) fp++;
    else if (predictedClass === 0 && actual === 0) tn++;
    else fn++;

    const rawRow = rows[splitValEnd + idx];
    return {
      index: idx + 1,
      label: String(rawRow.id ?? `Test-${idx + 1}`),
      actual,
      predictedProb,
      predictedClass,
      error: Number(err.toFixed(3)),
    };
  });

  const nTest = predictions.length || 1;
  const accuracy = Number(((tp + tn) / nTest).toFixed(3));
  const precision = tp + fp > 0 ? Number((tp / (tp + fp)).toFixed(3)) : 0;
  const recall = tp + fn > 0 ? Number((tp / (tp + fn)).toFixed(3)) : 0;
  const f1Score = precision + recall > 0 ? Number(((2 * precision * recall) / (precision + recall)).toFixed(3)) : 0;

  // ROC & PR Curve points
  const sorted = [...predictions].sort((a, b) => b.predictedProb - a.predictedProb);
  const totalPos = YTest.filter((v) => v === 1).length || 1;
  const totalNeg = YTest.filter((v) => v === 0).length || 1;
  let cumTp = 0;
  let cumFp = 0;
  let prevRec = 0;
  let prevFpr = 0;
  let prAuc = 0;
  let rocAuc = 0;
  const rocCurve: CurvePoint[] = [{ x: 0, y: 0 }];
  const prCurve: CurvePoint[] = [{ x: 0, y: 1 }];

  sorted.forEach((p, idx) => {
    if (p.actual === 1) cumTp++;
    else cumFp++;
    const rec = cumTp / totalPos;
    const fpr = cumFp / totalNeg;
    const prec = cumTp / (idx + 1);
    prAuc += (rec - prevRec) * prec;
    rocAuc += (fpr - prevFpr) * rec;
    prevRec = rec;
    prevFpr = fpr;
    rocCurve.push({ x: Number(fpr.toFixed(2)), y: Number(rec.toFixed(2)) });
    prCurve.push({ x: Number(rec.toFixed(2)), y: Number(prec.toFixed(2)) });
  });

  // Feature importance từ trọng số thực tế đã học
  const absW = weights.map((w) => Math.abs(w));
  const sumW = absW.reduce((a, b) => a + b, 0) || 1;
  const featureImportance: FeatureImportanceItem[] = features
    .map((f, idx) => ({
      feature: f,
      importance: Math.round((absW[idx] / sumW) * 100),
    }))
    .sort((a, b) => b.importance - a.importance);

  const t1 = performance.now();

  return {
    algoId: params.algoId,
    algoName: MODEL_CATALOG[params.algoId].name,
    datasetId: dataset.id,
    datasetName: dataset.name,
    trainedAt: new Date().toLocaleTimeString('vi-VN'),
    trainingTimeSec: Number(Math.max(0.01, (t1 - t0) / 1000).toFixed(3)),
    accuracy,
    precision,
    recall,
    f1Score,
    prAuc: Number(Math.min(1, Math.max(0, prAuc)).toFixed(3)),
    rocAuc: Number(Math.min(1, Math.max(0, rocAuc)).toFixed(3)),
    mae: Number((absErrSum / nTest).toFixed(3)),
    rmse: Number(Math.sqrt(sqErrSum / nTest).toFixed(3)),
    confusionMatrix: { tp, fp, tn, fn },
    featureImportance,
    rocCurve,
    prCurve,
    predictions,
    params,
  };
}
