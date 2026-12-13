'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Bot, Send, X, Sparkles, Box, MessageCircle } from 'lucide-react';
import { useTelemetryStore } from '@/services/telemetryStore';
import { EASUP_VILLAGES } from '@/data/administrative_boundaries';
import {
  VILLAGE_DISASTER_PROFILES,
  getVillageScenarioImpact,
} from '@/data/village_disaster_profiles';

interface ChatMessage {
  id: string;
  sender: 'USER' | 'BOT';
  text: string;
  time: string;
  actionButton?: { label: string; onClickType: 'OPEN_3D' };
}

interface EaSupChatbotWidgetProps {
  onOpen3DModel: () => void;
}

const QUICK_QUESTIONS = [
  'Tình hình Hồ Thượng & Hồ Hạ hiện tại?',
  'Tiểu khu 293 có nguy cơ cháy rừng không?',
  'Điểm sơ tán Thôn Đoàn Kết & Thôn 8?',
  'Ngưỡng xả lũ báo động là bao nhiêu?',
  'Mở mô hình 3D thủy văn Ea Súp',
];

export const EaSupChatbotWidget: React.FC<EaSupChatbotWidgetProps> = ({ onOpen3DModel }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const { iotData, hydraulicModel, scenarioId } = useTelemetryStore();
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'BOT',
      text: 'Xin chào! Tôi là Trợ lý AI Thủy văn & Phòng chống Thiên tai xã Ea Súp. Bạn có thể hỏi tôi về mực nước Hồ Thượng/Hồ Hạ, nguy cơ cháy rừng TK-293, điểm sơ tán 20 thôn buôn hoặc mở Mô hình 3D.',
      time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  const generateReply = (query: string): { text: string; actionButton?: { label: string; onClickType: 'OPEN_3D' } } => {
    const q = query.toLowerCase().trim();

    if (q.includes('3d') || q.includes('mô hình') || q.includes('địa hình')) {
      return {
        text: `Bạn có thể xem trực tiếp Mô hình 3D Địa hình & Thủy văn Ea Súp (đập Hồ Thượng ${iotData.hoThuong.elevation}m, xả ${iotData.hoThuong.discharge} m³/s, đồi rừng TK-293 và vùng ngập hạ du). Nhấn nút bên dưới để mở ngay:`,
        actionButton: { label: 'Mở Mô hình 3D ngay', onClickType: 'OPEN_3D' },
      };
    }

    // Kiểm tra tên thôn buôn cụ thể trong 20 thôn buôn
    const matchedVillage = EASUP_VILLAGES.find((v) => q.includes(v.toLowerCase()));
    if (matchedVillage) {
      const profile = VILLAGE_DISASTER_PROFILES[matchedVillage];
      const impact = getVillageScenarioImpact(matchedVillage, hydraulicModel);
      return {
        text: `Thông tin ${matchedVillage}: Cao độ trung bình +${profile?.avgElevationM ?? '--'}m (${profile?.terrainNote ?? ''}). Trạng thái hiện tại (${hydraulicModel.code}): ${
          impact.statusLevel === 'CRITICAL'
            ? `BÁO ĐỘNG ĐỎ (ảnh hưởng ~${impact.affectedHouseholds} hộ)`
            : impact.statusLevel === 'WARNING'
            ? `CẢNH BÁO NGẬP (ảnh hưởng ~${impact.affectedHouseholds} hộ)`
            : 'AN TOÀN'
        }. Điểm sơ tán an toàn gần nhất: ${profile?.evacuationPoint} (cao độ +${profile?.evacuationElevationM}m, cách ${profile?.evacuationDistanceKm} km).`,
      };
    }

    if (q.includes('sơ tán') || q.includes('thôn') || q.includes('buôn')) {
      return {
        text: `Khi Hồ Thượng xả lũ ≥ 100 m³/s, các thôn vùng trũng hạ du cần lưu ý gồm: Thôn Đoàn Kết (sơ tán về Trường THCS Lê Quý Đôn +187.2m), Thôn 5, Thôn 6, Thôn 7, Thôn 8, Thôn 9, Thôn 10, Thôn 11 và Thôn Bình Lợi. Hãy nhập tên thôn cụ thể (ví dụ "Thôn 8") để tôi tra điểm sơ tán chi tiết!`,
      };
    }

    if (q.includes('cháy') || q.includes('293') || q.includes('rừng') || q.includes('nhiệt')) {
      const isFire = iotData.tk293.temperature > 45 || iotData.tk293.smokeCo > 50;
      return {
        text: `Lâm phần Tiểu khu 293 hiện ghi nhận: Nhiệt độ ${iotData.tk293.temperature}°C, Độ ẩm ${iotData.tk293.humidity}%, Khói CO ${iotData.tk293.smokeCo} ppm, Gió ${iotData.tk293.windSpeed} m/s. Trạng thái: ${
          isFire
            ? '🚨 CẢNH BÁO ĐỎ (vượt ngưỡng 45°C hoặc 50 ppm khói CO)!'
            : 'Ổn định (chưa vượt ngưỡng cháy rừng).'
        }`,
      };
    }

    if (q.includes('ngưỡng') || q.includes('báo động') || q.includes('xả lũ') || q.includes('mốc')) {
      return {
        text: `Các mốc vận hành thực tế Hồ Ea Súp Thượng:
• 216.30m (45 m³/s): An toàn (điều tiết nhẹ).
• 217.54m (100 m³/s): Bắt đầu Báo động I (TB 135/TB-TL).
• 217.58m (350 m³/s): Báo động II (mở 02 cửa tràn).
• 217.85m (600 m³/s): Báo động III khẩn cấp (mở 03 cửa tràn - BC 1775).
• 218.62m (792 m³/s): Lưu lượng thiết kế tràn cửa van P=1%.`,
      };
    }

    if (q.includes('hồ') || q.includes('thượng') || q.includes('hạ') || q.includes('mực nước') || q.includes('trung chuyển')) {
      return {
        text: `Số liệu thủy văn hiện tại (${scenarioId === 'NONE' ? 'Vận hành bình thường' : hydraulicModel.code}):
• Hồ Thượng: Z = ${iotData.hoThuong.elevation}m, Xả Q = ${iotData.hoThuong.discharge} m³/s, Dung tích ${iotData.hoThuong.capacity}M m³, Dâng ${iotData.hoThuong.riseRate >= 0 ? `+${iotData.hoThuong.riseRate}` : iotData.hoThuong.riseRate} cm/h.
• Hồ Hạ (Cấp nước): Độ đục ${iotData.hoHa.turbidity} NTU, Dung tích ${iotData.hoHa.capacityPct}%, Lồng bè vi phạm: ${iotData.hoHa.illegalCages} (TUYỆT ĐỐI CẤM nuôi lồng bè).
• Hồ Trung Chuyển: Oxy DO ${iotData.hoTrungChuyen.dissolvedOxygen} mg/L, pH ${iotData.hoTrungChuyen.ph}.
• Hạ du Ea Súp: MBL ${hydraulicModel.mblEaSup}m, Tổng ngập ${hydraulicModel.totalFloodedAreaHa} ha (${hydraulicModel.affectedHouseholds} hộ).`,
      };
    }

    if (q.includes('đo đất') || q.includes('diện tích') || q.includes('sào')) {
      return {
        text: `Để đo diện tích đất trên bản đồ, bạn bấm vào nút "Đo Đất" (biểu tượng cây thước) ở góc dưới bên trái bản đồ vệ tinh. Hệ thống hỗ trợ: (1) Chấm điểm trực tiếp trên ảnh vệ tinh và (2) Đi bộ đo bằng GPS, tự động quy đổi ra m², Sào Tây Nguyên (1 Sào = 1.000 m²), Ha và xuất file GeoJSON/KML/PNG.`,
      };
    }

    return {
      text: `Tôi đã ghi nhận câu hỏi "${query}". Hiện Hồ Ea Súp Thượng đang ở cao trình ${iotData.hoThuong.elevation}m (xả ${iotData.hoThuong.discharge} m³/s), Tiểu khu 293 ở mức ${iotData.tk293.temperature}°C. Bạn có thể bấm một trong các câu hỏi gợi ý bên dưới để xem chi tiết nhanh nhé!`,
    };
  };

  const handleSend = (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (!content) return;

    const nowStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'USER',
      text: content,
      time: nowStr,
    };

    const reply = generateReply(content);
    const botMsg: ChatMessage = {
      id: `b-${Date.now() + 1}`,
      sender: 'BOT',
      text: reply.text,
      time: nowStr,
      actionButton: reply.actionButton,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    if (!textToSend) setInput('');
  };

  return (
    <div className="fixed bottom-4 right-4 z-[9500] font-sans">
      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="px-3.5 py-2.5 rounded-full bg-gradient-to-r from-[#0A4393] to-[#15803D] hover:brightness-110 text-white shadow-xl border-2 border-white/80 flex items-center gap-2 text-xs font-bold cursor-pointer transition-transform active:scale-95"
          title="Mở Trợ lý AI Chatbot Ea Súp"
        >
          <MessageCircle className="w-4 h-4 shrink-0" />
          <span>Trợ lý AI</span>
        </button>
      ) : (
        <div className="w-[330px] sm:w-[370px] max-w-[calc(100vw-24px)] h-[460px] max-h-[80vh] bg-white border-2 border-[#0A4393] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-[#0A4393] to-[#15803D] text-white px-3.5 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-white/15">
                <Bot className="w-4 h-4 text-emerald-300" />
              </div>
              <div>
                <div className="text-xs font-extrabold flex items-center gap-1">
                  <span>Trợ lý AI Ea Súp</span>
                  <Sparkles className="w-3 h-3 text-amber-300" />
                </div>
                <div className="text-[10px] text-blue-100">
                  Đồng bộ số liệu Thủy văn &amp; Lâm nghiệp
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-lg hover:bg-white/20 text-white cursor-pointer"
              aria-label="Đóng Chatbot"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 p-3 space-y-2.5 overflow-y-auto bg-[#F4F8FD] text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender === 'USER' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] px-3 py-2 rounded-xl whitespace-pre-line leading-relaxed shadow-2xs ${
                    m.sender === 'USER'
                      ? 'bg-[#0A4393] text-white rounded-br-none'
                      : 'bg-white text-slate-800 border border-[#0A4393]/15 rounded-bl-none'
                  }`}
                >
                  <div>{m.text}</div>
                  {m.actionButton?.onClickType === 'OPEN_3D' && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpen3DModel();
                        setIsOpen(false);
                      }}
                      className="mt-2 px-3 py-1.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white font-bold text-[11px] flex items-center gap-1.5 cursor-pointer"
                    >
                      <Box className="w-3.5 h-3.5" />
                      <span>{m.actionButton.label}</span>
                    </button>
                  )}
                </div>
                <span className="text-[9px] text-slate-400 mt-0.5 px-1">{m.time}</span>
              </div>
            ))}
          </div>

          {/* Quick questions */}
          <div className="px-2.5 py-1.5 bg-white border-t border-slate-200 flex gap-1.5 overflow-x-auto">
            {QUICK_QUESTIONS.map((qq) => (
              <button
                key={qq}
                type="button"
                onClick={() => handleSend(qq)}
                className="px-2 py-1 rounded-full bg-[#F0F5FC] hover:bg-[#E1EFFF] border border-[#0A4393]/20 text-[#0A4393] text-[10px] font-semibold whitespace-nowrap cursor-pointer shrink-0"
              >
                {qq}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-2 bg-white border-t border-slate-200 flex items-center gap-1.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi về mực nước, TK-293, điểm sơ tán..."
              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs focus:border-[#0A4393] outline-none"
            />
            <button
              type="submit"
              className="p-2 rounded-lg bg-[#0A4393] hover:bg-[#083576] text-white cursor-pointer shrink-0"
              aria-label="Gửi tin nhắn"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

