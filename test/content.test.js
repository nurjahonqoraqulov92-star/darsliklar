import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { readContent } from '../lib/db.js';

const root = path.join(import.meta.dirname, '..');
test("42 dars to'liq", () => {
  const all = readContent(path.join(root, 'content'));
  assert.deepEqual(all.map(g => g.grade), [5, 6, 7, 8, 9, 10, 11]);
  for (const g of all) {
    assert.equal(g.lessons.length, 6);
    assert.ok(g.lessons.filter(l => l.images.some(i => i.hotspots?.length >= 3)).length >= 2, `${g.grade}-sinfda 2 ta bosiladigan rasm`);
    for (const l of g.lessons) {
      assert.ok(l.title && l.summary && l.body.length >= 4 && l.terms.length >= 3, l.title);
      assert.ok(l.images.length >= 1, l.title + ': rasm yo\'q');
      for (const im of l.images) {
        const f = path.join(root, 'public', im.src);
        assert.ok(existsSync(f) && statSync(f).size < 900_000, im.src);
        assert.ok(im.caption, im.src);
        if (!im.src.endsWith('.svg')) assert.ok(im.credit, im.src + ': muallif yo\'q');
        for (const h of im.hotspots ?? []) assert.ok(h.x > 0 && h.x < 100 && h.y > 0 && h.y < 100 && h.label && h.info, h.label);
      }
      assert.equal(l.questions.length, 5, l.title);
      for (const q of l.questions) { assert.equal(q.length, 5); assert.equal(new Set(q).size, 5, q[0]); }
    }
  }
});
