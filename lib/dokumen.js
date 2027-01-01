// Kuitansi PDF, laporan Excel, dan templat WhatsApp.
import { endTime, fmtDate, fmtMonth, phoneShow, rp } from './util.js';

const S = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
export function terbilang(n) {
  const f = (x) => x < 12 ? S[x] : x < 20 ? f(x - 10) + ' belas' : x < 100 ? `${f(Math.floor(x / 10))} puluh ${f(x % 10)}` : x < 200 ? `seratus ${f(x - 100)}` : x < 1000 ? `${f(Math.floor(x / 100))} ratus ${f(x % 100)}` : x < 2000 ? `seribu ${f(x - 1000)}` : x < 1e6 ? `${f(Math.floor(x / 1000))} ribu ${f(x % 1000)}` : x < 1e9 ? `${f(Math.floor(x / 1e6))} juta ${f(x % 1e6)}` : `${f(Math.floor(x / 1e9))} miliar ${f(x % 1e9)}`;
  return f(n).replace(/\s+/g, ' ').trim() + ' rupiah';
}
export async function kuitansi({ cfg, pay, inv, student, guardian, emblem }) {
  const { jsPDF } = await import('jspdf');
  const d = new jsPDF({ unit: 'mm', format: 'a5', orientation: 'landscape' }), W = 210;
  const t = (s, x, y, o = {}) => { d.setFont(o.f || 'helvetica', o.b ? 'bold' : 'normal'); d.setFontSize(o.s || 11); d.setTextColor(o.c || '#1f2a3a'); d.text(s, x, y, { align: o.a || 'left', maxWidth: o.w }); };
  d.setFillColor('#f7eef0'); d.rect(0, 0, W, 38, 'F');
  if (emblem) d.addImage(emblem, 'PNG', 14, 9, 33, 20.35);
  t(cfg.name, 53, 19, { f: 'times', s: 20, c: '#1b2d47' });
  t([cfg.address, cfg.phone && phoneShow(cfg.phone)].filter(Boolean).join(', '), 53, 26, { s: 9.5, c: '#5d6675', w: 80 });
  t('Kuitansi', W - 14, 19, { f: 'times', s: 20, c: '#8c4559', a: 'right' }); t(pay.number, W - 14, 26, { s: 10, a: 'right' });
  const rows = [['Diterima dari', guardian?.name || '-'], ['Siswa', student.name], ['Untuk pembayaran', `${inv.description}, ${fmtMonth(inv.month)} (${inv.number})`], ['Cara bayar', `${pay.method === 'tunai' ? 'Tunai' : 'Transfer'}, ${fmtDate(pay.date)}`], ['Terbilang', terbilang(pay.amount)]];
  let y = 50;
  for (const [a, b] of rows) { t(a, 14, y, { c: '#5d6675' }); const l = d.splitTextToSize(b, 138); t(l, 58, y); y += 6 * l.length + 3.4; }
  y = Math.max(y + 3, 102);
  d.setDrawColor('#c29545'); d.setLineWidth(0.7); d.line(14, y, 100, y); t(rp(pay.amount), 14, y + 11, { f: 'times', s: 24, c: '#1b2d47' });
  const left = inv.amount - inv.paid; t(left > 0 ? `Sisa tagihan saat dicetak ${rp(left)}` : 'Tagihan lunas', 14, y + 18, { s: 10, c: '#5d6675' });
  t(cfg.name, W - 14, y + 2, { s: 10, a: 'right' }); t('Sah tanpa tanda tangan', W - 14, y + 18, { s: 9.5, c: '#5d6675', a: 'right' });
  return d.output('blob');
}
// sheets: [{ sheet, head:[...], rows:[[...]], widths:[...] }]
export async function excel(sheets) {
  const { default: write } = await import('write-excel-file/browser');
  return write(sheets.map(({ sheet, head, rows, widths }) => ({
    sheet, stickyRowsCount: 1, columns: widths.map((width) => ({ width })),
    data: [head.map((value) => ({ value, fontWeight: 'bold', backgroundColor: '#F7EEF0' })), ...rows.map((r) => r.map((v) => (v == null ? null : typeof v === 'number' ? { value: v, type: Number, format: '#,##0' } : { value: String(v), type: String })))],
  }))).toBlob();
}
export const waLink = (phone, text) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
export const waTagihan = (cfg, i, s, g) => `Halo Bapak/Ibu ${g.name},\n\nTagihan les ${s.name} untuk ${fmtMonth(i.month)} (${i.description}) sebesar ${rp(i.amount - i.paid)}, jatuh tempo ${fmtDate(i.due)}.${cfg.bank ? `\n\nPembayaran: ${cfg.bank}` : ''}\n\nJika sudah membayar, mohon kirim buktinya ke nomor ini. Terima kasih.\n${cfg.name}`;
export const waJadwal = (cfg, x, s, t, g) => `Halo Bapak/Ibu ${g.name},\n\nJadwal les ${s.name}: ${fmtDate(x.date, true)}, pukul ${x.start} sampai ${endTime(x)} WIB bersama ${t?.name || 'tutor'}${x.mode === 'daring' ? `, daring${x.link ? ` di ${x.link}` : ''}` : ', di rumah'}.\n\nJika berhalangan, mohon kabari paling lambat ${cfg.cancelHours} jam sebelumnya agar sesi tidak terpotong.\n${cfg.name}`;
export const waAkun = (cfg, name, login, pw) => `Halo ${name},\n\nAkun ${cfg.name} sudah dibuat.\nMasuk dengan: ${login}\nKata sandi awal: ${pw}\n\nKata sandi diganti saat pertama kali masuk.`;
