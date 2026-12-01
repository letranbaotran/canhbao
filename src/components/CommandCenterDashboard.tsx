'use client';

import React, { useState, useEffect } from 'react';
import { SovereigntyBanner } from './SovereigntyBanner';
import { WebGISMap } from './WebGISMap';
import { ArticleAudioPlayer } from './ArticleAudioPlayer';
import { IoTSimulatorTab } from './IoTSimulatorTab';
import { NavigationBar, type EcosystemSectionId } from './ecosystem/NavigationBar';
import { AIResearchLabPanel } from './ecosystem/AIResearchLabPanel';
import { DataCenterPanel } from './ecosystem/DataCenterPanel';
import { ResearchAnalyticsPanel } from './ecosystem/ResearchAnalyticsPanel';
import { EmergencyCenterPanel } from './ecosystem/EmergencyCenterPanel';
import { ResearchDocumentationPanel } from './ecosystem/ResearchDocumentationPanel';
import { IoTMonitoringCenter } from './ecosystem/IoTMonitoringCenter';
import { AlertCenterPanel } from './ecosystem/AlertCenterPanel';
import { CitizenModePanel } from './ecosystem/CitizenModePanel';
import { GuideAndHelpPanel } from './ecosystem/GuideAndAboutPanels';
import { GeolocationPromptModal } from './ecosystem/GeolocationPromptModal';
import {
  ZaloQuickSubscriptionWidget,
  ZaloPreviewModal,
  ZaloWebhookConfigModal,
} from './ecosystem/ZaloPreviewAndWebhookModals';
import { EASUP_VILLAGES } from '@/data/administrative_boundaries';
import {
  VILLAGE_DISASTER_PROFILES,
  getVillageScenarioImpact,
} from '@/data/village_disaster_profiles';
import {
  CommunityDisasterReport,
  addCommunityReport,
  getStoredCommunityReports,
  COMMUNITY_REPORTS_CHANGED_EVENT,
} from '@/services/communityReportService';
import { alarmSystem } from '@/utils/alarmSound';
import { realtimeSync } from '@/services/realtimeSyncService';
import {
  useTelemetryStore,
  stopAllAlertsSystemWide,
  stopAlertsLocallyForGuest,
} from '@/services/telemetryStore';
import {
  getCurrentSessionUser,
  isUserManagerOrAdmin,
  getRoleLabel,
  AUTH_CHANGED_EVENT,
  type CurrentSessionUser,
} from '@/services/authRoleService';
import {
  Flame,
  Droplets,
  ShieldAlert,
  Radio,
  Cpu,
  Activity,
  ShieldCheck,
  Satellite,
  Waves,
  Wind,
  Clock,
  Wifi,
  Sparkles,
  RefreshCw,
  X,
  Volume2,
  VolumeX,
  MapPin,
  Users,
  Mountain,
  Camera,
  Send,
  Crosshair,
  AlertTriangle,
  CheckCircle2,
  ArrowUp,
  BrainCircuit,
  Settings,
} from 'lucide-react';

