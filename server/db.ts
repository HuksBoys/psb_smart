import mysql from 'mysql2/promise';

declare global {
  var __spkMysqlPool: mysql.Pool | null | undefined;
  var __spkSslVerified: boolean | undefined;
  var __spkSslForceRequiredFallback: boolean | undefined;
}

export function normalizeDatabaseUrl(rawUrl: string): string {
  const value = rawUrl.trim();
  return value.startsWith('//') ? `mysql:${value}` : value;
}

export function isDatabaseConfigured(): boolean {
  const dbUrl = normalizeDatabaseUrl(process.env.DATABASE_URL ?? '');
  const hasMysqlUrl = /^mysqls?:\/\//i.test(dbUrl);
  return Boolean(
    hasMysqlUrl ||
      (process.env.MYSQL_HOST?.trim() &&
        process.env.MYSQL_USER?.trim() &&
        process.env.MYSQL_PASSWORD !== undefined)
  );
}

function getEffectiveSslMode(): string {
  const envMode = (process.env.MYSQL_SSL_MODE ?? '').trim().toUpperCase();
  if (envMode) return envMode;
  const dbUrl = (process.env.DATABASE_URL ?? '').trim();
  const match = dbUrl.match(/[?&]ssl-mode=([^&]+)/i);
  return match ? decodeURIComponent(match[1]).trim().toUpperCase() : '';
}

function stripSurroundingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function formatPemCertificates(pemText: string): string | undefined {
  const normalized = pemText.replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n').replace(/\r\n/g, '\n');
  const matches = normalized.matchAll(
    /-----BEGIN CERTIFICATE-----([\s\S]*?)-----END CERTIFICATE-----/g
  );
  const certs: string[] = [];
  for (const m of matches) {
    const body = m[1].replace(/\s+/g, '');
    if (!body) continue;
    const wrapped = body.match(/.{1,64}/g)?.join('\n') ?? body;
    certs.push(`-----BEGIN CERTIFICATE-----\n${wrapped}\n-----END CERTIFICATE-----`);
  }
  return certs.length > 0 ? certs.join('\n') : undefined;
}

function decodeBase64ToUtf8(raw: string): string {
  const cleaned = raw.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = cleaned.padEnd(cleaned.length + ((4 - (cleaned.length % 4)) % 4), '=');
  return Buffer.from(padded, 'base64').toString('utf8');
}

export function normalizePemCertificate(rawInput?: string): string | undefined {
  if (!rawInput) return undefined;
  const raw = stripSurroundingQuotes(rawInput);
  if (!raw) return undefined;

  if (raw.includes('BEGIN CERTIFICATE')) {
    return formatPemCertificates(raw);
  }

  const decoded1 = decodeBase64ToUtf8(raw);
  if (decoded1.includes('BEGIN CERTIFICATE')) {
    return formatPemCertificates(decoded1);
  }

  // Handle accidental double-base64 encoding
  const decoded2 = decodeBase64ToUtf8(decoded1);
  if (decoded2.includes('BEGIN CERTIFICATE')) {
    return formatPemCertificates(decoded2);
  }

  return undefined;
}

function buildSslConfig(forceRequiredFallback = false): mysql.SslOptions | undefined {
  const caPem = normalizePemCertificate(process.env.MYSQL_SSL_CA_BASE64);
  const sslMode = getEffectiveSslMode();
  const dbUrl = (process.env.DATABASE_URL ?? '').trim();
  const host = (process.env.MYSQL_HOST ?? '').trim();

  const requiresSsl =
    Boolean(caPem) ||
    sslMode === 'REQUIRED' ||
    sslMode === 'VERIFY_CA' ||
    sslMode === 'VERIFY_IDENTITY' ||
    /ssl-mode=(required|verify_ca|verify_identity)/i.test(dbUrl) ||
    host.endsWith('.aivencloud.com');

  if (!requiresSsl) {
    return undefined;
  }

  if (forceRequiredFallback) {
    return {
      rejectUnauthorized: false,
    };
  }

  if (caPem) {
    return {
      ca: caPem,
      rejectUnauthorized: true,
      ...(sslMode === 'VERIFY_IDENTITY' ? { verifyIdentity: true } : {}),
    };
  }

  return {
    rejectUnauthorized: false,
  };
}

function parseDatabaseUrl(rawUrl: string): mysql.PoolOptions {
  const parsed = new URL(normalizeDatabaseUrl(rawUrl));
  const database = parsed.pathname.replace(/^\//, '') || 'defaultdb';
  return {
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 3306,
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database,
  };
}

function createMysqlPool(forceRequiredFallback = false): mysql.Pool {
  const connectionLimit = Math.max(
    1,
    Math.min(20, Number(process.env.MYSQL_CONNECTION_LIMIT) || 5)
  );
  const ssl = buildSslConfig(forceRequiredFallback);

  const baseOptions: mysql.PoolOptions = process.env.DATABASE_URL?.trim()
    ? parseDatabaseUrl(process.env.DATABASE_URL.trim())
    : {
        host: process.env.MYSQL_HOST?.trim(),
        port: Number(process.env.MYSQL_PORT) || 3306,
        user: process.env.MYSQL_USER?.trim(),
        password: process.env.MYSQL_PASSWORD ?? '',
        database: process.env.MYSQL_DATABASE?.trim() || 'defaultdb',
      };

  return mysql.createPool({
    ...baseOptions,
    ssl,
    waitForConnections: true,
    connectionLimit,
    queueLimit: 0,
    connectTimeout: 5000,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
    timezone: '+07:00',
  });
}

export function getPool(): mysql.Pool | null {
  if (!isDatabaseConfigured()) {
    return null;
  }

  if (!globalThis.__spkMysqlPool) {
    globalThis.__spkMysqlPool = createMysqlPool(Boolean(globalThis.__spkSslForceRequiredFallback));
  }

  return globalThis.__spkMysqlPool;
}

export async function getVerifiedPool(): Promise<mysql.Pool | null> {
  const pool = getPool();
  if (!pool) return null;
  if (globalThis.__spkSslVerified) return pool;

  try {
    await pool.query('SELECT 1');
    globalThis.__spkSslVerified = true;
    return pool;
  } catch (err) {
    const code = (err as { code?: string })?.code ?? '';
    const msg = err instanceof Error ? err.message : '';
    const isSslCertError =
      code === 'HANDSHAKE_SSL_ERROR' ||
      code === 'SELF_SIGNED_CERT_IN_CHAIN' ||
      code === 'DEPTH_ZERO_SELF_SIGNED_CERT' ||
      msg.toLowerCase().includes('self-signed certificate');

    const sslMode = getEffectiveSslMode();
    const isStrictCaMode = sslMode === 'VERIFY_CA' || sslMode === 'VERIFY_IDENTITY';

    if (isSslCertError && !isStrictCaMode && !globalThis.__spkSslForceRequiredFallback) {
      console.warn(
        'SSL CA verification failed under REQUIRED mode; falling back to encrypted TLS without strict CA chain verification.'
      );
      globalThis.__spkSslForceRequiredFallback = true;
      try {
        await pool.end();
      } catch {
        // ignore close error
      }
      const fallbackPool = createMysqlPool(true);
      globalThis.__spkMysqlPool = fallbackPool;
      await fallbackPool.query('SELECT 1');
      globalThis.__spkSslVerified = true;
      return fallbackPool;
    }

    throw err;
  }
}
