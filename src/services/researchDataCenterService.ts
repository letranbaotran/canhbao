/**
 * DATA CENTER SERVICE — QUẢN LÝ DỮ LIỆU NGHIÊN CỨU MÔI TRƯỜNG EA SÚP
 * Hỗ trợ Upload CSV, Preview, Data Validation, Data Cleaning, Export CSV, Dataset Versioning
 * và phân biệt minh bạch dữ liệu Thật / Thử nghiệm / Mô phỏng.
 */

export type DatasetCategory =
  | 'METEOROLOGICAL'
  | 'HYDROLOGICAL'
  | 'FOREST'
  | 'SATELLITE'
  | 'HISTORICAL';

export type DatasetAuthenticity = 'SIMULATED' | 'EXPERIMENTAL' | 'REAL';

export interface ResearchDataset {
  id: string;
  name: string;
  category: DatasetCategory;
  source: string;
  unit: string;
  collectionPeriod: string;
  updateFrequency: string;
  recordCount: number;
  authenticity: DatasetAuthenticity;
  usageTerms: string;
  version: string;
  headers: string[];
  rows: string[][];
}

export interface DatasetValidationReport {
  totalRows: number;
  missingCells: number;
  duplicateRows: number;
  invalidNumericCells: number;
  isValid: boolean;
}

export const INITIAL_RESEARCH_DATASETS: ResearchDataset[] = [
  {
    id: 'DS-METEO-01',
    name: 'Chuỗi khí tượng vi khí hậu Trạm TK-293',
    category: 'METEOROLOGICAL',
    source: 'Mô phỏng cảm biến IoT LoRaWAN TK-293',
    unit: '°C, %, mm, m/s',
    collectionPeriod: '11/2026',
    updateFrequency: 'Mô phỏng theo phiên',
    recordCount: 6,
    authenticity: 'SIMULATED',
    usageTerms: 'Dùng cho nghiên cứu thử nghiệm thuật toán Forest AI',
    version: 'v1.0',
    headers: ['timestamp', 'temp_c', 'humidity_pct', 'rainfall_mm', 'wind_ms'],
    rows: [
      ['2026-11-28T08:00', '29.5', '72', '4', '2.1'],
      ['2026-11-28T11:00', '34.2', '48', '0', '4.2'],
      ['2026-11-28T14:00', '38.4', '31', '0', '6.8'],
      ['2026-11-28T14:00', '38.4', '31', '0', '6.8'], // duplicate test
      ['2026-11-28T17:00', '', '40', '0', '5.1'], // missing test
      ['2026-11-28T20:00', '27.8', '68', '0', '1.9'],
    ],
  },
  {
    id: 'DS-HYDRO-01',
    name: 'Bảng thông số vận hành 11 mốc Hồ Ea Súp Thượng & Hạ',
    category: 'HYDROLOGICAL',
    source: 'Chi nhánh Thủy lợi Ea Súp (QĐ 1694, TB 130/131/135, BC 1775)',
    unit: 'm, m³/s, triệu m³',
    collectionPeriod: '2022 - 2026',
    updateFrequency: 'Cập nhật theo văn bản vận hành',
    recordCount: 6,
    authenticity: 'REAL',
    usageTerms: 'Dữ liệu tham chiếu thủy văn chính thức cho Hydro AI',
    version: 'v1.0',
    headers: ['moc_van_hanh', 'z_ho_thuong_m', 'q_xa_m3s', 'w_trieu_m3', 'z_ho_ha_m'],
    rows: [
      ['Đóng tràn', '215.50', '0', '110.0', '195.80'],
      ['Mở 01 cửa tối thiểu', '215.97', '20', '116.0', '195.97'],
      ['Điều tiết mặc định', '216.30', '45', '120.5', '196.35'],
      ['Bắt đầu BĐ I (TB 135)', '217.54', '100', '142.5', '196.40'],
      ['Xả lũ Cấp 3 (BC 1775)', '217.85', '600', '151.5', '196.51'],
      ['Thiết kế P=1% (KB1.1)', '218.46', '1075', '158.51', '196.95'],
    ],
  },
  {
    id: 'DS-FOREST-01',
    name: 'Đặc trưng lớp phủ rừng khộp Tiểu khu 293',
    category: 'FOREST',
    source: 'Khảo sát nghiên cứu học thuật & ranh giới KML',
    unit: 'ha, NDVI',
    collectionPeriod: '2025 - 2026',
    updateFrequency: 'Theo mùa khô / mùa mưa',
    recordCount: 3,
    authenticity: 'EXPERIMENTAL',
    usageTerms: 'Dùng đối chiếu vùng dễ cháy giáp ranh nương rẫy',
    version: 'v1.0',
    headers: ['khu_vuc', 'loai_rung', 'ndvi_mua_kho', 'ghi_chu'],
    rows: [
      ['Tiểu khu 293 - Khoảnh 1', 'Rừng khộp rụng lá', '0.32', 'Giáp ranh nương rẫy'],
      ['Tiểu khu 293 - Khoảnh 4', 'Rừng khộp hỗn giao', '0.38', 'Vùng nhạy cảm gió Lào'],
      ['Hồ Ea Súp Hạ - Vùng đệm', 'Cây xanh bảo vệ nguồn nước', '0.64', 'Cấm lồng bè'],
    ],
  },
  {
    id: 'DS-SAT-01',
    name: 'Dữ liệu điểm nóng nhiệt vệ tinh khu vực Ea Súp',
    category: 'SATELLITE',
    source: 'Tham chiếu cấu trúc NASA FIRMS VIIRS 375m',
    unit: 'MW (FRP), °C',
    collectionPeriod: '11/2026',
    updateFrequency: 'Thử nghiệm / Offline Sample',
    recordCount: 2,
    authenticity: 'EXPERIMENTAL',
    usageTerms: 'Mẫu đối sánh điểm nóng vệ tinh với cảm biến mặt đất',
    version: 'v1.0',
    headers: ['acq_date', 'latitude', 'longitude', 'frp_mw', 'confidence'],
    rows: [
      ['2026-11-28', '12.9822', '107.8869', '14.2', 'nominal'],
      ['2026-11-28', '12.9891', '107.8912', '8.6', 'low'],
    ],
  },
  {
    id: 'DS-HIST-01',
    name: 'Hồ sơ kịch bản lũ lịch sử & kiểm định MIKE FLOOD',
    category: 'HISTORICAL',
    source: 'Báo cáo chuyên đề MIKE FLOOD lưu vực sông Ea Súp',
    unit: 'ha, hộ dân, m',
    collectionPeriod: '08/2022 - 07/2023',
    updateFrequency: 'Dữ liệu kiểm định cố định',
    recordCount: 5,
    authenticity: 'REAL',
    usageTerms: 'Tham chiếu học thuật, không tự suy diễn thành dự báo thời gian thực',
    version: 'v1.0',
    headers: ['kich_ban', 'tan_suat', 'mbl_easup_m', 'dien_tich_ngap_ha', 'ho_anh_huong'],
    rows: [
      ['KB4.1', 'P=10%', '189.11', '1413.17', '419'],
      ['KB1.1', 'P=1%', '189.56', '1613.76', '533'],
      ['KB1.2', 'P=0.2%', '189.83', '1663.48', '592'],
      ['KB2.1', 'Vỡ đập P=1%', '193.82', '2512.06', '1026'],
      ['KB5.2', 'BĐKH RCP 4.5', '194.15', '2547.26', '1064'],
    ],
  },
];

