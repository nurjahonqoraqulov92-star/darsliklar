// Chekdagi yozuvni o'qish: rasm (Tesseract) va PDF (pdf.js). Hammasi shu serverda, chek tashqi xizmatga yuborilmaydi.
// O'qish alohida oqimda ketadi: buzuq yoki juda og'ir fayl saytni to'xtatib qo'ymaydi.
import { createRequire } from 'node:module';
import { copyFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import path from 'node:path';

const MAX_PIXELS = 30e6;

/** Rasm o'lchami, faylning boshidan. Kichik faylga yashirilgan ulkan rasm xotirani to'ldirmasin. */
export function pixels(b) {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return b.readUInt32BE(16) * b.readUInt32BE(20);
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) return 0;
      const m = b[i + 1]; if (m === 0xff) { i++; continue; }
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return b.readUInt16BE(i + 5) * b.readUInt16BE(i + 7);
      i += 2 + b.readUInt16BE(i + 2);
    }
    return 0;
  }
  if (b.length > 30 && b.toString('latin1', 8, 12) === 'WEBP') {
    const kind = b.toString('latin1', 12, 16);
    if (kind === 'VP8X') return (1 + b.readUIntLE(24, 3)) * (1 + b.readUIntLE(27, 3));
    if (kind === 'VP8 ') return (b.readUInt16LE(26) & 0x3fff) * (b.readUInt16LE(28) & 0x3fff);
    if (kind === 'VP8L') { const v = b.readUInt32LE(21); return (1 + (v & 0x3fff)) * (1 + ((v >>> 14) & 0x3fff)); }
  }
  return 0;
}

/** read(fayl) -> { text, info }. O'qilmasa, text bo'sh qaytadi: qarorni ustoz beradi. */
export function createReader({ timeout = 45e3, idle = 120e3 } = {}) {
  let ready = null, chain = Promise.resolve(), sleep = null, told = false, closed = false;
  const stop = async () => { clearTimeout(sleep); const w = ready; ready = null; await (await w?.catch(() => null))?.terminate().catch(() => {}); };

  async function wake() {
    const { default: T } = await import('tesseract.js'), need = createRequire(import.meta.url);
    // Kutubxona ikkala til faylini bitta papkadan kutadi, paketlarda esa ular alohida turadi
    const dir = await mkdtemp(path.join(tmpdir(), 'chek-')); let w;
    try {
      for (const code of ['eng', 'rus']) await copyFile(path.join(path.dirname(need.resolve(`@tesseract.js-data/${code}/package.json`)), '4.0.0_best_int', `${code}.traineddata.gz`), path.join(dir, `${code}.traineddata.gz`));
      w = await T.createWorker(['eng', 'rus'], T.OEM.LSTM_ONLY, { langPath: dir, cacheMethod: 'none', errorHandler: () => {} });
    } finally { await rm(dir, { recursive: true, force: true }).catch(() => {}); }
    // Tinglovchisi yo'q 'error' hodisasi butun serverni o'chirib yuborgan bo'lardi
    w.worker.on('error', e => { console.error('Chek o\'qish oqimi to\'xtadi:', e.message); ready = null; });
    return w;
  }
  const late = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error("vaqt tugadi")), ms); })]).finally(() => clearTimeout(t)); };

  async function image(file) {
    const b = await readFile(file), n = pixels(b); if (!n || n > MAX_PIXELS) throw new Error("rasm o'lchami noto'g'ri");
    const w = await (ready ??= wake());
    return { text: (await w.recognize(b)).data.text, info: '' };
  }
  const pdf = file => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { pdf: file }, resourceLimits: { maxOldGenerationSizeMb: 256 }, stdout: true, stderr: true });
    const t = setTimeout(() => w.terminate(), timeout);
    w.once('message', ok); w.once('error', no); w.once('exit', () => { clearTimeout(t); no(new Error("PDF o'qilmadi")); });
  });

  /** Navbat bilan o'qiladi: bir paytda kelgan cheklar xotirani to'ldirib yubormaydi. */
  function read(file) {
    const job = chain.then(async () => {
      if (closed) return { text: '', info: '' }; clearTimeout(sleep);
      try { return await late(file.endsWith('.pdf') ? pdf(file) : image(file), timeout + 2e3); }
      catch (e) {
        if (e.code === 'ERR_MODULE_NOT_FOUND' || e.code === 'MODULE_NOT_FOUND') { if (!told) console.error("Chek o'qilmaydi: loyiha papkasida `npm install` bajarilmagan."); told = true; ready = null; }
        else { console.error("Chek o'qilmadi:", String(e?.message ?? e).slice(0, 200)); await stop(); }
        return { text: '', info: '' };
      } finally { sleep = setTimeout(stop, idle); sleep.unref(); }
    });
    chain = job; return job;
  }
  return { read, close: async () => { closed = true; await stop(); } };
}

// ---------- PDF oqimi ----------
if (!isMainThread && workerData?.pdf) {
  const dir = new URL('../public/vendor/pdfjs/', import.meta.url), lib = await import(new URL('pdf.min.mjs', dir));
  lib.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', dir).href;
  const doc = await lib.getDocument({ data: new Uint8Array(await readFile(workerData.pdf)), disableFontFace: true, useSystemFonts: false, verbosity: 0 }).promise;
  const { info } = await doc.getMetadata(), lines = [];
  for (let n = 1; n <= Math.min(3, doc.numPages); n++) {
    // Matn faylda chizilish tartibida turadi, ko'rinishdagi qatorlar balandligi bo'yicha yig'iladi
    const rows = [];
    for (const i of (await (await doc.getPage(n)).getTextContent()).items) {
      if (!i.str?.trim()) continue; const [x, y] = i.transform.slice(4);
      const row = rows.find(r => Math.abs(r.y - y) < 4); if (row) row.bits.push([x, i.str]); else rows.push({ y, bits: [[x, i.str]] });
    }
    lines.push(...rows.sort((a, b) => b.y - a.y).map(r => r.bits.sort((a, b) => a[0] - b[0]).map(b => b[1]).join(' ')));
  }
  parentPort.postMessage({ text: lines.join('\n').slice(0, 20000), info: [info?.Creator, info?.Producer].filter(Boolean).join(' | ').slice(0, 300) });
}
