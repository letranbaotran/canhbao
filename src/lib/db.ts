import { Pool, type QueryResult, type QueryResultRow } from 'pg';

const globalForPg = globalThis as unknown as {
  easupPgPool?: Pool;
};

function getConnectionString(): string {
  return (
    process.env.DATABASE_URL ||
    'postgresql://easup_admin:EasupPCTT2026!@127.0.0.1:5435/canhbao_easup?schema=public'
  );
}

export function getPgPool(): Pool {
  if (!globalForPg.easupPgPool) {
    globalForPg.easupPgPool = new Pool({
      connectionString: getConnectionString(),
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 3_000,
    });
  }
  return globalForPg.easupPgPool;
}

export async function queryDb<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  const pool = getPgPool();
  return pool.query<T>(text, params);
}

export async function isDbHealthy(): Promise<boolean> {
  try {
    await queryDb('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