export const CommandCenterDashboard: React.FC = () => {
  const [activeSection, setActiveSection] = useState<EcosystemSectionId>('overview');
  const [showScrollTop, setShowScrollTop] = useState<boolean>(false);
  const [showZaloPreviewModal, setShowZaloPreviewModal] = useState<boolean>(false);
  const [showZaloWebhookModal, setShowZaloWebhookModal] = useState<boolean>(false);
  const [telemetryTab, setTelemetryTab] = useState<'LIVE' | 'SIMULATOR'>('LIVE');
  const [currentUser, setCurrentUser] = useState<CurrentSessionUser>({
    email: '',
    fullName: 'Khách',
    role: 'GUEST',
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const u = getCurrentSessionUser();
      setCurrentUser(u);
      if (!isUserManagerOrAdmin(u.role)) {
        setTelemetryTab('LIVE');
      }

      const handleAuth = () => {
        const nextUser = getCurrentSessionUser();
        setCurrentUser(nextUser);
        if (!isUserManagerOrAdmin(nextUser.role)) {
          setTelemetryTab('LIVE');
        }
      };
      window.addEventListener(AUTH_CHANGED_EVENT, handleAuth);
      return () => window.removeEventListener(AUTH_CHANGED_EVENT, handleAuth);
    }
  }, []);

  const canAccessIoT = isUserManagerOrAdmin(currentUser.role);
  const {
    iotData,
    scenarioId,
    setIotData,
    updateHoThuongElevation,
    triggerVillageBroadcast,
    bulletin,
    hydraulicModel,
    dominoAutoPlayTs,
  } = useTelemetryStore();
  const [showScientificModal, setShowScientificModal] = useState<boolean>(false);
  const [selectedVillage, setSelectedVillage] = useState<string>('Thôn Đoàn Kết');
  const [villageBroadcastToast, setVillageBroadcastToast] = useState<string | null>(null);

  // State cho tính năng Báo tin thiên tai cộng đồng (Gửi ảnh & GPS)
  const [showCommunityReportModal, setShowCommunityReportModal] = useState<boolean>(false);
  const [reportVillage, setReportVillage] = useState<string>('Thôn Đoàn Kết');
  const [reportType, setReportType] = useState<CommunityDisasterReport['incidentType']>('FLOOD');
  const [reportSender, setReportSender] = useState<string>('Tổ xung kích PCTT Thôn Đoàn Kết');
  const [reportDesc, setReportDesc] = useState<string>('');
  const [reportLat, setReportLat] = useState<number>(13.0693);
  const [reportLng, setReportLng] = useState<number>(107.8815);
  const [reportImagePreview, setReportImagePreview] = useState<string | null>(null);
  const [isGettingReportGps, setIsGettingReportGps] = useState<boolean>(false);
  const [reportSuccessMsg, setReportSuccessMsg] = useState<string | null>(null);
  const [communityReports, setCommunityReports] = useState<CommunityDisasterReport[]>([]);

  useEffect(() => {
    setCommunityReports(getStoredCommunityReports());
    const handleRepChanged = (e: any) => {
      if (e?.detail && Array.isArray(e.detail)) {
        setCommunityReports(e.detail);
      } else {
        setCommunityReports(getStoredCommunityReports());
      }
    };
    window.addEventListener(COMMUNITY_REPORTS_CHANGED_EVENT, handleRepChanged);

    let bc: BroadcastChannel | null = null;
    try {
      if ('BroadcastChannel' in window) {
        bc = new BroadcastChannel('easup_community_reports_channel');
        bc.onmessage = () => {
          setCommunityReports(getStoredCommunityReports());
        };
      }
    } catch {}

    return () => {
      window.removeEventListener(COMMUNITY_REPORTS_CHANGED_EVENT, handleRepChanged);
      if (bc) bc.close();
    };
  }, []);

  // Luồng dữ liệu động thời gian thực từ Vệ tinh NASA & Cảm biến IoT (Real-time Telemetry Stream)
  const [liveJitter, setLiveJitter] = useState({
    wind: 0,
    temp: 0,
    humidity: 0,
    smoke: 0,
    turbidity: 0,
    do: 0,
    ph: 0,
    discharge: 0,
    lastChangedField: '' as string,
    lastSyncTime: 'Vừa xong',
    packetCount: 14890,
    secondsSincePacket: 0,
  });

  useEffect(() => {
    // 1. Đồng hồ đếm giây sau gói tin gần nhất
    const secondTimer = setInterval(() => {
      setLiveJitter((prev) => ({
        ...prev,
        secondsSincePacket: prev.secondsSincePacket + 1,
      }));
    }, 1000);

    // 2. Chu kỳ nhận gói tin vi mô cảm biến & vệ tinh (mỗi 3.5 giây)
    const telemetryStreamTimer = setInterval(() => {
      const now = new Date();
      const timeStr = now.toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

      // Chọn ngẫu nhiên 1 trường để biến thiên vi mô
      const fields = ['wind', 'temp', 'humidity', 'smoke', 'turbidity', 'do', 'ph'] as const;
      const targetField = fields[Math.floor(Math.random() * fields.length)];

      setLiveJitter((prev) => {
        const next = { ...prev };
        next.lastChangedField = targetField;
        next.lastSyncTime = timeStr;
        next.packetCount = prev.packetCount + 1;
        next.secondsSincePacket = 0;

        // Sinh độ lệch nhẹ trong phạm vi tự nhiên an toàn
        if (targetField === 'wind') {
          // Gió dao động tự nhiên quanh -0.3 đến +0.4
          const delta = Math.random() * 0.7 - 0.3;
          next.wind = Number(Math.max(-0.6, Math.min(0.8, delta)).toFixed(1));
        } else if (targetField === 'temp') {
          // Nhiệt độ dao động ±0.2°C
          const delta = Math.random() * 0.4 - 0.2;
          next.temp = Number(delta.toFixed(1));
        } else if (targetField === 'humidity') {
          // Độ ẩm dao động ±1%
          next.humidity = Math.floor(Math.random() * 3) - 1;
        } else if (targetField === 'smoke') {
          // Khói CO dao động ±1 ppm
          next.smoke = Math.floor(Math.random() * 3) - 1;
        } else if (targetField === 'turbidity') {
          // Độ đục dao động ±0.15 NTU
          const delta = Math.random() * 0.3 - 0.15;
          next.turbidity = Number(delta.toFixed(1));
        } else if (targetField === 'do') {
          // Oxy DO dao động ±0.1 mg/L
          const delta = Math.random() * 0.2 - 0.1;
          next.do = Number(delta.toFixed(1));
        } else if (targetField === 'ph') {
          // pH dao động ±0.03
          const delta = Math.random() * 0.06 - 0.03;
          next.ph = Number(delta.toFixed(2));
        }

        return next;
      });

      // Tự tắt hiệu ứng highlight sau 1.2s
      setTimeout(() => {
        setLiveJitter((prev) => ({ ...prev, lastChangedField: '' }));
      }, 1200);
    }, 3500);

    return () => {
      clearInterval(secondTimer);
      clearInterval(telemetryStreamTimer);
    };
  }, []);

  const activeVillageImpact = getVillageScenarioImpact(selectedVillage, hydraulicModel);

  const handleTriggerVillageSpeaker = (villageName: string) => {
    triggerVillageBroadcast(villageName);
    setVillageBroadcastToast(
      `🔊 Đã kích hoạt phát loa cảnh báo riêng cho ${villageName} trên Cụm Loa Truyền Thanh Số!`
    );
    setTimeout(() => setVillageBroadcastToast(null), 5000);
    const audioEl = document.getElementById('audio-alert-section');
    if (audioEl && typeof audioEl.scrollIntoView === 'function') {
      audioEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleGetReportGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setReportLat(13.069298);
      setReportLng(107.881527);
      return;
    }
    setIsGettingReportGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsGettingReportGps(false);
        setReportLat(Number(pos.coords.latitude.toFixed(6)));
        setReportLng(Number(pos.coords.longitude.toFixed(6)));
      },
      () => {
        setIsGettingReportGps(false);
        setReportLat(13.069298);
        setReportLng(107.881527);
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const handleReportImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReportImagePreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitCommunityReport = (e: React.FormEvent) => {
    e.preventDefault();
    const typeLabels: Record<CommunityDisasterReport['incidentType'], string> = {
      FLOOD: '🌊 Ngập lụt / Nước dâng',
      LANDSLIDE: '⛰️ Sạt lở bờ suối / Kênh',
      FOREST_FIRE: '🔥 Khói cháy rừng',
      CAGE_VIOLATION: '⛔ Lồng bè xâm phạm Hồ Hạ',
    };
    const newReport = addCommunityReport({
      villageName: reportVillage,
      incidentType: reportType,
      incidentLabel: typeLabels[reportType],
      description:
        reportDesc.trim() ||
        `Báo cáo nhanh hiện trường ${typeLabels[reportType]} tại ${reportVillage} gửi về Trung tâm điều hành xã Ea Súp.`,
      senderName: reportSender.trim() || `Tổ xung kích PCTT ${reportVillage}`,
      senderEmail: currentUser.email || undefined,
      lat: reportLat,
      lng: reportLng,
      imageUrl: reportImagePreview || undefined,
      timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    });

    setCommunityReports(getStoredCommunityReports());
    setSelectedVillage(reportVillage);
    triggerVillageBroadcast(
      reportVillage,
      `Trung tâm điều hành vừa tiếp nhận tin báo hiện trường "${newReport.incidentLabel}" tại tọa độ GPS (${newReport.lat}, ${newReport.lng}) do ${newReport.senderName} gửi về.`
    );
    setReportSuccessMsg(
      `✅ Đã gửi báo cáo hiện trường (${newReport.incidentLabel}) kèm tọa độ GPS về Trung tâm Chỉ huy & phát loa cảnh báo tại ${reportVillage}!`
    );
    setReportDesc('');
    setReportImagePreview(null);
    setTimeout(() => {
      setReportSuccessMsg(null);
      setShowCommunityReportModal(false);
    }, 2200);
  };
  const [simulationStatus, setSimulationStatus] = useState<string | null>(null);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(false);
  const [networkSyncMsg, setNetworkSyncMsg] = useState<string | null>(null);
  const [mqttStatus, setMqttStatus] = useState<'connected' | 'connecting' | 'disconnected'>('connecting');

  // Lắng nghe tín hiệu đồng bộ từ các máy khác qua MQTT Broker / BroadcastChannel
  useEffect(() => {
    const unsubscribeSync = realtimeSync.onSync((msg) => {
      const timeStr = new Date(msg.timestamp).toLocaleTimeString('vi-VN');
      const scName =
        msg.scenarioName ||
        (msg.scenarioId && msg.scenarioId !== 'NONE'
          ? `Kịch bản ${msg.scenarioId}`
          : 'Số liệu quan trắc');
      setNetworkSyncMsg(
        `📡 Đồng bộ trực tuyến từ Trung tâm Chỉ huy lúc ${timeStr}: ${scName} đã cập nhật tức thì trên toàn bộ bản đồ & hệ thống!`
      );
      setTimeout(() => setNetworkSyncMsg(null), 6000);
    });

    const unsubscribeStatus = realtimeSync.onStatus((status) => {
      setMqttStatus(status);
    });

    return () => {
      unsubscribeSync();
      unsubscribeStatus();
    };
  }, []);

  // Tính toán điều kiện chuyển sang màu đỏ (Báo động đỏ)
  const isTk293Red = iotData.tk293.temperature > 45 || iotData.tk293.smokeCo > 50;
  const isHoThuongRed =
    iotData.hoThuong.discharge >= 600 ||
    iotData.hoThuong.elevation >= 217.85 ||
    iotData.hoThuong.riseRate > 30;
  const isHoThuongYellow =
    !isHoThuongRed &&
    (iotData.hoThuong.discharge >= 100 ||
      iotData.hoThuong.elevation >= 217.54 ||
      iotData.hoThuong.riseRate >= 15);
  const isHoHaRed = iotData.hoHa.illegalCages > 0;
  const isHoTrungChuyenRed =
    iotData.hoTrungChuyen.dissolvedOxygen < 4.0 ||
    iotData.hoTrungChuyen.overflowRisk === 'Cao' ||
    iotData.hoTrungChuyen.dykeStatus === 'Tràn bờ';

  const isAnyRedAlert = isTk293Red || isHoThuongRed || isHoHaRed || isHoTrungChuyenRed;
  const isAnyAlertActive =
    isAnyRedAlert ||
    isHoThuongYellow ||
    (scenarioId !== 'NONE' && scenarioId !== 'CUSTOM_SLIDER') ||
    hydraulicModel.affectedVillages.length > 0;

  const handleTurnOffAlert = () => {
    if (isUserManagerOrAdmin(currentUser.role)) {
      // Admin hoặc Cán bộ quản lý: Tắt toàn bộ hệ thống
      stopAllAlertsSystemWide();
    } else {
      // Khách hoặc chưa đăng nhập: Chỉ tắt trên thiết bị cá nhân
      stopAlertsLocallyForGuest();
    }
  };

  // Tự động kích hoạt còi hú báo động âm thanh khi chuyển sang màu đỏ
  useEffect(() => {
    if (isAnyRedAlert) {
      alarmSystem.setMuted(false);
      alarmSystem.play();
    } else {
      alarmSystem.stop();
    }

    return () => {
      alarmSystem.stop();
    };
  }, [isAnyRedAlert]);

  // Lắng nghe sự kiện đồng bộ tắt còi từ storage trên iOS Safari
  useEffect(() => {
    const handleStorageStop = (e: StorageEvent) => {
      if (e.key === 'EASUP_LAST_STOP_ALERTS') {
        alarmSystem.stop();
      }
    };
    window.addEventListener('storage', handleStorageStop);
    return () => {
      window.removeEventListener('storage', handleStorageStop);
    };
  }, []);

  // Lắng nghe sự kiện mở modal Báo tin thiên tai từ nút Báo tin trên bản đồ WebGIS (Ảnh 1)
  useEffect(() => {
    const handleOpenCommunityReport = () => {
      if (!currentUser.email) {
        alert('Vui lòng đăng nhập để gửi thông tin báo cáo hiện trường.');
        return;
      }
      setReportVillage(selectedVillage);
      const roleLabel = getRoleLabel(currentUser.role);
      setReportSender(`${currentUser.fullName || currentUser.email.split('@')[0]} (${roleLabel})`);
      setShowCommunityReportModal(true);
    };
    window.addEventListener('open-community-report', handleOpenCommunityReport);
    return () => {
      window.removeEventListener('open-community-report', handleOpenCommunityReport);
    };
  }, [selectedVillage, currentUser]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onScroll = () => setShowScrollTop(window.scrollY > 320);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div
      onTouchStartCapture={() => alarmSystem.unlockAudio()}
      onClickCapture={() => alarmSystem.unlockAudio()}
      className="min-h-screen bg-[#F0F5FC] text-slate-900 flex flex-col font-sans overflow-x-clip selection:bg-[#0A4393] selection:text-white"
    >
      {/* 1. Mốc Khẳng định Chủ quyền Quốc gia & Hoàng Sa, Trường Sa */}
      <SovereigntyBanner />

      {/* 1.1 Thanh Điều Hướng Smart Environmental Monitoring Center (8 mục + Chế độ Người dân) */}
      <NavigationBar
        activeSection={activeSection}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          if (typeof window !== 'undefined') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
        activeAlertCount={isAnyAlertActive ? 1 : 0}
      />

      {/* 2. Thanh Chỉ số Giám sát Trọng điểm Thời gian thực */}
      <header className="bg-white border-b border-[#0A4393]/20 px-2 sm:px-4 py-2 shadow-sm">
        <div className="max-w-7xl mx-auto grid grid-cols-3 gap-1.5 sm:gap-2.5 text-xs font-mono">
          {/* 1. Hồ Thượng (Xanh da trời đậm - Đầu tiên) */}
          <div
            className={`flex items-center gap-1 sm:gap-2 px-1.5 sm:px-3 py-1 sm:py-1.5 rounded-lg border transition-all min-w-0 shadow-xs ${
              isHoThuongRed
                ? 'emergency-flash text-white'
                : isHoThuongYellow
                ? 'bg-amber-600 border-amber-700 text-white'
                : 'bg-[#0A4393] border-[#083576] text-white'
            }`}
          >
            <Droplets className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${isHoThuongRed ? 'text-white siren-wobble' : 'text-sky-300'}`} />
            <div className="min-w-0 flex-1">
              <div className={`text-[9px] sm:text-[10px] uppercase font-bold tracking-tight truncate ${isHoThuongRed ? 'text-rose-100' : 'text-blue-200'}`}>
                HỒ THƯỢNG
              </div>
              <div className="font-extrabold text-[10px] sm:text-xs truncate">
                {iotData.hoThuong.elevation}m {isHoThuongRed ? '🚨 XẢ LŨ' : isHoThuongYellow ? '(BĐ I-II)' : '(An toàn)'}
              </div>
            </div>
          </div>

          {/* 2. Hồ Hạ (Xanh da trời nhạt - Thứ hai) */}
          <div
            className={`flex items-center gap-1 sm:gap-2 px-1.5 sm:px-3 py-1 sm:py-1.5 rounded-lg border transition-all min-w-0 shadow-xs ${
              isHoHaRed
                ? 'emergency-flash text-white'
                : 'bg-[#E1EFFF] border-[#B8D7FF] text-[#0A4393]'
            }`}
          >
            <Droplets className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${isHoHaRed ? 'text-white siren-wobble' : 'text-[#0A4393]'}`} />
            <div className="min-w-0 flex-1">
              <div className={`text-[9px] sm:text-[10px] uppercase font-bold tracking-tight truncate ${isHoHaRed ? 'text-rose-100' : 'text-[#0A4393]/80'}`}>
                HỒ HẠ
              </div>
              <div className="font-extrabold text-[10px] sm:text-xs truncate">
                {isHoHaRed ? `⛔ CÓ ${iotData.hoHa.illegalCages} LỒNG BÈ!` : 'Ổn định'}
              </div>
            </div>
          </div>

          {/* 3. Lâm Nghiệp (Xanh lá cây - Thứ ba) */}
          <div
            className={`flex items-center gap-1 sm:gap-2 px-1.5 sm:px-3 py-1 sm:py-1.5 rounded-lg border transition-all min-w-0 shadow-xs ${
              isTk293Red
                ? 'emergency-flash text-white'
                : 'bg-[#15803D] border-[#166534] text-white'
            }`}
          >
            <Flame className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${isTk293Red ? 'text-white siren-wobble' : 'text-amber-300'}`} />
            <div className="min-w-0 flex-1">
              <div className={`text-[9px] sm:text-[10px] uppercase font-bold tracking-tight truncate ${isTk293Red ? 'text-rose-100' : 'text-emerald-100'}`}>
                LÂM NGHIỆP
              </div>
              <div className="font-extrabold text-[10px] sm:text-xs truncate">
                {iotData.tk293.temperature}°C {isTk293Red ? '🚨 BÁO CHÁY!' : '(Ổn định)'}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* 2.05 Thanh Cảnh Báo Khẩn Cấp & Nút TẮT CẢNH BÁO Toàn Cục */}
      {isAnyAlertActive && (
        <div className="bg-rose-600 text-white border-b-2 border-rose-700 px-3 sm:px-4 py-2 shadow-lg flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs font-mono font-bold min-w-0">
            <span className="inline-block w-3 h-3 rounded-full bg-white animate-ping shrink-0" />
            <span className="truncate">
              🚨 CẢNH BÁO:{' '}
              {isHoThuongRed
                ? `HỒ THƯỢNG ${iotData.hoThuong.elevation}m ĐANG XẢ LŨ KHẨN CẤP`
                : isTk293Red
                ? `LÂM NGHIỆP TK-293 BÁO ĐỘNG CHÁY (${iotData.tk293.temperature}°C)`
                : isHoHaRed
                ? `PHÁT HIỆN ${iotData.hoHa.illegalCages} LỒNG BÈ TẠI HỒ HẠ`
                : `KỊCH BẢN ${hydraulicModel.code} - ${hydraulicModel.affectedVillages.length} THÔN BỊ ẢNH HƯỞNG`}
            </span>
          </div>

          <button
            type="button"
            onClick={handleTurnOffAlert}
            className="px-3 sm:px-4 py-1.5 rounded-lg bg-white text-rose-700 hover:bg-rose-50 active:scale-95 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md border-2 border-rose-200 cursor-pointer transition-all select-none shrink-0"
            title={
              isUserManagerOrAdmin(currentUser.role)
                ? 'Bấm để tắt toàn bộ cảnh báo trên TOÀN HỆ THỐNG (Admin / Cán bộ)'
                : 'Bấm để tắt âm thanh cảnh báo trên thiết bị cá nhân của bạn'
            }
          >
            <VolumeX className="w-4 h-4 text-rose-600 shrink-0" />
            <span>TẮT CẢNH BÁO</span>
            {isUserManagerOrAdmin(currentUser.role) && (
              <span className="text-[10px] bg-rose-700 text-white px-1.5 py-0.5 rounded font-normal hidden sm:inline">
                Toàn hệ thống
              </span>
            )}
          </button>
        </div>
      )}

      {/* 2.1 Thông báo nhận tín hiệu đồng bộ khẩn cấp từ thiết bị khác */}
      {networkSyncMsg && (
        <div className="bg-[#0A4393] border-b border-white/30 text-white px-4 py-2 text-xs font-mono flex items-center justify-between shadow-lg animate-pulse">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-white animate-spin" />
            <span className="font-bold">{networkSyncMsg}</span>
          </div>
          <span className="text-[10px] text-[#0A4393] bg-white px-2 py-0.5 rounded font-bold">MQTT WSS Đồng Bộ Thời Gian Thực</span>
        </div>
      )}

      {/* 3. Main Content Router theo Thanh Điều Hướng Smart Environmental Monitoring Center */}
      {activeSection === 'alerts' && (
        <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-4">
          <AlertCenterPanel
            mode="ALERTS"
            iotData={iotData}
            hydraulicModel={hydraulicModel}
            communityReports={communityReports}
            canApprove={canAccessIoT}
            approverName={currentUser.fullName || currentUser.email || 'Cán bộ quản lý'}
          />
        </main>
      )}

      {activeSection === 'history' && (
        <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-4">
          <AlertCenterPanel
            mode="HISTORY"
            iotData={iotData}
            hydraulicModel={hydraulicModel}
            communityReports={communityReports}
            canApprove={canAccessIoT}
            approverName={currentUser.fullName || currentUser.email || 'Cán bộ quản lý'}
          />
        </main>
      )}

      {activeSection === 'ai' && (
        <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-4">
          <AIResearchLabPanel iotData={iotData} />
        </main>
      )}

      {activeSection === 'datacenter' && (
        <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-4">
          <DataCenterPanel />
        </main>
      )}

      {activeSection === 'stats' && (
        <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-4">
          <ResearchAnalyticsPanel iotData={iotData} />
        </main>
      )}

      {activeSection === 'emergency' && (
        <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-4">
          <EmergencyCenterPanel
            canManage={canAccessIoT}
            actorName={currentUser.fullName || currentUser.email || 'Cán bộ quản lý'}
          />
        </main>
      )}

      {activeSection === 'docs' && (
        <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-4">
          <ResearchDocumentationPanel />
        </main>
      )}

      {activeSection === 'iot' && (
        <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-4 space-y-4">
          <IoTMonitoringCenter iotData={iotData} lastSyncTime={liveJitter.lastSyncTime} />
          {canAccessIoT && (
            <IoTSimulatorTab
              currentData={iotData}
              onUpdateData={(newData) => setIotData(newData)}
              isOpen={true}
              onToggle={() => setActiveSection('overview')}
            />
          )}
        </main>
      )}

      {activeSection === 'guide' && (
        <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-4">
          <GuideAndHelpPanel onNavigate={(sec) => setActiveSection(sec)} />
        </main>
      )}

      {activeSection === 'citizen' && (
        <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-4">
          <CitizenModePanel hydraulicModel={hydraulicModel} fireRiskAlert={isTk293Red} />
        </main>
      )}

      {(activeSection === 'overview' || activeSection === 'map') && (
        <div className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-4 space-y-3">
          {/* Khu vực Research Overview + Đăng ký Zalo ZNS nhanh (Mục C + H) */}
          {activeSection === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
              <section
                aria-label="Research Overview"
                className="lg:col-span-7 bg-white border border-[#0A4393]/20 rounded-xl p-3.5 shadow-xs flex flex-col justify-between space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs sm:text-sm font-extrabold text-[#0A4393]">
                      EASUP RESEARCH — HỆ SINH THÁI AI &amp; CẢNH BÁO SỚM
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-mono text-[10px] font-bold">
                      MÔ PHỎNG / DEMO
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowZaloWebhookModal(true)}
                    className="text-[11px] font-semibold text-[#0A4393] hover:underline flex items-center gap-1 shrink-0 cursor-pointer self-start sm:self-center"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>Cấu hình Zalo Webhook</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                  <div className="p-2 rounded-lg bg-[#F4F8FD] border border-[#0A4393]/15">
                    <div className="text-slate-500">Khu vực nghiên cứu</div>
                    <strong className="text-[#0A4393]">Xã Ea Súp, Đắk Lắk</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#F4F8FD] border border-[#0A4393]/15">
                    <div className="text-slate-500">Trạng thái trạm</div>
                    <strong className="text-amber-800">4/4 trạm (Mô phỏng)</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#F4F8FD] border border-[#0A4393]/15">
                    <div className="text-slate-500">Mô hình AI</div>
                    <strong className="text-[#14532D]">Thử nghiệm (4+4)</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#F0FDF4] border border-[#14532D]/20">
                    <div className="text-slate-500">Cháy rừng TK-293</div>
                    <strong className={isTk293Red ? 'text-rose-700' : 'text-[#14532D]'}>
                      {iotData.tk293.temperature}°C • Ẩm {iotData.tk293.humidity}%
                    </strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#F4F8FD] border border-[#0A4393]/15">
                    <div className="text-slate-500">Thủy văn Hồ Thượng</div>
                    <strong className="text-[#0A4393]">
                      {iotData.hoThuong.elevation}m • {iotData.hoThuong.discharge}m³/s
                    </strong>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-slate-500">Xác minh gần nhất</div>
                    <strong className="text-slate-800">28/11/2026 (TK-293)</strong>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setActiveSection('ai')}
                    className="px-2.5 py-1 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <BrainCircuit className="w-3.5 h-3.5" />
                    <span>AI Research Lab</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSection('datacenter')}
                    className="px-2.5 py-1 rounded-lg bg-[#0A4393] hover:bg-[#083576] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Activity className="w-3.5 h-3.5" />
                    <span>Data Center</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSection('citizen')}
                    className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Chế độ Người dân</span>
                  </button>
                </div>
              </section>

              <div className="lg:col-span-5">
                <ZaloQuickSubscriptionWidget
                  onOpenWebhookConfig={() => setShowZaloWebhookModal(true)}
                  onOpenZaloPreview={() => setShowZaloPreviewModal(true)}
                  onOpenEmergencyCenter={() => setActiveSection('emergency')}
                />
              </div>
            </div>
          )}

          {/* Main Dashboard Bento Grid */}
          <main className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left Column: WebGIS Map (8 cols, hoặc 12 cols khi ở tab Bản đồ) */}
            <div className={`${activeSection === 'map' ? 'lg:col-span-12' : 'lg:col-span-8'} flex flex-col gap-4`}>
          <div id="gis-map-section">
            <WebGISMap
              onOpenCommunityReport={() => {
                if (!currentUser.email) {
                  alert('Vui lòng đăng nhập để gửi thông tin báo cáo hiện trường.');
                  return;
                }
                setReportVillage(selectedVillage);
                const roleLabel = getRoleLabel(currentUser.role);
                setReportSender(`${currentUser.fullName || currentUser.email.split('@')[0]} (${roleLabel})`);
                setShowCommunityReportModal(true);
              }}
            />
          </div>

          {/* Cụm Loa Truyền Thanh Số Tinh Gọn (Giữ nguyên vị trí cũ bên dưới bản đồ, z-0 để không bao giờ nổi đè khi bản đồ bật Fullscreen) */}
          <section
            id="audio-alert-section"
            aria-label="Loa truyền thanh thông minh"
            className="relative z-0 bg-white border border-[#0A4393]/25 rounded-xl px-3 py-2 shadow-sm"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
              <div className="flex items-center gap-2 shrink-0">
                <h2 className="text-xs font-bold text-[#0A4393] uppercase tracking-wider flex items-center gap-1.5 shrink-0">
                  <Radio className="w-3.5 h-3.5 text-[#0A4393] animate-pulse" />
                  <span>Cụm Loa Truyền Thanh Số</span>
                </h2>
                {isAnyAlertActive && (
                  <button
                    type="button"
                    onClick={handleTurnOffAlert}
                    className="px-2.5 py-0.5 rounded bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-mono font-bold text-[10px] uppercase flex items-center gap-1 shadow-xs cursor-pointer select-none shrink-0"
                    title={
                      isUserManagerOrAdmin(currentUser.role)
                        ? 'Bấm để tắt toàn bộ cảnh báo trên TOÀN HỆ THỐNG'
                        : 'Bấm để tắt âm thanh trên thiết bị này'
                    }
                  >
                    <VolumeX className="w-3 h-3" />
                    <span>Tắt cảnh báo</span>
                  </button>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <ArticleAudioPlayer
                  bulletinId={bulletin.id}
                  title={bulletin.title}
                  audioUrl={bulletin.audioUrl}
                  voiceLabel={bulletin.voiceLabel}
                  content={bulletin.content}
                  autoPlayTrigger={dominoAutoPlayTs}
                  compact={true}
                  isAdmin={isUserManagerOrAdmin(currentUser.role)}
                />
              </div>
            </div>
          </section>

          {/* 20 Thôn Buôn Matrix Quick Overview + Card Chi Tiết Thôn/Buôn + Báo Tin Thiên Tai Cộng Đồng - CHỈ ADMIN MỚI ĐƯỢC XEM (Ảnh 2) */}
          {currentUser.role === 'ADMIN' && (
            <section
              id="villages-matrix-section"
              aria-label="Danh sách 20 thôn buôn"
              className="bg-white border border-[#0A4393]/25 rounded-xl p-3 shadow-md space-y-3"
            >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                <h3 className="text-xs font-bold text-[#0A4393] uppercase tracking-wider flex items-center gap-1.5">
                  <span>Trạng Thái An Ninh Thiên Tai 20 Thôn, Buôn Xã Ea Súp</span>
                </h3>
                <div className="flex flex-wrap items-center gap-1.5">
                  {hydraulicModel.affectedVillages.length > 0 ? (
                    <span className="text-[10px] font-mono text-white bg-rose-600 px-2 py-0.5 rounded border border-rose-700 font-bold animate-pulse">
                      🚨 {hydraulicModel.affectedVillages.length}/20 Thôn bị ảnh hưởng ({hydraulicModel.code} • Ngập{' '}
                      {hydraulicModel.totalFloodedAreaHa.toLocaleString('en-US')} ha)
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono text-[#0A4393] bg-[#F0F6FF] px-2 py-0.5 rounded border border-[#0A4393]/25 font-semibold">
                      20/20 Trạm kết nối
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setReportVillage(selectedVillage);
                      setReportSender(`Tổ xung kích PCTT ${selectedVillage}`);
                      setShowCommunityReportModal(true);
                    }}
                    className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white shadow-xs flex items-center gap-1 transition-all"
                  >
                    <Camera className="w-3 h-3" />
                    <span>Báo Tin</span>
                  </button>
                </div>
              </div>
              <p className="text-[10px] font-mono text-slate-600">
                13 thôn số (Thôn 1 → Thôn 13) • 04 thôn tên (Thắng Lợi, Đoàn Kết, Hòa Bình, Bình Lợi) • 03 buôn (Buôn A, B, C) —{' '}
                <strong className="text-[#0A4393]">Bấm vào từng thôn/buôn để xem Card chi tiết & phát loa riêng</strong>
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-1.5 text-xs">
              {EASUP_VILLAGES.map((v) => {
                const isCriticalFlood = hydraulicModel.criticalVillages.includes(v);
                const isAffectedFlood = hydraulicModel.affectedVillages.includes(v);
                const isSelected = selectedVillage === v;
                const vProfile = VILLAGE_DISASTER_PROFILES[v];

                let boxClass = 'bg-[#F4F8FD] border-[#0A4393]/20 text-slate-800 hover:bg-[#E6F0FA]';
                let statusText = '● Ổn định';
                let statusColor = 'text-[#0A4393]';

                if (isCriticalFlood) {
                  boxClass = 'bg-rose-600 border-rose-700 text-white shadow-md animate-pulse';
                  statusText = '🚨 Ngập sâu / Sơ tán';
                  statusColor = 'text-rose-100 font-bold';
                } else if (isAffectedFlood) {
                  boxClass = 'bg-amber-500 border-amber-600 text-white shadow-sm';
                  statusText = '⚠️ Cảnh báo ngập';
                  statusColor = 'text-amber-50 font-bold';
                } else if (v === 'Thôn Đoàn Kết') {
                  boxClass = 'bg-[#0A4393] border-[#0A4393] text-white';
                  statusColor = 'text-blue-100';
                } else if (v.startsWith('Buôn')) {
                  boxClass = 'bg-[#E6F0FA] border-[#0A4393]/40 text-[#0A4393] hover:bg-[#D6E6F8]';
                }

                const selectedRing = isSelected
                  ? 'ring-2 ring-offset-1 ring-[#0A4393] scale-[1.02] shadow-md'
                  : '';

                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setSelectedVillage(v)}
                    className={`p-1.5 rounded border text-center font-mono text-[11px] transition-all duration-200 cursor-pointer ${boxClass} ${selectedRing}`}
                    title={`Xem hồ sơ thiên tai & điểm sơ tán của ${v}`}
                  >
                    <div className="font-semibold flex items-center justify-center gap-1">
                      <span>{v}</span>
                      {vProfile && (
                        <span className="text-[8px] opacity-80 font-normal">
                          (+{vProfile.avgElevationM}m)
                        </span>
                      )}
                    </div>
                    <div className={`text-[9px] font-semibold ${statusColor}`}>{statusText}</div>
                  </button>
                );
              })}
            </div>

            {/* CARD CHI TIẾT THÔN / BUÔN ĐANG CHỌN */}
            <div
              id="village-detail-card"
              className={`rounded-xl border-2 p-3 transition-all ${
                activeVillageImpact.statusLevel === 'CRITICAL'
                  ? 'bg-rose-50/90 border-rose-600 text-slate-900'
                  : activeVillageImpact.statusLevel === 'WARNING'
                  ? 'bg-amber-50/90 border-amber-500 text-slate-900'
                  : 'bg-[#F4F8FD] border-[#0A4393] text-slate-900'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2.5 border-b border-[#0A4393]/15">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-[#0A4393] text-white font-mono text-xs font-bold">
                    📍 {activeVillageImpact.profile.name}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                      activeVillageImpact.statusLevel === 'CRITICAL'
                        ? 'bg-rose-600 text-white border-rose-700 animate-pulse'
                        : activeVillageImpact.statusLevel === 'WARNING'
                        ? 'bg-amber-500 text-white border-amber-600'
                        : 'bg-emerald-600 text-white border-emerald-700'
                    }`}
                  >
                    {activeVillageImpact.statusLabel}
                  </span>
                  <span className="text-[10px] font-mono text-slate-600">
                    ({activeVillageImpact.profile.leaderUnit})
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleTriggerVillageSpeaker(activeVillageImpact.profile.name)}
                    className="px-2.5 py-1 rounded-lg bg-[#0A4393] hover:bg-[#083576] text-white font-mono text-[11px] font-bold shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5 animate-bounce" />
                    <span>Phát loa cảnh báo riêng cho thôn này</span>
                  </button>
                </div>
              </div>

              {villageBroadcastToast && (
                <div className="mb-2.5 px-2.5 py-1.5 rounded-lg bg-[#0A4393] text-white text-[11px] font-mono font-bold flex items-center justify-between">
                  <span>{villageBroadcastToast}</span>
                  <span className="text-[9px] bg-white text-[#0A4393] px-1.5 py-0.5 rounded">Đang phát AI</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs font-mono">
                {/* 1. Cao độ địa hình trung bình */}
                <div className="p-2.5 rounded-lg bg-white border border-[#0A4393]/20 shadow-2xs">
                  <div className="text-[10px] text-slate-500 flex items-center gap-1 font-semibold">
                    <Mountain className="w-3.5 h-3.5 text-[#0A4393]" />
                    <span>Cao độ địa hình trung bình</span>
                  </div>
                  <div className="text-sm font-black text-[#0A4393] mt-0.5">
                    +{activeVillageImpact.profile.avgElevationM}m{' '}
                    <span className="text-[10px] font-normal text-slate-600">(dải +172m → +185m)</span>
                  </div>
                  <div className="text-[10px] text-slate-600 mt-0.5 leading-snug">
                    {activeVillageImpact.profile.terrainNote}
                  </div>
                </div>

                {/* 2. Dự báo số hộ bị ảnh hưởng theo kịch bản hiện tại */}
                <div className="p-2.5 rounded-lg bg-white border border-[#0A4393]/20 shadow-2xs">
                  <div className="text-[10px] text-slate-500 flex items-center gap-1 font-semibold">
                    <Users className="w-3.5 h-3.5 text-rose-600" />
                    <span>Dự báo hộ ảnh hưởng ({hydraulicModel.code})</span>
                  </div>
                  <div
                    className={`text-sm font-black mt-0.5 ${
                      activeVillageImpact.affectedHouseholds > 0 ? 'text-rose-600' : 'text-emerald-700'
                    }`}
                  >
                    {activeVillageImpact.affectedHouseholds} hộ{' '}
                    <span className="text-xs font-bold">
                      ({activeVillageImpact.affectedPeople} nhân khẩu)
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-600 mt-0.5 leading-snug">
                    Tổng quy mô: <strong>{activeVillageImpact.profile.totalHouseholds} hộ</strong> • Tham chiếu KB1.1 (P=1%):{' '}
                    <strong className="text-rose-700">{activeVillageImpact.referenceKb11Households} hộ</strong>
                  </div>
                </div>

                {/* 3. Điểm sơ tán an toàn gần nhất */}
                <div className="p-2.5 rounded-lg bg-white border border-[#0A4393]/20 shadow-2xs">
                  <div className="text-[10px] text-slate-500 flex items-center gap-1 font-semibold">
                    <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Điểm sơ tán an toàn gần nhất</span>
                  </div>
                  <div className="text-[11px] font-bold text-[#0A4393] mt-0.5 leading-snug">
                    {activeVillageImpact.profile.evacuationPoint}
                  </div>
                  <div className="text-[10px] text-emerald-700 font-semibold mt-0.5">
                    Cao độ an toàn +{activeVillageImpact.profile.evacuationElevationM}m • Cách{' '}
                    {activeVillageImpact.profile.evacuationDistanceKm} km
                  </div>
                </div>
              </div>

              {/* Danh sách tin báo thiên tai cộng đồng gần nhất */}
              {communityReports.length > 0 && (
                <div className="mt-2.5 pt-2 border-t border-[#0A4393]/15 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                  <div className="flex items-center gap-1.5 text-slate-700">
                    <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-bold border border-rose-300">
                      TIN BÁO TỔ XUNG KÍCH ({communityReports.length})
                    </span>
                    <span className="font-bold text-[#0A4393]">{communityReports[0].villageName}:</span>
                    <span className="truncate max-w-md">{communityReports[0].description}</span>
                    <span className="text-slate-500">
                      [GPS: {communityReports[0].lat.toFixed(4)}, {communityReports[0].lng.toFixed(4)} •{' '}
                      {communityReports[0].timestamp}]
                    </span>
                  </div>
                </div>
              )}
            </div>
          </section>
          )}
        </div>

        {/* Right Column: Alert Center & Command Telemetry (4 cols, hiển thị ở Trang Tổng quan) */}
        {activeSection === 'overview' && (
        <div className="lg:col-span-4 flex flex-col gap-4">
          {/* TAB CHUYỂN MẠCH: CHỈ HIỂN THỊ TAB CẢM BIẾN IoT KHI LÀ CÁN BỘ QUẢN LÝ / ADMIN (GIAO DIỆN KHÁCH HOÀN TOÀN KHÔNG HIỆN) */}
          {canAccessIoT ? (
            <div className="flex items-center gap-1 p-1 bg-white border border-[#0A4393]/25 rounded-xl shadow-md">
              <button
                onClick={() => setTelemetryTab('LIVE')}
                className={`flex-1 py-1.5 px-1.5 rounded-lg text-[10px] xl:text-[11px] font-bold font-mono whitespace-nowrap transition-all flex items-center justify-center gap-1 ${
                  telemetryTab === 'LIVE'
                    ? 'bg-[#0A4393] text-white shadow-md'
                    : 'text-[#0A4393] hover:bg-[#F0F6FF]'
                }`}
              >
                <Activity className="w-3 h-3 shrink-0" />
                <span className="truncate">SỐ LIỆU TỪ VỆ TINH NASA</span>
                <span
                  className={`text-[9px] px-1 py-0.2 rounded font-normal shrink-0 ${
                    telemetryTab === 'LIVE'
                      ? 'bg-amber-300 text-slate-950 font-bold'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  DEMO
                </span>
              </button>

              <button
                onClick={() => setTelemetryTab('SIMULATOR')}
                className={`flex-1 py-1.5 px-1.5 rounded-lg text-[10px] xl:text-[11px] font-bold font-mono whitespace-nowrap transition-all flex items-center justify-center gap-1 ${
                  telemetryTab === 'SIMULATOR'
                    ? 'bg-[#0A4393] text-white shadow-md'
                    : 'text-[#0A4393] hover:bg-[#F0F6FF]'
                }`}
              >
                <Cpu className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate font-bold">CẢM BIẾN IoT</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between py-2 px-3 bg-white border border-[#0A4393]/25 rounded-xl shadow-md">
              <div className="flex items-center gap-2 text-xs font-bold font-mono text-[#0A4393]">
                <Activity className="w-4 h-4 text-[#0A4393]" />
                <span>SỐ LIỆU TỪ VỆ TINH NASA</span>
                <span className="text-[9px] px-1.5 py-0.5 rounded font-bold bg-amber-100 text-amber-900 font-mono">
                  MÔ PHỎNG
                </span>
              </div>
            </div>
          )}

          {/* NỘI DUNG 1: CHUỖI SỐ LIỆU QUAN TRẮC TỪ VỆ TINH NASA & CẢM BIẾN IoT (MÔ PHỎNG) */}
          {telemetryTab === 'LIVE' && (
            <section
              aria-label="Chuỗi số liệu quan trắc trực chiến"
              className="bg-white border border-[#0A4393]/25 rounded-xl overflow-hidden shadow-lg flex-1 flex flex-col justify-between"
            >
              <div>
                {/* THANH TRẠNG THÁI MÔ PHỎNG TELEMETRY */}
                <div className="px-3 py-2 bg-gradient-to-r from-[#0A4393] via-[#0d55b8] to-[#14532D] text-white flex items-center justify-between text-[11px] border-b border-[#0A4393]/30 select-none">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-400 shadow-sm"></span>
                    </span>
                    <span className="font-extrabold tracking-wide uppercase text-[10.5px]">
                      VỆ TINH NASA &amp; TRẠM IoT
                    </span>
                    <span className="px-1.5 py-0.2 rounded bg-amber-400 text-slate-950 text-[9px] font-bold">
                      MÔ PHỎNG
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[10px] text-blue-100 font-mono">
                    <div className="hidden xs:flex items-center gap-1 text-emerald-300">
                      <Radio className="w-3 h-3 animate-pulse" />
                      <span>Gói #{liveJitter.packetCount}</span>
                    </div>
                    <span className="text-white/40">•</span>
                    <div className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-blue-200" />
                      <span className="text-white font-semibold">{liveJitter.secondsSincePacket}s trước</span>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 space-y-2.5 text-xs font-mono">
                  {/* Trạm 1: Trạm Lâm Nghiệp TK-293 (Giám sát nhiệt vệ tinh NASA FIRMS & Vi khí hậu) */}
                  <div
                    className={`p-2.5 rounded-lg border transition-all duration-300 ${
                      isTk293Red
                        ? 'emergency-flash text-white'
                        : 'bg-[#F4F8FD] border-[#0A4393]/20 hover:border-[#0A4393]/40'
                    }`}
                  >
                    <div className={`flex items-center justify-between font-bold ${isTk293Red ? 'text-white' : 'text-[#0A4393]'}`}>
                      <span className="flex items-center gap-1.5">
                        <Flame className={`w-3.5 h-3.5 ${isTk293Red ? 'text-white siren-wobble' : 'text-amber-500 animate-pulse'}`} />
                        <span>Trạm Lâm Nghiệp TK-293</span>
                      </span>
                      <div className="flex items-center gap-1 text-[10px]">
                        <span className="relative flex h-1.5 w-1.5">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                        </span>
                        <span className={`font-semibold ${isTk293Red ? 'text-rose-100' : 'text-slate-500'}`}>
                          NASA FIRMS 375m
                        </span>
                      </div>
                    </div>

                    <div className={`mt-1.5 grid grid-cols-2 gap-1.5 text-[11px] ${isTk293Red ? 'text-rose-100' : 'text-slate-700'}`}>
                      <div>
                        Nhiệt độ:{' '}
                        <strong
                          className={`transition-all duration-300 px-1 py-0.5 rounded ${
                            isTk293Red
                              ? 'text-white font-black'
                              : liveJitter.lastChangedField === 'temp'
                              ? 'live-highlight bg-emerald-100 text-emerald-800'
                              : 'text-[#0A4393]'
                          }`}
                        >
                          {(iotData.tk293.temperature + (isTk293Red ? 0 : liveJitter.temp)).toFixed(1)}°C
                        </strong>
                      </div>

                      <div>
                        Độ ẩm:{' '}
                        <strong
                          className={`transition-all duration-300 px-1 py-0.5 rounded ${
                            isTk293Red
                              ? 'text-white'
                              : liveJitter.lastChangedField === 'humidity'
                              ? 'live-highlight bg-emerald-100 text-emerald-800'
                              : 'text-[#0A4393]'
                          }`}
                        >
                          {Math.round(iotData.tk293.humidity + (isTk293Red ? 0 : liveJitter.humidity))}%
                        </strong>
                      </div>

                      <div>
                        Khói CO:{' '}
                        <strong
                          className={`transition-all duration-300 px-1 py-0.5 rounded ${
                            isTk293Red
                              ? 'text-white font-black'
                              : liveJitter.lastChangedField === 'smoke'
                              ? 'live-highlight bg-emerald-100 text-emerald-800'
                              : 'text-[#0A4393]'
                          }`}
                        >
                          {Math.max(0, Math.round(iotData.tk293.smokeCo + (isTk293Red ? 0 : liveJitter.smoke)))} ppm
                        </strong>
                      </div>

                      <div className="flex items-center gap-1">
                        <span>Gió:</span>
                        <Wind
                          className={`w-3.5 h-3.5 shrink-0 ${isTk293Red ? 'text-white' : 'text-[#0A4393]'} animate-spin-slow`}
                        />
                        <strong
                          className={`transition-all duration-300 px-1 py-0.5 rounded ${
                            isTk293Red
                              ? 'text-white'
                              : liveJitter.lastChangedField === 'wind'
                              ? 'live-highlight bg-emerald-100 text-emerald-800'
                              : 'text-[#0A4393]'
                          }`}
                        >
                          {Math.max(0.5, Number((iotData.tk293.windSpeed + (isTk293Red ? 0 : liveJitter.wind)).toFixed(1)))} m/s
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* Trạm 2: Trạm Thủy Văn Hồ Thượng (Đồng bộ trực tiếp với Cụm Loa Truyền Thanh Số) */}
                  <div
                    className={`p-2.5 rounded-lg border transition-all duration-300 ${
                      isHoThuongRed
                        ? 'emergency-flash text-white'
                        : 'bg-[#F4F8FD] border-[#0A4393]/20 hover:border-[#0A4393]/40'
                    }`}
                  >
                    <div className={`flex items-center justify-between font-bold ${isHoThuongRed ? 'text-white' : 'text-[#0A4393]'}`}>
                      <span className="flex items-center gap-1.5">
                        <Waves className={`w-3.5 h-3.5 ${isHoThuongRed ? 'text-white siren-wobble' : 'text-[#0A4393] animate-water-ripple'}`} />
                        <span>Trạm Thủy Văn Hồ Thượng</span>
                      </span>
                      <span className={`text-[10px] flex items-center gap-1 font-semibold ${isHoThuongRed ? 'text-rose-100' : 'text-blue-700'}`}>
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-ping"></span>
                        Radar Siêu Âm 2.4G
                      </span>
                    </div>

                    <div className={`mt-1.5 grid grid-cols-2 gap-1.5 text-[11px] ${isHoThuongRed ? 'text-rose-100' : 'text-slate-700'}`}>
                      <div>
                        Cao trình:{' '}
                        <strong className={isHoThuongRed ? 'text-white font-black' : 'text-[#0A4393]'}>
                          {iotData.hoThuong.elevation} m
                        </strong>
                      </div>

                      <div>
                        Lưu lượng xả:{' '}
                        <strong
                          className={`transition-all duration-300 px-1 py-0.5 rounded ${
                            isHoThuongRed
                              ? 'text-white'
                              : liveJitter.lastChangedField === 'discharge'
                              ? 'live-highlight bg-emerald-100 text-emerald-800'
                              : 'text-[#0A4393]'
                          }`}
                        >
                          {iotData.hoThuong.discharge > 0
                            ? Math.max(1, Math.round(iotData.hoThuong.discharge + (isHoThuongRed ? 0 : liveJitter.discharge)))
                            : 0}{' '}
                          m³/s
                        </strong>
                      </div>

                      <div>
                        Dung tích: <strong className={isHoThuongRed ? 'text-white' : 'text-[#0A4393]'}>{iotData.hoThuong.capacity}M m³</strong>
                      </div>

                      <div>
                        Tốc độ dâng:{' '}
                        <strong className={isHoThuongRed ? 'text-white font-bold' : 'text-[#0A4393]'}>
                          {iotData.hoThuong.riseRate > 0 ? `+${iotData.hoThuong.riseRate}` : iotData.hoThuong.riseRate} cm/h
                        </strong>
                      </div>
                    </div>

                    {/* Bộ chọn nhanh cao trình trực chiến để đồng bộ tức thì với Cụm Loa Truyền Thanh Số */}
                    <div className="mt-2 pt-2 border-t border-[#0A4393]/15 flex flex-wrap items-center justify-between gap-1 text-[10px]">
                      <span className={isHoThuongRed ? 'text-rose-100 font-semibold' : 'text-slate-600 font-semibold flex items-center gap-1'}>
                        <Sparkles className="w-3 h-3 text-amber-500" />
                        Đồng bộ Loa AI:
                      </span>
                      <div className="flex items-center gap-1 flex-wrap">
                        {[
                          { lvl: 216.30, label: '216.30m', desc: '216.30m (45 m³/s) — Trạng thái An toàn (Dưới Báo động I)' },
                          { lvl: 217.54, label: '217.54m', desc: '217.54m (100 m³/s) — Bắt đầu Cảnh báo Cấp 1 (BĐ I - theo TB 135/TB-TL)' },
                          { lvl: 217.85, label: '217.85m', desc: '217.85m (600 m³/s) — Xả lũ khẩn cấp Cấp 3 (BĐ III - mở 03 cửa tràn theo BC 1775/BC-CTTL)' },
                          { lvl: 218.62, label: '218.62m', desc: '218.62m (792 m³/s) — Lưu lượng xả thiết kế tràn cửa van P=1% (theo TB 131/TB-TL)' },
                        ].map((m) => (
                          <button
                            key={m.lvl}
                            type="button"
                            onClick={() => updateHoThuongElevation(m.lvl)}
                            className={`px-1.5 py-0.5 rounded font-mono font-bold transition-all cursor-pointer ${
                              Math.abs(iotData.hoThuong.elevation - m.lvl) < 0.05
                                ? 'bg-[#0A4393] text-white ring-1 ring-white shadow-xs'
                                : 'bg-white text-[#0A4393] border border-[#0A4393]/30 hover:bg-[#E6F0FA]'
                            }`}
                            title={m.desc}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Trạm 3: Hồ Ea Súp Hạ (Cấp Nước) - Nguồn sinh hoạt nghiêm ngặt */}
                  <div
                    className={`p-2.5 rounded-lg border transition-all duration-300 ${
                      isHoHaRed
                        ? 'emergency-flash text-white'
                        : 'bg-[#F4F8FD] border-[#0A4393]/20 hover:border-[#0A4393]/40'
                    }`}
                  >
                    <div className={`flex items-center justify-between font-bold ${isHoHaRed ? 'text-white' : 'text-[#0A4393]'}`}>
                      <span className="flex items-center gap-1.5">
                        <ShieldAlert className={`w-3.5 h-3.5 ${isHoHaRed ? 'text-white siren-wobble' : 'text-blue-600'}`} />
                        <span>Hồ Ea Súp Hạ (Cấp Nước)</span>
                      </span>
                      <span className={`text-[10px] font-bold ${isHoHaRed ? 'text-rose-100' : 'text-[#0A4393]'}`}>
                        Nguồn sinh hoạt
                      </span>
                    </div>

                    <div className={`mt-1.5 grid grid-cols-2 gap-1.5 text-[11px] ${isHoHaRed ? 'text-rose-100' : 'text-slate-700'}`}>
                      <div>
                        Cao trình:{' '}
                        <strong className={isHoHaRed ? 'text-white font-black' : 'text-[#0A4393]'}>
                          {iotData.hoHa.elevation ?? 196.35} m
                        </strong>
                      </div>

                      <div>
                        Lưu lượng xả:{' '}
                        <strong className={isHoHaRed ? 'text-white font-bold' : 'text-[#0A4393]'}>
                          {iotData.hoHa.discharge ?? 15} m³/s
                        </strong>
                      </div>

                      <div>
                        Dung tích:{' '}
                        <strong className={isHoHaRed ? 'text-white font-bold' : 'text-[#0A4393]'}>
                          {iotData.hoHa.capacityM ?? 8.85} / 9.25M m³ ({iotData.hoHa.capacityPct}%)
                        </strong>
                      </div>

                      <div>
                        Độ đục:{' '}
                        <strong
                          className={`transition-all duration-300 px-1 py-0.5 rounded ${
                            iotData.hoHa.turbidity > 5
                              ? 'text-amber-600 font-bold'
                              : isHoHaRed
                              ? 'text-white font-bold'
                              : liveJitter.lastChangedField === 'turbidity'
                              ? 'live-highlight bg-emerald-100 text-emerald-800'
                              : 'text-[#0A4393]'
                          }`}
                        >
                          {Math.max(1.0, Number((iotData.hoHa.turbidity + (isHoHaRed ? 0 : liveJitter.turbidity)).toFixed(1)))} NTU
                        </strong>
                      </div>

                      <div>
                        Lồng bè vi phạm:{' '}
                        <strong className={isHoHaRed ? 'text-white font-black' : 'text-[#0A4393]'}>
                          {iotData.hoHa.illegalCages}
                        </strong>
                      </div>

                      <div>
                        Trạng thái:{' '}
                        <strong className={isHoHaRed ? 'text-white font-bold' : 'text-[#0A4393]'}>
                          {iotData.hoHa.status}
                        </strong>
                      </div>

                      {/* Mini Progress Bar động dung tích nước Hồ Hạ */}
                      <div className="col-span-2 pt-0.5">
                        <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="bg-blue-600 h-1.5 rounded-full transition-all duration-500"
                            style={{ width: `${Math.min(100, iotData.hoHa.capacityPct)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Trạm 4: Hồ Trung Chuyển (IoT Thủy Sản Thôn Đoàn Kết) */}
                  <div
                    className={`p-2.5 rounded-lg border transition-all duration-300 ${
                      isHoTrungChuyenRed
                        ? 'emergency-flash text-white'
                        : 'bg-[#F4F8FD] border-[#0A4393]/20 hover:border-[#0A4393]/40'
                    }`}
                  >
                    <div className={`flex items-center justify-between font-bold ${isHoTrungChuyenRed ? 'text-white' : 'text-[#0A4393]'}`}>
                      <span className="flex items-center gap-1.5">
                        <Activity className={`w-3.5 h-3.5 ${isHoTrungChuyenRed ? 'text-white' : 'text-[#0A4393] animate-pulse'}`} />
                        <span>Hồ Trung Chuyển</span>
                      </span>
                      <span className={`text-[10px] font-normal ${isHoTrungChuyenRed ? 'text-rose-100' : 'text-slate-500'}`}>
                        IoT Thủy Sản
                      </span>
                    </div>

                    <div className={`mt-1.5 grid grid-cols-2 gap-1.5 text-[11px] ${isHoTrungChuyenRed ? 'text-rose-100' : 'text-slate-700'}`}>
                      <div>
                        Oxy hòa tan DO:{' '}
                        <strong
                          className={`transition-all duration-300 px-1 py-0.5 rounded ${
                            iotData.hoTrungChuyen.dissolvedOxygen < 4.0
                              ? 'text-white font-black'
                              : liveJitter.lastChangedField === 'do'
                              ? 'live-highlight bg-emerald-100 text-emerald-800'
                              : 'text-[#0A4393]'
                          }`}
                        >
                          {Math.max(2.0, Number((iotData.hoTrungChuyen.dissolvedOxygen + (isHoTrungChuyenRed ? 0 : liveJitter.do)).toFixed(1)))}{' '}
                          mg/L
                        </strong>
                      </div>

                      <div>
                        Độ pH:{' '}
                        <strong
                          className={`transition-all duration-300 px-1 py-0.5 rounded ${
                            isHoTrungChuyenRed
                              ? 'text-white font-bold'
                              : liveJitter.lastChangedField === 'ph'
                              ? 'live-highlight bg-emerald-100 text-emerald-800'
                              : 'text-[#0A4393]'
                          }`}
                        >
                          {Number((iotData.hoTrungChuyen.ph + (isHoTrungChuyenRed ? 0 : liveJitter.ph)).toFixed(2))}
                        </strong>
                      </div>

                      <div>
                        Nguy cơ ngập tràn:{' '}
                        <strong className={iotData.hoTrungChuyen.overflowRisk === 'Cao' ? 'text-white font-bold' : 'text-[#0A4393]'}>
                          {iotData.hoTrungChuyen.overflowRisk}
                        </strong>
                      </div>

                      <div>
                        Bờ bao: <strong className={isHoTrungChuyenRed ? 'text-white' : 'text-[#0A4393]'}>{iotData.hoTrungChuyen.dykeStatus}</strong>
                      </div>
                    </div>
                  </div>
                </div>

                {/* DÒNG FOOTER NHỊP TRUYỀN VỆ TINH */}
                <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-200 text-[10px] text-slate-500 flex items-center justify-between font-mono">
                  <span className="flex items-center gap-1 truncate">
                    <Wifi className="w-3 h-3 text-amber-600 shrink-0" />
                    <span>NASA VIIRS/MODIS &amp; Dữ liệu mô phỏng 4 trạm</span>
                  </span>
                  <span className="text-amber-800 font-bold shrink-0">Chế độ Demo</span>
                </div>
              </div>
            </section>
          )}

          {/* NỘI DUNG 2: TAB ẨN MÔ PHỎNG IoT VỚI CHỈ SỐ ĐO LƯỜNG THỰC TẾ (CHỈ CÁN BỘ QUẢN LÝ / ADMIN) */}
          {canAccessIoT && telemetryTab === 'SIMULATOR' && (
            <div className="flex-1">
              <IoTSimulatorTab
                currentData={iotData}
                onUpdateData={(nextData) => setIotData(nextData, { broadcast: true })}
                isOpen={true}
                onToggle={() => setTelemetryTab('LIVE')}
              />
            </div>
          )}
        </div>
        )}
      </main>
      </div>
      )}

      {/* MODAL NGUỒN DỮ LIỆU & KIỂM ĐỊNH KHOA HỌC */}
      {showScientificModal && (
        <div
          className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowScientificModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="scientific-validation-modal-title"
        >
          <div
            className="bg-white border-2 border-[#0A4393] rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden text-slate-800 animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div className="bg-[#0A4393] text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-white shrink-0" />
                <h3
                  id="scientific-validation-modal-title"
                  className="text-xs sm:text-sm font-bold uppercase tracking-wide font-mono"
                >
                  Nguồn Dữ Liệu & Kiểm Định Khoa Học
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowScientificModal(false)}
                className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/30 flex items-center justify-center text-white transition-colors"
                aria-label="Đóng cửa sổ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Nội dung chi tiết kiểm định */}
            <div className="p-4 space-y-3.5 text-xs leading-relaxed">
              {/* 1. NASA FIRMS */}
              <div className="p-3 rounded-xl bg-[#F4F8FD] border border-[#0A4393]/25">
                <div className="flex items-center gap-2 font-bold text-[#0A4393] text-xs sm:text-sm mb-1.5">
                  <Satellite className="w-4 h-4 text-[#0A4393] shrink-0" />
                  <span>1. Dữ liệu Ảnh nhiệt Vệ tinh & Cảnh báo Cháy rừng</span>
                </div>
                <p className="text-slate-700">
                  Dữ liệu ảnh nhiệt được thu nhận từ hệ thống vệ tinh{' '}
                  <strong className="text-[#0A4393]">NASA FIRMS (VIIRS 375m / MODIS 1km)</strong>, tích hợp
                  đối sánh đa tầng với mạng lưới cảm biến IoT LoRaWAN đo nhiệt độ, độ ẩm và nồng độ khói CO
                  trực chiến tại <strong className="text-[#0A4393]">Lâm phần Tiểu khu 293</strong> (vùng rừng
                  khộp trọng điểm xã Ea Súp).
                </p>
              </div>

              {/* 2. MIKE FLOOD */}
              <div className="p-3 rounded-xl bg-[#F4F8FD] border border-[#0A4393]/25">
                <div className="flex items-center gap-2 font-bold text-[#0A4393] text-xs sm:text-sm mb-1.5">
                  <Waves className="w-4 h-4 text-[#0A4393] shrink-0" />
                  <span>2. Dữ liệu Ngập lụt Hạ du & Thủy văn Hồ chứa</span>
                </div>
                <p className="text-slate-700">
                  Dữ liệu ngập lụt hạ du và kịch bản vận hành điều tiết nước Hồ Ea Súp Thượng, Hồ Ea Súp Hạ,
                  Hồ Trung Chuyển được chuẩn hóa từ{' '}
                  <strong className="text-[#0A4393]">
                    Báo cáo chuyên đề Mô hình thủy lực 2 chiều MIKE FLOOD (tích hợp MIKE 11 + MIKE 21 FM)
                  </strong>{' '}
                  đã được hiệu chỉnh và kiểm định thực tế qua{' '}
                  <strong className="text-rose-700 bg-rose-50 px-1 py-0.5 rounded border border-rose-200">
                    trận lũ lịch sử tháng 8/2022 và tháng 7/2023
                  </strong>{' '}
                  trên lưu vực sông Ea Súp.
                </p>
              </div>

              {/* 3. Đồng bộ Reactive State */}
              <div className="px-3 py-2 rounded-lg bg-[#E6F0FA] border border-[#0A4393]/30 text-[11px] font-mono text-[#0A4393] flex items-center justify-between">
                <span>Trạng thái đồng bộ Global Store:</span>
                <span className="font-bold">● Khớp 100% Thời gian thực (Hồ Thượng {iotData.hoThuong.elevation}m)</span>
              </div>
            </div>

            {/* Footer Modal */}
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowScientificModal(false)}
                className="px-4 py-1.5 rounded-lg bg-[#0A4393] hover:bg-[#083576] text-white text-xs font-mono font-bold shadow-sm transition-colors"
              >
                Đã hiểu & Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NÚT NỔI BÁO TIN ĐÃ ĐƯỢC CHUYỂN SANG GÓC DƯỚI BÊN TRÁI BẢN ĐỒ CẠNH NÚT KIỂM TRA VỊ TRÍ THEO YÊU CẦU (ẢNH 3) */}

      {/* MODAL BÁO TIN THIÊN TAI CỘNG ĐỒNG & TỔ XUNG KÍCH PCTT 20 THÔN BUÔN */}
      {showCommunityReportModal && (
        <div
          className="fixed inset-0 z-[9999] bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowCommunityReportModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="community-report-modal-title"
        >
          <div
            className="bg-white border-2 border-[#0A4393] rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden text-slate-800 max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-rose-600 text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-white shrink-0" />
                <div>
                  <h3
                    id="community-report-modal-title"
                    className="text-xs sm:text-sm font-bold uppercase tracking-wide font-mono"
                  >
                    Báo Tin Hiện Trường Gửi Cán Bộ & Admin (Gửi Ảnh & GPS)
                  </h3>
                  <p className="text-[10px] text-rose-100 font-mono">
                    Kênh gửi thông tin hiện trường từ tài khoản Khách trực tiếp đến Cán bộ quản lý & Admin xã Ea Súp
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCommunityReportModal(false)}
                className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/30 flex items-center justify-center text-white transition-colors"
                aria-label="Đóng cửa sổ báo tin"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body Form */}
            <form onSubmit={handleSubmitCommunityReport} className="p-4 space-y-3 overflow-y-auto text-xs font-mono">
              {reportSuccessMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-400 text-emerald-900 font-bold flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{reportSuccessMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold text-[#0A4393] uppercase mb-1">
                    1. Thôn / Buôn xảy ra sự cố (20 thôn buôn)
                  </label>
                  <select
                    value={reportVillage}
                    onChange={(e) => {
                      setReportVillage(e.target.value);
                      setReportSender(`Tổ xung kích PCTT ${e.target.value}`);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#0A4393]/40 bg-[#F4F8FD] text-slate-900 font-bold text-xs"
                  >
                    {EASUP_VILLAGES.map((v) => (
                      <option key={v} value={v}>
                        {v} (Cao độ +{VILLAGE_DISASTER_PROFILES[v]?.avgElevationM ?? 178}m)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-[#0A4393] uppercase mb-1">
                    2. Loại hình thiên tai / sự cố
                  </label>
                  <select
                    value={reportType}
                    onChange={(e) =>
                      setReportType(e.target.value as CommunityDisasterReport['incidentType'])
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#0A4393]/40 bg-[#F4F8FD] text-slate-900 font-bold text-xs"
                  >
                    <option value="FLOOD">🌊 Ngập lụt / Nước dâng tràn đường</option>
                    <option value="LANDSLIDE">⛰️ Sạt lở bờ suối / Kênh chính</option>
                    <option value="FOREST_FIRE">🔥 Khói cháy rừng (Tiểu khu 293)</option>
                    <option value="CAGE_VIOLATION">⛔ Lồng bè xâm phạm Hồ Ea Súp Hạ</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold text-[#0A4393] uppercase mb-1">
                    3. Đơn vị / Người gửi báo cáo
                  </label>
                  <input
                    type="text"
                    value={reportSender}
                    onChange={(e) => setReportSender(e.target.value)}
                    placeholder="VD: Tổ xung kích PCTT Thôn Đoàn Kết"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#0A4393]/35 bg-white text-slate-900 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-[#0A4393] uppercase mb-1">
                    4. Định vị tọa độ GPS hiện trường
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      readOnly
                      value={`${reportLat.toFixed(5)}, ${reportLng.toFixed(5)}`}
                      className="flex-1 px-2 py-1.5 rounded-lg border border-[#0A4393]/30 bg-slate-100 text-[#0A4393] font-bold text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={handleGetReportGps}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0A4393] hover:bg-[#083576] text-white font-bold text-[10px] flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Crosshair className={`w-3.5 h-3.5 ${isGettingReportGps ? 'animate-spin' : ''}`} />
                      <span>{isGettingReportGps ? 'Đang lấy...' : 'Lấy GPS'}</span>
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[#0A4393] uppercase mb-1">
                  5. Đính kèm ảnh hiện trường (Ngập lụt, sạt lở bờ suối, khói cháy rừng)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="px-3 py-1.5 rounded-lg border border-dashed border-[#0A4393] bg-[#F4F8FD] hover:bg-[#E6F0FA] text-[#0A4393] font-bold text-[11px] flex items-center gap-1.5 cursor-pointer">
                    <Camera className="w-3.5 h-3.5" />
                    <span>Chụp ảnh / Chọn ảnh hiện trường</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleReportImageUpload}
                      className="hidden"
                    />
                  </label>
                  {reportImagePreview && (
                    <span className="text-[10px] text-emerald-700 font-bold">
                      ✓ Đã đính kèm ảnh hiện trường
                    </span>
                  )}
                </div>
                {reportImagePreview && (
                  <div className="mt-2 relative w-32 h-20 rounded-lg overflow-hidden border border-[#0A4393]/30">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={reportImagePreview}
                      alt="Ảnh hiện trường thiên tai"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[#0A4393] uppercase mb-1">
                  6. Mô tả chi tiết tình hình hiện trường
                </label>
                <textarea
                  rows={2}
                  value={reportDesc}
                  onChange={(e) => setReportDesc(e.target.value)}
                  placeholder="Mô tả mực nước ngập, vị trí sạt lở bờ suối hoặc hướng khói cháy rừng để Ban Chỉ huy xã điều lực lượng ứng cứu..."
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#0A4393]/35 bg-white text-slate-900 text-xs"
                />
              </div>

              <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCommunityReportModal(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 font-bold text-xs"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Gửi báo cáo hiện trường cho Cán bộ & Admin</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Nút Quay lại đầu trang */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-5 right-5 z-[590] p-3 rounded-full bg-[#0A4393] hover:bg-[#14532D] text-white shadow-lg border border-white/30 cursor-pointer transition-all"
          title="Quay lại đầu trang"
          aria-label="Quay lại đầu trang"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}

      {/* Thông báo xin quyền truy cập định vị GPS khi mới vào trang */}
      <GeolocationPromptModal />

      {/* Modal Mô phỏng tin nhắn Zalo ZNS & Cấu hình Webhook */}
      <ZaloPreviewModal
        isOpen={showZaloPreviewModal}
        onClose={() => setShowZaloPreviewModal(false)}
        areaLabel={
          isTk293Red
            ? 'Tiểu khu 293 & Thôn 8, xã Ea Súp'
            : `Hồ Ea Súp Thượng & Hạ du (${hydraulicModel.affectedVillages.length || 20} thôn buôn)`
        }
        severityLabel={isAnyRedAlert ? 'Khẩn cấp' : isHoThuongYellow ? 'Trung bình / Theo dõi' : 'Thông tin định kỳ'}
        descText={`TK-293: ${iotData.tk293.temperature}°C, ẩm ${iotData.tk293.humidity}%; Hồ Thượng: ${iotData.hoThuong.elevation}m, xả ${iotData.hoThuong.discharge} m³/s.`}
        guideText="Theo dõi thông tin từ UBND xã Ea Súp, hạn chế đốt thực bì và chủ động kê cao tài sản vùng trũng khi có mưa lớn."
      />
      <ZaloWebhookConfigModal
        isOpen={showZaloWebhookModal}
        onClose={() => setShowZaloWebhookModal(false)}
      />

      {/* 4. Footer Thông Tin Đề Tài */}
      <footer className="bg-gradient-to-r from-[#0A4393] to-[#14532D] border-t border-[#083576] py-3.5 px-4 text-center text-xs text-white font-mono">
        <p className="font-bold">
          ĐỀ TÀI NGHIÊN CỨU KHOA HỌC KỸ THUẬT • TRƯỜNG THPT EA SÚP, TỈNH ĐẮK LẮK
        </p>
        <p className="mt-0.5 text-[11px] text-blue-100">
          Nhóm thực hiện: Lê Trần Bảo Trân (10a1) - Lê Phương Trang (10a3) TRƯỜNG THPT EA SÚP
        </p>
      </footer>
    </div>
  );
};
