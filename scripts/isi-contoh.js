// Mengisi basis data KOSONG dengan data contoh. Jangan dijalankan pada data asli.
import { randomUUID } from 'node:crypto';
import { jsPDF } from 'jspdf';
import { getDb, saveChanges } from '../lib/db.js';
import { hash } from '../lib/server.js';
import { buildSample } from '../lib/contoh.js';

const db = await getDb();
if ((await db.query('select 1 from users limit 1')).length) { console.error('Dibatalkan: basis data sudah berisi akun.'); process.exit(1); }
const pw = hash('bloomora');
const filler = (title, kind) => {
  if (kind === 'gambar') return { name: title + '.png', type: 'image/png', data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' };
  const d = new jsPDF(); d.setFontSize(22); d.text(title, 20, 30); d.setFontSize(12); d.text('Berkas contoh.', 20, 42);
  return { name: title + '.pdf', type: 'application/pdf', data: Buffer.from(d.output('arraybuffer')).toString('base64') };
};
const { S, logins } = buildSample({ now: Date.now(), id: randomUUID, hash: () => pw, filler });
await db.tx(async (q) => saveChanges(q, S.changed));
console.log('Data contoh siap. Kata sandi semua akun: bloomora'); console.table(logins); process.exit(0);
