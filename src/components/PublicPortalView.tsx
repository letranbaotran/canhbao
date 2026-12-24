'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Play,
  Pause,
  Volume2,
  MapPin,
  ShieldAlert,
  TrendingUp,
  TrendingDown,
  Minus,
  X,
  Lock,
  Info,
  Search,
} from 'lucide-react';
import { VILLAGE_DISASTER_PROFILES } from '@/data/village_disaster_profiles';
import { EASUP_VILLAGES } from '@/data/administrative_boundaries';
import { SovereigntyBanner } from './SovereigntyBanner';

interface BulletinItem {
  id: string;
  severity: 'THEO_DOI' | 'CANH_BAO' | 'KHAN_CAP';
  category: string;
  title: string;
  summary_text: string;
  current_value: number | null;
  prev_value: number | null;
  delta_value: number | null;
  trend: 'TANG_NHANH' | 'TANG' | 'ON_DINH' | 'GIAM';
  data_origin: 'REAL_SENSOR' | 'MODEL_ESTIMATE' | 'HYBRID';
  audio_url?: string | null;
  created_at: string;
}

interface ZoneGeoFeature {
  properties: {
    code: string;
    name: string;
    zoneType: string;
    avgElevationM: number;
    vulnerableHouseholds: number;
  };
}

