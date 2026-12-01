/**
 * EMERGENCY CENTER SERVICE — HỆ THỐNG ĐĂNG KÝ & MÔ PHỎNG THÔNG BÁO KHẨN CẤP (ZALO OA/ZNS & SMS)
 *
 * Tuân thủ nghiêm ngặt:
 * - Không lưu access token / API secret trên frontend.
 * - Không tự động phát cảnh báo nếu chưa có cán bộ thẩm quyền xác minh & phê duyệt.
 * - Khi chưa kết nối Zalo OA/ZNS hoặc SMS Gateway thật, luôn hiển thị rõ CHƯA KẾT NỐI / CHẾ ĐỘ DEMO.
 * - Bảo vệ quyền riêng tư: ẩn số điện thoại đầy đủ ở giao diện công khai, chống gửi lặp cùng 1 cảnh báo.
 */

export type NotificationChannel = 'ZALO' | 'SMS';
export type AlertSubscriptionGroup = 'FOREST_FIRE' | 'FLOOD' | 'ALL';
export type PhoneVerificationStatus = 'UNVERIFIED' | 'VERIFIED' | 'UNSUBSCRIBED';

export interface EmergencySubscriber {
  id: string;
  fullName?: string;
  phoneMasked: string; // Luôn lưu/hiển thị dạng ẩn khi không ở quyền quản trị
  phoneHash: string; // Định danh chống trùng/gửi lặp mà không lộ SĐT gốc ở UI công khai
  villageArea: string;
  channel: NotificationChannel;
  alertGroup: AlertSubscriptionGroup;
  consentAgreed: boolean;
  verificationStatus: PhoneVerificationStatus;
  demoOtpCode?: string;
  zaloLinked: false; // Chưa kết nối Zalo OA thực tế
  createdAt: string;
}

export interface NotificationDispatchLog {
  id: string;
  alertId: string;
  subscriberId: string;
  phoneMasked: string;
  villageArea: string;
  channel: NotificationChannel;
  messagePreview: string;
  status: 'DEMO_SIMULATED_NOT_SENT' | 'FAILED_NO_PROVIDER';
  reason: string;
  timestamp: string;
  approvedBy: string;
}

export interface AccessAuditLog {
  id: string;
  actor: string;
  action: string;
  timestamp: string;
}

const SUBSCRIBERS_KEY = 'easup_emergency_subscribers_v1';
const DISPATCH_LOGS_KEY = 'easup_emergency_dispatch_logs_v1';
const ACCESS_LOGS_KEY = 'easup_emergency_access_logs_v1';

export const SEED_DEMO_SUBSCRIBERS: EmergencySubscriber[] = [
  {
    id: 'SUB-DEMO-01',
    fullName: 'Người dân thử nghiệm 1',
    phoneMasked: '091***4501',
    phoneHash: 'hash_0910004501',
    villageArea: 'Thôn Đoàn Kết',
    channel: 'ZALO',
    alertGroup: 'FLOOD',
    consentAgreed: true,
    verificationStatus: 'VERIFIED',
    zaloLinked: false,
    createdAt: '2026-11-28T09:00:00+07:00',
  },
  {
    id: 'SUB-DEMO-02',
    fullName: 'Người dân thử nghiệm 2',
    phoneMasked: '098***7802',
    phoneHash: 'hash_0980007802',
    villageArea: 'Thôn 8',
    channel: 'SMS',
    alertGroup: 'ALL',
    consentAgreed: true,
    verificationStatus: 'VERIFIED',
    zaloLinked: false,
    createdAt: '2026-11-29T10:30:00+07:00',
  },
  {
    id: 'SUB-DEMO-03',
    phoneMasked: '035***1203',
    phoneHash: 'hash_0350001203',
    villageArea: 'Thôn Bình Lợi',
    channel: 'SMS',
    alertGroup: 'FOREST_FIRE',
    consentAgreed: true,
    verificationStatus: 'UNVERIFIED',
    demoOtpCode: '482910',
    zaloLinked: false,
    createdAt: '2026-11-30T15:15:00+07:00',
  },
];

