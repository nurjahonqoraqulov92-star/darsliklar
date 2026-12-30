import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('rasmdagi nuqta bosilganda joyidan siljimaydi', () => {
  const css = readFileSync(new URL('../public/style.css', import.meta.url), 'utf8');
  assert.match(css, /button\.dot:not\(:disabled\):active\{transform:translate\(-50%,-50%\)/, 'umumiy button:active nuqtaning translate(-50%,-50%) qoidasini bekor qiladi');
  assert.match(css, /\.dot\.hit\{animation:var\(--in\),/, "aks holda javobdan keyin nuqta yo'qolib qoladi");
});
