// Hisoblarni (ism, login, shifrlangan parol) boshqa serverga ko'chirish uchun matn: node scripts/hisoblar.js
// Chiqqan matn maxfiy. Uni yangi serverdagi ACCOUNTS o'zgaruvchisiga qo'ying, sayt yongach o'chiring.
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { exportAccounts } from '../lib/db.js';

const db = new DatabaseSync(path.join(process.env.DATA_DIR || path.join(import.meta.dirname, '..', 'data'), 'sayt.db'), { readOnly: true });
process.stdout.write(exportAccounts(db));
