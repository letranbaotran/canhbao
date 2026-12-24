/**
 * Script kích hoạt Cron 4 lần/ngày (00:00, 06:00, 12:00, 18:00 Asia/Ho_Chi_Minh)
 * Ví dụ crontab trên VPS:
 * CRON_TZ=Asia/Ho_Chi_Minh
 * 0 0,6,12,18 * * * curl -sf -X POST -H "x-cron-secret: $CRON_SECRET" http://127.0.0.1:8066/api/cron/run >> /var/log/easup-cron.log 2>&1
 */
const baseUrl = process.env.CRON_TARGET_URL || 'http://127.0.0.1:8066/api/cron/run';
const secret = process.env.CRON_SECRET || 'easup-cron-secret-2026';

async function main() {
  const res = await fetch(baseUrl, {
    method: 'POST',
    headers: { 'x-cron-secret': secret },
  });
  const json = await res.json();
  console.log('[CRON-RUN]', res.status, JSON.stringify(json));
  if (!res.ok) process.exit(1);
}

main().catch((err) => {
  console.error('[CRON-RUN] Error:', err);
  process.exit(1);
});

