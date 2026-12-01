/**
 * MODULE AI PHÂN TÍCH NGUY CƠ CHÁY RỪNG (THỬ NGHIỆM ĐA BIẾN)
 * Lưu ý khoa học: Đây là mô hình tính chỉ số nguy cơ thực nghiệm kết hợp nhiều biến khí tượng
 * (Nhiệt độ, Độ ẩm, Lượng mưa 24h, Tốc độ gió, Điểm nóng NASA FIRMS, Lịch sử cháy).
 * Không tuyên bố đây là mô hình Machine Learning đã được huấn luyện và kiểm định dài hạn.
 */

export type FireRiskLevel = 'THẤP' | 'TRUNG BÌNH' | 'CAO' | 'RẤT CAO';

export interface FireRiskInput {
  temperatureC: number; // °C
  humidityPct: number; // %
  rainfall24hMm: number; // mm
  windSpeedMs: number; // m/s
  smokeCoPpm: number; // ppm
  firmsHotspotCount: number; // Số điểm nóng NASA FIRMS trong vùng đệm
  firmsMaxFrpMw: number; // Công suất bức xạ lửa lớn nhất (MW)
  historicalFireCount: number; // Số vụ cháy lịch sử tại khu vực (mùa khô)
}

export interface FireFactorContribution {
  factor: string;
  weightPct: number;
  score: number; // 0..100
  note: string;
}

export interface FireRiskAnalysisResult {
  riskLevel: FireRiskLevel;
  riskScore: number; // 0..100
  isExperimentalModel: true;
  modelDisclaimer: string;
  factors: FireFactorContribution[];
  trendAnalysis: string;
  explanation: string;
  recommendations: string[];
  signalClassification: {
    aiExperimentalForecast: string;
    thresholdBasedAlert: string;
    verifiedEventStatus: string;
  };
}

