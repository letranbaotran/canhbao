'use client';

import React from 'react';
import {
  BookOpen,
  HelpCircle,
  Map as MapIcon,
  BellRing,
  Activity,
  Users,
  ShieldAlert,
  Info,
  CheckCircle2,
  Cpu,
  AlertCircle,
} from 'lucide-react';
import type { EcosystemSectionId } from './NavigationBar';

interface GuidePanelProps {
  onNavigate: (section: EcosystemSectionId) => void;
}

export const GuideAndHelpPanel: React.FC<GuidePanelProps> = ({ onNavigate }) => {
  return (
    <section className="space-y-4">
      <div className="bg-white border border-[#0A4393]/20 rounded-xl p-4 sm:p-5 shadow-sm">
        <h2 className="text-base sm:text-lg font-extrabold text-[#0A4393] flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-[#14532D]" />
          <span>HƯỚNG DẪN SỬ DỤNG & ỨNG PHÓ THIÊN TAI</span>
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 mt-1">
          Tài liệu ngắn gọn, dễ hiểu giúp người dân, học sinh và cán bộ thao tác nhanh trên điện thoại và máy tính.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
        <div className="bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm space-y-2">
          <h3 className="font-bold text-[#0A4393] flex items-center gap-2 text-sm sm:text-base">
            <MapIcon className="w-4 h-4" />
            <span>1. Hướng dẫn xem Bản đồ Giám sát</span>
          </h3>
          <ul className="list-disc list-inside space-y-1.5 text-slate-700 leading-relaxed">
            <li>Chọn nền bản đồ (Vệ tinh, Bản đồ, Địa hình) ở góc trên bản đồ.</li>
            <li>Bật/tắt các lớp vệ tinh (Ảnh vệ tinh tự nhiên, Điểm ảnh nhiệt NASA FIRMS, Bản đồ ngập lụt) và lớp KML thủy văn/rừng.</li>
            <li>Nhấn trực tiếp vào các biểu tượng Hồ Thượng, Hồ Hạ, Hồ Trung Chuyển, Tiểu khu 293 hoặc các thôn để xem thông tin chi tiết và mức cảnh báo.</li>
            <li>Dùng nút thước <strong>Đo Đất</strong> ở góc dưới trái để chấm điểm trên ảnh vệ tinh hoặc đi bộ đo diện tích GPS (quy đổi m², Sào Tây Nguyên, Ha).</li>
          </ul>
          <button
            type="button"
            onClick={() => onNavigate('map')}
            className="mt-1 px-3 py-1.5 rounded-lg bg-[#0A4393] text-white text-xs font-bold cursor-pointer"
          >
            Mở Bản đồ ngay →
          </button>
        </div>

        <div className="bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm space-y-2">
          <h3 className="font-bold text-[#0A4393] flex items-center gap-2 text-sm sm:text-base">
            <BellRing className="w-4 h-4 text-rose-600" />
            <span>2. Hướng dẫn đọc Mức Cảnh báo</span>
          </h3>
          <div className="space-y-2">
            <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
              <strong>Màu Xanh (An toàn / Thấp):</strong> Các chỉ số nằm trong ngưỡng bình thường, hồ chứa vận hành điều tiết ổn định.
            </div>
            <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
              <strong>Màu Vàng (Cảnh báo Cấp 1 / Trung bình):</strong> Bắt đầu có biến động (Hồ Thượng đạt 217.54m / xả 100 m³/s hoặc độ ẩm rừng giảm thấp). Cần theo dõi sát.
            </div>
            <div className="p-2 rounded-lg bg-rose-50 border border-rose-300 text-rose-900">
              <strong>Màu Đỏ (Khẩn cấp / Cao - Rất cao):</strong> Xả lũ khẩn cấp (≥ 600 m³/s) hoặc vượt ngưỡng cháy rừng. Chỉ phát lệnh sơ tán toàn xã khi cán bộ có thẩm quyền xác minh.
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm space-y-2">
          <h3 className="font-bold text-[#14532D] flex items-center gap-2 text-sm sm:text-base">
            <Activity className="w-4 h-4" />
            <span>3. Hướng dẫn xem Thông tin Trạm & Phân tích AI</span>
          </h3>
          <ul className="list-disc list-inside space-y-1.5 text-slate-700 leading-relaxed">
            <li>Vào mục <strong>Dữ liệu quan trắc</strong> để xem 4 trạm trọng điểm, lọc theo 1h/6h/24h/7d và so sánh bất thường.</li>
            <li>Vào mục <strong>Phân tích AI</strong> để xem mô hình đa biến đánh giá cháy rừng & thủy văn (lưu ý rõ phần thử nghiệm và phần đã kiểm định).</li>
          </ul>
          <button
            type="button"
            onClick={() => onNavigate('iot')}
            className="mt-1 px-3 py-1.5 rounded-lg bg-[#14532D] text-white text-xs font-bold cursor-pointer"
          >
            Xem Trung tâm Quan trắc →
          </button>
        </div>

        <div className="bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm space-y-2">
          <h3 className="font-bold text-rose-700 flex items-center gap-2 text-sm sm:text-base">
            <Users className="w-4 h-4" />
            <span>4. Hướng dẫn Báo cáo Sự cố & Trợ giúp</span>
          </h3>
          <ul className="list-disc list-inside space-y-1.5 text-slate-700 leading-relaxed">
            <li>Người dân nhấn nút xanh <strong>Chế độ Người dân</strong> trên thanh menu để dùng giao diện chữ lớn.</li>
            <li>Chọn đúng thôn/buôn, mô tả sự cố và đính kèm ảnh (nếu có). Sau khi gửi, báo cáo sẽ ở trạng thái <em>Chưa xác minh</em> để cán bộ xã kiểm tra.</li>
            <li>Liên hệ khẩn cấp Ban Chỉ huy PCTT & TKCN xã Ea Súp hoặc Trưởng thôn khi có tình huống đe dọa tính mạng.</li>
          </ul>
          <button
            type="button"
            onClick={() => onNavigate('citizen')}
            className="mt-1 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
          >
            Mở Chế độ Người dân →
          </button>
        </div>
      </div>

      <div className="bg-[#F0F5FC] border border-[#0A4393]/20 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-[#0A4393] font-bold">
          <HelpCircle className="w-4 h-4 shrink-0" />
          <span>Cần hỗ trợ nhanh khi sử dụng trên điện thoại?</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate('overview')}
            className="px-3 py-1.5 rounded-lg bg-white border border-[#0A4393]/30 text-[#0A4393] font-bold cursor-pointer"
          >
            Về Trang Tổng quan
          </button>
          <button
            type="button"
            onClick={() => onNavigate('docs')}
            className="px-3 py-1.5 rounded-lg bg-[#0A4393] text-white font-bold cursor-pointer"
          >
            Xem Tài liệu Nghiên cứu
          </button>
        </div>
      </div>
    </section>
  );
};

