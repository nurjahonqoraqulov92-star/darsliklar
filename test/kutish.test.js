import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { paceOf } from '../public/ui.js';

test("kutish vaqti bosilgan tugmaning ishiga qarab belgilanadi", () => {
  const is = (ms, ...list) => { for (const [m, u] of list) assert.equal(paceOf(m, u), ms, `${m} ${u}`); };
  is(5000, ['POST', '/api/chek/upload'], ['POST', '/api/chek/upload?kind=pdf']);
  is(2000, ['POST', '/api/register']);
  is(1500, ['POST', '/api/pay/order'], ['POST', '/api/admin/payments'], ['DELETE', '/api/admin/payments/3'], ['POST', '/api/admin/cheks/7/accept'], ['POST', '/api/password'], ['POST', '/api/security/2fa/on']);
  is(1200, ['POST', '/api/lessons/4/quiz'], ['POST', '/api/tests/4/submit']);
  is(800, ['POST', '/api/logout'], ['POST', '/api/support/requests/3/approve'], ['PUT', '/api/settings'], ['POST', '/api/homework/2'], ['DELETE', '/api/admin/tests/4'], ['POST', '/api/chek'], ['PUT', '/api/admin/sert/exams/2']);
});

test("o'qish, suhbat, o'yin va vaqti ketayotgan imtihon kutdirmaydi", () => {
  for (const [m, u] of [['GET', '/api/wallet'], ['GET', '/api/me'], ['PUT', '/api/tests/4'], ['POST', '/api/tests/4/start'], ['PUT', '/api/sert/exams/2'], ['POST', '/api/sert/exams/2/next'], ['POST', '/api/sert/check'], ['POST', '/api/game/finish'],
    ['POST', '/api/chat'], ['POST', '/api/support/chats/2'], ['POST', '/api/admin/upload?kind=image'], ['POST', '/api/homework/upload?kind=pdf'], ['POST', '/api/sert/upload']]) assert.equal(paceOf(m, u), 0, `${m} ${u}`);
});

test("harakatlar kamaytirilganda ham belgi aylanaveradi", () => {
  // Aks holda umumiy "animation:none!important" uni to'xtatadi va sayt qotib qolgandek ko'rinadi
  const css = readFileSync(new URL('../public/style.css', import.meta.url), 'utf8');
  for (const s of ['.calm .spin', '@media(prefers-reduced-motion:reduce){.spin']) assert.match(css.slice(css.indexOf(s)), /^[^}]*animation:spin [\d.]+s linear infinite!important/, s);
});
