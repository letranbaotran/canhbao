import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { queryDb } from '@/lib/db';
import { checkRateLimit } from '@/lib/redis';
import { sendTelegramEmergencyAlert } from '@/services/telegramService';

export interface Esp32IngestRecord {
  deviceId: string;
  fire: boolean;
  soil1Alert: boolean;
  soil1Raw: number;
  soil1Percent: number;
  soil2Alert: boolean;
  soil2Raw: number;
  soil2Percent: number;
  waterLevelM: number | null;
  batteryV: number | null;
  alertLevel: 'NORMAL' | 'SOIL_ALERT' | 'FIRE_EMERGENCY';
  receivedAt: string;
}

const IngestPayloadSchema = z.object({
  deviceId: z.string().trim().min(1).max(128).default('tram-thu-nghiem-01'),
  fire: z.boolean().default(false),
  soil1Alert: z.boolean().default(false),
  soil1Raw: z.coerce.number().finite().min(0).max(65535).default(0),
  soil1Percent: z.coerce.number().finite().min(0).max(100).default(0),
  soil2Alert: z.boolean().default(false),
  soil2Raw: z.coerce.number().finite().min(0).max(65535).default(0),
  soil2Percent: z.coerce.number().finite().min(0).max(100).default(0),
  waterLevelM: z.coerce.number().finite().min(0).max(500).optional(),
  batteryV: z.coerce.number().finite().min(0).max(30).optional(),
});

const latestByDevice = new Map<string, Esp32IngestRecord>();
let lastFireTelegramAt = 0;

function getExpectedApiKey(): string {
  return process.env.IOT_API_KEY || 'EASUP_IOT_SECRET_KEY_2026';
}

function isConstantTimeEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(req: NextRequest) {
  try {
    // 1. Kiểm tra header x-api-key theo kiểu constant-time
    const providedKey = req.headers.get('x-api-key') || '';
    if (!isConstantTimeEqual(providedKey, getExpectedApiKey())) {
      return NextResponse.json(
        { error: 'Unauthorized: x-api-key không hợp lệ hoặc bị thiếu' },
        { status: 401 }
      );
    }

    // 2. Rate Limit qua easup_redis (60 req/phút/IP)
    const clientIp =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'esp32-client';
    const rl = await checkRateLimit(`rl:iot:ingest:${clientIp}`, 60, 60);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too Many Requests: Vượt ngưỡng giới hạn tốc độ gửi dữ liệu' },
        { status: 429 }
      );
    }

    // 3. Validate JSON bằng Zod
    const rawBody = await req.json().catch(() => null);
    const parsed = IngestPayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Bad Request: Dữ liệu cảm biến không hợp lệ', issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const soil1Triggered = data.soil1Alert || data.soil1Percent >= 60;
    const soil2Triggered = data.soil2Alert || data.soil2Percent >= 60;
    const alertLevel: Esp32IngestRecord['alertLevel'] = data.fire
      ? 'FIRE_EMERGENCY'
      : soil1Triggered || soil2Triggered
      ? 'SOIL_ALERT'
      : 'NORMAL';

    const record: Esp32IngestRecord = {
      deviceId: data.deviceId,
      fire: data.fire,
      soil1Alert: soil1Triggered,
      soil1Raw: Math.round(data.soil1Raw),
      soil1Percent: data.soil1Percent,
      soil2Alert: soil2Triggered,
      soil2Raw: Math.round(data.soil2Raw),
      soil2Percent: data.soil2Percent,
      waterLevelM: data.waterLevelM ?? null,
      batteryV: data.batteryV ?? null,
      alertLevel,
      receivedAt: new Date().toISOString(),
    };

    latestByDevice.set(data.deviceId, record);

    // 4. Lưu vào PostGIS (iot_devices + iot_telemetry + alert_bulletins nếu vượt ngưỡng)
    let dbPersisted = false;
    try {
      await queryDb(
        `INSERT INTO iot_devices (device_id, name, device_type, is_active, last_seen_at)
         VALUES ($1, $2, $3, TRUE, NOW())
         ON CONFLICT (device_id) DO UPDATE SET last_seen_at = NOW(), is_active = TRUE`,
        [
          data.deviceId,
          `Trạm IoT ${data.deviceId}`,
          data.waterLevelM !== undefined ? 'WATER_LEVEL' : 'FIRE_SOIL',
        ]
      );

      await queryDb(
        `INSERT INTO iot_telemetry (
           device_id, fire, soil1_alert, soil1_raw, soil1_percent,
           soil2_alert, soil2_raw, soil2_percent, water_level_m, battery_v, data_source
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'REAL_SENSOR')`,
        [
          data.deviceId,
          record.fire,
          record.soil1Alert,
          record.soil1Raw,
          record.soil1Percent,
          record.soil2Alert,
          record.soil2Raw,
          record.soil2Percent,
          record.waterLevelM,
          record.batteryV,
        ]
      );

      if (record.fire || soil1Triggered || soil2Triggered) {
        const category = record.fire ? 'CHAY_RUNG' : 'LU_LUT';
        const title = record.fire
          ? `KHẨN CẤP: Phát hiện ngọn lửa tại trạm ${data.deviceId}`
          : `KHẨN CẤP: Độ ẩm/mực nước trạm ${data.deviceId} vượt ngưỡng 60%`;
        const summary = `Lửa=${record.fire ? '1' : '0'}, Hồ Thượng=${record.soil1Percent}%, Hồ Hạ=${record.soil2Percent}%`;
        const hash = crypto
          .createHash('sha256')
          .update(`${category}|${title}|${summary}`)
          .digest('hex');

        await queryDb(
          `INSERT INTO alert_bulletins (
             severity, category, title, summary_text, current_value, prev_value, delta_value,
             trend, data_origin, content_hash
           ) VALUES ('KHAN_CAP', $1, $2, $3, $4, $5, $6, 'TANG_NHANH', 'REAL_SENSOR', $7)`,
          [
            category,
            title,
            summary,
            record.fire ? 1 : Math.max(record.soil1Percent, record.soil2Percent),
            0,
            record.fire ? 1 : Math.max(record.soil1Percent, record.soil2Percent),
            hash,
          ]
        );
      }

      dbPersisted = true;
    } catch {
      // Nếu Postgres chưa chạy ở local/test thì vẫn giữ in-memory cache để API trả 200
    }

    // 5. Chống spam Telegram (tối thiểu 60s giữa 2 lần báo cháy liên tiếp)
    if (record.fire && Date.now() - lastFireTelegramAt > 60_000) {
      lastFireTelegramAt = Date.now();
      try {
        await sendTelegramEmergencyAlert({
          bulletinCode: `ESP32-FIRE-${Date.now()}`,
          category: 'FIRE_ALERT',
          severity: 'EMERGENCY_SOS',
          title: `🔥 PHÁT HIỆN NGỌN LỬA TỪ TRẠM ${data.deviceId}`,
          summary: `Cảm biến IR LM393 kích hoạt báo cháy. Hồ Thượng (Dat1): ${record.soil1Percent}%, Hồ Hạ (Dat2): ${record.soil2Percent}%.`,
          targetVillages: ['Tiểu khu 293', 'Buôn A', 'Buôn B'],
        });
      } catch {
        // Bỏ qua nếu Telegram chưa cấu hình
      }
    }

    return NextResponse.json({
      success: true,
      deviceId: data.deviceId,
      alertLevel,
      dbPersisted,
      rateLimitRemaining: rl.remaining,
      record,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Lỗi xử lý gói tin ESP32';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const deviceId = req.nextUrl.searchParams.get('deviceId');
  try {
    if (deviceId) {
      const res = await queryDb(
        `SELECT device_id, fire, soil1_alert, soil1_raw, soil1_percent,
                soil2_alert, soil2_raw, soil2_percent, water_level_m, battery_v, recorded_at
         FROM iot_telemetry
         WHERE device_id = $1
         ORDER BY recorded_at DESC
         LIMIT 1`,
        [deviceId]
      );
      if (res.rows[0]) {
        const r = res.rows[0];
        const record: Esp32IngestRecord = {
          deviceId: r.device_id,
          fire: Boolean(r.fire),
          soil1Alert: Boolean(r.soil1_alert),
          soil1Raw: Number(r.soil1_raw),
          soil1Percent: Number(r.soil1_percent),
          soil2Alert: Boolean(r.soil2_alert),
          soil2Raw: Number(r.soil2_raw),
          soil2Percent: Number(r.soil2_percent),
          waterLevelM: r.water_level_m !== null ? Number(r.water_level_m) : null,
          batteryV: r.battery_v !== null ? Number(r.battery_v) : null,
          alertLevel: r.fire
            ? 'FIRE_EMERGENCY'
            : r.soil1_alert || r.soil2_alert
            ? 'SOIL_ALERT'
            : 'NORMAL',
          receivedAt: new Date(r.recorded_at).toISOString(),
        };
        return NextResponse.json({ success: true, deviceId, record, source: 'postgis' });
      }
    }
  } catch {
    // Fallback sang bộ nhớ in-memory nếu Postgres chưa chạy
  }

  if (deviceId) {
    const record = latestByDevice.get(deviceId) || null;
    return NextResponse.json({ success: true, deviceId, record, source: 'memory' });
  }
  return NextResponse.json({
    success: true,
    devices: Array.from(latestByDevice.values()),
    source: 'memory',
  });
}
