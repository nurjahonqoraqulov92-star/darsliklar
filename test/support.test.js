import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { start } from './helper.js';
import { answer, chips, TOPICS } from '../lib/jarvis.js';

const users = { oquvchi: ['student', 'oddiy'], sert: ['student', 'sertifikat'], ustoz: ['teacher', 'oddiy'], sertUstoz: ['teacher', 'sertifikat'] };
const user = k => ({ role: users[k][0], track: users[k][1] });

test('Jarvis turlicha yozilgan savolni tushunadi', () => {
  const lessons = [{ id: 3, title: 'Barg va fotosintez', section: 'Botanika' }];
  for (const [k, text, q] of [
    ['oquvchi', 'porolni uzgartirmoqchiman', 'Parolni qanday almashtiraman?'], ['oquvchi', 'parolim esimdan chiqdi', "Parolni unutsam nima bo'ladi?"],
    ['oquvchi', 'расм қўйиш', "Profilimga rasm qanday qo'yaman?"], ['oquvchi', 'video ochilmayapti', 'Video ochilmayapti'], ['oquvchi', 'uyin qanday uynaladi', "«Joyini top» o'yini qanday o'ynaladi?"],
    ['oquvchi', 'men bu saytni tushunmayapman', 'Saytda nimalar bor?'], ['ustoz', 'yangi uquvchi qushish', "Yangi o'quvchini qanday qo'shaman?"], ['ustoz', 'uquvchi parolini unutib quydi', "O'quvchi parolini unutdi"],
    ['ustoz', 'rasmga nuqta quyish', "Rasmga nuqta va izoh qanday qo'yaman?"], ['ustoz', 'youtube video qushish', "Video qanday qo'shaman?"], ['sert', 'yozma ishni qanday yuboraman', 'Yozma ishni qanday yuboraman?'], ['sertUstoz', 'yozma ishni baholash', 'Yozma ishni qanday baholayman?'],
    ['oquvchi', 'tungi rejim bormi', 'Tungi rejimni qanday yoqaman?'], ['ustoz', 'sayt fonini qora qilish', 'Tungi rejimni qanday yoqaman?'], ['oquvchi', 'kechasi kuzim charchayapti', 'Tungi rejimni qanday yoqaman?'], ['oquvchi', 'yozuv juda kichik', 'Yozuvlarni qanday kattalashtiraman?'],
    ['oquvchi', 'sayt ishlamayapti', 'Sayt ishlamayapti yoki sekin'], ['oquvchi', 'uyga vazifani qayerga yuboraman', 'Uy vazifani qanday topshiraman?'], ['oquvchi', 'onlayn darsga kirolmayapman', 'Onlayn darsga qanday kiraman?'], ['oquvchi', 'necha marta kelmaganman', "Davomatimni qayerdan ko'raman?"], ['oquvchi', 'profilimga birov kirgan', "Hisobimga begona odam kirgan bo'lsa-chi?"],
    ['ustoz', 'tulovni qanday kiritaman', "To'lovni qanday yozaman?"], ['ustoz', 'slayd qushmoqchiman', "Slaydli mavzu qanday qo'shaman?"], ['ustoz', 'powerpoint taqdimotni yuklash', "Slaydli mavzu qanday qo'shaman?"], ['ustoz', 'yangi mavzu qushish', "Yangi mavzu qanday qo'shaman?"], ['ustoz', 'yangi bulim ochish', "Yangi bo'lim qanday ochaman?"], ['ustoz', 'guruh ochish', 'Guruh va dars narxini qanday kiritaman?'],
  ]) assert.equal(TOPICS.find(t => t.text === answer(text, user(k), lessons).text)?.q, q, text);
  assert.equal(answer('fotosintez nima', user('oquvchi'), lessons).links[0][0], '#/dars/3');
  assert.ok(answer('bugun havo qanday', user('oquvchi'), lessons).operator);
  const first = answer('test', user('oquvchi')); assert.ok(answer('test tushunmadim', user('oquvchi'), [], first.text).operator, 'bir xil javob takrorlanmaydi');
  for (const k in users) for (const c of chips(user(k))) assert.ok(TOPICS.some(t => t.q === c && answer(c, user(k)).text === t.text), c);
  for (const t of TOPICS) { const k = { all: 'oquvchi', student: 'oquvchi', teacher: 'ustoz', sert: 'sert', sertUstoz: 'sertUstoz' }[t.for]; assert.equal(answer(t.q, user(k)).text, t.text, t.q); }
});

