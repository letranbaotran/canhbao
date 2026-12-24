import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';

async function main() {
  const databaseUrl =
    process.env.DATABASE_URL ||
    'postgresql://easup_admin:EasupPCTT2026!@127.0.0.1:5435/canhbao_easup?schema=public';

  const sqlPath = path.resolve(process.cwd(), 'prisma/migrations/001_init_postgis_9_tables.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  const pool = new Pool({ connectionString: databaseUrl });
  try {
    console.log('[MIGRATION] Đang chạy migration PostGIS 001_init_postgis_9_tables.sql...');
    await pool.query(sql);
    const res = await pool.query(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;`
    );
    console.log(
      '[MIGRATION] Thành công! Các bảng hiện có:',
      res.rows.map((r) => r.table_name).join(', ')
    );
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('[MIGRATION] Lỗi:', err);
  process.exit(1);
});

