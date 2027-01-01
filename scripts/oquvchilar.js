// Hamma o'quvchini birdaniga o'chirish (masalan, hammasi qaytadan ro'yxatdan o'tadigan bo'lsa)
// Sanash:   node scripts/oquvchilar.js sanash          hech narsani o'zgartirmaydi, faqat sonlarni yozadi
// O'chirish: node scripts/oquvchilar.js ochir 36       avval zaxira oladi; o'quvchilar soni 36 bo'lmasa, to'xtaydi
// Ustozlar, operator, mavzular, testlar, guruhlar va tasdiq kutayotgan arizalar qoladi.
import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, renameSync } from 'node:fs';
import path from 'node:path';

const dir = process.env.DATA_DIR || path.join(import.meta.dirname, '..', 'data'), file = path.join(dir, 'sayt.db'), [what, expected] = process.argv.slice(2);
const say = (...a) => console.log("O'QUVCHILAR:", ...a), stop = m => { say(m); process.exit(1); };
if (!['sanash', 'ochir'].includes(what)) stop('sanash yoki ochir <soni> deb yozing');
if (!existsSync(file)) stop('baza topilmadi');

// Baza shu yerda yangilanmaydi: eski ko'rinishdagisi ham o'qiladi
const db = new DatabaseSync(file); db.exec('PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;');
const all = (sql, ...a) => db.prepare(sql).all(...a), q = n => `"${n.replace(/"/g, '""')}"`, WHO = "(SELECT id FROM users WHERE role='student')";
const tables = all("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").map(t => t.name);
// O'quvchiga bog'langan yozuvlar. Qaysi jadvalda bo'lsa ham topiladi
const owned = tables.flatMap(t => all(`PRAGMA foreign_key_list(${q(t)})`).filter(f => f.table === 'users').map(f => [t, f.from]));
if (tables.includes('hw_files') && !owned.some(([t]) => t === 'hw_files')) owned.push(['hw_files', 'user_id']);
const count = () => all("SELECT COUNT(*) AS n FROM users WHERE role='student'")[0].n, n = count();
const links = s => (s.match(/\/uploads\/[a-f0-9]+\.[a-z0-9]+/g) ?? []), rowsOf = ([t, c]) => all(`SELECT * FROM ${q(t)} WHERE ${q(c)} IN ${WHO}`);

say(`${n} ta o'quvchi, ${all("SELECT COUNT(*) AS n FROM users WHERE role<>'student'")[0].n} ta ustoz va operator, ${tables.includes('requests') ? all('SELECT COUNT(*) AS n FROM requests')[0].n : 0} ta kutayotgan ariza`);
say('ularga tegishli yozuvlar: ' + (owned.map(o => [o[0], rowsOf(o).length]).filter(([, k]) => k).map(([t, k]) => `${t} ${k}`).join(', ') || "yo'q"));
if (what === 'sanash') process.exit(0);

if (!/^\d+$/.test(expected ?? '') || Number(expected) !== n || !n) stop(`kutilgan son ${expected}, bazada ${n}. Hech narsa o'chirilmadi`);
const save = path.join(dir, 'zaxira-oquvchilar-' + new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-'));
mkdirSync(path.join(save, 'uploads'), { recursive: true }); db.prepare('VACUUM INTO ?').run(path.join(save, 'sayt.db'));
const copy = new DatabaseSync(path.join(save, 'sayt.db'), { readOnly: true }), kept = copy.prepare("SELECT COUNT(*) AS n FROM users WHERE role='student'").get().n, whole = copy.prepare('PRAGMA integrity_check').get().integrity_check; copy.close();
if (kept !== n || whole !== 'ok') stop("zaxira to'liq chiqmadi. Hech narsa o'chirilmadi");

const mine = new Set([...links(JSON.stringify(all("SELECT * FROM users WHERE role='student'"))), ...owned.flatMap(o => links(JSON.stringify(rowsOf(o)))), ...(tables.includes('hw_files') ? rowsOf(['hw_files', 'user_id']).map(f => '/uploads/' + f.name) : [])]);
db.exec('BEGIN IMMEDIATE');
try { if (tables.includes('hw_files')) db.exec(`DELETE FROM hw_files WHERE user_id IN ${WHO}`); db.exec("DELETE FROM users WHERE role='student'"); if (count()) throw new Error('qoldi'); db.exec('COMMIT'); }
catch (e) { db.exec('ROLLBACK'); stop(`xato: ${e.message}. Hech narsa o'chirilmadi`); }
// Fayllar o'chirilmaydi, zaxira papkasiga ko'chiriladi. Boshqa joyda ishlatilgani joyida qoladi
const used = new Set(tables.flatMap(t => links(JSON.stringify(all(`SELECT * FROM ${q(t)}`))))); let moved = 0;
for (const u of mine) { const from = path.join(dir, u); if (!used.has(u) && existsSync(from)) { renameSync(from, path.join(save, u)); moved++; } }
say(`${n} ta o'quvchi o'chirildi, ${moved} ta fayli ko'chirildi. Zaxira: ${save}`); db.close();
