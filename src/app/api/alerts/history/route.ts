import { NextRequest, NextResponse } from 'next/server';
import { queryDb } from '@/lib/db';

export async function GET(req: NextRequest) {
  const category = req.nextUrl.searchParams.get('category');
  const severity = req.nextUrl.searchParams.get('severity');
  const limit = Math.min(200, Math.max(1, Number(req.nextUrl.searchParams.get('limit') || 50)));

  try {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (category) {
      params.push(category);
      conditions.push(`category = $${params.length}`);
    }
    if (severity) {
      params.push(severity);
      conditions.push(`severity = $${params.length}`);
    }

    params.push(limit);
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await queryDb(
      `SELECT id, severity, category, title, summary_text, current_value, prev_value,
              delta_value, trend, data_origin, audio_url, content_hash, created_at
       FROM alert_bulletins
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${params.length}`,
      params
    );

    return NextResponse.json({
      success: true,
      source: 'postgis',
      count: res.rows.length,
      bulletins: res.rows,
    });
  } catch (err: unknown) {
    return NextResponse.json({
      success: true,
      source: 'fallback',
      warning: err instanceof Error ? err.message : 'PostGIS chưa kết nối',
      count: 0,
      bulletins: [],
    });
  }
}

