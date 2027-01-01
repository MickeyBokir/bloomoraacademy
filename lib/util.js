// Pembantu tanggal dan perhitungan, dipakai server dan tampilan. Semua waktu WIB (UTC+7).
export const wib = (ms) => { const s = new Date(ms + 7 * 36e5).toISOString(); return { date: s.slice(0, 10), time: s.slice(11, 16), month: s.slice(0, 7), stamp: s.slice(0, 16).replace('T', ' ') }; };
const p2 = (n) => String(n).padStart(2, '0');
export const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const addMonths = (m, n) => { const [y, mo] = m.split('-').map(Number); const i = y * 12 + mo - 1 + n; return `${Math.floor(i / 12)}-${p2((i % 12) + 1)}`; };
export const weekday = (d) => new Date(d + 'T00:00:00Z').getUTCDay();
export const lastDay = (m) => addDays(addMonths(m, 1) + '-01', -1);
export const daysOf = (m) => { const o = []; for (let d = m + '-01'; d.startsWith(m); d = addDays(d, 1)) o.push(d); return o; };
export const monthsBetween = (a, b) => { const o = []; for (let m = a; m <= b; m = addMonths(m, 1)) o.push(m); return o; };
export const toMin = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
export const fromMin = (n) => `${p2(Math.floor(n / 60))}:${p2(n % 60)}`;
export const endTime = (s) => fromMin(toMin(s.start) + s.duration);
export const startMs = (s) => Date.parse(`${s.date}T${s.start}:00Z`) - 7 * 36e5;
export const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const fmtMonth = (m) => (m ? `${BULAN[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}` : '');
export const fmtDate = (d, day) => (d ? `${day ? HARI[weekday(d)] + ', ' : ''}${+d.slice(8, 10)} ${BULAN[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}` : '');
export const fmtShort = (d) => (d ? `${+d.slice(8, 10)} ${BULAN[+d.slice(5, 7) - 1].slice(0, 3)}` : '');
export const rp = (n) => (n < 0 ? '-' : '') + 'Rp' + String(Math.abs(Math.round(n || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const phoneNorm = (s) => { const d = String(s || '').replace(/\D/g, ''); return !d ? '' : d.startsWith('0') ? '62' + d.slice(1) : d.startsWith('8') ? '62' + d : d; };
export const phoneShow = (s) => (s ? s.replace(/^62/, '0').replace(/(\d{4})(\d{4})(\d+)/, '$1-$2-$3') : '');

export const ST = { terjadwal: 'Terjadwal', hadir: 'Hadir', izin: 'Izin', batal_siswa: 'Batal oleh siswa', batal_tutor: 'Batal oleh tutor' };
export const overlap = (a, b) => toMin(a.start) < toMin(b.start) + b.duration && toMin(b.start) < toMin(a.start) + a.duration;
export const live = (s) => s.status === 'terjadwal' || s.status === 'hadir';

export function invoiceState(i, today) {
  if (i.cancelled) return 'batal';
  if (i.paid >= i.amount) return 'lunas';
  if (i.due < today) return 'terlambat';
  return i.paid > 0 ? 'sebagian' : 'belum';
}
export const INV = { belum: 'Belum bayar', sebagian: 'Sebagian', lunas: 'Lunas', terlambat: 'Terlambat', batal: 'Dibatalkan' };

// Kuota satu pendaftaran pada satu bulan.
export function quota(sessions, enrollmentId, month, total) {
  const list = sessions.filter((s) => s.enrollmentId === enrollmentId && s.date.startsWith(month) && s.status !== 'dihapus');
  const used = list.filter((s) => s.charged).length;
  const planned = list.filter((s) => s.status === 'terjadwal').length;
  return { total, used, planned, left: Math.max(0, total - used), free: Math.max(0, total - used - planned) };
}
export const nearMonthEnd = (today, days) => today >= addDays(lastDay(today.slice(0, 7)), -days);

export function honorCalc(h, sessions) {
  if (h.status === 'dibayar') return { done: h.done, missed: h.missed, cut: h.cut, total: h.total, pending: 0 };
  const own = sessions.filter((s) => s.tutorId === h.tutorId && s.date.startsWith(h.month));
  const done = own.filter((s) => s.status === 'hadir').length;
  const missed = own.filter((s) => s.status === 'batal_tutor' && !s.replacedById).length;
  const pending = own.filter((s) => s.status === 'terjadwal').length;
  const per = h.cutType === 'persen' ? Math.round((h.rate * (h.cutValue || 0)) / 100) : h.cutValue || 0;
  const cut = Math.min(h.rate, per * missed);
  return { done, missed, pending, cut, total: Math.max(0, h.rate - cut + (h.adjust || 0)) };
}
