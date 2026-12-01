'use client';

import React from 'react';
import { BookOpen, Layers, ShieldCheck, AlertTriangle } from 'lucide-react';

export const ResearchDocumentationPanel: React.FC = () => {
  const sections = [
    {
      title: '1. Giới thiệu',
      body: 'EASUP RESEARCH là nền tảng nghiên cứu khoa học ứng dụng trí tuệ nhân tạo (AI), WebGIS và mô hình thủy văn nhằm phân tích dữ liệu môi trường, giám sát rừng khộp Tiểu khu 293 và hỗ trợ cảnh báo sớm thiên tai tại xã Ea Súp, tỉnh Đắk Lắk.',
    },
    {
      title: '2. Vấn đề nghiên cứu',
      body: 'Xã Ea Súp chịu tác động kép của cháy rừng mùa khô tại vùng rừng khộp và ngập lụt hạ du lưu vực sông Ea Súp khi hồ chứa xả lũ. Việc chỉ dựa vào ngưỡng nhiệt độ đơn lẻ hoặc thiếu cơ chế xác minh cảnh báo dễ gây báo động sai hoặc chậm trễ truyền tin tới người dân.',
    },
    {
      title: '3. Mục tiêu nghiên cứu',
      body: 'Xây dựng quy trình khép kín từ thu thập – chuẩn hóa dữ liệu, thử nghiệm mô hình AI đa biến (Forest AI & Hydro AI), trực quan hóa WebGIS, đến quy trình xác minh cảnh báo 7 bước và gửi thông báo có kiểm soát tới người dân.',
    },
    {
      title: '4. Câu hỏi nghiên cứu',
      body: '(1) Việc kết hợp đa biến khí tượng (nhiệt độ, độ ẩm, mưa, gió) với điểm nóng vệ tinh có cải thiện khả năng phân tách nguy cơ cháy rừng so với ngưỡng nhiệt cố định hay không? (2) Làm thế nào để kết hợp phân tích AI với quy trình xác minh của cán bộ nhằm hạn chế cảnh báo giả?',
    },
    {
      title: '5. Giả thuyết khoa học',
      body: 'Mô hình tổ hợp đa biến (Random Forest / Gradient Boosting thử nghiệm) kết hợp tiền xử lý dữ liệu sạch và quy trình phê duyệt 7 bước sẽ nâng cao độ tin cậy phát hiện nguy cơ cao (Recall) đồng thời kiểm soát tỷ lệ cảnh báo sai (False Positive).',
    },
    {
      title: '6. Phương pháp nghiên cứu',
      body: 'Kết hợp phương pháp phân tích định lượng chuỗi thời gian thủy văn (11 mốc vận hành Chi nhánh Thủy lợi Ea Súp & kịch bản kiểm định MIKE FLOOD), đánh giá phân loại nhị phân trên tập dữ liệu mẫu (Accuracy, Precision, Recall, F1, ROC-AUC) và thiết kế kiến trúc phần mềm hướng mô-đun.',
    },
    {
      title: '7. Quy trình xây dựng AI',
      body: 'Thu thập dữ liệu → Kiểm tra thiếu/trùng lặp/bất thường → Chuẩn hóa Min-Max → Chia tập Train/Test (80/20) → Huấn luyện & so sánh Baseline, Logistic Regression, Random Forest, Gradient Boosting → Giải thích Feature Importance → Lưu vết thử nghiệm.',
    },
    {
      title: '8. Kết quả thực nghiệm',
      body: 'Trên tập dữ liệu mẫu thử nghiệm, các mô hình đa biến cho thấy khả năng phân biệt tốt hơn mô hình ngưỡng nhiệt đơn lẻ khi có mưa hoặc độ ẩm cao. Hệ thống WebGIS, Công cụ Đo Đất Geodesic và quy trình đăng ký cảnh báo 7 bước đã vận hành ổn định trên trình duyệt.',
    },
    {
      title: '9. Hạn chế hiện tại',
      body: 'Chưa có chuỗi dữ liệu quan trắc thực địa liên tục nhiều năm từ cảm biến LoRaWAN thật; chưa có DEM độ phân giải cao thời gian thực để dự báo ngập động từng hộ; kênh Zalo OA/ZNS và SMS đang ở chế độ DEMO (chưa kết nối API chính thức).',
    },
    {
      title: '10. Hướng phát triển & Kiến trúc hệ thống',
      body: 'Tách biệt Frontend (EASUP RESEARCH) với Backend API (Python FastAPI), AI Service (Forest AI & Hydro AI), Notification Service (Zalo OA/ZNS & SMS qua backend bảo mật) và Database (PostgreSQL + PostGIS) trên máy chủ riêng.',
    },
  ];

  return (
    <section className="space-y-4">
      <div className="bg-gradient-to-r from-[#0A4393] to-[#14532D] text-white rounded-xl p-5 shadow-md">
        <div className="text-xs font-bold uppercase tracking-wider text-emerald-200 mb-1">
          RESEARCH DOCUMENTATION • EASUP RESEARCH
        </div>
        <h2 className="text-lg sm:text-xl font-black flex items-center gap-2">
          <BookOpen className="w-5 h-5" />
          <span>TÀI LIỆU NGHIÊN CỨU KHOA HỌC &amp; KIẾN TRÚC HỆ THỐNG</span>
        </h2>
        <p className="text-xs sm:text-sm text-blue-100 mt-1">
          Mô tả đầy đủ cơ sở khoa học, quy trình AI, quy trình cảnh báo 7 bước và kiến trúc triển khai thực tế.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs sm:text-sm">
        {sections.map((sec) => (
          <div key={sec.title} className="bg-white border border-[#0A4393]/20 rounded-xl p-4 shadow-sm space-y-1.5">
            <h3 className="font-extrabold text-[#0A4393]">{sec.title}</h3>
            <p className="text-slate-700 leading-relaxed">{sec.body}</p>
          </div>
        ))}
      </div>

      {/* Kiến trúc đề xuất & Thử nghiệm thông báo */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="bg-white border border-[#14532D]/20 rounded-xl p-4 shadow-sm space-y-2">
          <h3 className="font-extrabold text-[#14532D] flex items-center gap-1.5 text-sm">
            <Layers className="w-4 h-4" />
            <span>Kiến trúc Đề xuất (Tách biệt Frontend / Backend / AI / Notification)</span>
          </h3>
          <ul className="list-disc list-inside space-y-1 text-slate-700 leading-relaxed">
            <li><strong>Frontend (EASUP RESEARCH):</strong> Next.js / React hiển thị WebGIS, Data Center, AI Lab và form đăng ký (không chứa API key).</li>
            <li><strong>Backend API (Đề xuất Python FastAPI / Node.js):</strong> Quản lý dữ liệu, tài khoản ABAC, xác thực OTP và nhật ký truy cập.</li>
            <li><strong>AI Service:</strong> Forest AI &amp; Hydro AI chạy huấn luyện/suy luận độc lập trên server, không xử lý nặng trên trình duyệt.</li>
            <li><strong>Notification Service:</strong> Kết nối Zalo OA/ZNS &amp; SMS Gateway qua backend bảo mật sau khi cán bộ phê duyệt.</li>
          </ul>
        </div>

        <div className="bg-white border border-amber-300 rounded-xl p-4 shadow-sm space-y-2">
          <h3 className="font-extrabold text-amber-900 flex items-center gap-1.5 text-sm">
            <ShieldCheck className="w-4 h-4" />
            <span>Quy trình Thử nghiệm Hệ thống Thông báo</span>
          </h3>
          <p className="text-slate-700 leading-relaxed">
            Trước khi triển khai thật tại địa phương, toàn bộ thông báo phải được thử nghiệm trong môi trường DEMO với danh sách số điện thoại thử nghiệm ẩn danh, kiểm tra xác minh OTP, kiểm tra chống gửi lặp theo mã cảnh báo và bắt buộc qua bước phê duyệt của cán bộ quản trị.
          </p>
          <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Không tự ý gửi thông báo diện rộng tới người dân khi chưa có xác minh và phê duyệt hợp lệ.</span>
          </div>
        </div>
      </div>
    </section>
  );
};

