/**
 * DỊCH VỤ QUẢN LÝ TRUNG TÂM CẢNH BÁO & LỊCH SỬ CẢNH BÁO (XÃ EA SÚP)
 * Hỗ trợ phân loại, lọc đa chiều, quy trình xác minh có thẩm quyền và xuất báo cáo CSV.
 */

import type { IoTTelemetryData, MikeFloodScenarioMeta } from './telemetryStore';

export type AlertHazardType = 'FOREST_FIRE' | 'FLOOD' | 'ENVIRONMENT';
export type AlertSeverityLevel = 'THẤP' | 'TRUNG BÌNH' | 'CAO' | 'KHẨN CẤP';
export type AlertVerificationStatus = 'VERIFIED' | 'MONITORING' | 'PENDING_REVIEW';

export interface StructuredDisasterAlert {
  id: string;
  hazardType: AlertHazardType;
  location: string;
  severity: AlertSeverityLevel;
  timestamp: string; // ISO string
  cause: string;
  dataSource: string;
  verificationStatus: AlertVerificationStatus;
  approvedBy?: string;
  responseGuide: string;
  isDemoSample?: boolean;
}

export const ALERT_CENTER_STORAGE_KEY = 'easup_structured_alerts_v1';
export const ALERT_CENTER_CHANGED_EVENT = 'easup-alert-center-changed';

export const SEED_HISTORICAL_ALERTS: StructuredDisasterAlert[] = [
  {
    id: 'ALT-2026-001',
    hazardType: 'FOREST_FIRE',
    location: 'Lâm phần Tiểu khu 293 (Giáp ranh Thôn 8)',
    severity: 'CAO',
    timestamp: '2026-11-28T14:20:00+07:00',
    cause: 'Nhiệt độ không khí tăng 39.5°C, độ ẩm giảm còn 31%, phát hiện 01 điểm nóng NASA FIRMS (FRP 14.2 MW) gần bìa rừng khộp.',
    dataSource: 'NASA FIRMS VIIRS 375m + Trạm IoT TK-293 (Mô phỏng)',
    verificationStatus: 'VERIFIED',
    approvedBy: 'Ban Chỉ huy PCTT & Kiểm lâm xã Ea Súp',
    responseGuide: 'Tổ tuần tra Kiểm lâm kiểm tra khoảnh 4 Tiểu khu 293, phát quang đường băng cản lửa và nghiêm cấm đốt thực bì.',
    isDemoSample: true,
  },
  {
    id: 'ALT-2026-002',
    hazardType: 'FLOOD',
    location: 'Hồ Ea Súp Thượng & Hạ lưu Thôn Đoàn Kết',
    severity: 'TRUNG BÌNH',
    timestamp: '2026-11-25T08:45:00+07:00',
    cause: 'Mưa lớn thượng nguồn làm cao trình hồ đạt 217.54m, lưu lượng xả điều tiết qua tràn đạt 100 m³/s (ngưỡng Báo động I).',
    dataSource: 'Thông báo 135/TB-TL & Cảm biến Radar Siêu âm (Mô phỏng)',
    verificationStatus: 'VERIFIED',
    approvedBy: 'Chi nhánh Thủy lợi Ea Súp & UBND xã',
    responseGuide: 'Thông báo cho các hộ nuôi cá lồng bè tại Hồ Trung Chuyển và vùng trũng Thôn Đoàn Kết chủ động neo đậu, gia cố bờ bao.',
    isDemoSample: true,
  },
  {
    id: 'ALT-2026-003',
    hazardType: 'ENVIRONMENT',
    location: 'Hồ Ea Súp Hạ (Vùng bảo vệ nước thô sinh hoạt)',
    severity: 'THẤP',
    timestamp: '2026-11-22T16:10:00+07:00',
    cause: 'Độ đục nước thô tăng nhẹ lên 5.8 NTU sau mưa rào cục bộ đầu nguồn, không phát hiện lồng bè vi phạm.',
    dataSource: 'Trạm quan trắc nước Hồ Ea Súp Hạ (Mô phỏng)',
    verificationStatus: 'MONITORING',
    responseGuide: 'Tiếp tục theo dõi chỉ số NTU mỗi 30 phút và kiểm tra khu vực cửa nhận nước nhà máy cấp nước sạch.',
    isDemoSample: true,
  },
  {
    id: 'ALT-2026-004',
    hazardType: 'ENVIRONMENT',
    location: 'Hồ Trung Chuyển (Thôn Đoàn Kết)',
    severity: 'TRUNG BÌNH',
    timestamp: '2026-11-18T05:30:00+07:00',
    cause: 'Hàm lượng Oxy hòa tan (DO) giảm xuống 4.4 mg/L vào rạng sáng do thời tiết âm u kéo dài.',
    dataSource: 'Cảm biến IoT Thủy sản Hồ Trung Chuyển (Mô phỏng)',
    verificationStatus: 'VERIFIED',
    approvedBy: 'Cán bộ Thủy nông & Trưởng Thôn Đoàn Kết',
    responseGuide: 'Bật quạt nước sục khí tại các ao nuôi và giảm lượng thức ăn công nghiệp trong buổi sáng.',
    isDemoSample: true,
  },
];

export function getStoredStructuredAlerts(): StructuredDisasterAlert[] {
  if (typeof window === 'undefined') return SEED_HISTORICAL_ALERTS;
  try {
    const raw = window.localStorage.getItem(ALERT_CENTER_STORAGE_KEY);
    if (!raw) return SEED_HISTORICAL_ALERTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEED_HISTORICAL_ALERTS;
  } catch {
    return SEED_HISTORICAL_ALERTS;
  }
}

