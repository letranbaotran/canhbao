/**
 * MODULE AI PHÂN TÍCH THỦY VĂN & NGUY CƠ NGẬP LỤT (HỒ EA SÚP THƯỢNG - HẠ - SÔNG EA SÚP)
 * Kết hợp thông số vận hành Chi nhánh Thủy lợi Ea Súp (11 mốc chuẩn) và mô hình phân tích xu hướng.
 */

export type HydroRiskLevel = 'AN TOÀN' | 'THEO DÕI (BĐ I)' | 'CẢNH BÁO (BĐ II)' | 'NGUY HIỂM (BĐ III+)';

export interface HydroHistoryPoint {
  timeLabel: string;
  elevationM: number; // Z (m)
  dischargeM3s: number; // Q (m³/s)
  rainfallMm: number; // mm/h
}

export interface HydroAnalysisInput {
  elevationM: number; // Z hiện tại (m)
  riseRateCmPerHour: number; // dZ/dt (cm/h)
  rainfall24hMm: number; // Lượng mưa lưu vực (mm)
  dischargeM3s: number; // Lưu lượng xả Q (m³/s)
  capacityMillionM3: number; // Dung tích W (triệu m³)
  maxNormalCapacityMillionM3: number; // Dung tích MNDBT = 146.9 triệu m³
  historySeries?: HydroHistoryPoint[];
}

export interface HydroAnalysisResult {
  riskLevel: HydroRiskLevel;
  trendDirection: 'TĂNG NHANH' | 'TĂNG NHẸ' | 'ỔN ĐỊNH' | 'GIẢM';
  anomalyDetected: boolean;
  anomalyReason: string | null;
  capacityPct: number;
  hoursToBd1: number | null;
  hoursToMndbt: number | null;
  explanation: string;
  scientificLimitation: string;
  recommendations: string[];
  historySeries: HydroHistoryPoint[];
}

export function buildSimulatedHydroHistory(
  currentElev: number,
  currentDischarge: number,
  riseRateCmPerHour: number,
  rainfall24hMm: number
): HydroHistoryPoint[] {
  const stepPerHourM = riseRateCmPerHour / 100;
  const labels = ['-5h', '-4h', '-3h', '-2h', '-1h', 'Hiện tại'];
  return labels.map((label, idx) => {
    const hoursAgo = 5 - idx;
    const z = Number(Math.max(205.4, currentElev - hoursAgo * stepPerHourM).toFixed(2));
    const q = Math.max(0, Math.round(currentDischarge - hoursAgo * (riseRateCmPerHour * 1.8)));
    const rain = idx === 5 ? Number((rainfall24hMm / 6).toFixed(1)) : Number(((rainfall24hMm / 6) * (0.6 + idx * 0.08)).toFixed(1));
    return {
      timeLabel: label,
      elevationM: z,
      dischargeM3s: q,
      rainfallMm: rain,
    };
  });
}