export const PublicPortalView: React.FC = () => {
  const [bulletin, setBulletin] = useState<BulletinItem | null>(null);
  const [esp32Status, setEsp32Status] = useState<{
    fire: boolean;
    soil1Percent: number;
    soil2Percent: number;
    receivedAt: string;
  } | null>(null);
  const [zones, setZones] = useState<ZoneGeoFeature[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVillage, setSelectedVillage] = useState<{
    name: string;
    elevation: number;
    households: number;
    evacuationPoint: string;
    recommendation: string;
    statusLabel: string;
  } | null>(null);

  // Audio Player State (Loa truyền thanh số AI giọng An Nhiên)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.25 | 1.5 | 2>(1);
  const [progressPct, setProgressPct] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioProvider, setAudioProvider] = useState<string>('An Nhiên AI');
  const [isSynthesizing, setIsSynthesizing] = useState(false);

  useEffect(() => {
    let active = true;

    const loadPublicData = async () => {
      try {
        const [alertsRes, ingestRes, zonesRes] = await Promise.all([
          fetch('/api/alerts/history?limit=1', { cache: 'no-store' }).catch(() => null),
          fetch('/api/iot/ingest/?deviceId=tram-thu-nghiem-01', { cache: 'no-store' }).catch(() => null),
          fetch('/api/map/zones.geojson', { cache: 'no-store' }).catch(() => null),
        ]);

        if (active && alertsRes?.ok) {
          const alertsJson = await alertsRes.json();
          if (Array.isArray(alertsJson?.bulletins) && alertsJson.bulletins.length > 0) {
            setBulletin(alertsJson.bulletins[0]);
          }
        }

        if (active && ingestRes?.ok) {
          const ingestJson = await ingestRes.json();
          if (ingestJson?.record) {
            setEsp32Status(ingestJson.record);
          }
        }

        if (active && zonesRes?.ok) {
          const zonesJson = await zonesRes.json();
          if (Array.isArray(zonesJson?.features)) {
            setZones(zonesJson.features);
          }
        }
      } catch {
        // Fallback an toàn nếu offline
      }
    };

    loadPublicData();
    const timer = setInterval(loadPublicData, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  // Bản tin động đồng bộ 100% với alert_bulletins hoặc cảm biến ESP32 thực địa (không hardcode số mực nước)
  const effectiveBulletin: BulletinItem = bulletin || {
    id: esp32Status?.fire
      ? `esp32-fire-${esp32Status.receivedAt}`
      : esp32Status && (esp32Status.soil1Percent >= 60 || esp32Status.soil2Percent >= 60)
      ? `esp32-soil-${esp32Status.receivedAt}`
      : 'easup-standby-status',
    severity: esp32Status?.fire || (esp32Status && (esp32Status.soil1Percent >= 60 || esp32Status.soil2Percent >= 60))
      ? 'KHAN_CAP'
      : 'THEO_DOI',
    category: esp32Status?.fire ? 'CHAY_RUNG' : 'LU_LUT',
    title: esp32Status?.fire
      ? 'KHẨN CẤP: Phát hiện tín hiệu cháy từ cảm biến thực địa'
      : esp32Status && (esp32Status.soil1Percent >= 60 || esp32Status.soil2Percent >= 60)
      ? 'KHẨN CẤP: Độ ẩm đất thực địa vượt ngưỡng 60%'
      : 'Hệ thống cảnh báo thiên tai xã Ea Súp đang trực chiến',
    summary_text: esp32Status
      ? `Số đo thực tế trạm hiện trường ghi nhận: Ngọn lửa ${esp32Status.fire ? 'CÓ TÍN HIỆU CHÁY' : 'không phát hiện lửa'}, cảm biến Hồ Thượng ${esp32Status.soil1Percent}%, cảm biến Hồ Hạ ${esp32Status.soil2Percent}%. Đề nghị bà con theo dõi thông báo chính thức của UBND và BCH PCTT&TKCN xã Ea Súp.`
      : 'Hệ thống đang thu thập dữ liệu từ trạm quan trắc thực địa và mô hình dự báo mở. Bà con 20 thôn, buôn chủ động theo dõi bản tin tiếp theo.',
    current_value: esp32Status ? Math.max(esp32Status.soil1Percent, esp32Status.soil2Percent) : null,
    prev_value: null,
    delta_value: null,
    trend: 'ON_DINH',
    data_origin: esp32Status ? 'REAL_SENSOR' : 'HYBRID',
    created_at: esp32Status?.receivedAt || new Date().toISOString(),
  };

  const severityConfig =
    effectiveBulletin.severity === 'KHAN_CAP'
      ? {
          label: 'KHẨN CẤP',
          bg: 'bg-rose-600 text-white border-rose-700',
          badge: 'bg-white text-rose-700',
        }
      : effectiveBulletin.severity === 'CANH_BAO'
      ? {
          label: 'CẢNH BÁO',
          bg: 'bg-amber-500 text-slate-950 border-amber-600',
          badge: 'bg-slate-950 text-amber-300',
        }
      : {
          label: 'THEO DÕI',
          bg: 'bg-emerald-700 text-white border-emerald-800',
          badge: 'bg-emerald-950/60 text-emerald-100',
        };

  const trendLabel =
    effectiveBulletin.trend === 'TANG_NHANH'
      ? 'Tăng nhanh'
      : effectiveBulletin.trend === 'TANG'
      ? 'Xu hướng tăng'
      : effectiveBulletin.trend === 'GIAM'
      ? 'Xu hướng giảm'
      : 'Ổn định';

  const handleTogglePlay = async () => {
    if (isPlaying) {
      audioRef.current?.pause();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setIsPlaying(false);
      return;
    }

    setIsSynthesizing(true);
    try {
      const res = await fetch('/api/tts/generate/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bulletinId: effectiveBulletin.id,
          title: effectiveBulletin.title,
          content: effectiveBulletin.summary_text,
        }),
      });
      const data = await res.json();
      setAudioUrl(data.audioUrl || null);
      setAudioProvider(data.provider === 'vbee' ? 'Vbee An Nhiên' : 'Edge-TTS HoaiMy');

      if (data.audioUrl && audioRef.current) {
        audioRef.current.src = data.audioUrl;
        audioRef.current.playbackRate = playbackRate;
        try {
          await audioRef.current.play();
          setIsPlaying(true);
          setIsSynthesizing(false);
          return;
        } catch {
          // Fallback Web Speech API nếu trình duyệt hoặc file placeholder không phát được
        }
      }

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(
          data.normalizedText || `${effectiveBulletin.title}. ${effectiveBulletin.summary_text}`
        );
        utter.lang = 'vi-VN';
        utter.rate = playbackRate === 1 ? 0.95 : playbackRate;
        utter.onend = () => {
          setIsPlaying(false);
          setProgressPct(100);
        };
        window.speechSynthesis.speak(utter);
        setIsPlaying(true);
        setProgressPct(35);
      }
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleChangeSpeed = (rate: 1 | 1.25 | 1.5 | 2) => {
    setPlaybackRate(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  };

  const villageList = EASUP_VILLAGES.filter((name) =>
    name.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const openVillageSheet = (villageName: string) => {
    const profile = VILLAGE_DISASTER_PROFILES[villageName];
    const geoMatch = zones.find((z) => z.properties.name === villageName);
    const elevation = geoMatch?.properties.avgElevationM ?? profile?.avgElevationM ?? 176.0;
    const households = geoMatch?.properties.vulnerableHouseholds ?? (elevation < 175 ? 45 : 12);
    const isLowLying = elevation < 175.0;

    setSelectedVillage({
      name: villageName,
      elevation,
      households,
      evacuationPoint: profile?.evacuationPoint || 'Nhà văn hóa / Trụ sở UBND xã Ea Súp',
      statusLabel:
        effectiveBulletin.severity === 'KHAN_CAP' && isLowLying
          ? 'Nguy cơ cao (Vùng trũng hạ du)'
          : isLowLying
          ? 'Theo dõi sát (Vùng trũng ven suối)'
          : 'Bình thường (Cao độ an toàn)',
      recommendation:
        effectiveBulletin.severity === 'KHAN_CAP'
          ? `Di chuyển tài sản lên cao, theo dõi loa truyền thanh và sẵn sàng sơ tán về ${profile?.evacuationPoint || 'điểm an toàn gần nhất'}.`
          : 'Chủ động theo dõi bản tin từ UBND xã và không vượt ngầm tràn khi mưa lớn.',
    });
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col overflow-x-hidden">
      <SovereigntyBanner />

      {/* Header gọn cho Mobile (320px-768px) */}
      <header className="bg-[#0A4393] text-white px-3 sm:px-6 py-3 shadow-md">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200 truncate">
              UBND &amp; UBMTTQ XÃ EA SÚP · ĐẮK LẮK
            </div>
            <h1 className="text-sm sm:text-base font-black tracking-tight truncate">
              Cổng Cảnh Báo Thiên Tai Cộng Đồng
            </h1>
          </div>
          <Link
            href="/truc-ban"
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/30 text-xs font-bold transition"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Trực ban</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-3 sm:px-4 py-4 space-y-4">
        {/* KHỐI 1: THẺ TRẠNG THÁI 3 CẤP + NHÃN XU HƯỚNG */}
        <section
          aria-label="Trạng thái cảnh báo hiện tại"
          className={`rounded-2xl border-2 p-4 shadow-md transition-colors ${severityConfig.bg}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-black tracking-wide ${severityConfig.badge}`}>
              <ShieldAlert className="w-3.5 h-3.5 inline mr-1 -mt-0.5" />
              MỨC {severityConfig.label}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-black/20">
              {effectiveBulletin.trend === 'TANG_NHANH' || effectiveBulletin.trend === 'TANG' ? (
                <TrendingUp className="w-3.5 h-3.5" />
              ) : effectiveBulletin.trend === 'GIAM' ? (
                <TrendingDown className="w-3.5 h-3.5" />
              ) : (
                <Minus className="w-3.5 h-3.5" />
              )}
              <span>{trendLabel}</span>
              {effectiveBulletin.delta_value !== null && (
                <span>
                  ({effectiveBulletin.delta_value >= 0 ? '+' : ''}
                  {effectiveBulletin.delta_value})
                </span>
              )}
            </span>
          </div>

          <h2 className="text-base sm:text-lg font-extrabold leading-snug mb-1.5">
            {effectiveBulletin.title}
          </h2>
          <p className="text-xs sm:text-sm opacity-95 leading-relaxed">
            {effectiveBulletin.summary_text}
          </p>
          <div className="mt-2.5 pt-2 border-t border-white/20 flex flex-wrap items-center justify-between gap-2 text-[11px] opacity-90 font-mono">
            <span>
              Nguồn:{' '}
              <strong>
                {effectiveBulletin.data_origin === 'REAL_SENSOR'
                  ? 'Số đo thực tế (IoT)'
                  : effectiveBulletin.data_origin === 'MODEL_ESTIMATE'
                  ? 'Dự báo mô hình mở'
                  : 'Tổng hợp thực đo & mô hình'}
              </strong>
            </span>
            <span>
              Cập nhật: {new Date(effectiveBulletin.created_at).toLocaleString('vi-VN')}
            </span>
          </div>
        </section>

        {/* KHỐI 2: TRÌNH PHÁT LOA TRUYỀN THANH SỐ AI GIỌNG AN NHIÊN */}
        <section
          aria-label="Loa truyền thanh số AI giọng An Nhiên"
          className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <Volume2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black text-[#0A4393] uppercase tracking-wide truncate">
                  Loa Truyền Thanh Số AI · Giọng An Nhiên
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  Đồng bộ bản tin mới nhất • {audioProvider}
                </div>
              </div>
            </div>
            {audioUrl && (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                MP3 Đã lưu
              </span>
            )}
          </div>

          <audio
            ref={audioRef}
            onTimeUpdate={() => {
              const a = audioRef.current;
              if (a && a.duration > 0) {
                setProgressPct(Math.round((a.currentTime / a.duration) * 100));
              }
            }}
            onEnded={() => {
              setIsPlaying(false);
              setProgressPct(100);
            }}
          />

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleTogglePlay}
              disabled={isSynthesizing}
              className="w-11 h-11 rounded-full bg-[#0A4393] hover:bg-blue-800 text-white flex items-center justify-center shadow-md shrink-0 cursor-pointer disabled:opacity-60"
              aria-label={isPlaying ? 'Tạm dừng phát thanh' : 'Nghe bản tin AI'}
            >
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
            </button>

            <div className="flex-1 min-w-0 space-y-1">
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#0A4393] transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
                <span>{isSynthesizing ? 'Đang tổng hợp giọng An Nhiên...' : isPlaying ? 'Đang phát bản tin' : 'Sẵn sàng phát'}</span>
                <span>{progressPct}%</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] font-semibold text-slate-600">Tốc độ đọc:</span>
            <div className="flex items-center gap-1.5">
              {([1, 1.25, 1.5, 2] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleChangeSpeed(r)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold font-mono cursor-pointer transition ${
                    playbackRate === r
                      ? 'bg-[#0A4393] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {r}X
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* KHỐI 3: TRA CỨU NHANH 20 THÔN, BUÔN (BẤM MỞ BOTTOM SHEET) */}
        <section
          aria-label="Tra cứu nhanh 20 thôn buôn"
          className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-black text-[#0A4393] uppercase tracking-wide flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-rose-600" />
              Tra cứu nhanh 20 Thôn, Buôn xã Ea Súp
            </h3>
            <span className="text-[11px] text-slate-500">Chạm để xem cao độ &amp; khuyến cáo</span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên thôn hoặc buôn (ví dụ: Đoàn Kết, Buôn A...)"
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0A4393]"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {villageList.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => openVillageSheet(name)}
                className="px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-[#0A4393]/40 text-left text-xs font-bold text-slate-800 transition cursor-pointer truncate"
              >
                {name}
              </button>
            ))}
          </div>
        </section>

        {/* KHỐI 4: DẢI MIỄN TRỪ TRÁCH NHIỆM PHÂN BIỆT SỐ ĐO THỰC TẾ VÀ DỰ BÁO MÔ HÌNH MỞ */}
        <section
          aria-label="Miễn trừ trách nhiệm dữ liệu"
          className="bg-slate-800 text-slate-100 rounded-2xl p-4 text-xs leading-relaxed space-y-1.5 shadow-sm"
        >
          <div className="font-bold text-amber-300 flex items-center gap-1.5">
            <Info className="w-4 h-4 shrink-0" />
            Minh bạch nguồn dữ liệu &amp; Miễn trừ trách nhiệm
          </div>
          <p className="text-slate-300">
            • <strong>Số đo thực tế</strong> (cảm biến IoT ESP32, trạm thủy văn) phản ánh trạng thái tại điểm đo vào thời điểm ghi nhận.
          </p>
          <p className="text-slate-300">
            • <strong>Dự báo mô hình mở</strong> (Open-Meteo Ensemble, NASA FIRMS, MIKE FLOOD) mang tính tham khảo khoa học phục vụ phòng ngừa. Mọi quyết định sơ tán chính thức tuân theo lệnh của <strong>UBND &amp; BCH PCTT&amp;TKCN xã Ea Súp</strong>.
          </p>
        </section>
      </main>

      {/* BOTTOM SHEET CHI TIẾT THÔN/BUÔN */}
      {selectedVillage && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedVillage(null)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="text-base font-black text-[#0A4393]">{selectedVillage.name}</h4>
              <button
                type="button"
                onClick={() => setSelectedVillage(null)}
                className="p-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Cao độ trung bình</div>
                <div className="text-sm font-black text-[#0A4393]">+{selectedVillage.elevation} m</div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Trạng thái khu vực</div>
                <div className="text-xs font-bold text-slate-800">{selectedVillage.statusLabel}</div>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs space-y-1">
              <div className="font-bold text-[#0A4393]">Điểm sơ tán an toàn:</div>
              <div className="text-slate-700">{selectedVillage.evacuationPoint}</div>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-1">
              <div className="font-bold text-amber-800">Khuyến cáo ứng phó:</div>
              <div className="text-slate-700">{selectedVillage.recommendation}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