export function saveStructuredAlerts(list: StructuredDisasterAlert[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ALERT_CENTER_STORAGE_KEY, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent(ALERT_CENTER_CHANGED_EVENT, { detail: list }));
  } catch {
    // ignore storage quota errors
  }
}

export function verifyAndApproveAlert(
  alertId: string,
  approverName: string
): StructuredDisasterAlert[] {
  const current = getStoredStructuredAlerts();
  const next = current.map((item) =>
    item.id === alertId
      ? {
          ...item,
          verificationStatus: 'VERIFIED' as const,
          approvedBy: approverName,
        }
      : item
  );
  saveStructuredAlerts(next);
  return next;
}

/**
 * Tạo danh sách cảnh báo thời gian thực từ trạng thái Telemetry hiện tại (nếu có bất thường)
 */
export function buildLiveDerivedAlerts(
  iotData: IoTTelemetryData,
  hydraulicModel: MikeFloodScenarioMeta
): StructuredDisasterAlert[] {
  const liveAlerts: StructuredDisasterAlert[] = [];
  const nowIso = new Date().toISOString();

  if (iotData.tk293.temperature > 45 || iotData.tk293.smokeCo > 50) {
    liveAlerts.push({
      id: 'LIVE-FIRE-TK293',
      hazardType: 'FOREST_FIRE',
      location: 'Lâm phần Tiểu khu 293',
      severity: 'KHẨN CẤP',
      timestamp: nowIso,
      cause: `Nhiệt độ ${iotData.tk293.temperature}°C, khói CO ${iotData.tk293.smokeCo} ppm vượt ngưỡng an toàn.`,
      dataSource: 'Trạm TK-293 (Dữ liệu mô phỏng / kiểm thử)',
      verificationStatus: 'MONITORING',
      responseGuide: 'Cần cán bộ Kiểm lâm xác minh thực địa trước khi phát lệnh báo động toàn xã.',
      isDemoSample: true,
    });
  }

  if (iotData.hoThuong.discharge >= 100 || iotData.hoThuong.elevation >= 217.54) {
    liveAlerts.push({
      id: 'LIVE-FLOOD-HOTHOUNG',
      hazardType: 'FLOOD',
      location: `Hồ Ea Súp Thượng & Hạ du (${hydraulicModel.affectedVillages.length} thôn)`,
      severity: iotData.hoThuong.discharge >= 600 ? 'KHẨN CẤP' : 'CAO',
      timestamp: nowIso,
      cause: `Cao trình Z=${iotData.hoThuong.elevation}m, lưu lượng xả Q=${iotData.hoThuong.discharge} m³/s (${hydraulicModel.code}).`,
      dataSource: 'Trạm Thủy văn Hồ Thượng & Mô phỏng MIKE FLOOD',
      verificationStatus: 'MONITORING',
      responseGuide: 'Theo dõi diễn biến xả tràn và chuẩn bị sơ tán vùng trũng nếu có lệnh phê duyệt từ Ban Chỉ huy PCTT.',
      isDemoSample: true,
    });
  }

  if (iotData.hoHa.illegalCages > 0) {
    liveAlerts.push({
      id: 'LIVE-ENV-HOHA-CAGE',
      hazardType: 'ENVIRONMENT',
      location: 'Hồ Ea Súp Hạ (Nguồn nước sinh hoạt)',
      severity: 'KHẨN CẤP',
      timestamp: nowIso,
      cause: `Phát hiện ${iotData.hoHa.illegalCages} lồng bè nuôi thủy sản trái phép trong vùng bảo vệ nguồn nước thô.`,
      dataSource: 'Giám sát Hồ Ea Súp Hạ (Mô phỏng)',
      verificationStatus: 'MONITORING',
      responseGuide: 'Yêu cầu lực lượng chức năng kiểm tra, lập biên bản và buộc di dời ngay lập tức.',
      isDemoSample: true,
    });
  }

  return liveAlerts;
}

/**
 * Xuất danh sách cảnh báo ra file CSV chuẩn UTF-8 BOM (mở trực tiếp trên Excel tiếng Việt)
 */
export function exportAlertsToCsv(alerts: StructuredDisasterAlert[], filenamePrefix = 'Bao_cao_canh_bao_EaSup'): void {
  if (typeof window === 'undefined' || alerts.length === 0) return;

  const headers = [
    'Mã cảnh báo',
    'Loại thiên tai',
    'Địa điểm',
    'Mức độ',
    'Thời gian',
    'Nguyên nhân',
    'Nguồn dữ liệu',
    'Trạng thái xác minh',
    'Người phê duyệt',
    'Hướng dẫn ứng phó',
  ];

  const hazardLabel: Record<AlertHazardType, string> = {
    FOREST_FIRE: 'Cháy rừng',
    FLOOD: 'Ngập lụt',
    ENVIRONMENT: 'Bất thường môi trường',
  };

  const verifyLabel: Record<AlertVerificationStatus, string> = {
    VERIFIED: 'Đã xác minh',
    MONITORING: 'Đang theo dõi',
    PENDING_REVIEW: 'Chưa xác minh',
  };

  const escapeCsv = (val: string) => `"${String(val || '').replace(/"/g, '""')}"`;

  const rows = alerts.map((a) =>
    [
      a.id,
      hazardLabel[a.hazardType],
      a.location,
      a.severity,
      new Date(a.timestamp).toLocaleString('vi-VN'),
      a.cause,
      a.dataSource,
      verifyLabel[a.verificationStatus],
      a.approvedBy || 'Chưa có',
      a.responseGuide,
    ]
      .map(escapeCsv)
      .join(',')
  );

  const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