test("operatorga ulanish, javob va ruxsatlar", async () => {
  const s = await start();
  try {
    const st = await s.addStudent('Aliyev Vali 8-A'), other = await s.addStudent('Boshqa Bola 8-A'), op = s.client();
    const me = (await op.login('support', 'support-parol-1')).body.user; assert.equal(me.role, 'support');
    for (const u of ['/api/admin/students', '/api/admin/requests', '/api/admin/results', '/api/sert']) assert.equal((await op('GET', u)).status, 403, u);
    assert.equal((await op('POST', '/api/chat', { text: 'salom' })).status, 403); assert.equal((await s.client()('GET', '/api/chat')).status, 401);
    const id = (await st('GET', '/api/me')).body.user.id, oid = (await other('GET', '/api/me')).body.user.id, url = '/api/support/chats/' + id;
    const all = (await op('GET', '/api/support/people')).body.people; assert.deepEqual(all.map(p => p.role).sort(), ['student', 'student', 'teacher', 'teacher']); assert.ok(!all.some(p => 'pass' in p));
    const one = (await op('GET', '/api/support/people/' + id)).body; assert.equal(one.name, 'Aliyev Vali'); assert.ok(Array.isArray(one.grades) && !('pass' in one));
    for (const p of all) assert.equal((await op('GET', '/api/support/people/' + p.id)).status, 200); assert.equal((await op('GET', '/api/support/people/' + me.id)).status, 404);
    for (const [m, u] of [['DELETE', '/api/admin/students/' + id], ['POST', `/api/admin/students/${id}/reset`], ['DELETE', `/api/admin/students/${id}/avatar`]]) assert.equal((await op(m, u, m === 'POST' ? {} : undefined)).status, 403);
    for (const c of [st, s.teacher]) for (const [m, u] of [['GET', '/api/support/people'], ['GET', '/api/support/people/' + oid], ['GET', '/api/support/chats'], ['GET', url], ['POST', url]]) assert.equal((await c(m, u, m === 'POST' ? { text: 'x' } : undefined)).status, 403);

    let r = (await st('POST', '/api/chat', { text: 'testni qanday ishlayman' })).body; assert.equal(r.state, 'jarvis'); assert.deepEqual(r.messages.map(m => m.who), ['user', 'jarvis']);
    assert.equal((await op('GET', '/api/support/chats')).body.chats.length, 0); assert.equal((await op('GET', url)).status, 404); assert.equal((await op('POST', url, { text: 'x' })).status, 404);
    r = (await st('POST', '/api/chat', { text: 'menga operator kerak' })).body; assert.equal(r.state, 'operator'); assert.equal(r.online, true);
    r = (await st('POST', '/api/chat', { text: 'parol almashtirish' })).body; assert.equal(r.messages.at(-1).who, 'user', 'operator chaqirilgach Jarvis jim turadi');

    let list = (await op('GET', '/api/support/chats')).body.chats; assert.equal(list.length, 1); assert.equal(list[0].unread, 4 - 2); assert.equal(list[0].name, 'Aliyev Vali'); assert.ok(!('pass' in list[0]));
    assert.equal((await op('GET', url)).body.messages.length, 5); assert.equal((await op('GET', '/api/support/chats')).body.chats[0].unread, 0);
    await op('POST', url, { text: 'Hozir yordam beraman' }); assert.equal((await st('GET', '/api/chat/unread')).body.unread, 1); assert.equal((await other('GET', '/api/chat/unread')).body.unread, 0);
    assert.equal((await st('GET', '/api/chat')).body.messages.at(-1).text, 'Hozir yordam beraman'); assert.equal((await st('GET', '/api/chat/unread')).body.unread, 0);
    assert.equal((await other('GET', '/api/chat')).body.messages.length, 0);

    await op('POST', url + '/close', {}); r = (await st('POST', '/api/chat', { text: 'kitob yoq' })).body; assert.equal(r.state, 'jarvis'); assert.equal(r.messages.at(-1).who, 'jarvis');
    assert.ok(!(await op('GET', url)).body.messages.some(m => m.text === 'kitob yoq'), "yakunlangandan keyingi yozishma operatorga ko'rinmaydi");
    await st('POST', '/api/chat', { text: 'shunaqa ajabtovur narsa' }); r = (await st('POST', '/api/chat', { text: 'ha' })).body; assert.equal(r.state, 'operator', "taklifga «ha» deb javob berdi");
    r = (await st('POST', '/api/chat/jarvis', {})).body; assert.equal(r.state, 'jarvis');

    assert.equal((await st('POST', '/api/chat', { text: ' ' })).status, 400); assert.equal((await st('POST', '/api/chat', { text: 'a'.repeat(1001) })).status, 400);
    const st2 = await Promise.all(Array.from({ length: 25 }, () => other('POST', '/api/chat', { text: 'salom' }).then(x => x.status))); assert.equal(st2.filter(x => x === 429).length, 5);
    await s.teacher('DELETE', '/api/admin/students/' + id); assert.equal((await op('GET', url)).status, 404); assert.equal((await op('GET', '/api/support/chats/' + oid)).status, 404);
  } finally { await s.stop(); }
});

