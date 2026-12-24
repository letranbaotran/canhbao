import { NextResponse } from 'next/server';
import { queryDb } from '@/lib/db';

export async function GET() {
  try {
    const res = await queryDb<{
      id: string;
      code: string;
      name: string;
      zone_type: string;
      avg_elevation_m: number;
      vulnerable_households: number;
      geometry: unknown;
    }>(
      `SELECT id, code, name, zone_type, avg_elevation_m, vulnerable_households,
              ST_AsGeoJSON(geom)::json AS geometry
       FROM admin_zones
       WHERE deleted_at IS NULL
       ORDER BY code ASC`
    );

    const features = res.rows.map((row) => ({
      type: 'Feature',
      id: row.id,
      properties: {
        code: row.code,
        name: row.name,
        zoneType: row.zone_type,
        avgElevationM: row.avg_elevation_m,
        vulnerableHouseholds: row.vulnerable_households,
      },
      geometry: row.geometry,
    }));

    return NextResponse.json({
      type: 'FeatureCollection',
      source: 'postgis',
      crs: { type: 'name', properties: { name: 'EPSG:4326' } },
      features,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        type: 'FeatureCollection',
        source: 'fallback',
        warning: err instanceof Error ? err.message : 'PostGIS chưa kết nối',
        features: [],
      },
      { status: 200 }
    );
  }
}

