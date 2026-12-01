import { describe, it, expect } from 'vitest';
import {
  SAMPLE_FOREST_DATASET,
  runForestDataPreprocessing,
  evaluateForestModelsOnSample,
  evaluateHydroRegressionModels,
} from '@/services/aiResearchLabService';
import {
  INITIAL_RESEARCH_DATASETS,
  parseCsvText,
  validateDataset,
  cleanDataset,
} from '@/services/researchDataCenterService';
import {
  validateVietnamesePhone,
  maskPhoneNumber,
  registerEmergencySubscriber,
  verifySubscriberOtp,
  formatStandardAlertMessage,
} from '@/services/emergencyNotificationService';

describe('PHẦN 12: Kiểm định EASUP RESEARCH (AI Lab, Data Center & Emergency Center)', () => {
  it('phải thực hiện Data Preprocessing (missing, duplicate, anomaly) và đánh giá 4 mô hình Forest AI', () => {
    const prep = runForestDataPreprocessing(SAMPLE_FOREST_DATASET);
    expect(prep.report.missingCount).toBeGreaterThan(0);
    expect(prep.report.duplicateCount).toBeGreaterThan(0);
    expect(prep.report.anomalyCount).toBeGreaterThan(0);
    expect(prep.report.trainSize + prep.report.testSize).toBe(prep.report.cleanedRows);

    const models = evaluateForestModelsOnSample(SAMPLE_FOREST_DATASET);
    expect(models).toHaveLength(4);
    expect(models[0].accuracy).toBeGreaterThan(0);

    const hydroModels = evaluateHydroRegressionModels(216.3, 45, 10);
    expect(hydroModels).toHaveLength(4);
    expect(hydroModels[0].mae).toBeGreaterThanOrEqual(0);
  });

  it('phải kiểm tra lỗi (Validation), làm sạch (Cleaning) và nâng phiên bản Dataset trong Data Center', () => {
    const dirtyMeteo = INITIAL_RESEARCH_DATASETS[0];
    const v1 = validateDataset(dirtyMeteo);
    expect(v1.isValid).toBe(false);
    expect(v1.missingCells).toBeGreaterThan(0);
    expect(v1.duplicateRows).toBeGreaterThan(0);

    const cleaned = cleanDataset(dirtyMeteo);
    expect(cleaned.version).toBe('v1.1');
    const v2 = validateDataset(cleaned);
    expect(v2.isValid).toBe(true);

    const parsed = parseCsvText('col1,col2\n10,20\n30,40');
    expect(parsed.headers).toEqual(['col1', 'col2']);
    expect(parsed.rows).toHaveLength(2);
  });

  it('phải validate SĐT Việt Nam, ẩn SĐT bảo mật, bắt buộc đồng ý và xác minh OTP trước khi kích hoạt', () => {
    expect(validateVietnamesePhone('0912345678').valid).toBe(true);
    expect(validateVietnamesePhone('12345').valid).toBe(false);
    expect(maskPhoneNumber('0912345678')).toBe('091***5678');

    const noConsent = registerEmergencySubscriber({
      phone: '0912345678',
      villageArea: 'Thôn Đoàn Kết',
      channel: 'ZALO',
      alertGroup: 'ALL',
      consentAgreed: false,
    });
    expect(noConsent.success).toBe(false);

    const okReg = registerEmergencySubscriber({
      phone: '0912345678',
      villageArea: 'Thôn Đoàn Kết',
      channel: 'ZALO',
      alertGroup: 'FLOOD',
      consentAgreed: true,
    });
    expect(okReg.success).toBe(true);
    expect(okReg.subscriber?.verificationStatus).toBe('UNVERIFIED');
    expect(okReg.subscriber?.zaloLinked).toBe(false);

    const otpVerify = verifySubscriberOtp(okReg.subscriber!.id, okReg.subscriber!.demoOtpCode!);
    expect(otpVerify.success).toBe(true);

    const msg = formatStandardAlertMessage({
      hazardType: 'FOREST_FIRE',
      area: 'Tiểu khu 293',
      severity: 'CAO',
      timeStr: '02/12/2026',
      verifierSource: 'Kiểm lâm Ea Súp',
    });
    expect(msg).toContain('[CẢNH BÁO THIÊN TAI – EA SÚP]');
    expect(msg).toContain('EASUP RESEARCH');
  });
});

