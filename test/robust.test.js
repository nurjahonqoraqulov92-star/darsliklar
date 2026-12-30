import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { start } from './helper.js';

test("buzuq so'rovlar serverni yiqitmaydi", async () => {
  const s = await start();
  try {
    const raw = line => new Promise(r => { let d = ''; const k = net.connect(new URL(s.base).port, '127.0.0.1', () => k.write(line + '\r\nHost: a\r\nConnection: close\r\n\r\n')); k.on('data', b => d += b); k.on('close', () => r(Number(d.split(' ')[1]))); k.on('error', () => {}); });
    assert.equal(await raw('GET // HTTP/1.1'), 400);
    assert.equal(await raw('GET http:// HTTP/1.1'), 400);
    assert.equal(await raw('GET /uploads/%2e%2e%2fsayt.db HTTP/1.1'), 401);
    for (const body of ['null', '[]', '"x"', '{bad']) assert.equal((await s.client()('POST', '/api/login', Buffer.from(body), { 'Content-Type': 'application/json' })).status, 400, body);
    assert.equal((await s.client()('GET', '/')).status, 200);
  } finally { await s.stop(); }
});
