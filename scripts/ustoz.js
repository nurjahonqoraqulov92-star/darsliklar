// Ustoz parolini yangilash: npm run ustoz
// Sertifikat ustozi uchun: npm run ustoz -- ustoz.sertifikat
// Operator uchun: npm run ustoz -- support
import { openDb } from '../lib/db.js';
import { hashPassword, randomPassword } from '../lib/auth.js';
import path from 'node:path';

const db = openDb(process.env.DATA_DIR || path.join(import.meta.dirname, '..', 'data'));
const t = db.prepare("SELECT id, login FROM users WHERE role IN ('teacher','support') AND login=?").get(process.argv[2] ?? 'ustoz');
if (!t) { console.log("Bunday hisob topilmadi. Avval saytni ishga tushiring: npm start"); process.exit(1); }
const pass = randomPassword(10);
db.prepare('UPDATE users SET pass=? WHERE id=?').run(await hashPassword(pass), t.id);
db.prepare('DELETE FROM sessions WHERE user_id=?').run(t.id);
db.prepare('DELETE FROM twofa WHERE user_id=?').run(t.id); // telefoni yo'qolgan bo'lsa ham kira olsin
console.log(`Login: ${t.login}\nYangi parol: ${pass}`);