export function parseCsvText(csvText: string): { headers: string[]; rows: string[][] } {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return { headers: [], rows: [] };

  const splitLine = (line: string) =>
    line.split(',').map((cell) => cell.trim().replace(/^"|"$/g, ''));

  const headers = splitLine(lines[0]);
  const rows = lines.slice(1).map(splitLine);
  return { headers, rows };
}

export function validateDataset(dataset: ResearchDataset): DatasetValidationReport {
  let missingCells = 0;
  let invalidNumericCells = 0;
  let duplicateRows = 0;
  const seen = new Set<string>();

  for (const row of dataset.rows) {
    const key = row.join('|');
    if (seen.has(key)) duplicateRows++;
    seen.add(key);

    for (let i = 0; i < dataset.headers.length; i++) {
      const val = (row[i] ?? '').trim();
      if (!val) {
        missingCells++;
      }
    }
  }

  return {
    totalRows: dataset.rows.length,
    missingCells,
    duplicateRows,
    invalidNumericCells,
    isValid: missingCells === 0 && duplicateRows === 0 && invalidNumericCells === 0,
  };
}

export function cleanDataset(dataset: ResearchDataset): ResearchDataset {
  const seen = new Set<string>();
  const cleanedRows: string[][] = [];

  for (const row of dataset.rows) {
    const normalized = dataset.headers.map((_, idx) => {
      const val = (row[idx] ?? '').trim();
      return val === '' ? 'N/A' : val;
    });
    const key = normalized.join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    cleanedRows.push(normalized);
  }

  const verMatch = dataset.version.match(/^v(\d+)\.(\d+)$/);
  const nextVersion = verMatch
    ? `v${verMatch[1]}.${Number(verMatch[2]) + 1}`
    : `${dataset.version}.1`;

  return {
    ...dataset,
    rows: cleanedRows,
    recordCount: cleanedRows.length,
    version: nextVersion,
  };
}

export function exportDatasetToCsv(dataset: ResearchDataset): void {
  if (typeof window === 'undefined') return;
  const escape = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const content =
    '\uFEFF' +
    [dataset.headers.map(escape).join(','), ...dataset.rows.map((r) => r.map(escape).join(','))].join(
      '\r\n'
    );
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${dataset.id}_${dataset.version}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

