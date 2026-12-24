import { NextRequest, NextResponse } from 'next/server';
import { queryDb } from '@/lib/db';

function escapeCsv(val: unknown): string {
  const s = val === null || val === undefined ? '' : String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(req: NextRequest) {
  const exportType = req.nextUrl.searchParams.get('type') === 'alerts' ? 'alerts' : 'telemetry';
  const limit = Math.min(1000, Math.max(1, Number(req.nextUrl.searchParams.get('limit') || 200)));

  try {
    let csvContent = '';
    if (exportType === 'alerts') {
      const res = await queryDb(
        `SELECT id, severity, category, title, current_value, prev_value, delta_value, trend, data_origin, created_at
         FROM alert_bulletins
         ORDER BY created_at DESC
         LIMIT $1`,
        [limit]
      );
      const header = 'id,severity,category,title,current_value,prev_value,delta_value,trend,data_origin,created_at';
      const rows = res.rows.map((r) =>
        [
          r.id,
          r.severity,
          r.category,
          r.title,
          r.current_value,
          r.prev_value,
          r.delta_value,
          r.trend,
          r.data_origin,
          r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at,
        ]
          .map(escapeCsv)
          .join(',')
      );
      csvContent = `\uFEFF${header}\n${rows.join('\n')}`;
    } else {
      const res = await queryDb(
        `SELECT device_id, fire, soil1_alert, soil1_raw, soil1_percent, soil2_alert, soil2_raw, soil2_percent, water_level_m, battery_v, data_source, recorded_at
         FROM iot_telemetry
         ORDER BY recorded_at DESC
         LIMIT $1`,
        [limit]
      );
      const header =
        'device_id,fire,soil1_alert,soil1_raw,soil1_percent,soil2_alert,soil2_raw,soil2_percent,water_level_m,battery_v,data_source,recorded_at';
      const rows = res.rows.map((r) =>
        [
          r.device_id,
          r.fire,
          r.soil1_alert,
          r.soil1_raw,
          r.soil1_percent,
          r.soil2_alert,
          r.soil2_raw,
          r.soil2_percent,
          r.water_level_m,
          r.battery_v,
          r.data_source,
          r.recorded_at instanceof Date ? r.recorded_at.toISOString() : r.recorded_at,
        ]
          .map(escapeCsv)
          .join(',')
      );
      csvContent = `\uFEFF${header}\n${rows.join('\n')}`;
    }

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="easup_${exportType}_${Date.now()}.csv"`,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'PostGIS chưa kết nối';
    return new NextResponse(`\uFEFFerror\n"${msg.replace(/"/g, '""')}"`, {
      status: 200,
      headers: { 'Content-Type': 'text/csv; charset=utf-8' },
    });
  }
}

