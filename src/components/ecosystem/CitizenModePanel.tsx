'use client';

import React, { useState } from 'react';
import {
  Flame,
  Waves,
  MapPin,
  Camera,
  Send,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Clock,
  PhoneCall,
} from 'lucide-react';
import { EASUP_VILLAGES } from '@/data/administrative_boundaries';
import {
  VILLAGE_DISASTER_PROFILES,
  getVillageScenarioImpact,
} from '@/data/village_disaster_profiles';
import {
  addCommunityReport,
  type CommunityDisasterReport,
} from '@/services/communityReportService';
import type { MikeFloodScenarioMeta } from '@/services/telemetryStore';

interface CitizenModePanelProps {
  hydraulicModel: MikeFloodScenarioMeta;
  fireRiskAlert: boolean;
}

export const CitizenModePanel: React.FC<CitizenModePanelProps> = ({
  hydraulicModel,
  fireRiskAlert,
}) => {
  const [selectedVillage, setSelectedVillage] = useState<string>('Thôn Đoàn Kết');
  const [incidentType, setIncidentType] =
    useState<CommunityDisasterReport['incidentType']>('FLOOD');
  const [description, setDescription] = useState<string>('');
  const [senderName, setSenderName] = useState<string>('Người dân xã Ea Súp');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);
  const [recordedAt] = useState<string>(() => new Date().toLocaleString('vi-VN'));

  const impact = getVillageScenarioImpact(selectedVillage, hydraulicModel);
  const profile = VILLAGE_DISASTER_PROFILES[selectedVillage];

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImagePreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      alert('Vui lòng nhập mô tả ngắn gọn về sự cố bạn quan sát thấy.');
      return;
    }

    const coords = profile?.coordinates || [13.0693, 107.8815];
    const labelMap: Record<CommunityDisasterReport['incidentType'], string> = {
      FLOOD: '🌊 Ngập lụt / Nước dâng',
      FOREST_FIRE: '🔥 Khói / Cháy rừng',
      LANDSLIDE: '⛰️ Sạt lở bờ suối',
      CAGE_VIOLATION: '⛔ Bất thường môi trường / Lồng bè',
    };
    addCommunityReport({
      villageName: selectedVillage,
      incidentType,
      incidentLabel: labelMap[incidentType],
      senderName: senderName.trim() || 'Người dân xã Ea Súp',
      description: description.trim(),
      lat: coords[0],
      lng: coords[1],
      timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      imageUrl: imagePreview || null,
    });

    setDescription('');
    setImagePreview(null);
    setSubmittedNotice(
      `Đã ghi nhận phản ánh tại ${selectedVillage} lúc ${new Date().toLocaleTimeString(
        'vi-VN'
      )}. LƯU Ý: Báo cáo này mới chỉ được gửi đi tới Ban Chỉ huy xã và CHƯA ĐƯỢC XÁC MINH, chưa phải cảnh báo khẩn cấp chính thức.`
    );
  };

  return (
    <section className="max-w-4xl mx-auto space-y-5">
      {/* Banner Chế độ Người dân chữ lớn */}
      <div className="bg-gradient-to-r from-[#14532D] to-[#0A4393] text-white rounded-2xl p-5 shadow-md">
        <div className="text-xs font-bold uppercase tracking-wider text-emerald-200 mb-1">
          GIAO DIỆN ĐƠN GIẢN DÀNH CHO NGƯỜI DÂN
        </div>
        <h2 className="text-xl sm:text-2xl font-black leading-snug">
          Thông Tin An Toàn & Báo Cáo Sự Cố Xã Ea Súp
        </h2>
        <p className="text-sm sm:text-base text-blue-100 mt-1">
          Chọn thôn/buôn của gia đình bạn để xem tình hình ngập lụt, điểm sơ tán gần nhất và gửi tin báo sự cố.
        </p>
      </div>

      {/* 1. Xem cảnh báo theo khu vực (Chữ lớn, dễ bấm) */}
      <div className="bg-white border-2 border-[#0A4393]/25 rounded-2xl p-5 shadow-sm space-y-4">
        <label htmlFor="citizen-village-select" className="block text-base sm:text-lg font-extrabold text-[#0A4393]">
          1. Chọn Thôn / Buôn của bạn:
        </label>
        <select
          id="citizen-village-select"
          value={selectedVillage}
          onChange={(e) => setSelectedVillage(e.target.value)}
          className="w-full p-3.5 rounded-xl border-2 border-[#0A4393]/40 bg-[#F4F8FD] text-slate-900 font-bold text-base sm:text-lg cursor-pointer"
        >
          {EASUP_VILLAGES.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>

        {/* Trạng thái tại thôn đang chọn */}
        <div
          className={`p-4 rounded-xl border-2 text-base space-y-2 ${
            impact.statusLevel === 'CRITICAL'
              ? 'bg-rose-50 border-rose-500 text-rose-950'
              : impact.statusLevel === 'WARNING'
              ? 'bg-amber-50 border-amber-500 text-amber-950'
              : 'bg-emerald-50 border-emerald-400 text-emerald-950'
          }`}
        >
          <div className="font-black text-lg flex items-center gap-2">
            {impact.statusLevel === 'SAFE' ? (
              <ShieldCheck className="w-6 h-6 text-emerald-700 shrink-0" />
            ) : (
              <AlertTriangle className="w-6 h-6 text-rose-600 shrink-0" />
            )}
            <span>
              {selectedVillage}:{' '}
              {impact.statusLevel === 'CRITICAL'
                ? 'CẢNH BÁO NGẬP SÂU - CHUẨN BỊ DI DỜI'
                : impact.statusLevel === 'WARNING'
                ? 'ĐANG THEO DÕI NƯỚC DÂNG'
                : 'HIỆN ĐANG AN TOÀN'}
            </span>
          </div>

          <p className="text-sm sm:text-base leading-relaxed">
            <strong>Điểm sơ tán an toàn gần nhất:</strong> {profile?.evacuationPoint} (cách trung tâm thôn{' '}
            {profile?.evacuationDistanceKm} km).
          </p>
          {fireRiskAlert && (
            <p className="text-sm sm:text-base font-bold text-orange-800">
              🔥 Lưu ý cháy rừng: Khu vực Tiểu khu 293 đang có cảnh báo nhiệt độ/khói cao, bà con tuyệt đối không đốt nương rẫy.
            </p>
          )}
        </div>
      </div>

      {/* 2. Hướng dẫn phòng tránh cháy rừng & ứng phó ngập lụt */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border-2 border-[#14532D]/25 rounded-2xl p-5 shadow-sm space-y-2.5">
          <h3 className="text-lg font-extrabold text-[#14532D] flex items-center gap-2">
            <Flame className="w-5 h-5 text-orange-600" />
            <span>Phòng tránh Cháy rừng</span>
          </h3>
          <ul className="space-y-2 text-sm sm:text-base text-slate-800 list-disc list-inside leading-relaxed">
            <li>Không đốt thực bì, nương rẫy giáp ranh rừng vào ngày nắng nóng, gió mạnh.</li>
            <li>Không mang bật lửa, tàn thuốc vào lâm phần Tiểu khu 293.</li>
            <li>Khi thấy cột khói bất thường, báo ngay cho Trưởng thôn hoặc Kiểm lâm xã.</li>
          </ul>
        </div>

        <div className="bg-white border-2 border-[#0A4393]/25 rounded-2xl p-5 shadow-sm space-y-2.5">
          <h3 className="text-lg font-extrabold text-[#0A4393] flex items-center gap-2">
            <Waves className="w-5 h-5 text-blue-600" />
            <span>Ứng phó Nguy cơ Ngập lụt</span>
          </h3>
          <ul className="space-y-2 text-sm sm:text-base text-slate-800 list-disc list-inside leading-relaxed">
            <li>Kê cao đồ đạc, thóc lúa, thiết bị điện và ngắt cầu dao khi nước vào nhà.</li>
            <li>Không đi qua ngầm tràn, đường ngập sâu có dòng chảy xiết.</li>
            <li>Chuẩn bị đèn pin, nước sạch, giấy tờ quan trọng để sẵn sàng sơ tán khi có lệnh.</li>
          </ul>
        </div>
      </div>

      {/* 3. Biểu mẫu Báo cáo sự cố dành cho người dân */}
      <div className="bg-white border-2 border-rose-300 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg sm:text-xl font-black text-rose-700 flex items-center gap-2">
            <PhoneCall className="w-5 h-5" />
            <span>Gửi Báo Cáo Sự Cố Về Xã</span>
          </h3>
          <span className="text-xs font-mono text-slate-500 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            <span>Ghi nhận: {recordedAt}</span>
          </span>
        </div>

        {submittedNotice && (
          <div className="p-4 rounded-xl bg-amber-50 border-2 border-amber-400 text-amber-950 text-sm sm:text-base font-bold flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <span>{submittedNotice}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-base">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Loại sự cố:</label>
              <select
                value={incidentType}
                onChange={(e) =>
                  setIncidentType(e.target.value as CommunityDisasterReport['incidentType'])
                }
                className="w-full p-3 rounded-xl border border-slate-300 bg-slate-50 font-semibold text-base"
              >
                <option value="FLOOD">🌊 Nước dâng / Ngập đường, ngập nhà</option>
                <option value="FOREST_FIRE">🔥 Phát hiện khói / Cháy rừng</option>
                <option value="LANDSLIDE">⛰️ Sạt lở bờ suối / Kênh mương</option>
                <option value="CAGE_VIOLATION">⛔ Bất thường môi trường / Hồ Ea Súp Hạ</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Địa điểm (Thôn/Buôn):</label>
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-100 font-bold text-[#0A4393] flex items-center gap-1.5">
                <MapPin className="w-4 h-4 shrink-0" />
                <span>{selectedVillage}</span>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">Họ tên / Số điện thoại liên hệ (tùy chọn):</label>
            <input
              type="text"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-300 text-base"
              placeholder="Ví dụ: Nguyễn Văn A - Thôn 8"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">Mô tả sự cố bạn nhìn thấy:</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ví dụ: Nước tràn qua đường liên thôn khoảng 30cm, hoặc thấy cột khói phía rừng khộp..."
              className="w-full p-3 rounded-xl border border-slate-300 text-base"
            />
          </div>

          <div>
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-dashed border-[#0A4393] bg-[#F4F8FD] text-[#0A4393] font-bold text-sm cursor-pointer">
              <Camera className="w-4 h-4" />
              <span>Chụp hoặc chọn ảnh hiện trường (tùy chọn)</span>
              <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
            </label>
            {imagePreview && (
              <div className="mt-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imagePreview}
                  alt="Ảnh sự cố đính kèm"
                  className="w-40 h-28 object-cover rounded-xl border border-slate-300"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            className="w-full py-3.5 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-[0.99] text-white font-black text-base sm:text-lg shadow-md flex items-center justify-center gap-2 cursor-pointer"
          >
            <Send className="w-5 h-5" />
            <span>GỬI BÁO CÁO SỰ CỐ</span>
          </button>
        </form>
      </div>
    </section>
  );
};
