import { NextRequest, NextResponse } from 'next/server';
import { runDisasterSyncCron } from '@/services/cronWorkerService';

function isAuthorizedCron(req: NextRequest): boolean {
  const cronSecret = process.env.CRON_SECRET || 'easup-cron-secret-2026';
  const authHeader = req.headers.get('authorization') || '';
  const apiKeyHeader = req.headers.get('x-cron-secret') || req.headers.get('x-api-key') || '';
  return authHeader === `Bearer ${cronSecret}` || apiKeyHeader === cronSecret;
}

export async function POST(req: NextRequest) {
  if (!isAuthorizedCron(req) && process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Unauthorized Cron Trigger' }, { status: 401 });
  }
  const result = await runDisasterSyncCron('easup_4x_daily_sync');
  return NextResponse.json(result, { status: result.success ? 200 : 500 });
}

export async function GET(req: NextRequest) {
  if (!isAuthorizedCron(req) && process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Unauthorized Cron Trigger' }, { status: 401 });
  }
  const result = await runDisasterSyncCron('easup_4x_daily_sync');
  return NextResponse.json(result, { status: result.success ? 200 : 500 });
}

