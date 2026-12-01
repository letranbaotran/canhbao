import { describe, it, expect } from 'vitest';
import { analyzeForestFireRisk } from '@/services/aiFireRiskService';
import { analyzeHydroFloodRisk } from '@/services/aiHydroAnalysisService';
import { buildLiveDerivedAlerts } from '@/services/alertCenterService';
import { DEFAULT_IOT_DATA, computeActiveHydraulicModel } from '@/services/telemetryStore';

describe('PHẦN 11: Kiểm định Module AI Nguy cơ Cháy rừng, Thủy văn & Trung tâm Cảnh báo', () => {
  it('phải đánh giá nguy cơ cháy rừng đa biến và giảm nguy cơ khi có mưa lớn', () => {
    const dryHot = analyzeForestFireRisk({
      temperatureC: 40,
      humidityPct: 25,
      rainfall24hMm: 0,
      windSpeedMs: 8,
      smokeCoPpm: 25,
      firmsHotspotCount: 2,
      firmsMaxFrpMw: 16,
      historicalFireCount: 3,
    });
    const rainySameTemp = analyzeForestFireRisk({
      temperatureC: 40,
      humidityPct: 25,
      rainfall24hMm: 30,
      windSpeedMs: 8,
      smokeCoPpm: 25,
      firmsHotspotCount: 2,
      firmsMaxFrpMw: 16,
      historicalFireCount: 3,
    });

    expect(dryHot.isExperimentalModel).toBe(true);
    expect(dryHot.riskScore).toBeGreaterThan(rainySameTemp.riskScore);
    expect(dryHot.factors.length).toBeGreaterThanOrEqual(4);
    expect(dryHot.signalClassification.aiExperimentalForecast).toBeTruthy();
    expect(dryHot.signalClassification.thresholdBasedAlert).toBeTruthy();
    expect(dryHot.signalClassification.verifiedEventStatus).toBeTruthy();
  });

  it('phải phát hiện biến động bất thường thủy văn khi dâng > 30cm/h hoặc xả >= 600 m³/s', () => {
    const safeHydro = analyzeHydroFloodRisk({
      elevationM: 216.3,
      riseRateCmPerHour: 2,
      rainfall24hMm: 5,
      dischargeM3s: 45,
      capacityMillionM3: 120.5,
      maxNormalCapacityMillionM3: 146.9,
    });
    expect(safeHydro.riskLevel).toBe('AN TOÀN');
    expect(safeHydro.anomalyDetected).toBe(false);

    const rapidHydro = analyzeHydroFloodRisk({
      elevationM: 217.85,
      riseRateCmPerHour: 35,
      rainfall24hMm: 120,
      dischargeM3s: 600,
      capacityMillionM3: 151.5,
      maxNormalCapacityMillionM3: 146.9,
    });
    expect(rapidHydro.riskLevel).toBe('NGUY HIỂM (BĐ III+)');
    expect(rapidHydro.anomalyDetected).toBe(true);
    expect(rapidHydro.trendDirection).toBe('TĂNG NHANH');
  });

  it('không tự động gán trạng thái VERIFIED cho cảnh báo động khi chưa có cán bộ xác minh', () => {
    const alertData = {
      ...DEFAULT_IOT_DATA,
      tk293: { ...DEFAULT_IOT_DATA.tk293, temperature: 48, smokeCo: 65 },
    };
    const hydraulic = computeActiveHydraulicModel(alertData, 'NONE');
    const alerts = buildLiveDerivedAlerts(alertData, hydraulic);
    expect(alerts.length).toBeGreaterThan(0);
    expect(alerts[0].verificationStatus).toBe('MONITORING');
  });
});

