'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  Phone,
  ShieldCheck,
  Lock,
  CheckCircle2,
  AlertTriangle,
  Send,
  Trash2,
  UserX,
  MessageSquare,
} from 'lucide-react';
import { EASUP_VILLAGES } from '@/data/administrative_boundaries';
import {
  type EmergencySubscriber,
  type NotificationChannel,
  type AlertSubscriptionGroup,
  type NotificationDispatchLog,
  type AccessAuditLog,
  getStoredSubscribers,
  registerEmergencySubscriber,
  verifySubscriberOtp,
  unsubscribeById,
  deleteSubscriberPermanently,
  formatStandardAlertMessage,
  getDispatchLogs,
  simulateApprovedDispatch,
  getAccessAuditLogs,
  appendAccessAuditLog,
} from '@/services/emergencyNotificationService';

interface EmergencyCenterPanelProps {
  canManage: boolean;
  actorName: string;
}

export const EmergencyCenterPanel: React.FC<EmergencyCenterPanelProps> = ({
  canManage,
  actorName,
}) => {
  const [subTab, setSubTab] = useState<'REGISTER' | 'WORKFLOW' | 'ADMIN'>('REGISTER');

  // H1 Registration state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [villageArea, setVillageArea] = useState('Thôn Đoàn Kết');
  const [channel, setChannel] = useState<NotificationChannel>('ZALO');
  const [alertGroup, setAlertGroup] = useState<AlertSubscriptionGroup>('ALL');
  const [consentAgreed, setConsentAgreed] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [pendingSub, setPendingSub] = useState<EmergencySubscriber | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [regSuccess, setRegSuccess] = useState<string | null>(null);

  // H4-H6 Workflow & Admin state
  const [subscribers, setSubscribers] = useState<EmergencySubscriber[]>([]);
  const [dispatchLogs, setDispatchLogs] = useState<NotificationDispatchLog[]>([]);
  const [accessLogs, setAccessLogs] = useState<AccessAuditLog[]>([]);
  const [areaFilter, setAreaFilter] = useState<string>('ALL');
  const [groupFilter, setGroupFilter] = useState<'ALL' | AlertSubscriptionGroup>('ALL');

  // Workflow 7 steps simulation state
  const [wfHazard, setWfHazard] = useState<'FOREST_FIRE' | 'FLOOD'>('FLOOD');
  const [wfArea, setWfArea] = useState<string>('Thôn Đoàn Kết');
  const [wfSeverity, setWfSeverity] = useState<string>('Cấp 1 (Theo dõi)');
  const [wfApproved, setWfApproved] = useState<boolean>(false);
  const [wfResultMsg, setWfResultMsg] = useState<string | null>(null);

  useEffect(() => {
    setSubscribers(getStoredSubscribers());
    setDispatchLogs(getDispatchLogs());
    setAccessLogs(getAccessAuditLogs());
  }, []);

  const handleOpenAdminTab = () => {
    setSubTab('ADMIN');
    if (canManage) {
      setAccessLogs(appendAccessAuditLog(actorName, 'Truy cập danh sách người nhận ẩn danh'));
    }
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRegSuccess(null);

    const res = registerEmergencySubscriber({
      fullName,
      phone,
      villageArea,
      channel,
      alertGroup,
      consentAgreed,
    });

    if (!res.success || !res.subscriber) {
      setRegError(res.error || 'Đăng ký không thành công.');
      return;
    }

    setPendingSub(res.subscriber);
    setSubscribers(getStoredSubscribers());
    setPhone('');
    setFullName('');
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingSub) return;
    const res = verifySubscriberOtp(pendingSub.id, otpInput);
    if (!res.success) {
      setRegError(res.error || 'Mã OTP không hợp lệ.');
      return;
    }
    setSubscribers(res.subscribers);
    setRegSuccess(
      `Đã xác minh số điện thoại ${pendingSub.phoneMasked} (${pendingSub.villageArea}) ở chế độ DEMO. Lưu ý: Kênh ${pendingSub.channel} hiện CHƯA KẾT NỐI API thật.`
    );
    setPendingSub(null);
    setOtpInput('');
    setRegError(null);
  };

  const handleRunApprovedDispatch = () => {
    if (!canManage || !wfApproved) return;
    const alertId = `SIM-${wfHazard}-${wfArea}-${new Date().toISOString().slice(0, 13)}`;
    const { createdLogs, skippedDuplicates } = simulateApprovedDispatch({
      alertId,
      hazardType: wfHazard,
      targetArea: wfArea,
      severity: wfSeverity,
      approvedBy: actorName,
    });
    setDispatchLogs(getDispatchLogs());
    setAccessLogs(appendAccessAuditLog(actorName, `Mô phỏng phê duyệt gửi ${alertId}`));
    setWfResultMsg(
      `Đã ghi nhận ${createdLogs.length} bản ghi mô phỏng (bỏ qua ${skippedDuplicates} bản ghi trùng lặp). Trạng thái: CHƯA GỬI TIN THẬT vì chưa kết nối Zalo OA/SMS Gateway.`
    );
  };

  const filteredSubscribers = useMemo(() => {
    return subscribers.filter((s) => {
      if (areaFilter !== 'ALL' && s.villageArea !== areaFilter) return false;
      if (groupFilter !== 'ALL' && s.alertGroup !== groupFilter) return false;
      return true;
    });
  }, [subscribers, areaFilter, groupFilter]);

  const sampleMsg = useMemo(
    () =>
      formatStandardAlertMessage({
        hazardType: wfHazard,
        area: wfArea,
        severity: wfSeverity,
        timeStr: new Date().toLocaleString('vi-VN'),
        verifierSource: canManage ? actorName : 'Ban Chỉ huy PCTT xã Ea Súp',
      }),
    [wfHazard, wfArea, wfSeverity, canManage, actorName]
  );

  return (
    <section className="space-y-4">
      {/* Header + Trạng thái kết nối Zalo OA / SMS */}
      <div className="bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#0A4393] flex items-center gap-2">
              <BellRing className="w-5 h-5 text-rose-600" />
              <span>EMERGENCY CENTER — ĐĂNG KÝ &amp; THÔNG BÁO KHẨN CẤP</span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Cổng đăng ký nhận cảnh báo thiên tai đã xác minh qua Zalo OA / SMS với quy trình phê duyệt 7 bước.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-300 text-rose-900 font-bold">
              Zalo OA/ZNS: CHƯA KẾT NỐI
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-300 text-rose-900 font-bold">
              SMS Gateway: CHƯA KẾT NỐI
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-amber-100 border border-amber-300 text-amber-950 font-bold">
              CHẾ ĐỘ DEMO
            </span>
          </div>
        </div>

        {/* Sub-navigation */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 text-xs">
          <button
            type="button"
            onClick={() => setSubTab('REGISTER')}
            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
              subTab === 'REGISTER' ? 'bg-[#0A4393] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            1. Đăng ký nhận cảnh báo
          </button>
          <button
            type="button"
            onClick={() => setSubTab('WORKFLOW')}
            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
              subTab === 'WORKFLOW' ? 'bg-[#14532D] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            2. Quy trình 7 bước &amp; Mẫu tin nhắn
          </button>
          <button
            type="button"
            onClick={handleOpenAdminTab}
            className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1 cursor-pointer ${
              subTab === 'ADMIN' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>3. Quản trị người nhận ({subscribers.length})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: ĐĂNG KÝ NHẬN CẢNH BÁO (H1) */}
      {subTab === 'REGISTER' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-white border border-[#0A4393]/20 rounded-xl p-4 sm:p-5 shadow-sm space-y-3.5">
            <h3 className="text-sm sm:text-base font-extrabold text-[#0A4393] flex items-center gap-2">
              <Phone className="w-4 h-4" />
              <span>Biểu mẫu Đăng ký Nhận Cảnh báo Thiên tai (Chế độ DEMO)</span>
            </h3>

            {regSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{regSuccess}</span>
              </div>
            )}

            {regError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{regError}</span>
              </div>
            )}

            {pendingSub ? (
              <form onSubmit={handleVerifyOtp} className="p-4 rounded-xl bg-[#F0F5FC] border border-[#0A4393]/30 space-y-3 text-xs">
                <div className="font-bold text-[#0A4393] text-sm">
                  Bước Xác minh Số điện thoại ({pendingSub.phoneMasked})
                </div>
                <p className="text-slate-700">
                  Mã OTP thử nghiệm (DEMO) của bạn là:{' '}
                  <strong className="font-mono text-base text-rose-700 bg-white px-2 py-0.5 rounded border border-rose-200">
                    {pendingSub.demoOtpCode}
                  </strong>
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    placeholder="Nhập 6 số OTP..."
                    className="flex-1 min-w-[160px] p-2.5 rounded-lg border border-slate-300 bg-white font-mono text-sm"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-lg bg-[#14532D] text-white font-bold cursor-pointer"
                  >
                    Xác nhận OTP
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3 text-xs sm:text-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Họ và tên (không bắt buộc):</label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="VD: Nguyễn Văn A"
                      className="w-full p-2.5 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Số điện thoại (*):</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="VD: 0912345678"
                      className="w-full p-2.5 rounded-lg border border-slate-300 text-sm font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Khu vực nhận cảnh báo:</label>
                    <select
                      value={villageArea}
                      onChange={(e) => setVillageArea(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-slate-300 bg-slate-50 text-sm font-semibold"
                    >
                      {EASUP_VILLAGES.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Kênh nhận thông báo:</label>
                    <select
                      value={channel}
                      onChange={(e) => setChannel(e.target.value as NotificationChannel)}
                      className="w-full p-2.5 rounded-lg border border-slate-300 bg-slate-50 text-sm font-semibold"
                    >
                      <option value="ZALO">Zalo (OA / ZNS)</option>
                      <option value="SMS">SMS (Dự phòng)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Nhóm cảnh báo:</label>
                    <select
                      value={alertGroup}
                      onChange={(e) => setAlertGroup(e.target.value as AlertSubscriptionGroup)}
                      className="w-full p-2.5 rounded-lg border border-slate-300 bg-slate-50 text-sm font-semibold"
                    >
                      <option value="ALL">Tất cả cảnh báo</option>
                      <option value="FOREST_FIRE">Cháy rừng</option>
                      <option value="FLOOD">Lũ lụt / ngập</option>
                    </select>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-[#F0F5FC] border border-[#0A4393]/20 text-xs text-slate-700 space-y-1.5">
                  <div className="font-bold text-[#0A4393] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#14532D]" />
                    <span>Mục đích thu thập &amp; Cam kết quyền riêng tư:</span>
                  </div>
                  <p>
                    Số điện thoại chỉ dùng để gửi thông báo thiên tai đã được cơ quan chức năng xác minh tại xã Ea Súp. Không công khai số điện thoại và tuyệt đối không dùng cho quảng cáo.
                  </p>
                </div>

                <label className="flex items-start gap-2 text-xs text-slate-800 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentAgreed}
                    onChange={(e) => setConsentAgreed(e.target.checked)}
                    className="mt-0.5 accent-[#0A4393]"
                  />
                  <span>Tôi đồng ý đăng ký nhận thông báo cảnh báo thiên tai và xác nhận số điện thoại của mình.</span>
                </label>

                <button
                  type="submit"
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#0A4393] hover:bg-[#083576] text-white font-bold text-sm cursor-pointer"
                >
                  Đăng ký &amp; Nhận mã xác minh (DEMO)
                </button>
              </form>
            )}
          </div>

          {/* Cột phải: Ghi chú kỹ thuật Zalo OA & SMS */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3 text-xs">
            <h3 className="font-extrabold text-[#14532D] text-sm">
              Trạng thái Tích hợp Zalo OA/ZNS &amp; SMS
            </h3>
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 space-y-1.5">
              <div className="font-bold">1. Zalo Official Account / ZNS — CHƯA KẾT NỐI</div>
              <p>
                Việc gửi tin nhắn Zalo tự động cần tài khoản OA đã xác thực, mẫu ZNS được duyệt, liên kết người dùng và backend bảo mật giữ Access Token. Không giả lập gửi thành công từ trình duyệt.
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 space-y-1.5">
              <div className="font-bold text-[#0A4393]">2. SMS Gateway (Dự phòng) — CHƯA KẾT NỐI</div>
              <p>
                Khi kết nối nhà cung cấp SMS hợp lệ ở backend, hệ thống hỗ trợ gửi dự phòng khi Zalo không khả dụng, ghi nhận trạng thái và chống gửi lặp cùng một cảnh báo.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: QUY TRÌNH 7 BƯỚC & MẪU TIN NHẮN (H4, H5, H8) */}
      {subTab === 'WORKFLOW' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm space-y-3 text-xs">
            <h3 className="text-sm font-extrabold text-[#0A4393]">
              Quy trình 7 Bước Xác minh &amp; Gửi Cảnh báo (Chế độ Mô phỏng DEMO)
            </h3>
            <ol className="list-decimal list-inside space-y-1.5 text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-200">
              <li><strong>AI phân tích dữ liệu</strong> và đưa ra đánh giá nguy cơ.</li>
              <li><strong>Kiểm tra nguồn dữ liệu</strong>, thời gian và độ tin cậy.</li>
              <li><strong>Cán bộ có thẩm quyền xác minh</strong> cảnh báo thực địa.</li>
              <li><strong>Phê duyệt gửi đi</strong> (bắt buộc trước khi phát tán).</li>
              <li><strong>Lọc người đăng ký đã xác minh</strong> tại khu vực liên quan.</li>
              <li><strong>Gửi qua Zalo OA / SMS</strong> qua backend bảo mật (chống gửi lặp).</li>
              <li><strong>Ghi nhận trạng thái &amp; lưu lịch sử</strong>.</li>
            </ol>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <select
                value={wfHazard}
                onChange={(e) => setWfHazard(e.target.value as 'FOREST_FIRE' | 'FLOOD')}
                className="p-2 rounded-lg border border-slate-300 font-semibold"
              >
                <option value="FLOOD">Lũ lụt / Ngập</option>
                <option value="FOREST_FIRE">Cháy rừng</option>
              </select>
              <select
                value={wfArea}
                onChange={(e) => setWfArea(e.target.value)}
                className="p-2 rounded-lg border border-slate-300 font-semibold"
              >
                <option value="Toàn xã Ea Súp">Toàn xã Ea Súp</option>
                {EASUP_VILLAGES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={wfSeverity}
                onChange={(e) => setWfSeverity(e.target.value)}
                className="p-2 rounded-lg border border-slate-300"
              />
            </div>

            {canManage ? (
              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 font-bold text-[#14532D] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wfApproved}
                    onChange={(e) => setWfApproved(e.target.checked)}
                    className="accent-[#14532D]"
                  />
                  <span>Xác nhận Bước 3-4: Cán bộ ({actorName}) đã xác minh và phê duyệt gửi thử nghiệm</span>
                </label>
                <button
                  type="button"
                  disabled={!wfApproved}
                  onClick={handleRunApprovedDispatch}
                  className="px-4 py-2 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Chạy mô phỏng gửi cảnh báo (DEMO)</span>
                </button>
              </div>
            ) : (
              <div className="p-2.5 rounded-lg bg-slate-100 border border-slate-300 text-slate-700 font-semibold">
                Chỉ Cán bộ quản lý / Admin đã đăng nhập mới được phê duyệt bước 3-4.
              </div>
            )}

            {wfResultMsg && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 font-semibold">
                {wfResultMsg}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm space-y-2.5 text-xs">
            <h3 className="text-sm font-extrabold text-[#0A4393] flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4" />
              <span>Mẫu Tin nhắn Chuẩn (H5)</span>
            </h3>
            <pre className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200 whitespace-pre-wrap font-sans text-xs text-slate-800 leading-relaxed">
              {sampleMsg}
            </pre>
          </div>
        </div>
      )}

      {/* TAB 3: QUẢN TRỊ NGƯỜI NHẬN & LỊCH SỬ GỬI (H6, H7) */}
      {subTab === 'ADMIN' && (
        <div className="bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm space-y-4">
          {!canManage ? (
            <div className="p-6 text-center space-y-2 text-xs text-slate-600">
              <Lock className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="font-bold text-slate-900 text-sm">
                Khu vực Quản trị Người nhận được bảo vệ quyền riêng tư
              </div>
              <p>
                Chỉ tài khoản Cán bộ quản lý hoặc Admin mới được phép xem danh sách đăng ký ẩn danh, lọc khu vực và quản lý lịch sử thông báo.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[#0A4393]">
                  Quản lý Người nhận ({filteredSubscribers.length} hồ sơ - SĐT đã ẩn bảo mật)
                </h3>
                <div className="flex flex-wrap gap-2 text-xs">
                  <select
                    value={areaFilter}
                    onChange={(e) => setAreaFilter(e.target.value)}
                    className="p-1.5 rounded border border-slate-300"
                  >
                    <option value="ALL">Tất cả khu vực</option>
                    {EASUP_VILLAGES.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <select
                    value={groupFilter}
                    onChange={(e) => setGroupFilter(e.target.value as 'ALL' | AlertSubscriptionGroup)}
                    className="p-1.5 rounded border border-slate-300"
                  >
                    <option value="ALL">Tất cả nhóm</option>
                    <option value="FOREST_FIRE">Cháy rừng</option>
                    <option value="FLOOD">Lũ lụt</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="bg-[#F0F5FC] text-[#0A4393] border-b border-slate-200">
                      <th className="p-2">SĐT (Đã ẩn)</th>
                      <th className="p-2">Khu vực</th>
                      <th className="p-2">Kênh</th>
                      <th className="p-2">Nhóm</th>
                      <th className="p-2">Xác minh</th>
                      <th className="p-2">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSubscribers.map((sub) => (
                      <tr key={sub.id}>
                        <td className="p-2 font-mono font-bold">{sub.phoneMasked}</td>
                        <td className="p-2">{sub.villageArea}</td>
                        <td className="p-2 font-bold">{sub.channel}</td>
                        <td className="p-2">{sub.alertGroup}</td>
                        <td className="p-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              sub.verificationStatus === 'VERIFIED'
                                ? 'bg-emerald-100 text-emerald-900'
                                : sub.verificationStatus === 'UNSUBSCRIBED'
                                ? 'bg-slate-200 text-slate-700'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {sub.verificationStatus}
                          </span>
                        </td>
                        <td className="p-2 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSubscribers(unsubscribeById(sub.id))}
                            className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                            title="Hủy đăng ký"
                          >
                            <UserX className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSubscribers(deleteSubscriberPermanently(sub.id))}
                            className="p-1 rounded bg-rose-100 hover:bg-rose-200 text-rose-700 cursor-pointer"
                            title="Xóa thông tin theo yêu cầu"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Lịch sử gửi mô phỏng & Nhật ký truy cập */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2 text-xs">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="font-bold text-[#0A4393]">Lịch sử mô phỏng gửi ({dispatchLogs.length})</div>
                  {dispatchLogs.slice(0, 5).map((log) => (
                    <div key={log.id} className="p-2 rounded bg-white border border-slate-200 text-[11px]">
                      <strong>{log.phoneMasked}</strong> ({log.channel}) — {log.reason}
                    </div>
                  ))}
                  {dispatchLogs.length === 0 && <div className="text-slate-500">Chưa có lượt mô phỏng gửi nào.</div>}
                </div>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="font-bold text-[#0A4393]">Nhật ký truy cập quản trị ({accessLogs.length})</div>
                  {accessLogs.slice(0, 5).map((aud) => (
                    <div key={aud.id} className="p-2 rounded bg-white border border-slate-200 text-[11px]">
                      <strong>{aud.actor}</strong>: {aud.action} ({new Date(aud.timestamp).toLocaleTimeString('vi-VN')})
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
};