export function analyzeHydroFloodRisk(input: HydroAnalysisInput): HydroAnalysisResult {
  const capacityPct = Number(
    ((input.capacityMillionM3 / Math.max(1, input.maxNormalCapacityMillionM3)) * 100).toFixed(1)
  );

  // 1. Phân tích xu hướng thay đổi mực nước
  let trendDirection: HydroAnalysisResult['trendDirection'] = 'ỔN ĐỊNH';
  if (input.riseRateCmPerHour >= 15) {
    trendDirection = 'TĂNG NHANH';
  } else if (input.riseRateCmPerHour >= 3) {
    trendDirection = 'TĂNG NHẸ';
  } else if (input.riseRateCmPerHour < -1) {
    trendDirection = 'GIẢM';
  }

  // 2. Phát hiện biến động bất thường
  const anomalyReasons: string[] = [];
  if (input.riseRateCmPerHour > 30) {
    anomalyReasons.push(`Tốc độ dâng đột biến +${input.riseRateCmPerHour} cm/h (vượt ngưỡng an toàn 30 cm/h)`);
  }
  if (input.dischargeM3s >= 600) {
    anomalyReasons.push(`Lưu lượng xả lớn ${input.dischargeM3s} m³/s (mở >= 03 cửa tràn)`);
  }
  if (input.rainfall24hMm >= 100 && input.capacityMillionM3 >= 142.5) {
    anomalyReasons.push(`Mưa lớn ${input.rainfall24hMm}mm/24h khi hồ đã tiệm cận MNDBT (${capacityPct}%)`);
  }

  const anomalyDetected = anomalyReasons.length > 0;
  const anomalyReason = anomalyDetected ? anomalyReasons.join('; ') : null;

  // 3. Phân loại mức nguy cơ dựa trên dữ liệu thủy văn thực tế Chi nhánh Ea Súp
  let riskLevel: HydroRiskLevel = 'AN TOÀN';
  if (input.dischargeM3s >= 600 || input.elevationM >= 217.85 || input.riseRateCmPerHour > 30) {
    riskLevel = 'NGUY HIỂM (BĐ III+)';
  } else if (input.dischargeM3s >= 350 || input.elevationM >= 217.58) {
    riskLevel = 'CẢNH BÁO (BĐ II)';
  } else if (input.dischargeM3s >= 100 || input.elevationM >= 217.54) {
    riskLevel = 'THEO DÕI (BĐ I)';
  }

  // 4. Ước tính thời gian chạm ngưỡng nếu giữ tốc độ dâng hiện tại
  const rateMPerH = input.riseRateCmPerHour / 100;
  const hoursToBd1 =
    rateMPerH > 0 && input.elevationM < 217.54
      ? Number(((217.54 - input.elevationM) / rateMPerH).toFixed(1))
      : null;
  const hoursToMndbt =
    rateMPerH > 0 && input.elevationM < 217.58
      ? Number(((217.58 - input.elevationM) / rateMPerH).toFixed(1))
      : null;

  const explanation = `Đánh giá mức ${riskLevel} dựa trên tổ hợp: Cao trình Hồ Ea Súp Thượng Z = ${input.elevationM.toFixed(
    2
  )}m (chiếm ${capacityPct}% dung tích MNDBT 146.9 triệu m³), lưu lượng xả Q = ${
    input.dischargeM3s
  } m³/s, tốc độ biến thiên ${input.riseRateCmPerHour >= 0 ? '+' : ''}${
    input.riseRateCmPerHour
  } cm/h và lượng mưa lưu vực 24h là ${input.rainfall24hMm}mm.${
    hoursToBd1 !== null
      ? ` Nếu giữ nguyên tốc độ dâng hiện tại, mực nước sẽ chạm ngưỡng Báo động I (217.54m) sau khoảng ${hoursToBd1} giờ.`
      : ''
  }`;

  const recommendations =
    riskLevel === 'NGUY HIỂM (BĐ III+)' || riskLevel === 'CẢNH BÁO (BĐ II)'
      ? [
          'Thông báo ngay tới Ban Chỉ huy PCTT & TKCN xã Ea Súp và các thôn vùng trũng (Thôn Đoàn Kết, Thôn 5, 6, 7, 8, Bình Lợi).',
          'Kiểm tra an toàn tràn xả lũ cửa van và phối hợp điều tiết liên hồ giữa Hồ Thượng và Hồ Hạ.',
          'Chuẩn bị sẵn sàng phương án di dời tài sản, vật nuôi ở khu vực ngập trũng ven suối Ea Súp.',
        ]
      : riskLevel === 'THEO DÕI (BĐ I)'
      ? [
          'Tăng tần suất theo dõi mực nước theo chu kỳ 30 phút/lần.',
          'Cảnh báo người dân không đi lại qua ngầm tràn và vùng thấp trũng ven sông.',
        ]
      : [
          'Hồ chứa đang vận hành điều tiết ổn định, nước nằm trong lòng dẫn sông Ea Súp.',
          'Tiếp tục duy trì chế độ quan trắc định kỳ.',
        ];

  const historySeries =
    input.historySeries ||
    buildSimulatedHydroHistory(
      input.elevationM,
      input.dischargeM3s,
      input.riseRateCmPerHour,
      input.rainfall24hMm
    );

  return {
    riskLevel,
    trendDirection,
    anomalyDetected,
    anomalyReason,
    capacityPct,
    hoursToBd1,
    hoursToMndbt,
    explanation,
    scientificLimitation:
      'Giới hạn mô hình: Các kịch bản vùng ngập bản đồ được tham chiếu từ kết quả kiểm định MIKE FLOOD tĩnh. Việc dự báo chính xác diện ngập động từng hộ dân theo thời gian thực đòi hỏi tích hợp thêm trạm đo mưa tự động trên toàn lưu vực và mô hình số độ cao (DEM) độ phân giải cao.',
    recommendations,
    historySeries,
  };
}