export function analyzeForestFireRisk(input: FireRiskInput): FireRiskAnalysisResult {
  // 1. Thành phần khô hạn nhiệt - ẩm (chỉ số Angstrom / Nesterov cải biên cho rừng khộp)
  const tempScore = Math.max(0, Math.min(100, ((input.temperatureC - 22) / (50 - 22)) * 100));
  const dryScore = Math.max(0, Math.min(100, ((85 - input.humidityPct) / (85 - 15)) * 100));
  const rainDampening = Math.max(0, Math.min(1, input.rainfall24hMm / 25)); // Mưa >= 25mm làm giảm mạnh nguy cơ
  const meteoDryScore = (tempScore * 0.52 + dryScore * 0.48) * (1 - rainDampening * 0.75);

  // 2. Thành phần gió lan truyền
  const windScore = Math.max(0, Math.min(100, (input.windSpeedMs / 12) * 100));

  // 3. Thành phần điểm nóng vệ tinh NASA FIRMS & khói
  const hotspotScore = Math.max(
    0,
    Math.min(100, input.firmsHotspotCount * 22 + (input.firmsMaxFrpMw / 25) * 45)
  );
  const smokeScore = Math.max(0, Math.min(100, ((input.smokeCoPpm - 10) / 70) * 100));

  // 4. Thành phần lịch sử cháy rừng
  const historyScore = Math.max(0, Math.min(100, input.historicalFireCount * 15));

  // Tổng hợp điểm nguy cơ có trọng số
  const weightedRaw =
    meteoDryScore * 0.42 +
    windScore * 0.18 +
    hotspotScore * 0.20 +
    smokeScore * 0.12 +
    historyScore * 0.08;

  const riskScore = Math.round(Math.max(0, Math.min(100, weightedRaw)));

  let riskLevel: FireRiskLevel = 'THẤP';
  if (riskScore >= 75 || (input.smokeCoPpm > 50 && input.temperatureC > 45)) {
    riskLevel = 'RẤT CAO';
  } else if (riskScore >= 52) {
    riskLevel = 'CAO';
  } else if (riskScore >= 30) {
    riskLevel = 'TRUNG BÌNH';
  }

  const factors: FireFactorContribution[] = [
    {
      factor: 'Nhiệt độ & Độ ẩm khô hanh (sau giảm trừ mưa)',
      weightPct: 42,
      score: Math.round(meteoDryScore),
      note: `${input.temperatureC.toFixed(1)}°C, ẩm ${input.humidityPct}%, mưa 24h: ${input.rainfall24hMm}mm`,
    },
    {
      factor: 'Tín hiệu Điểm nóng Vệ tinh NASA FIRMS',
      weightPct: 20,
      score: Math.round(hotspotScore),
      note: `${input.firmsHotspotCount} điểm nhiệt (FRP max ${input.firmsMaxFrpMw} MW)`,
    },
    {
      factor: 'Tốc độ gió lan truyền đám cháy',
      weightPct: 18,
      score: Math.round(windScore),
      note: `${input.windSpeedMs.toFixed(1)} m/s`,
    },
    {
      factor: 'Nồng độ khói CO cảm biến thực địa',
      weightPct: 12,
      score: Math.round(smokeScore),
      note: `${input.smokeCoPpm} ppm`,
    },
    {
      factor: 'Tần suất lịch sử cháy rừng khu vực',
      weightPct: 8,
      score: Math.round(historyScore),
      note: `${input.historicalFireCount} sự kiện lịch sử ghi nhận tại TK-293`,
    },
  ];

  // Phân biệt 3 tầng tín hiệu rõ ràng
  const isThresholdBreached = input.temperatureC > 45 || input.smokeCoPpm > 50;
  const thresholdBasedAlert = isThresholdBreached
    ? `Vượt ngưỡng cứng vật lý (Nhiệt độ ${input.temperatureC}°C > 45°C hoặc Khói ${input.smokeCoPpm} ppm > 50 ppm).`
    : 'Chưa vượt ngưỡng cháy bùng phát tức thời (Nhiệt độ ≤ 45°C và Khói ≤ 50 ppm).';

  const aiExperimentalForecast = `Mô hình đa biến thử nghiệm đánh giá chỉ số nguy cơ cháy rừng ở mức ${riskLevel} (${riskScore}/100 điểm) dựa trên tổ hợp khí tượng, lượng mưa, gió và mật độ điểm nóng vệ tinh.`;

  const verifiedEventStatus =
    input.firmsHotspotCount > 0 && isThresholdBreached
      ? 'Có tín hiệu đồng thời từ vệ tinh và cảm biến — cần lực lượng Kiểm lâm xác minh hiện trường trước khi phát báo động toàn dân.'
      : 'Chưa có sự kiện cháy rừng được cán bộ Kiểm lâm xác minh thực địa.';

  const trendAnalysis =
    input.rainfall24hMm >= 15
      ? 'Xu hướng GIẢM NGUY CƠ nhờ lượng mưa 24h vừa qua làm tăng độ ẩm thực bì rừng khộp.'
      : input.humidityPct < 40 && input.windSpeedMs >= 5
      ? 'Xu hướng TĂNG NGUY CƠ NHANH do độ ẩm không khí xuống thấp (<40%) kết hợp gió mạnh làm khô nhanh lớp lá rụng.'
      : 'Xu hướng ỔN ĐỊNH / BIẾN ĐỘNG NHẸ theo chu kỳ nhiệt độ ban ngày tại Tiểu khu 293.';

  const explanation = `Hệ thống xếp mức ${riskLevel} (${riskScore}/100) không chỉ dựa vào nhiệt độ đơn lẻ mà tổng hợp đa yếu tố: độ khô hanh sau mưa đóng góp ${Math.round(
    meteoDryScore * 0.42
  )} điểm, tốc độ gió ${input.windSpeedMs} m/s đóng góp ${Math.round(
    windScore * 0.18
  )} điểm, và tín hiệu điểm nóng/khói đóng góp ${Math.round(
    hotspotScore * 0.2 + smokeScore * 0.12
  )} điểm.`;

  const recommendations =
    riskLevel === 'RẤT CAO' || riskLevel === 'CAO'
      ? [
          'Tạm dừng toàn bộ hoạt động đốt dọn nương rẫy giáp ranh Tiểu khu 293.',
          'Tổ chức lực lượng Kiểm lâm và Dân quân trực gác tại các cửa rừng và đường băng cản lửa.',
          'Kiểm tra xác minh thực địa ngay nếu phát hiện điểm nóng vệ tinh hoặc khói CO tăng bất thường.',
        ]
      : riskLevel === 'TRUNG BÌNH'
      ? [
          'Khuyến cáo người dân không mang lửa vào rừng trong khung giờ nắng nóng cao điểm (11h00 - 16h00).',
          'Theo dõi liên tục bản tin độ ẩm không khí và lượng mưa 24 giờ tới.',
        ]
      : [
          'Duy trì tuần tra định kỳ và bảo dưỡng đường băng cản lửa theo kế hoạch.',
          'Theo dõi dữ liệu quan trắc tự động từ trạm TK-293.',
        ];

  return {
    riskLevel,
    riskScore,
    isExperimentalModel: true,
    modelDisclaimer:
      'Lưu ý nghiên cứu: Kết quả từ module phân tích đa biến thử nghiệm (Experimental Rule-Weighted Model), chưa phải mô hình AI học sâu đã huấn luyện trên chuỗi dữ liệu cháy nhiều năm.',
    factors,
    trendAnalysis,
    explanation,
    recommendations,
    signalClassification: {
      aiExperimentalForecast,
      thresholdBasedAlert,
      verifiedEventStatus,
    },
  };
}

