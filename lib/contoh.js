// Data contoh. Dibuat dengan menjalankan aturan yang sama seperti aplikasi, dengan jam yang dimajukan dari dua bulan lalu.
import { createStore, makeOwner, monthly, run, seedBase } from './core.js';
import { addMonths, HARI, startMs, wib } from './util.js';

const TUTOR = [
  ['Rani Kusuma', '081290010001', ['prog-nasional'], 'Matematika, IPAS', 1800000, 'nominal', 75000],
  ['Dimas Prakoso', '081290010002', ['prog-cambridge', 'prog-english'], 'Maths, Science', 2400000, 'persen', 5],
  ['Ustazah Hilma', '081290010003', ['prog-mengaji'], 'Iqra, tajwid, hafalan', 1500000, 'nominal', 60000],
  ['Clara Wijaya', '081290010004', ['prog-english'], 'Speaking, grammar', 1700000, 'nominal', 70000],
];
const PAKET = [
  ['prog-cambridge', 'Cambridge Primary', 8, 90, 1200000], ['prog-nasional', 'Reguler', 8, 60, 640000], ['prog-nasional', 'Ringan', 4, 60, 340000],
  ['prog-mengaji', 'Mengaji sore', 8, 45, 400000], ['prog-english', 'English for Kids', 8, 60, 600000],
];
// nama, kelas, wali, hp, alamat, [paket, tutor, [hari, jam]...]
const SISWA = [
  ['Aisyah Putri', 3, 'Nur Hidayati', '081390020001', 'Jl. Melati 12', [1, 0, [1, '15:00'], [4, '15:00']], [3, 2, [2, '16:00'], [5, '16:00']]],
  ['Zidan Putra', 1, 'Nur Hidayati', '081390020001', 'Jl. Melati 12', [3, 2, [2, '17:00'], [5, '17:00']]],
  ['Bagas Mahendra', 5, 'Yusuf Mahendra', '081390020002', 'Jl. Kenanga 4', [1, 0, [1, '16:30'], [4, '16:30']]],
  ['Celine Hartono', 4, 'Maria Hartono', '081390020003', 'Perum Asri B7', [0, 1, [2, '15:00'], [6, '09:00']]],
  ['Farrel Aditya', 6, 'Dewi Lestari', '081390020004', 'Jl. Anggrek 21', [1, 0, [3, '15:00'], [6, '09:00']], [4, 3, [1, '16:00'], [5, '16:00']]],
  ['Ghina Salsabila', 2, 'Hendra Saputra', '081390020005', 'Jl. Dahlia 9', [3, 2, [1, '16:00'], [4, '16:00']]],
  ['Kenzo Wibowo', 4, 'Ratna Wibowo', '081390020006', 'Perum Asri C2', [0, 1, [1, '15:00'], [4, '15:00']]],
  ['Laras Ayuningtyas', 3, 'Bambang Susilo', '081390020007', 'Jl. Flamboyan 3', [2, 0, [6, '10:30']], [4, 3, [2, '15:00'], [6, '12:45']]],
  ['Nadhif Ramadhan', 5, 'Siti Rahma', '081390020008', 'Jl. Cempaka 17', [3, 2, [3, '16:00'], [6, '08:00']]],
  ['Olivia Tan', 2, 'Linda Tan', '081390020009', 'Jl. Bougenville 8', [4, 3, [3, '15:00'], [6, '11:30']]],
  ['Raka Firmansyah', 6, 'Agus Firmansyah', '081390020010', 'Jl. Teratai 5', [1, 0, [2, '16:00'], [5, '15:00']]],
];
const CATATAN = { 'prog-nasional': ['Pecahan senilai dan soal cerita', 'Luas bangun datar', 'Gaya dan gerak, latihan halaman 34', 'Kelipatan dan faktor'], 'prog-cambridge': ['Place value up to 10,000', 'States of matter', 'Comparing fractions, workbook p.41', 'Food chains'], 'prog-mengaji': ['Iqra 4 halaman 12', 'Hukum nun mati: izhar', 'Hafalan An-Naba 1 sampai 10', 'Makhraj huruf tenggorokan'], 'prog-english': ['Daily routines, simple present', 'Describing people', 'Asking for directions', 'Story retelling'] };
const MATERI = [
  ['prog-nasional', 'Pecahan senilai', 3, null, 'Matematika', 'pdf'], ['prog-nasional', 'Lembar latihan bangun datar', 4, null, 'Matematika', 'pdf'], ['prog-nasional', 'Rantai makanan', 5, null, 'IPAS', 'gambar'],
  ['prog-cambridge', 'Stage 4 place value', 4, 'Stage 4', 'Maths', 'pdf'], ['prog-cambridge', 'States of matter', 4, 'Stage 4', 'Science', 'tautan', 'https://www.youtube.com/results?search_query=states+of+matter+for+kids'],
  ['prog-mengaji', 'Tabel hukum nun mati', null, 'Tajwid dasar', 'Tajwid', 'gambar'], ['prog-mengaji', 'Lembar makhraj huruf', null, 'Iqra 4', 'Makhraj', 'pdf'],
  ['prog-english', 'Daily routines vocabulary', 2, 'Starter', 'Vocabulary', 'pdf'], ['prog-english', 'Simple present', 6, 'Mover', 'Grammar', 'tautan', 'https://www.youtube.com/results?search_query=simple+present+tense+for+kids'],
];

