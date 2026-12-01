'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  Flame,
  Waves,
  ShieldAlert,
  CheckCircle2,
  Clock,
  Filter,
  Search,
  Lock,
} from 'lucide-react';
import {
  type StructuredDisasterAlert,
  type AlertHazardType,
  type AlertVerificationStatus,
  getStoredStructuredAlerts,
  verifyAndApproveAlert,
  buildLiveDerivedAlerts,
  ALERT_CENTER_CHANGED_EVENT,
} from '@/services/alertCenterService';
import type { IoTTelemetryData, MikeFloodScenarioMeta } from '@/services/telemetryStore';
import type { CommunityDisasterReport } from '@/services/communityReportService';

interface AlertCenterPanelProps {
  mode: 'ALERTS' | 'HISTORY';
  iotData: IoTTelemetryData;
  hydraulicModel: MikeFloodScenarioMeta;
  communityReports: CommunityDisasterReport[];
  canApprove: boolean;
  approverName: string;
}

export const AlertCenterPanel: React.FC<AlertCenterPanelProps> = ({
  mode,
  iotData,
  hydraulicModel,
  communityReports,
  canApprove,
  approverName,
}) => {
  const [storedAlerts, setStoredAlerts] = useState<StructuredDisasterAlert[]>([]);
  const [hazardFilter, setHazardFilter] = useState<'ALL' | AlertHazardType>('ALL');
  const [verifyFilter, setVerifyFilter] = useState<'ALL' | AlertVerificationStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setStoredAlerts(getStoredStructuredAlerts());
    const handler = () => setStoredAlerts(getStoredStructuredAlerts());
    window.addEventListener(ALERT_CENTER_CHANGED_EVENT, handler);
    return () => window.removeEventListener(ALERT_CENTER_CHANGED_EVENT, handler);
  }, []);

  const combinedAlerts = useMemo(() => {
    const liveAlerts = mode === 'ALERTS' ? buildLiveDerivedAlerts(iotData, hydraulicModel) : [];

    const mappedCommunity: StructuredDisasterAlert[] = communityReports.map((rep) => ({
      id: `REP-${rep.id}`,
      hazardType:
        rep.incidentType === 'FOREST_FIRE'
          ? 'FOREST_FIRE'
          : rep.incidentType === 'FLOOD'
          ? 'FLOOD'
          : 'ENVIRONMENT',
      location: `${rep.villageName} (${rep.lat.toFixed(4)}, ${rep.lng.toFixed(4)})`,
      severity: rep.status === 'RESOLVED' ? 'THẤP' : 'TRUNG BÌNH',
      timestamp: rep.createdAt,
      cause: rep.description || 'Báo cáo sự cố do người dân/tổ xung kích gửi lên.',
      dataSource: `Phản ánh cộng đồng: ${rep.senderName}`,
      verificationStatus:
        rep.status === 'RESOLVED'
          ? 'VERIFIED'
          : rep.status === 'INVESTIGATING'
          ? 'MONITORING'
          : 'PENDING_REVIEW',
      approvedBy: rep.status === 'RESOLVED' ? 'Cán bộ xã đã xử lý' : undefined,
      responseGuide: 'Chờ cán bộ chuyên trách kiểm tra hiện trường và xác minh trước khi phát cảnh báo rộng rãi.',
    }));

    return [...liveAlerts, ...mappedCommunity, ...storedAlerts].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [mode, iotData, hydraulicModel, communityReports, storedAlerts]);

  const filteredAlerts = useMemo(() => {
    return combinedAlerts.filter((item) => {
      if (hazardFilter !== 'ALL' && item.hazardType !== hazardFilter) return false;
      if (verifyFilter !== 'ALL' && item.verificationStatus !== verifyFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hit =
          item.location.toLowerCase().includes(q) ||
          item.cause.toLowerCase().includes(q) ||
          item.id.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [combinedAlerts, hazardFilter, verifyFilter, searchQuery]);

  const handleApprove = (id: string) => {
    if (!canApprove) return;
    const next = verifyAndApproveAlert(id, approverName);
    setStoredAlerts(next);
  };

  const hazardMeta: Record<AlertHazardType, { label: string; icon: React.ComponentType<{ className?: string }>; badge: string }> = {
    FOREST_FIRE: { label: 'Cháy rừng', icon: Flame, badge: 'bg-orange-100 text-orange-900 border-orange-300' },
    FLOOD: { label: 'Ngập lụt', icon: Waves, badge: 'bg-blue-100 text-[#0A4393] border-blue-300' },
    ENVIRONMENT: { label: 'Bất thường môi trường', icon: ShieldAlert, badge: 'bg-teal-100 text-teal-900 border-teal-300' },
  };

  return (
    <section className="space-y-4">
      {/* Header + Quy tắc xác minh */}
      <div className="bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#0A4393] flex items-center gap-2">
              <BellRing className="w-5 h-5 text-rose-600" />
              <span>
                {mode === 'ALERTS'
                  ? 'TRUNG TÂM QUẢN LÝ CẢNH BÁO THIÊN TAI'
                  : 'LỊCH SỬ CẢNH BÁO & TRA CỨU SỰ KIỆN'}
              </span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Quy tắc an toàn: Không tự động phát cảnh báo khẩn cấp ra toàn dân nếu chưa được cán bộ có thẩm quyền xác minh và phê duyệt.
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            {canApprove ? (
              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 font-bold">
                Quyền phê duyệt: {approverName}
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-300 text-slate-700 font-semibold flex items-center gap-1">
                <Lock className="w-3.5 h-3.5" />
                <span>Chế độ chỉ xem (Cần đăng nhập Cán bộ để xác minh)</span>
              </span>
            )}
          </div>
        </div>

        {/* Bộ lọc đa chiều */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-1 text-slate-600 font-bold">
            <Filter className="w-3.5 h-3.5" />
            <span>Loại:</span>
          </div>
          {[
            { id: 'ALL', label: 'Tất cả' },
            { id: 'FOREST_FIRE', label: 'Cháy rừng' },
            { id: 'FLOOD', label: 'Ngập lụt' },
            { id: 'ENVIRONMENT', label: 'Bất thường môi trường' },
          ].map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setHazardFilter(b.id as 'ALL' | AlertHazardType)}
              className={`px-2.5 py-1 rounded-lg font-semibold border cursor-pointer transition-all ${
                hazardFilter === b.id
                  ? 'bg-[#0A4393] text-white border-[#0A4393]'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {b.label}
            </button>
          ))}

          <div className="flex items-center gap-1 text-slate-600 font-bold sm:ml-2">
            <span>Trạng thái:</span>
          </div>
          {[
            { id: 'ALL', label: 'Tất cả' },
            { id: 'VERIFIED', label: 'Đã xác minh' },
            { id: 'MONITORING', label: 'Đang theo dõi' },
            { id: 'PENDING_REVIEW', label: 'Chưa xác minh' },
          ].map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setVerifyFilter(v.id as 'ALL' | AlertVerificationStatus)}
              className={`px-2.5 py-1 rounded-lg font-semibold border cursor-pointer transition-all ${
                verifyFilter === v.id
                  ? 'bg-[#14532D] text-white border-[#14532D]'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {v.label}
            </button>
          ))}

          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo địa điểm, nguyên nhân..."
              className="w-full pl-8 pr-2.5 py-1 rounded-lg border border-slate-300 text-xs focus:ring-1 focus:ring-[#0A4393]"
            />
          </div>
        </div>
      </div>

      {/* Danh sách cảnh báo */}
      {filteredAlerts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
          Không tìm thấy cảnh báo nào khớp với bộ lọc hiện tại.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredAlerts.map((alert) => {
            const meta = hazardMeta[alert.hazardType];
            const Icon = meta.icon;
            const isVerified = alert.verificationStatus === 'VERIFIED';
            const isPending = alert.verificationStatus === 'PENDING_REVIEW';

            return (
              <div
                key={alert.id}
                className="bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-md border text-xs font-bold flex items-center gap-1 ${meta.badge}`}>
                      <Icon className="w-3.5 h-3.5" />
                      <span>{meta.label}</span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-black ${
                        alert.severity === 'KHẨN CẤP'
                          ? 'bg-rose-600 text-white'
                          : alert.severity === 'CAO'
                          ? 'bg-orange-600 text-white'
                          : alert.severity === 'TRUNG BÌNH'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      Mức độ: {alert.severity}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">{alert.id}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {isVerified ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Đã xác minh</span>
                      </span>
                    ) : isPending ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-900 border border-rose-300 text-[11px] font-bold">
                        Chưa xác minh (Chờ duyệt)
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold">
                        Đang theo dõi
                      </span>
                    )}

                    {!isVerified && canApprove && storedAlerts.some((s) => s.id === alert.id) && (
                      <button
                        type="button"
                        onClick={() => handleApprove(alert.id)}
                        className="px-2.5 py-1 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-[11px] font-bold cursor-pointer"
                      >
                        Xác minh & Phê duyệt
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="font-bold text-slate-700">Địa điểm: </span>
                    <span className="text-slate-900 font-semibold">{alert.location}</span>
                  </div>
                  <div className="flex items-center gap-1 text-slate-600">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{new Date(alert.timestamp).toLocaleString('vi-VN')}</span>
                  </div>
                  <div className="md:col-span-2">
                    <span className="font-bold text-slate-700">Nguyên nhân: </span>
                    <span className="text-slate-800">{alert.cause}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-700">Nguồn dữ liệu: </span>
                    <span className="text-[#0A4393] font-medium">{alert.dataSource}</span>
                  </div>
                  {alert.approvedBy && (
                    <div>
                      <span className="font-bold text-slate-700">Phê duyệt bởi: </span>
                      <span className="text-[#14532D] font-semibold">{alert.approvedBy}</span>
                    </div>
                  )}
                </div>

                <div className="p-2.5 rounded-lg bg-[#F4F8FD] border border-[#0A4393]/15 text-xs">
                  <span className="font-bold text-[#0A4393]">Hướng dẫn ứng phó: </span>
                  <span className="text-slate-800">{alert.responseGuide}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
