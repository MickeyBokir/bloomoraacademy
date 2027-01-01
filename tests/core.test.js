import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, makeOwner, monthly, patchFor, run, scope, seedBase, canReadFile } from '../lib/core.js';
import { honorCalc, invoiceState, quota } from '../lib/util.js';

const at = (s) => Date.parse(s + ':00+07:00');
function world(start = '2027-01-01T06:00') {
  let n = 0;
  const S = createStore(seedBase()), c = { now: at(start), id: () => 'id' + ++n, hash: (p) => 'h:' + p, user: null };
  c.user = makeOwner(S, c, { name: 'Pemilik', email: 'p@contoh.id', password: 'rahasia123' });
  const owner = c.user;
  const go = (a, p, u = owner) => run(S, { ...c, user: S.get('users', u.id) }, a, p);
  const t1 = go('tutor.simpan', { name: 'Rani', phone: '081200000001', programIds: ['prog-nasional'], rate: 1000000, cutType: 'nominal', cutValue: 50000 });
  const t2 = go('tutor.simpan', { name: 'Dimas', phone: '081200000002', programIds: ['prog-nasional', 'prog-mengaji'], rate: 900000, cutType: 'persen', cutValue: 5 });
  const pk = go('paket.simpan', { programId: 'prog-nasional', name: 'Reguler', sessions: 8, duration: 60, price: 400000 });
  const mk = (name, ph) => go('siswa.simpan', { name, grade: 3, guardian: { name: 'Wali ' + name, phone: ph }, consent: true, packageId: pk });
  const a = mk('Aisyah', '081300000001'), b = mk('Bagas', '081300000002');
  const en = (s) => S.all('enrollments').find((e) => e.studentId === s).id;
  monthly(S, c);
  return { S, c, go, t1, t2, pk, a, b, en, owner };
}
const throws = (fn, re) => assert.throws(fn, (e) => re.test(e.message) || (console.error(e.message), false));

