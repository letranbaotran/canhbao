import { NextRequest, NextResponse } from 'next/server';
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
  alertLevel: 'NORMAL' | 'SOIL_ALERT' | 'FIRE_EMERGENCY';
  receivedAt: string;
}

const latestByDevice = new Map<string, Esp32IngestRecord>();
let lastFireTelegramAt = 0;

function getExpectedApiKey(): string {
  return process.env.IOT_API_KEY || 'EASUP_IOT_SECRET_KEY_2026';
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = req.headers.get('x-api-key') || '';
    if (!apiKey || apiKey !== getExpectedApiKey()) {
      return NextResponse.json(
        { error: 'Unauthorized: x-api-key không hợp lệ hoặc bị thiếu' },
        { status: 401 }
      );
    }

    const body = await req.json();
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Payload JSON không hợp lệ' }, { status: 400 });
    }

    const deviceId =
      typeof body.deviceId === 'string' && body.deviceId.trim()
        ? body.deviceId.trim()
        : 'tram-thu-nghiem-01';

    const fire = Boolean(body.fire);
    const soil1Raw = Number(body.soil1Raw ?? 0);
    const soil1Percent = Number(body.soil1Percent ?? 0);
    const soil2Raw = Number(body.soil2Raw ?? 0);
    const soil2Percent = Number(body.soil2Percent ?? 0);
    const soil1Alert = Boolean(body.soil1Alert) || (Number.isFinite(soil1Percent) && soil1Percent >= 60);
    const soil2Alert = Boolean(body.soil2Alert) || (Number.isFinite(soil2Percent) && soil2Percent >= 60);

    const alertLevel: Esp32IngestRecord['alertLevel'] = fire
      ? 'FIRE_EMERGENCY'
      : soil1Alert || soil2Alert
      ? 'SOIL_ALERT'
      : 'NORMAL';

    const record: Esp32IngestRecord = {
      deviceId,
      fire,
      soil1Alert,
      soil1Raw: Number.isFinite(soil1Raw) ? soil1Raw : 0,
      soil1Percent: Number.isFinite(soil1Percent) ? soil1Percent : 0,
      soil2Alert,
      soil2Raw: Number.isFinite(soil2Raw) ? soil2Raw : 0,
      soil2Percent: Number.isFinite(soil2Percent) ? soil2Percent : 0,
      alertLevel,
      receivedAt: new Date().toISOString(),
    };

    latestByDevice.set(deviceId, record);

    // Chống spam Telegram (tối thiểu 60s giữa 2 lần báo cháy liên tiếp)
    if (fire && Date.now() - lastFireTelegramAt > 60_000) {
      lastFireTelegramAt = Date.now();
      try {
        await sendTelegramEmergencyAlert({
          bulletinCode: `ESP32-FIRE-${Date.now()}`,
          category: 'FIRE_ALERT',
          severity: 'EMERGENCY_SOS',
          title: `🔥 PHÁT HIỆN NGỌN LỬA TỪ TRẠM ${deviceId}`,
          summary: `Cảm biến IR LM393 kích hoạt báo cháy. Độ ẩm đất 1: ${record.soil1Percent}%, Độ ẩm đất 2: ${record.soil2Percent}%.`,
          targetVillages: ['Tiểu khu 293', 'Buôn A', 'Buôn B'],
        });
      } catch {
        // Không làm gián đoạn phản hồi HTTP 200 về ESP32 nếu Telegram chưa cấu hình
      }
    }

    return NextResponse.json({
      success: true,
      deviceId,
      alertLevel,
      record,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Lỗi xử lý gói tin ESP32';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const deviceId = req.nextUrl.searchParams.get('deviceId');
  if (deviceId) {
    const record = latestByDevice.get(deviceId) || null;
    return NextResponse.json({ success: true, deviceId, record });
  }
  return NextResponse.json({
    success: true,
    devices: Array.from(latestByDevice.values()),
  });
}

