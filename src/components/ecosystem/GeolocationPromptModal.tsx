'use client';

import React, { useEffect, useState } from 'react';
import { MapPin, Navigation, X, ShieldCheck } from 'lucide-react';

const GEO_PROMPT_SESSION_KEY = 'easup_geo_prompt_session_v2';
const GEO_PROMPT_NEVER_KEY = 'easup_geo_prompt_never_v2';
export const USER_LOCATION_GRANTED_EVENT = 'easup-user-location-granted';

export const GeolocationPromptModal: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isRequesting, setIsRequesting] = useState(false);
  const [dontAskAgain, setDontAskAgain] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const neverAsk = window.localStorage.getItem(GEO_PROMPT_NEVER_KEY) === '1';
      const askedThisSession = window.sessionStorage.getItem(GEO_PROMPT_SESSION_KEY) === '1';
      if (!neverAsk && !askedThisSession) {
        const timer = setTimeout(() => setIsOpen(true), 400);
        return () => clearTimeout(timer);
      }
    } catch {
      setIsOpen(true);
    }
  }, []);

  const handleDenyOrLater = () => {
    try {
      window.sessionStorage.setItem(GEO_PROMPT_SESSION_KEY, '1');
      if (dontAskAgain) {
        window.localStorage.setItem(GEO_PROMPT_NEVER_KEY, '1');
      }
    } catch {}
    setIsOpen(false);
  };

  const handleAllowLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatusMsg('Trình duyệt của bạn không hỗ trợ định vị GPS.');
      return;
    }

    setIsRequesting(true);
    setStatusMsg(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        try {
          window.sessionStorage.setItem(GEO_PROMPT_SESSION_KEY, '1');
          if (dontAskAgain) {
            window.localStorage.setItem(GEO_PROMPT_NEVER_KEY, '1');
          }
          window.localStorage.setItem(
            'easup_user_last_coords',
            JSON.stringify({ lat: latitude, lng: longitude, accuracy, ts: Date.now() })
          );
          window.dispatchEvent(
            new CustomEvent(USER_LOCATION_GRANTED_EVENT, {
              detail: { lat: latitude, lng: longitude, accuracy },
            })
          );
        } catch {}
        setIsRequesting(false);
        setIsOpen(false);
      },
      (err) => {
        setIsRequesting(false);
        if (err.code === err.PERMISSION_DENIED) {
          setStatusMsg(
            'Bạn đã từ chối quyền vị trí trên trình duyệt. Bạn vẫn có thể sử dụng web bình thường hoặc bật lại trong cài đặt trình duyệt.'
          );
          try {
            window.sessionStorage.setItem(GEO_PROMPT_SESSION_KEY, '1');
          } catch {}
        } else {
          setStatusMsg('Không thể xác định tín hiệu GPS lúc này. Vui lòng thử lại hoặc chọn "Để sau".');
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 }
    );
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[9995] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="geo-prompt-title"
    >
      <div className="bg-white border-2 border-[#0A4393] rounded-2xl max-w-md w-full shadow-2xl overflow-hidden text-slate-800 animate-fadeIn">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0A4393] to-[#14532D] text-white px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-white/15">
              <MapPin className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <h3 id="geo-prompt-title" className="text-sm font-extrabold">
                Cho phép truy cập vị trí (Định vị GPS)?
              </h3>
              <p className="text-[11px] text-blue-100">
                Trung tâm Cảnh báo sớm Thiên tai xã Ea Súp
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDenyOrLater}
            className="p-1 rounded-lg hover:bg-white/15 text-white cursor-pointer"
            aria-label="Đóng thông báo định vị"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3 text-xs sm:text-sm">
          <p className="text-slate-700 leading-relaxed">
            Trang web muốn truy cập <strong>vị trí GPS hiện tại</strong> của bạn để:
          </p>
          <ul className="list-disc list-inside space-y-1 text-slate-700 text-xs leading-relaxed">
            <li>Hiển thị vị trí đang đứng trên bản đồ giám sát xã Ea Súp.</li>
            <li>Đánh giá nhanh nguy cơ ngập lụt và tìm điểm sơ tán gần nhất.</li>
            <li>Hỗ trợ đi bộ đo diện tích đất thực địa bằng GPS.</li>
          </ul>

          <div className="p-2.5 rounded-lg bg-[#F0F5FC] border border-[#0A4393]/20 text-[11px] text-[#0A4393] flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#14532D]" />
            <span>
              Vị trí chỉ được xử lý cục bộ trên thiết bị của bạn và không chia sẻ ra bên ngoài khi chưa được bạn gửi báo cáo.
            </span>
          </div>

          {statusMsg && (
            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs font-medium">
              {statusMsg}
            </div>
          )}

          <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={dontAskAgain}
              onChange={(e) => setDontAskAgain(e.target.checked)}
              className="accent-[#0A4393]"
            />
            <span>Không hiện lại thông báo này trên thiết bị này</span>
          </label>

          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <button
              type="button"
              onClick={handleAllowLocation}
              disabled={isRequesting}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#0A4393] hover:bg-[#083576] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60"
            >
              <Navigation className={`w-4 h-4 ${isRequesting ? 'animate-spin' : ''}`} />
              <span>{isRequesting ? 'Đang lấy vị trí...' : 'Cho phép định vị'}</span>
            </button>
            <button
              type="button"
              onClick={handleDenyOrLater}
              className="py-2.5 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs sm:text-sm cursor-pointer"
            >
              Không, để sau
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

