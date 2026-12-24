import { NextResponse } from 'next/server';
import { queryDb } from '@/lib/db';
import { cacheGetJson } from '@/lib/redis';

export async function GET() {
  try {
    const [zonesRes, reservoirsRes, latestTelemetryRes, hotspotsRes, bulletinsRes, cronRes] =
      await Promise.all([
        queryDb<{ total: string }>(`SELECT COUNT(*) AS total FROM admin_zones WHERE deleted_at IS NULL`),
        queryDb(`SELECT code, name, max_capacity_m3, normal_capacity_m3, mndbt_m, alarm_lv1_m, alarm_lv2_m, alarm_lv3_m FROM reservoirs ORDER BY code`),
        queryDb(`SELECT device_id, fire, soil1_alert, soil1_percent, soil2_alert, soil2_percent, water_level_m, recorded_at FROM iot_telemetry ORDER BY recorded_at DESC LIMIT 5`),
        queryDb<{ total: string }>(`SELECT COUNT(*) AS total FROM fire_hotspots WHERE acq_datetime >= NOW() - INTERVAL '24 hours'`),
        queryDb(`SELECT id, severity, category, title, summary_text, current_value, delta_value, trend, data_origin, created_at FROM alert_bulletins ORDER BY created_at DESC LIMIT 10`),
        queryDb(`SELECT job_name, started_at, finished_at, status, records_upserted FROM cron_execution_logs ORDER BY started_at DESC LIMIT 5`),
      ]);

    const cachedSatellite = await cacheGetJson('satellite:latest');

    return NextResponse.json({
      success: true,
      source: 'postgis',
      counts: {
        adminZones: Number(zonesRes.rows[0]?.total ?? 0),
        hotspots24h: Number(hotspotsRes.rows[0]?.total ?? 0),
      },
      reservoirs: reservoirsRes.rows,
      latestTelemetry: latestTelemetryRes.rows,
      recentBulletins: bulletinsRes.rows,
      recentCronLogs: cronRes.rows,
      satelliteLayers: cachedSatellite,
    });
  } catch (err: unknown) {
    return NextResponse.json({
      success: true,
      source: 'fallback',
      warning: err instanceof Error ? err.message : 'PostGIS chưa kết nối',
      counts: { adminZones: 22, hotspots24h: 0 },
      reservoirs: [],
      latestTelemetry: [],
      recentBulletins: [],
      recentCronLogs: [],
    });
  }
}