test('siswa tengah bulan mulai dan ditagih bulan berikutnya; tagihan terbit sekali', () => {
  const w = world('2027-01-14T09:00');
  assert.equal(w.S.all('invoices').length, 0);
  assert.equal(w.S.all('enrollments')[0].startMonth, '2027-02');
  w.c.now = at('2027-02-01T00:10');
  assert.equal(monthly(w.S, w.c), true); assert.equal(monthly(w.S, w.c), false);
  const inv = w.S.all('invoices'); assert.equal(inv.length, 2);
  assert.equal(inv[0].due, '2027-02-08'); assert.equal(invoiceState(inv[0], '2027-02-08'), 'belum'); assert.equal(invoiceState(inv[0], '2027-02-09'), 'terlambat');
});
test('jadwal bentrok ditolak dan sesi berhenti di kuota', () => {
  const w = world();
  w.go('jadwal.buat', { enrollmentId: w.en(w.a), tutorId: w.t1, weekday: 1, start: '15:00' });
  w.go('jadwal.buat', { enrollmentId: w.en(w.a), tutorId: w.t1, weekday: 5, start: '15:00' });
  assert.equal(w.S.all('sessions').filter((s) => s.date.startsWith('2027-01')).length, 8);
  throws(() => w.go('jadwal.buat', { enrollmentId: w.en(w.b), tutorId: w.t1, weekday: 1, start: '15:30' }), /bentrok/);
  throws(() => w.go('jadwal.buat', { enrollmentId: w.en(w.a), tutorId: w.t2, weekday: 1, start: '14:30' }), /bentrok/);
  w.go('jadwal.buat', { enrollmentId: w.en(w.b), tutorId: w.t1, weekday: 1, start: '16:00' });
  const s = w.S.all('sessions').find((x) => x.studentId === w.b);
  throws(() => w.go('sesi.pindah', { id: s.id, date: s.date, start: '15:30' }), /bentrok/);
  throws(() => w.go('sesi.pindah', { id: s.id, date: '2027-02-02', start: '10:00' }), /kuota berlaku per bulan/);
});
test('ketersediaan tutor diperiksa', () => {
  const w = world();
  w.go('tutor.simpan', { id: w.t1, name: 'Rani', phone: '081200000001', programIds: ['prog-nasional'], rate: 1000000, availability: [{ day: 1, from: '14:00', to: '17:00' }] });
  throws(() => w.go('jadwal.buat', { enrollmentId: w.en(w.a), tutorId: w.t1, weekday: 1, start: '16:30' }), /ketersediaan/);
  w.go('jadwal.buat', { enrollmentId: w.en(w.a), tutorId: w.t1, weekday: 1, start: '16:30', force: true });
});
test('presensi: aturan 3 jam, kuota, pengganti, dan honor', () => {
  const w = world();
  w.go('jadwal.buat', { enrollmentId: w.en(w.a), tutorId: w.t1, weekday: 1, start: '15:00' });
  const ss = w.S.all('sessions').filter((s) => s.date.startsWith('2027-01')); assert.equal(ss[0].date, '2027-01-04');
  throws(() => w.go('presensi.isi', { id: ss[0].id, status: 'hadir', note: 'x' }), /belum dimulai/);
  w.c.now = at('2027-01-04T12:00'); w.go('presensi.isi', { id: ss[0].id, status: 'izin' }); assert.equal(w.S.get('sessions', ss[0].id).charged, false);
  w.c.now = at('2027-01-04T12:01'); throws(() => w.go('presensi.isi', { id: ss[0].id, status: 'izin' }), /kapan/);
  w.go('presensi.isi', { id: ss[0].id, status: 'batal_siswa', late: true }); assert.equal(w.S.get('sessions', ss[0].id).charged, true);
  throws(() => w.go('sesi.pindah', { id: ss[0].id, date: '2027-01-06', start: '10:00' }), /memakai kuota/);
  w.c.now = at('2027-01-11T10:00'); w.go('presensi.isi', { id: ss[1].id, status: 'batal_tutor' });
  const h = () => w.S.all('honors').find((x) => x.tutorId === w.t1);
  assert.equal(honorCalc(h(), w.S.all('sessions')).total, 950000);
  const r = w.go('sesi.pindah', { id: ss[1].id, date: '2027-01-13', start: '10:00' });
  assert.equal(honorCalc(h(), w.S.all('sessions')).total, 1000000);
  w.go('presensi.isi', { id: r, status: 'batal_tutor' });
  assert.equal(honorCalc(h(), w.S.all('sessions')).missed, 1);
  assert.deepEqual(quota(w.S.all('sessions'), w.en(w.a), '2027-01', 8), { total: 8, used: 1, planned: 2, left: 7, free: 5 });
  throws(() => w.go('honor.bayar', { id: h().id }), /belum diisi/);
  w.c.now = at('2027-01-30T10:00');
  for (const s of ss.slice(2)) w.go('presensi.isi', { id: s.id, status: 'hadir', note: 'Pecahan' });
  w.go('honor.bayar', { id: h().id }); assert.equal(h().total, 950000);
  throws(() => w.go('presensi.isi', { id: ss[2].id, status: 'batal_tutor' }), /sudah dibayar/);
});
test('pembayaran sebagian, lunas, pembatalan, dan harga lama tetap', () => {
  const w = world(), inv = () => w.S.all('invoices').find((i) => i.studentId === w.a);
  w.go('paket.simpan', { id: w.pk, programId: 'prog-nasional', name: 'Reguler', sessions: 8, duration: 60, price: 500000 });
  assert.equal(inv().amount, 400000);
  const p = w.go('bayar.catat', { invoiceId: inv().id, amount: 150000, method: 'tunai', date: '2027-01-01' });
  assert.equal(invoiceState(inv(), '2027-01-02'), 'sebagian');
  throws(() => w.go('bayar.catat', { invoiceId: inv().id, amount: 300000, method: 'tunai', date: '2027-01-01' }), /melebihi/);
  throws(() => w.go('tagihan.batal', { id: inv().id, reason: 'x' }), /pembayarannya/);
  w.go('bayar.catat', { invoiceId: inv().id, amount: 250000, method: 'transfer', date: '2027-01-01', proof: { name: 'a.png', type: 'image/png', data: 'AAAA' } });
  assert.equal(invoiceState(inv(), '2027-03-01'), 'lunas');
  throws(() => w.go('bayar.batal', { id: p }), /Alasan/); w.go('bayar.batal', { id: p, reason: 'Salah catat' }); assert.equal(inv().paid, 250000);
  assert.equal(w.S.all('audit').filter((x) => x.action.startsWith('Pembayaran')).length, 3);
});
test('hak akses tutor dan wali', () => {
  const w = world(), { S, go } = w;
  go('jadwal.buat', { enrollmentId: w.en(w.a), tutorId: w.t1, weekday: 1, start: '15:00' });
  go('jadwal.buat', { enrollmentId: w.en(w.b), tutorId: w.t2, weekday: 1, start: '15:00' });
  const tu = S.get('users', go('akun.buat', { role: 'tutor', refId: w.t1, password: 'sandiawal' }));
  const wa = S.get('users', go('akun.buat', { role: 'wali', refId: S.get('students', w.a).guardianId, password: 'sandiawal' }));
  go('materi.simpan', { programId: 'prog-nasional', title: 'Pecahan', topic: 'Matematika', grade: 3, url: 'https://contoh.id/a' });
  const m2 = go('materi.simpan', { programId: 'prog-mengaji', title: 'Iqra', topic: 'Huruf', level: '1', file: { name: 'a.pdf', type: 'application/pdf', data: 'AAAA' } });
  const pay = go('bayar.catat', { invoiceId: S.all('invoices')[0].id, amount: 1000, method: 'transfer', date: '2027-01-01', proof: { name: 'a.png', type: 'image/png', data: 'AAAA' } });
  const v = scope(S, wa), blob = JSON.stringify(v);
  assert.deepEqual(v.students.map((s) => s.name), ['Aisyah']);
  for (const x of ['Bagas', 'Dimas', 'rate', 'hash', 'proofId":"', 'honors', 'Iqra', 'audit']) assert.ok(!blob.includes(x), x);
  assert.equal(v.materials.length, 1); assert.equal(v.invoices.length, 1);
  const tv = scope(S, tu), tb = JSON.stringify(tv);
  for (const x of ['Bagas', 'Dimas', 'price', 'invoices', 'payments', 'hash', 'Iqra']) assert.ok(!tb.includes(x), x);
  assert.equal(tv.honors.length, 1);
  const files = S.all('files');
  for (const f of files) { assert.equal(canReadFile(S, wa, f), false); assert.equal(canReadFile(S, tu, f), false); }
  const other = S.all('sessions').find((s) => s.tutorId === w.t2);
  throws(() => go('presensi.isi', { id: other.id, status: 'batal_tutor' }, tu), /bukan milik/);
  for (const a of ['bayar.catat', 'siswa.simpan', 'materi.simpan', 'presensi.isi', 'pengaturan.simpan']) throws(() => go(a, {}, wa), /akses/);
  for (const a of ['bayar.catat', 'materi.hapus', 'honor.bayar', 'jadwal.buat']) throws(() => go(a, { id: m2, pay }, tu), /akses/);
  throws(() => go('materi.simpan', { programId: 'prog-mengaji', title: 'x', topic: 'y', level: '1', url: 'https://a.id' }, tu), /Anda ajar/);
  const ad = S.get('users', go('akun.buat', { role: 'admin', name: 'Admin', email: 'a@contoh.id', password: 'sandiawal' }));
  throws(() => go('pengaturan.simpan', {}, ad), /akses/); throws(() => go('akun.buat', { role: 'admin', name: 'X', email: 'x@contoh.id', password: 'sandiawal' }, ad), /pemilik/);
  assert.ok(!('honors' in patchFor(S, wa)));
});
test('siswa berhenti: jadwal selesai, tagihan bulan depan tidak terbit', () => {
  const w = world();
  w.go('jadwal.buat', { enrollmentId: w.en(w.a), tutorId: w.t1, weekday: 1, start: '15:00' });
  w.go('pendaftaran.akhiri', { id: w.en(w.a) });
  assert.ok(!w.S.all('sessions').some((s) => s.status === 'terjadwal' && s.date >= '2027-02'));
  w.c.now = at('2027-02-01T01:00'); monthly(w.S, w.c);
  assert.deepEqual(w.S.all('invoices').filter((i) => i.month === '2027-02').map((i) => i.studentId), [w.b]);
});