test("o'qildi belgisi: bitta yuborildi, ikkita qarshi tomon o'qidi", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'bio-belgi-')); let s = await start({ dataDir: dir }), st = await s.addStudent('Aliyev Vali 8-A'); const other = await s.addStudent('Boshqa Bola 8-A');
  let op = s.client(); await op.login('support', 'support-parol-1');
  const id = (await st('GET', '/api/me')).body.user.id, url = '/api/support/chats/' + id, say = (c, text) => c('POST', '/api/chat', { text });
  const mine = async () => Object.fromEntries((await st('GET', '/api/chat')).body.messages.filter(m => m.who === 'user').map(m => [m.text, m.seen]));
  const his = async () => Object.fromEntries((await op('GET', url)).body.messages.filter(m => m.who === 'operator').map(m => [m.text, m.seen]));
  const db = () => s.app.db;
  try {
    await say(st, 'salom'); await say(st, 'menga operator kerak'); await say(st, 'birinchi'); await say(st, 'ikkinchi');
    assert.deepEqual(await mine(), { salom: true, 'menga operator kerak': true, birinchi: false, ikkinchi: false }, "Jarvisga yozilgani o'qilgan, operatorga yozilgani hali yo'q");
    await op('GET', '/api/support/chats'); assert.equal((await mine()).birinchi, false, "ro'yxatni ko'rish o'qish emas");
    await say(other, 'operator kerak'); await op('GET', '/api/support/chats/' + (await other('GET', '/api/me')).body.user.id); assert.equal((await mine()).birinchi, false, "boshqa suhbat ochilgani hisobga kirmaydi");
    await op('GET', url); assert.deepEqual([(await mine()).birinchi, (await mine()).ikkinchi], [true, true]); await say(st, 'uchinchi'); assert.equal((await mine()).uchinchi, false);

    await op('GET', url); await op('POST', url, { text: 'javob' }); assert.equal((await his()).javob, false); await st('GET', '/api/chat/unread'); assert.equal((await his()).javob, false, "oyna yopiq bo'lsa, sonni ko'rish o'qish emas");
    await st('GET', '/api/chat'); assert.equal((await his()).javob, true);

    // Operator ochmagan xabar suhbat Jarvisga qaytib, operator yana chaqirilganda ham o'qilgan bo'lib qolmaydi
    await say(st, "o'qilmagan"); await st('POST', '/api/chat/jarvis', {}); await say(st, 'jarvisga'); assert.deepEqual([(await mine())["o'qilmagan"], (await mine()).jarvisga], [false, true]);
    await st('POST', '/api/chat/operator', {}); assert.equal((await mine())["o'qilmagan"], false); await op('GET', url); assert.equal((await mine())["o'qilmagan"], true);
    await op('POST', url + '/close', {}); await say(st, 'yakundan keyin'); assert.equal((await mine())['yakundan keyin'], true);

    // Serverdagi bazada bu ustun yo'q: eski yozishmalar belgisi suhbatning o'zidan olinadi
    await st('POST', '/api/chat/operator', {}); await op('GET', url); await say(st, 'eski kutayotgan'); await op('POST', url, { text: "eski javob" });
    const before = db().prepare("SELECT id, seen FROM messages WHERE who<>'jarvis' ORDER BY id").all(); assert.ok(before.some(m => m.seen) && before.filter(m => !m.seen).length === 2);
    db().exec('ALTER TABLE messages DROP COLUMN seen'); await s.stop(true); s = await start({ dataDir: dir });
    assert.deepEqual(db().prepare("SELECT id, seen FROM messages WHERE who<>'jarvis' ORDER BY id").all(), before);
  } finally { await s.stop(); }
});

test("eski baza support roliga ma'lumot yo'qotmay o'tadi", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'bio-eski-')), s = await start({ dataDir: dir });
  const st = await s.addStudent('Eski Bola 8-A'); await st('POST', '/api/lessons/20/quiz', { answers: Object.fromEntries((await st('GET', '/api/lessons/20')).body.questions.map(q => [q.id, 0])) }); await s.stop(true);
  const db = new DatabaseSync(path.join(dir, 'sayt.db')); db.exec("PRAGMA foreign_keys=OFF; DELETE FROM users WHERE role='support'");
  const sql = db.prepare("SELECT sql FROM sqlite_master WHERE name='users'").get().sql;
  db.exec(sql.replace('CREATE TABLE users', 'CREATE TABLE u2').replace(",'support'", '')); db.exec('INSERT INTO u2 SELECT * FROM users; DROP TABLE users; ALTER TABLE u2 RENAME TO users;');
  assert.doesNotMatch(db.prepare("SELECT sql FROM sqlite_master WHERE name='users'").get().sql, /support/); db.close();
  const n = await start({ dataDir: dir });
  try {
    const c = n.client(); assert.equal((await c.login(st.cred.login, st.cred.password)).status, 200); assert.equal((await c('GET', '/api/profile')).body.recent.length, 1);
    assert.equal((await n.client().login('support', 'support-parol-1')).status, 200);
    const list = (await n.teacher('GET', '/api/admin/students')).body.students; assert.equal(list.length, 1); await n.teacher('DELETE', '/api/admin/students/' + list[0].id);
    assert.equal(n.app.db.prepare('SELECT COUNT(*) AS n FROM results').get().n, 0, "bog'langan yozuvlar ham o'chadi");
  } finally { await n.stop(); }
});