export const AboutProjectPanel: React.FC = () => {
  return (
    <section className="space-y-4">
      <div className="bg-gradient-to-r from-[#0A4393] to-[#14532D] text-white rounded-xl p-5 shadow-md">
        <div className="text-xs font-bold uppercase tracking-wider text-blue-200 mb-1">
          HỒ SƠ KHOA HỌC & KIẾN TRÚC HỆ THỐNG
        </div>
        <h2 className="text-lg sm:text-xl font-black">
          TRUNG TÂM ĐIỀU HÀNH CẢNH BÁO SỚM THIÊN TAI & GIÁM SÁT RỪNG XÃ EA SÚP
        </h2>
        <p className="text-xs sm:text-sm text-blue-100 mt-1.5 leading-relaxed">
          Hệ sinh thái tích hợp WebGIS (Leaflet + lớp phủ KML/GeoJSON + NASA GIBS/FIRMS), mô phỏng thủy lực 2D MIKE FLOOD theo 11 mốc thực tế Chi nhánh Thủy lợi Ea Súp, phân tích đa biến thử nghiệm và giao diện phục vụ cộng đồng 20 thôn, buôn xã Ea Súp, tỉnh Đắk Lắk.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs sm:text-sm">
        <div className="bg-white border border-emerald-200 rounded-xl p-4 shadow-sm space-y-2.5">
          <h3 className="font-extrabold text-[#14532D] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>Các chức năng phần mềm đã hoàn thiện & hoạt động</span>
          </h3>
          <ul className="list-disc list-inside space-y-1.5 text-slate-700 leading-relaxed">
            <li><strong>Bản đồ WebGIS đa lớp:</strong> Nền Vệ tinh/Bản đồ/Địa hình, lớp ảnh NASA GIBS, lớp điểm nhiệt FIRMS, lớp ranh giới & thủy văn KML, công cụ Đo Đất Geodesic & GPS thực địa.</li>
            <li><strong>Mô phỏng Thủy văn 11 mốc:</strong> Nội suy hai chiều Cao trình ($Z$) ↔ Lưu lượng xả ($Q$) ↔ Dung tích ($W$) Hồ Ea Súp Thượng & Hồ Ea Súp Hạ khớp số liệu Chi nhánh Thủy lợi Ea Súp.</li>
            <li><strong>Module Phân tích AI thử nghiệm:</strong> Đánh giá nguy cơ cháy rừng đa biến (Nhiệt độ, Ẩm, Mưa, Gió, Điểm nóng, Lịch sử) & phân tích xu hướng thủy văn.</li>
            <li><strong>Trung tâm Cảnh báo & Chế độ Người dân:</strong> Quy trình phân quyền 5 tầng ABAC, tách biệt báo cáo chưa xác minh và cảnh báo đã phê duyệt, xuất báo cáo CSV/PDF.</li>
            <li><strong>Loa Truyền Thanh Số & Radio:</strong> Trình phát giọng đọc AI (An Nhiên) và luồng Radio VOV/Đắk Lắk.</li>
          </ul>
        </div>

        <div className="bg-white border border-amber-200 rounded-xl p-4 shadow-sm space-y-2.5">
          <h3 className="font-extrabold text-amber-900 flex items-center gap-2">
            <Cpu className="w-4 h-4" />
            <span>Hạng mục cần Phần cứng IoT hoặc API bên ngoài để vận hành thực tế</span>
          </h3>
          <ul className="list-disc list-inside space-y-1.5 text-slate-700 leading-relaxed">
            <li><strong>Cảm biến IoT thực địa:</strong> Cần lắp đặt phần cứng LoRaWAN / 4G thực tế tại Tiểu khu 293 (nhiệt, ẩm, khói CO) và Radar đo mực nước tại Hồ Thượng/Hồ Hạ để thay thế dữ liệu mô phỏng hiện tại.</li>
            <li><strong>API Dữ liệu Thời gian thực:</strong> Khóa API NASA FIRMS chính thức, trạm đo mưa tự động lưu vực và kết nối MQTT Broker/PostgreSQL PostGIS trên máy chủ VPS (`canhbao.easupso.com`).</li>
            <li><strong>Mô hình ML huấn luyện dài hạn:</strong> Cần chuỗi dữ liệu lịch sử cháy rừng & thủy văn nhiều năm tại Ea Súp để huấn luyện, kiểm định chéo thay cho mô hình đa biến thử nghiệm hiện nay.</li>
            <li><strong>Cảnh báo đa kênh SMS/Zalo OA/Telegram:</strong> Cần cấu hình token & định danh cơ quan chủ quản ở backend khi triển khai chính thức.</li>
          </ul>
          <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Mọi số liệu quan trắc hiển thị ở chế độ tĩnh (như trên GitHub Pages) đều được gắn nhãn <strong>MÔ PHỎNG / DEMO</strong> để đảm bảo tính trung thực khoa học.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};

