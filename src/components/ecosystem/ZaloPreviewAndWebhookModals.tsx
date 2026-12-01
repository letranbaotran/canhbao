'use client';

import React, { useState } from 'react';
import { MessageSquareWarning, X, Settings, CheckCircle2, AlertTriangle } from 'lucide-react';
import { EASUP_VILLAGES } from '@/data/administrative_boundaries';
import {
  registerEmergencySubscriber,
  verifySubscriberOtp,
  getStoredSubscribers,
} from '@/services/emergencyNotificationService';

export const ZALO_WEBHOOK_STORAGE_KEY = 'easup_zalo_webhook_url_v1';

interface ZaloQuickBarProps {
  onOpenWebhookConfig: () => void;
  onOpenZaloPreview: () => void;
  onOpenEmergencyCenter: () => void;
}

export const ZaloQuickSubscriptionWidget: React.FC<ZaloQuickBarProps> = ({
  onOpenZaloPreview,
  onOpenEmergencyCenter,
}) => {
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState('Thôn Đoàn Kết');
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [subCount, setSubCount] = useState(() => getStoredSubscribers().length);

  const handleQuickRegister = (e: React.FormEvent) => {
    e.preventDefault();
    const res = registerEmergencySubscriber({
      phone,
      villageArea: village,
      channel: 'ZALO',
      alertGroup: 'ALL',
      consentAgreed: true,
    });
    if (!res.success || !res.subscriber) {
      setFeedback({ ok: false, msg: res.error || 'Số điện thoại chưa hợp lệ.' });
      return;
    }
    // Tự động xác minh ở mức DEMO khi người dùng chủ động bấm nút Lưu SĐT nhận tin
    verifySubscriberOtp(res.subscriber.id, res.subscriber.demoOtpCode || '');
    setSubCount(getStoredSubscribers().length);
    setPhone('');
    setFeedback({
      ok: true,
      msg: `Đã lưu SĐT ${res.subscriber.phoneMasked} (${village}) ở chế độ DEMO. Kênh Zalo OA hiện CHƯA KẾT NỐI API thật.`,
    });
  };

  return (
    <div className="bg-gradient-to-br from-sky-50 to-blue-50 rounded-xl p-3.5 shadow-xs border border-[#0068ff]/35 flex flex-col justify-between gap-2.5">
      <div>
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#0068ff] text-white">
            <MessageSquareWarning className="w-3.5 h-3.5" />
            <span>CẢNH BÁO ZALO ZNS (DEMO)</span>
          </span>
          <button
            type="button"
            onClick={onOpenEmergencyCenter}
            className="text-[11px] font-bold text-[#0054cc] hover:underline cursor-pointer"
          >
            {subCount} SĐT đã lưu →
          </button>
        </div>
        <h3 className="font-extrabold text-xs sm:text-sm text-[#0A4393]">
          Nhận Tin Nhắn Zalo Khi Có Lũ Hoặc Cháy Rừng
        </h3>
        <p className="text-[11px] text-slate-600 mt-0.5">
          Nhập SĐT để lưu danh sách thử nghiệm khi UBND xã phê duyệt phát cảnh báo.
        </p>
      </div>

      <form onSubmit={handleQuickRegister} className="space-y-2">
        <div className="flex flex-col sm:flex-row gap-1.5">
          <input
            type="tel"
            required
            maxLength={10}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Nhập SĐT (VD: 0983...)"
            className="flex-1 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white focus:border-[#0068ff] outline-none font-mono"
          />
          <select
            value={village}
            onChange={(e) => setVillage(e.target.value)}
            className="sm:w-36 px-2 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white"
          >
            {EASUP_VILLAGES.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="submit"
            className="flex-1 py-1.5 px-3 rounded-lg bg-[#0068ff] hover:bg-[#0054cc] text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            + Lưu SĐT nhận tin
          </button>
          <button
            type="button"
            onClick={onOpenZaloPreview}
            className="py-1.5 px-3 rounded-lg bg-white hover:bg-slate-50 text-[#0054cc] border border-[#0068ff]/40 text-xs font-bold cursor-pointer"
          >
            Thử tin Zalo
          </button>
        </div>
      </form>

      {feedback && (
        <div
          className={`p-2 rounded-lg text-[11px] font-semibold flex items-start gap-1.5 ${
            feedback.ok
              ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
              : 'bg-rose-50 text-rose-900 border border-rose-200'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-700" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-700" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}
    </div>
  );
};

interface ZaloPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  areaLabel: string;
  severityLabel: string;
  descText: string;
  guideText: string;
}

export const ZaloPreviewModal: React.FC<ZaloPreviewModalProps> = ({
  isOpen,
  onClose,
  areaLabel,
  severityLabel,
  descText,
  guideText,
}) => {
  if (!isOpen) return null;
  const subscribers = getStoredSubscribers();
  const webhookUrl =
    typeof window !== 'undefined' ? window.localStorage.getItem(ZALO_WEBHOOK_STORAGE_KEY) || '' : '';

  return (
    <div
      className="fixed inset-0 z-[9996] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#0068ff] text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-white text-[#0068ff] font-extrabold flex items-center justify-center text-xs shadow">
              OA
            </div>
            <div>
              <div className="font-bold text-sm flex items-center gap-1">
                <span>Ban Chỉ Huy PCTT Xã Ea Súp</span>
                <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                  ✓
                </span>
              </div>
              <div className="text-[11px] text-sky-100">Zalo Notification Service (ZNS Mô phỏng)</div>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-white/20 text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 bg-[#e5efff] space-y-3 max-h-[72vh] overflow-y-auto text-xs">
          <div className="text-center">
            <span className="px-3 py-1 rounded-full bg-black/10 text-slate-700 text-[11px] font-medium">
              Hôm nay, {new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>

          <div className="bg-white rounded-2xl p-4 shadow-sm border border-sky-200 space-y-2">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="font-extrabold text-rose-600 text-[11px] uppercase">
                [CẢNH BÁO THIÊN TAI – EA SÚP]
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                MÔ PHỎNG
              </span>
            </div>
            <div className="space-y-1 text-slate-700 bg-slate-50 p-3 rounded-xl">
              <p><strong>Khu vực:</strong> {areaLabel}</p>
              <p><strong>Mức độ:</strong> <span className="font-bold text-orange-700">{severityLabel}</span></p>
              <p><strong>Diễn biến:</strong> {descText}</p>
              <p><strong>Khuyến cáo:</strong> {guideText}</p>
              <p><strong>Nguồn:</strong> EASUP RESEARCH / Cơ quan xác minh</p>
            </div>

            <div className="pt-1">
              <div className="text-[11px] font-bold text-slate-600 mb-1">
                Thuê bao nhận tin ({subscribers.length} SĐT đã ẩn):
              </div>
              <div className="flex flex-wrap gap-1">
                {subscribers.slice(0, 8).map((s) => (
                  <span
                    key={s.id}
                    className="px-2 py-0.5 rounded bg-sky-100 text-[#0054cc] font-mono font-semibold text-[10px]"
                  >
                    {s.phoneMasked}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="text-[11px] text-slate-700 bg-white/90 p-2.5 rounded-xl border border-slate-200">
            <strong>Trạng thái kết nối:</strong>{' '}
            <span className="font-bold text-amber-700">
              {webhookUrl
                ? 'Đã cấu hình Webhook URL (Thử nghiệm)'
                : 'CHƯA KẾT NỐI Zalo OA / ZNS (Chế độ mô phỏng nội bộ)'}
            </span>
          </div>
        </div>

        <div className="p-3.5 bg-white border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#0068ff] hover:bg-[#0054cc] text-white text-xs font-bold cursor-pointer"
          >
            Đóng mô phỏng
          </button>
        </div>
      </div>
    </div>
  );
};

interface ZaloWebhookConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ZaloWebhookConfigModal: React.FC<ZaloWebhookConfigModalProps> = ({ isOpen, onClose }) => {
  const [url, setUrl] = useState(() =>
    typeof window !== 'undefined' ? window.localStorage.getItem(ZALO_WEBHOOK_STORAGE_KEY) || '' : ''
  );

  if (!isOpen) return null;

  const handleSave = () => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(ZALO_WEBHOOK_STORAGE_KEY, url.trim());
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[9996] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="bg-white rounded-2xl max-w-lg w-full p-5 shadow-xl border border-slate-200 space-y-3.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <h3 className="font-bold text-base text-[#0A4393] flex items-center gap-2">
            <Settings className="w-4 h-4" />
            <span>Cấu hình Zalo Webhook / ZNS Backend URL</span>
          </h3>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          Không lưu Access Token hoặc Secret Zalo OA trong mã nguồn frontend. Nếu bạn có Backend API bảo mật hoặc Webhook trung gian (Make / n8n), nhập đường dẫn tại đây để thử nghiệm kết nối (mặc định để trống = chế độ DEMO).
        </p>
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://api.easupso.com/zalo-zns-webhook"
          className="w-full p-2.5 text-xs border border-slate-300 rounded-xl font-mono"
        />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
          >
            Đóng
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-2 rounded-xl bg-[#14532D] text-white text-xs font-bold cursor-pointer"
          >
            Lưu cấu hình
          </button>
        </div>
      </div>
    </div>
  );
};