export function validateVietnamesePhone(phone: string): { valid: boolean; normalized: string; error?: string } {
  const cleaned = phone.replace(/[\s.-]/g, '').replace(/^\+84/, '0');
  if (!/^0[35789]\d{8}$/.test(cleaned)) {
    return {
      valid: false,
      normalized: cleaned,
      error: 'Số điện thoại chưa đúng định dạng Việt Nam (10 số, bắt đầu bằng 03, 05, 07, 08 hoặc 09).',
    };
  }
  return { valid: true, normalized: cleaned };
}

export function maskPhoneNumber(phone: string): string {
  const cleaned = phone.replace(/[\s.-]/g, '');
  if (cleaned.length < 7) return '***';
  return `${cleaned.slice(0, 3)}***${cleaned.slice(-4)}`;
}

function simplePhoneHash(phone: string): string {
  let hash = 0;
  for (let i = 0; i < phone.length; i++) {
    hash = (hash * 31 + phone.charCodeAt(i)) >>> 0;
  }
  return `ph_${hash.toString(16)}`;
}

let inMemorySubscribers: EmergencySubscriber[] | null = null;

export function getStoredSubscribers(): EmergencySubscriber[] {
  if (typeof window === 'undefined') {
    return inMemorySubscribers ?? SEED_DEMO_SUBSCRIBERS;
  }
  try {
    const raw = window.localStorage.getItem(SUBSCRIBERS_KEY);
    return raw ? JSON.parse(raw) : SEED_DEMO_SUBSCRIBERS;
  } catch {
    return SEED_DEMO_SUBSCRIBERS;
  }
}

export function saveSubscribers(list: EmergencySubscriber[]): void {
  inMemorySubscribers = list;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SUBSCRIBERS_KEY, JSON.stringify(list));
  } catch {}
}

export function registerEmergencySubscriber(input: {
  fullName?: string;
  phone: string;
  villageArea: string;
  channel: NotificationChannel;
  alertGroup: AlertSubscriptionGroup;
  consentAgreed: boolean;
}): { success: boolean; subscriber?: EmergencySubscriber; error?: string } {
  if (!input.consentAgreed) {
    return { success: false, error: 'Bạn phải tick xác nhận đồng ý nhận thông báo trước khi đăng ký.' };
  }
  const check = validateVietnamesePhone(input.phone);
  if (!check.valid) {
    return { success: false, error: check.error };
  }

  const otp = String(Math.floor(100000 + Math.random() * 900000));
  const sub: EmergencySubscriber = {
    id: `SUB-${Date.now().toString().slice(-6)}`,
    fullName: input.fullName?.trim() || undefined,
    phoneMasked: maskPhoneNumber(check.normalized),
    phoneHash: simplePhoneHash(check.normalized),
    villageArea: input.villageArea,
    channel: input.channel,
    alertGroup: input.alertGroup,
    consentAgreed: true,
    verificationStatus: 'UNVERIFIED',
    demoOtpCode: otp,
    zaloLinked: false,
    createdAt: new Date().toISOString(),
  };

  const current = getStoredSubscribers().filter((s) => s.phoneHash !== sub.phoneHash);
  saveSubscribers([sub, ...current]);
  return { success: true, subscriber: sub };
}

export function verifySubscriberOtp(subscriberId: string, otpInput: string): {
  success: boolean;
  subscribers: EmergencySubscriber[];
  error?: string;
} {
  const current = getStoredSubscribers();
  const target = current.find((s) => s.id === subscriberId);
  if (!target) {
    return { success: false, subscribers: current, error: 'Không tìm thấy hồ sơ đăng ký.' };
  }
  if (target.demoOtpCode !== otpInput.trim()) {
    return { success: false, subscribers: current, error: 'Mã OTP xác minh không đúng.' };
  }
  const next = current.map((s) =>
    s.id === subscriberId ? { ...s, verificationStatus: 'VERIFIED' as const } : s
  );
  saveSubscribers(next);
  return { success: true, subscribers: next };
}

export function unsubscribeById(subscriberId: string): EmergencySubscriber[] {
  const next = getStoredSubscribers().map((s) =>
    s.id === subscriberId ? { ...s, verificationStatus: 'UNSUBSCRIBED' as const } : s
  );
  saveSubscribers(next);
  return next;
}

export function deleteSubscriberPermanently(subscriberId: string): EmergencySubscriber[] {
  const next = getStoredSubscribers().filter((s) => s.id !== subscriberId);
  saveSubscribers(next);
  return next;
}

