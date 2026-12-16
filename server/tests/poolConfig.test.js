const { buildPoolConfig } = require('../src/config/poolConfig');

describe('buildPoolConfig', () => {
  it('memakai nilai default yang aman', () => {
    const cfg = buildPoolConfig({ DATABASE_URL: 'postgresql://contoh' });
    expect(cfg.connectionString).toBe('postgresql://contoh');
    expect(cfg.max).toBe(5);
    expect(cfg.idleTimeoutMillis).toBe(30000);
    expect(cfg.connectionTimeoutMillis).toBe(10000);
    expect(cfg.keepAlive).toBe(true);
  });

  it('membaca nilai dari env', () => {
    const cfg = buildPoolConfig({ DB_POOL_MAX: '8', DB_IDLE_TIMEOUT_MS: '20000' });
    expect(cfg.max).toBe(8);
    expect(cfg.idleTimeoutMillis).toBe(20000);
  });

  it('membatasi nilai ekstrem', () => {
    expect(buildPoolConfig({ DB_POOL_MAX: '999' }).max).toBe(20);
    expect(buildPoolConfig({ DB_POOL_MAX: '0' }).max).toBe(1);
  });

  it('nilai bukan angka kembali ke default', () => {
    expect(buildPoolConfig({ DB_POOL_MAX: 'abc' }).max).toBe(5);
  });
});
