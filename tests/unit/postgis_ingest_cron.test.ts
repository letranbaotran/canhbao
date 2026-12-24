import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockQueryDb = vi.fn().mockResolvedValue({ rows: [] });

vi.mock('@/lib/db', () => ({
  queryDb: (...args: unknown[]) => mockQueryDb(...args),
  isDbHealthy: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/redis', () => ({
  checkRateLimit: vi.fn().mockResolvedValue({ allowed: true, remaining: 59, backend: 'memory' }),
  acquireDistributedLock: vi.fn().mockResolvedValue(true),
  releaseDistributedLock: vi.fn().mockResolvedValue(undefined),
  cacheSetJson: vi.fn().mockResolvedValue(undefined),
  cacheGetJson: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/services/telegramService', () => ({
  sendTelegramEmergencyAlert: vi.fn().mockResolvedValue(undefined),
}));

import { POST as ingestPost } from '@/app/api/iot/ingest/route';
import { runDisasterSyncCron } from '@/services/cronWorkerService';

describe('PostGIS Migration, /api/iot/ingest & Cron Worker', () => {
  beforeEach(() => {
    mockQueryDb.mockClear();
  });

  it('Migration 001 chứa đủ 09 bảng PostGIS (SRID 4326), GIST/B-Tree indexes và 20 thôn buôn', () => {
    const sqlPath = path.resolve(process.cwd(), 'prisma/migrations/001_init_postgis_9_tables.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    const requiredTables = [
      'admin_zones',
      'reservoirs',
      'rating_curves',
      'iot_devices',
      'iot_telemetry',
      'weather_ensemble_runs',
      'fire_hotspots',
      'satellite_layers_cache',
      'alert_bulletins',
      'cron_execution_logs',
    ];
    for (const tbl of requiredTables) {
      expect(sql).toContain(`CREATE TABLE IF NOT EXISTS ${tbl}`);
    }
    expect(sql).toContain('USING GIST');
    expect(sql).toContain('4326');
    expect(sql).toContain('Thôn Đoàn Kết');
    expect(sql).toContain('Tiểu khu 293');
    expect(sql).toContain('Hồ Ea Súp Thượng');
  });

  it('POST /api/iot/ingest trả về 401 khi thiếu hoặc sai x-api-key', async () => {
    const reqWrong = new NextRequest('http://localhost:3000/api/iot/ingest/', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': 'WRONG_KEY',
      },
      body: JSON.stringify({ deviceId: 'tram-thu-nghiem-01', fire: false }),
    });
    const resWrong = await ingestPost(reqWrong);
    expect(resWrong.status).toBe(401);

    const reqMissing = new NextRequest('http://localhost:3000/api/iot/ingest/', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ deviceId: 'tram-thu-nghiem-01', fire: false }),
    });
    const resMissing = await ingestPost(reqMissing);
    expect(resMissing.status).toBe(401);
  });

  it('POST /api/iot/ingest trả về 200 khi đúng x-api-key và lưu vào iot_telemetry + alert_bulletins khi vượt ngưỡng', async () => {
    const reqOk = new NextRequest('http://localhost:3000/api/iot/ingest/', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': process.env.IOT_API_KEY || 'EASUP_IOT_SECRET_KEY_2026',
      },
      body: JSON.stringify({
        deviceId: 'tram-thu-nghiem-01',
        fire: false,
        soil1Alert: false,
        soil1Raw: 2400,
        soil1Percent: 64,
        soil2Alert: false,
        soil2Raw: 3800,
        soil2Percent: 12,
      }),
    });
    const resOk = await ingestPost(reqOk);
    expect(resOk.status).toBe(200);
    const json = await resOk.json();
    expect(json.success).toBe(true);
    expect(json.alertLevel).toBe('SOIL_ALERT');
    expect(json.dbPersisted).toBe(true);

    const sqlCalls = mockQueryDb.mock.calls.map((c) => String(c[0]));
    expect(sqlCalls.some((s) => s.includes('INSERT INTO iot_devices'))).toBe(true);
    expect(sqlCalls.some((s) => s.includes('INSERT INTO iot_telemetry'))).toBe(true);
    expect(sqlCalls.some((s) => s.includes('INSERT INTO alert_bulletins'))).toBe(true);
  });

  it('runDisasterSyncCron ghi đủ bản ghi vào weather_ensemble_runs, satellite_layers_cache, alert_bulletins và cron_execution_logs', async () => {
    const result = await runDisasterSyncCron('test_cron_job');
    expect(result.success).toBe(true);
    expect(result.recordsUpserted).toBeGreaterThan(0);
    expect(result.details.weatherRows).toBeGreaterThan(0);
    expect(result.details.satelliteRows).toBe(2);
    expect(result.details.bulletinCreated).toBe(true);

    const sqlCalls = mockQueryDb.mock.calls.map((c) => String(c[0]));
    expect(sqlCalls.some((s) => s.includes('INSERT INTO weather_ensemble_runs'))).toBe(true);
    expect(sqlCalls.some((s) => s.includes('INSERT INTO satellite_layers_cache'))).toBe(true);
    expect(sqlCalls.some((s) => s.includes('INSERT INTO alert_bulletins'))).toBe(true);
    expect(sqlCalls.some((s) => s.includes('INSERT INTO cron_execution_logs'))).toBe(true);
  });
});