export function buildSample({ now, id, hash, password = 'bloomora', filler }) {
  const S = createStore(seedBase()), real = now, first = addMonths(wib(now).month, -2);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const c = { now: Date.parse(first + '-01T08:00:00+07:00'), id, hash, user: null };
  c.user = makeOwner(S, c, { name: 'Fajar Sidiq Pambudi', email: 'pemilik@contoh.id', password });
  const go = (a, p, u) => run(S, { ...c, user: u || c.user }, a, p);
  go('pengaturan.simpan', { name: 'Bloomora Academy', phone: '081200000000', address: 'Alamat contoh', bank: 'Rekening contoh, isi di Pengaturan', dueDay: 8, cancelHours: 3, warnDays: 7 });
  const tutors = TUTOR.map(([name, phone, programIds, subjects, rate, cutType, cutValue]) => go('tutor.simpan', { name, phone, programIds, subjects, rate, cutType, cutValue, availability: HARI.map((_, day) => ({ day, from: day === 6 ? '08:00' : '14:00', to: day === 6 ? '14:00' : '20:00' })).slice(1) }));
  const paket = PAKET.map(([programId, name, sessions, duration, price]) => go('paket.simpan', { programId, name, sessions, duration, price }));
  const wali = {}, plans = [];
  for (const [name, grade, gname, gphone, address, ...en] of SISWA) {
    const sid = go('siswa.simpan', { name, grade, address, subjects: '', guardianId: wali[gphone], guardian: { name: gname, phone: gphone }, consent: true });
    wali[gphone] = S.get('students', sid).guardianId;
    for (const [pk, tu, ...slots] of en) { const eid = go('pendaftaran.buat', { studentId: sid, packageId: paket[pk], existing: true }); for (const [weekday, start] of slots) plans.push({ enrollmentId: eid, tutorId: tutors[tu], weekday, start, mode: pk === 4 && weekday !== 6 ? 'daring' : 'rumah', link: 'https://meet.google.com/' }); }
  }
  plans.forEach((p) => go('jadwal.buat', p));
  go('akun.buat', { role: 'admin', name: 'Sari Oktaviani', email: 'admin@contoh.id', password });
  const tu = go('akun.buat', { role: 'tutor', refId: tutors[0], password }), wa = go('akun.buat', { role: 'wali', refId: wali['081390020001'], password });
  for (const u of S.all('users')) S.put('users', { id: u.id, mustChange: false });
  MATERI.forEach(([programId, title, grade, level, topic, kind, url], i) => {
    const p = { programId, title, grade, level, topic };
    if (kind === 'tautan') p.url = url; else p.file = filler(title, kind);
    go('materi.simpan', p, i === 0 ? S.get('users', tu) : undefined);
  });
  for (let m = first; m <= wib(real).month; m = addMonths(m, 1)) {
    c.now = Math.min(real, Date.parse(m + '-01T08:00:00+07:00')); monthly(S, c);
    // presensi: dua sesi terakhir sebelum hari ini sengaja dibiarkan tertunda
    const past = S.all('sessions').filter((s) => s.date.startsWith(m) && s.status === 'terjadwal' && startMs(s) + s.duration * 6e4 < real).sort((a, b) => startMs(a) - startMs(b));
    const todo = m === wib(real).month ? past.filter((s) => !past.slice(-2).includes(s) && s !== past.filter((x) => x.tutorId === tutors[0]).at(-1)) : past;
    for (const s of todo) {
      c.now = Math.min(real, startMs(s) + s.duration * 6e4 + rnd() * 5 * 36e5);
      const prog = S.get('packages', S.get('enrollments', s.enrollmentId).packageId).programId, r = rnd(), notes = CATATAN[prog];
      go('presensi.isi', r < 0.89 ? { id: s.id, status: 'hadir', note: notes[Math.floor(rnd() * 4)] } : r < 0.93 ? { id: s.id, status: 'izin', late: false, note: 'Acara keluarga' } : r < 0.96 ? { id: s.id, status: 'batal_siswa', late: true, note: 'Kabar mendadak' } : { id: s.id, status: 'batal_tutor', note: 'Tutor sakit' });
    }
    for (const i of S.all('invoices').filter((x) => x.month === m)) {
      const r = rnd(), d = Math.min(real, Date.parse(`${m}-${String(1 + Math.floor(rnd() * 9)).padStart(2, '0')}T10:00:00+07:00`)), older = m !== wib(real).month;
      if (r > (older ? 0.97 : 0.86)) continue;
      c.now = d; go('bayar.catat', { invoiceId: i.id, amount: !older && r > 0.78 ? Math.round(i.amount / 2) : i.amount, method: rnd() < 0.7 ? 'transfer' : 'tunai', date: wib(d).date });
    }
    if (m !== wib(real).month) { c.now = Math.min(real, Date.parse(addMonths(m, 1) + '-01T07:00:00+07:00')); for (const h of S.all('honors').filter((x) => x.month === m)) if (m === first || h.tutorId === tutors[0]) go('honor.bayar', { id: h.id }); }
  }
  // seorang siswa baru yang belum punya jadwal
  c.now = real;
  go('siswa.simpan', { name: 'Tara Nabila', grade: 1, address: 'Jl. Seruni 2', guardian: { name: 'Eko Nugroho', phone: '081390020011' }, consent: true, packageId: paket[4] });
  return { S, logins: { pemilik: 'pemilik@contoh.id', admin: 'admin@contoh.id', tutor: '081290010001', wali: '081390020001' }, ids: { tu, wa } };
}