export function formatStandardAlertMessage(params: {
  hazardType: 'FOREST_FIRE' | 'FLOOD';
  area: string;
  severity: string;
  timeStr: string;
  verifierSource: string;
}): string {
  if (params.hazardType === 'FOREST_FIRE') {
    return `[CẢNH BÁO THIÊN TAI – EA SÚP]
Loại cảnh báo: Nguy cơ cháy rừng.
Khu vực: ${params.area}.
Mức độ: ${params.severity}.
Thời gian: ${params.timeStr}.
Khuyến nghị: Theo dõi thông tin từ cơ quan chức năng, hạn chế các hoạt động có nguy cơ gây cháy và tuân thủ hướng dẫn tại địa phương.
Nguồn: EASUP RESEARCH / ${params.verifierSource}.`;
  }

  return `[CẢNH BÁO THIÊN TAI – EA SÚP]
Loại cảnh báo: Nguy cơ lũ lụt / ngập úng.
Khu vực ảnh hưởng: ${params.area}.
Mức độ: ${params.severity}.
Thời gian: ${params.timeStr}.
Hướng dẫn ứng phó: Kê cao tài sản, ngắt nguồn điện khi nước vào nhà, chỉ di chuyển tới điểm an toàn đã được chính quyền xác nhận tại địa phương.
Nguồn: EASUP RESEARCH / ${params.verifierSource}.`;
}

export function getDispatchLogs(): NotificationDispatchLog[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DISPATCH_LOGS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function simulateApprovedDispatch(params: {
  alertId: string;
  hazardType: 'FOREST_FIRE' | 'FLOOD';
  targetArea: string;
  severity: string;
  approvedBy: string;
}): { createdLogs: NotificationDispatchLog[]; skippedDuplicates: number } {
  const subscribers = getStoredSubscribers().filter(
    (s) =>
      s.verificationStatus === 'VERIFIED' &&
      (s.villageArea === params.targetArea || params.targetArea === 'Toàn xã Ea Súp') &&
      (s.alertGroup === 'ALL' || s.alertGroup === params.hazardType)
  );

  const existingLogs = getDispatchLogs();
  const alreadySentSet = new Set(
    existingLogs.filter((l) => l.alertId === params.alertId).map((l) => l.subscriberId)
  );

  let skippedDuplicates = 0;
  const createdLogs: NotificationDispatchLog[] = [];
  const msgText = formatStandardAlertMessage({
    hazardType: params.hazardType,
    area: params.targetArea,
    severity: params.severity,
    timeStr: new Date().toLocaleString('vi-VN'),
    verifierSource: params.approvedBy,
  });

  for (const sub of subscribers) {
    if (alreadySentSet.has(sub.id)) {
      skippedDuplicates++;
      continue;
    }
    createdLogs.push({
      id: `LOG-${Date.now().toString().slice(-5)}-${sub.id.slice(-3)}`,
      alertId: params.alertId,
      subscriberId: sub.id,
      phoneMasked: sub.phoneMasked,
      villageArea: sub.villageArea,
      channel: sub.channel,
      messagePreview: msgText,
      status: 'DEMO_SIMULATED_NOT_SENT',
      reason:
        sub.channel === 'ZALO'
          ? 'CHƯA KẾT NỐI Zalo OA / ZNS (Chế độ DEMO - không gửi tin thật)'
          : 'CHƯA KẾT NỐI Nhà cung cấp SMS Gateway (Chế độ DEMO - không gửi tin thật)',
      timestamp: new Date().toISOString(),
      approvedBy: params.approvedBy,
    });
  }

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        DISPATCH_LOGS_KEY,
        JSON.stringify([...createdLogs, ...existingLogs].slice(0, 60))
      );
    } catch {}
  }

  return { createdLogs, skippedDuplicates };
}

export function getAccessAuditLogs(): AccessAuditLog[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ACCESS_LOGS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function appendAccessAuditLog(actor: string, action: string): AccessAuditLog[] {
  const entry: AccessAuditLog = {
    id: `AUD-${Date.now().toString().slice(-6)}`,
    actor,
    action,
    timestamp: new Date().toISOString(),
  };
  const next = [entry, ...getAccessAuditLogs()].slice(0, 40);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ACCESS_LOGS_KEY, JSON.stringify(next));
    } catch {}
  }
  return next;
}
