// Yordam chati: avval Jarvis javob beradi, so'ralsa operator (support hisobi) ulanadi.
import { answer, chips, wantsOperator, TOPICS } from './jarvis.js';
import { Limiter } from './auth.js';

export const SUPPORT_SCHEMA = `
CREATE TABLE IF NOT EXISTS chats(
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  state TEXT NOT NULL DEFAULT 'jarvis' CHECK(state IN ('jarvis','operator')),
  asked INTEGER, closed_id INTEGER, user_seen INTEGER NOT NULL DEFAULT 0, op_seen INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS messages(
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  who TEXT NOT NULL CHECK(who IN ('user','jarvis','operator')), text TEXT NOT NULL, meta TEXT NOT NULL DEFAULT '{}', at INTEGER NOT NULL,
  seen INTEGER NOT NULL DEFAULT 0); -- 1: qarshi tomon o'qidi (chatdagi ikkinchi belgi)
CREATE INDEX IF NOT EXISTS messages_user ON messages(user_id, id);
`;
/** Eski yozishmalarda har bir xabarning o'z belgisi yo'q edi, u suhbatning qayergacha o'qilganidan olinadi. */
export const fillSeen = db => db.exec(`UPDATE messages SET seen=1 WHERE EXISTS(SELECT 1 FROM chats c WHERE c.user_id=messages.user_id AND (
  (who='operator' AND id<=c.user_seen) OR (who='user' AND (c.asked IS NULL OR id<=c.op_seen OR id>c.closed_id))))`);
const KEEP = 300, SHOW = 100, ONLINE = 40e3;

