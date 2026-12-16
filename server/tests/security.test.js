const express = require('express');
const request = require('supertest');
const { parseOrigins, buildCorsOptions, applySecurity } = require('../src/config/security');

function makeApp(env) {
  const app = express();
  applySecurity(app, env);
  app.get('/ping', (req, res) => res.json({ ok: true }));
  return app;
}

function askOrigin(options, origin) {
  return new Promise((resolve) => {
    options.origin(origin, (err, allowed) => resolve(allowed));
  });
}

describe('parseOrigins', () => {
  it('merapikan spasi, garis miring akhir, dan entri kosong', () => {
    expect(parseOrigins(' https://a.com/ , ,http://b.com ')).toEqual([
      'https://a.com',
      'http://b.com',
    ]);
  });

  it('nilai kosong menghasilkan daftar kosong', () => {
    expect(parseOrigins(undefined)).toEqual([]);
  });
});

describe('buildCorsOptions', () => {
  it('produksi tanpa daftar origin menolak semua origin', () => {
    expect(buildCorsOptions({ NODE_ENV: 'production' })).toEqual({ origin: false });
  });

  it('pengembangan tanpa daftar origin mengizinkan lokal', () => {
    expect(buildCorsOptions({ NODE_ENV: 'development' })).toEqual({ origin: true });
  });

  it('hanya origin dalam daftar yang diizinkan', async () => {
    const options = buildCorsOptions({ CORS_ORIGIN: 'https://app.vercel.app' });
    expect(await askOrigin(options, 'https://app.vercel.app')).toBe(true);
    expect(await askOrigin(options, 'https://situs-asing.example')).toBe(false);
  });

  it('permintaan tanpa header Origin tetap dilayani', async () => {
    const options = buildCorsOptions({ CORS_ORIGIN: 'https://app.vercel.app' });
    expect(await askOrigin(options, undefined)).toBe(true);
  });
});

describe('applySecurity', () => {
  const env = { CORS_ORIGIN: 'https://app.vercel.app', NODE_ENV: 'production' };

  it('origin resmi mendapat header CORS', async () => {
    const res = await request(makeApp(env)).get('/ping').set('Origin', 'https://app.vercel.app');
    expect(res.headers['access-control-allow-origin']).toBe('https://app.vercel.app');
  });

  it('origin asing tidak mendapat header CORS', async () => {
    const res = await request(makeApp(env))
      .get('/ping')
      .set('Origin', 'https://situs-asing.example');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('produksi tanpa daftar origin tidak memberi header CORS', async () => {
    const res = await request(makeApp({ NODE_ENV: 'production' }))
      .get('/ping')
      .set('Origin', 'https://app.vercel.app');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('memasang security headers dan menyembunyikan x-powered-by', async () => {
    const res = await request(makeApp(env)).get('/ping');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
