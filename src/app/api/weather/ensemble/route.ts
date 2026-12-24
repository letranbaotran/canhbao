import { NextRequest, NextResponse } from 'next/server';
import { queryDb } from '@/lib/db';

export async function GET(req: NextRequest) {
  const locationCode = req.nextUrl.searchParams.get('locationCode');
  const limit = Math.min(200, Math.max(1, Number(req.nextUrl.searchParams.get('limit') || 56)));

  try {
    const res = locationCode
      ? await queryDb(
          `SELECT id, location_code, run_at, valid_at, rain_min_mm, rain_p50_mm, rain_max_mm,
                  temp_max_c, wind_max_kmh, model_count
           FROM weather_ensemble_runs
           WHERE location_code = $1
           ORDER BY run_at DESC, valid_at ASC
           LIMIT $2`,
          [locationCode, limit]
        )
      : await queryDb(
          `SELECT id, location_code, run_at, valid_at, rain_min_mm, rain_p50_mm, rain_max_mm,
                  temp_max_c, wind_max_kmh, model_count
           FROM weather_ensemble_runs
           ORDER BY run_at DESC, valid_at ASC
           LIMIT $1`,
          [limit]
        );

    return NextResponse.json({
      success: true,
      source: 'postgis',
      count: res.rows.length,
      runs: res.rows,
    });
  } catch (err: unknown) {
    return NextResponse.json({
      success: true,
      source: 'fallback',
      warning: err instanceof Error ? err.message : 'PostGIS chưa kết nối',
      count: 0,
      runs: [],
    });
  }
}

