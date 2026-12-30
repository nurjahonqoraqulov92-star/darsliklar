import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.js';

export async function start(opts = {}) {
  const dir = opts.dataDir ?? mkdtempSync(path.join(tmpdir(), 'bio-'));
  const app = await createApp({ dataDir: dir, teacherPassword: 'ustoz-parol-1', sertPassword: 'sert-parol-1', supportPassword: 'support-parol-1', ...opts });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const client = () => {
    let cookie = '';
    const call = async (method, url, body, headers = {}) => {
      const raw = Buffer.isBuffer(body);
      const r = await fetch(base + url, { method, headers: { 'X-Biologiya': '1', cookie, ...(body && !raw ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: raw ? body : body && JSON.stringify(body) });
      const set = r.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
      const type = r.headers.get('content-type') ?? '';
      return { status: r.status, headers: r.headers, body: type.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()) };
    };
    call.login = (login, password) => call('POST', '/api/login', { login, password });
    return call;
  };
  const teacher = client(); await teacher.login('ustoz', 'ustoz-parol-1');
  const addStudent = async (line = 'Aliyev Vali 8-A') => {
    const { body } = await teacher('POST', '/api/admin/students/import', { text: line });
    const s = client(); await s.login(body.added[0].login, body.added[0].password);
    return Object.assign(s, { cred: body.added[0] });
  };
  return { app, dir, base, client, teacher, addStudent, stop: async (keep) => { await app.close(); if (!keep) rmSync(dir, { recursive: true, force: true }); } };
}