export function supportRoutes({ db, tx, all, get, run, str, HttpError, pay }) {
  const perUser = new Limiter(20, 60e3);
  let seenAt = 0; // operator oxirgi marta qachon saytda edi
  const online = () => Date.now() - seenAt < ONLINE;

  const chat = id => { run('INSERT OR IGNORE INTO chats(user_id) VALUES(?)', id); return get('SELECT * FROM chats WHERE user_id=?', id); };
  function add(id, who, text, meta = {}, seen = 0) {
    const m = Number(run('INSERT INTO messages(user_id,who,text,meta,at,seen) VALUES(?,?,?,?,?,?)', id, who, text, JSON.stringify(meta), Date.now(), seen).lastInsertRowid);
    run('DELETE FROM messages WHERE user_id=? AND id<=(SELECT id FROM messages WHERE user_id=? ORDER BY id DESC LIMIT 1 OFFSET ?)', id, id, KEEP);
    return m;
  }
  const read = (id, upto = null) => all(`SELECT id,who,text,meta,at,seen FROM messages WHERE user_id=? AND id<=? ORDER BY id DESC LIMIT ${SHOW}`, id, upto ?? Number.MAX_SAFE_INTEGER)
    .reverse().map(({ meta, seen, ...m }) => ({ ...m, ...JSON.parse(meta), seen: !!seen }));
  /** `who` yozgan xabarlarni qarshi tomon ochib ko'rdi. */
  const opened = (id, who, upto = null) => run('UPDATE messages SET seen=1 WHERE user_id=? AND who=? AND seen=0 AND id<=?', id, who, upto ?? Number.MAX_SAFE_INTEGER);
  const noSupport = u => { if (u.role === 'support') throw new HttpError(403, "Bu chat o'quvchi va ustozlar uchun"); };
  const view = u => {
    const c = chat(u.id), messages = read(u.id);
    if (messages.length) { run('UPDATE chats SET user_seen=? WHERE user_id=?', messages.at(-1).id, u.id); opened(u.id, 'operator'); }
    return { state: c.state, online: online(), chips: chips(u), messages };
  };
  function toOperator(id) {
    if (chat(id).state === 'operator') return;
    run("UPDATE chats SET state='operator', asked=?, closed_id=NULL, op_seen=(SELECT COALESCE(MAX(id),0) FROM messages WHERE user_id=?) WHERE user_id=?", Date.now(), id, id); // chaqiruvning o'zi ham bitta yangi xabar
    add(id, 'jarvis', online() ? "Operatorni chaqirdim, u hozir saytda. Savolingizni batafsil yozing. Operator shu suhbatni o'qiydi."
      : "Operatorni chaqirdim. Hozir u saytda emas, kirganida shu yerda javob beradi. Savolingizni batafsil yozib qoldiring. Operator shu suhbatni o'qiydi.");
  }
  /** Pul haqidagi savolga raqamlar bazadan olinadi, qolganiga tayyor javob beriladi. */
  function reply(text, user, previous) {
    const money = TOPICS.some(t => t.q === text) ? null : pay().about(text, user); if (money) return money;
    const { live, ...r } = answer(text, user, all('SELECT l.id, l.title, s.name AS section FROM lessons l LEFT JOIN sections s ON s.id=l.grade'), previous); return live ? pay().live(live, user) : r;
  }
  const limit = u => { const k = String(u.id); if (perUser.blocked(k)) throw new HttpError(429, "Juda ko'p xabar yozdingiz, bir daqiqa kuting"); perUser.hit(k); };
  // Operator faqat o'zi chaqirilgan suhbatlarni ko'radi
  const theirs = id => { const c = get('SELECT c.*, u.name, u.class, u.login, u.role, u.track, u.avatar FROM chats c JOIN users u ON u.id=c.user_id WHERE c.user_id=? AND c.asked IS NOT NULL', id); if (!c) throw new HttpError(404, 'Murojaat topilmadi'); return c; };
  const person = c => ({ id: c.user_id, name: c.name, class: c.class, login: c.login, role: c.role, track: c.track, avatar: c.avatar, state: c.state });

  const routes = [
    ['GET', '/api/chat', 'user', ({ user }) => { noSupport(user); return view(user); }],
    ['GET', '/api/chat/unread', 'user', ({ user }) => ({ unread: get("SELECT COUNT(*) AS n FROM messages m JOIN chats c ON c.user_id=m.user_id WHERE m.user_id=? AND (m.who='operator' OR json_extract(m.meta,'$.notice')) AND m.id>c.user_seen", user.id).n })],
    ['POST', '/api/chat', 'user', ({ user, body }) => {
      noSupport(user); const text = str(body.text, 1000, 'Xabar', true); limit(user);
      return tx(db, () => {
        const c = chat(user.id), last = read(user.id).at(-1);
        add(user.id, 'user', text, {}, c.state === 'jarvis' ? 1 : 0); // Jarvis darrov o'qiydi, operator esa suhbatni ochganda
        if (c.state === 'jarvis') {
          if (wantsOperator(text, last?.operator)) toOperator(user.id);
          else { const { text: t, ...meta } = reply(text, user, last?.who === 'jarvis' ? last.text : ''); add(user.id, 'jarvis', t, meta); }
        }
        return view(user);
      });
    }],
    ['POST', '/api/chat/operator', 'user', ({ user }) => { noSupport(user); limit(user); return tx(db, () => { toOperator(user.id); return view(user); }); }],
    ['POST', '/api/chat/jarvis', 'user', ({ user }) => { noSupport(user); limit(user); return tx(db, () => {
      if (chat(user.id).state === 'operator') { const m = add(user.id, 'jarvis', "Yana men, Jarvis. Savolingizni yozing. Operator kerak bo'lsa, istalgan payt chaqirasiz."); run("UPDATE chats SET state='jarvis', closed_id=? WHERE user_id=?", m, user.id); }
      return view(user);
    }); }],

    ['GET', '/api/support/chats', 'support', () => { seenAt = Date.now(); return { chats: all(`SELECT c.*, u.name, u.class, u.login, u.role, u.track, u.avatar,
        (SELECT COUNT(*) FROM messages m WHERE m.user_id=c.user_id AND m.who<>'operator' AND json_extract(m.meta,'$.notice') IS NULL AND m.id>c.op_seen AND c.state='operator') AS unread,
        (SELECT text FROM messages m WHERE m.user_id=c.user_id AND m.who<>'jarvis' AND m.id<=COALESCE(c.closed_id, 9e15) ORDER BY m.id DESC LIMIT 1) AS last,
        (SELECT at FROM messages m WHERE m.user_id=c.user_id AND m.id<=COALESCE(c.closed_id, 9e15) ORDER BY m.id DESC LIMIT 1) AS at
      FROM chats c JOIN users u ON u.id=c.user_id WHERE c.asked IS NOT NULL ORDER BY c.state='operator' DESC, at DESC LIMIT 200`)
      .map(c => ({ ...person(c), unread: c.unread, last: c.last ?? '', at: c.at })) }; }],
    ['GET', '/api/support/chats/:id', 'support', ({ id }) => { seenAt = Date.now(); const c = theirs(id), messages = read(id, c.closed_id);
      if (messages.length) { run('UPDATE chats SET op_seen=? WHERE user_id=?', messages.at(-1).id, id); opened(id, 'user', c.closed_id); }
      return { user: person(c), messages }; }],
    ['POST', '/api/support/chats/:id', 'support', ({ id, body }) => { seenAt = Date.now(); const text = str(body.text, 2000, 'Javob', true);
      return tx(db, () => { theirs(id); run("UPDATE chats SET state='operator', closed_id=NULL WHERE user_id=?", id); add(id, 'operator', text); return { ok: true }; }); }],
    ['POST', '/api/support/chats/:id/close', 'support', ({ id }) => tx(db, () => {
      if (theirs(id).state === 'operator') { const m = add(id, 'jarvis', "Operator suhbatni yakunladi. Yana savol bo'lsa, menga yozing."); run("UPDATE chats SET state='jarvis', closed_id=? WHERE user_id=?", m, id); }
      return { ok: true };
    })],
  ];
  /** Saytning o'zi yuboradigan xabar (masalan, test tugadi): foydalanuvchida o'qilmagan bo'lib ko'rinadi. */
  const notice = (id, text, meta = {}) => { chat(id); add(id, 'jarvis', text, { ...meta, notice: true }); };
  return { routes, notice, waiting: () => get("SELECT COUNT(*) AS n FROM chats WHERE state='operator'").n };
}
