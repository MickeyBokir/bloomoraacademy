// Inti aturan bisnis Bloomora Academy.
// Modul ini murni: menerima penyimpanan (store) dan konteks, tidak menyentuh jaringan atau basis data.
// Server memakainya di dalam transaksi PostgreSQL; demo memakainya langsung di peramban.
import { addDays, addMonths, daysOf, endTime, fmtDate, fmtMonth, HARI, honorCalc, lastDay, live, monthsBetween, overlap, phoneNorm, quota, rp, startMs, toMin, wib, weekday } from './util.js';

export class UserError extends Error { constructor(m, status = 400) { super(m); this.status = status; } }
const fail = (m, s) => { throw new UserError(m, s); };

export function createStore(rows = {}) {
  const t = {}, changed = {};
  const map = (n) => (t[n] ||= new Map());
  for (const n in rows) for (const r of rows[n]) map(n).set(r.id, r);
  return {
    changed,
    all: (n) => [...map(n).values()],
    get: (n, id) => map(n).get(id),
    put(n, row) { const next = { ...map(n).get(row.id), ...row }; map(n).set(next.id, next); (changed[n] ||= new Map()).set(next.id, next); return next; },
  };
}

export const DEFAULTS = { name: 'Bloomora Academy', phone: '', address: '', bank: '', dueDay: 8, cancelHours: 3, warnDays: 7, lastMonth: null, counters: {} };
export const PROGRAMS = [
  ['prog-cambridge', 'Cambridge International Curriculum', 'Materi berbahasa Inggris mengikuti kurikulum Cambridge Primary.'],
  ['prog-nasional', 'National Curriculum', 'Pendampingan pelajaran sekolah sesuai kurikulum nasional.'],
  ['prog-mengaji', 'Mengaji', 'Belajar membaca Al-Qur’an, tajwid, dan hafalan.'],
  ['prog-english', 'English Class', 'Percakapan, kosakata, dan tata bahasa Inggris untuk anak.'],
];
export const seedBase = () => ({
  settings: [{ id: 'main', data: { ...DEFAULTS } }],
  programs: PROGRAMS.map(([id, name, description]) => ({ id, name, description, active: true })),
});
export const cfg = (S) => ({ ...DEFAULTS, ...S.get('settings', 'main')?.data });
const setCfg = (S, p) => S.put('settings', { id: 'main', data: { ...cfg(S), ...p } });

/* ---------- validasi masukan ---------- */
const str = (v, label, max = 200) => { const s = String(v ?? '').trim(); if (!s) fail(`${label} wajib diisi.`); if (s.length > max) fail(`${label} terlalu panjang (maksimal ${max} karakter).`); return s; };
const opt = (v, max = 500) => { const s = String(v ?? '').trim(); if (s.length > max) fail(`Isian terlalu panjang (maksimal ${max} karakter).`); return s || null; };
const int = (v, label, min = 0, max = 1e9) => { const n = Number(v); if (v === '' || v == null || !Number.isInteger(n) || n < min || n > max) fail(min > 0 && n < min ? `${label} minimal ${min}.` : `${label} belum benar.`); return n; };
const oneOf = (v, list, label) => (list.includes(v) ? v : fail(`${label} belum dipilih.`));
const time = (v) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v || '') ? v : fail('Jam belum benar.'));
const date = (v) => (/^\d{4}-\d\d-\d\d$/.test(v || '') && !isNaN(Date.parse(v)) && new Date(v + 'T00:00:00Z').toISOString().startsWith(v) ? v : fail('Tanggal belum benar.'));
export const isMonth = (v) => /^\d{4}-(0[1-9]|1[0-2])$/.test(v || '');
const month = (v) => (isMonth(v) ? v : fail('Bulan belum benar.'));
const email = (v) => { const s = opt(v, 120)?.toLowerCase() || null; if (s && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) fail('Alamat email belum benar.'); return s; };
const phone = (v, req) => { const s = phoneNorm(v); if (!s && !req) return null; if (!/^\d{9,15}$/.test(s)) fail('Nomor HP belum benar.'); return s; };
const link = (v, req) => { const s = opt(v, 1000); if (!s) return req ? fail('Tautan wajib diisi.') : null; if (!/^https:\/\/\S+$/i.test(s)) fail('Tautan harus diawali https://'); return s; };
const need = (S, t, id, label) => S.get(t, id) || fail(`${label} tidak ditemukan.`, 404);

export const MAX_FILE = 3 * 1024 * 1024;
export const FILE_TYPES = { 'application/pdf': 'pdf', 'image/png': 'gambar', 'image/jpeg': 'gambar', 'image/webp': 'gambar', 'audio/mpeg': 'audio', 'audio/mp4': 'audio', 'audio/x-m4a': 'audio', 'audio/wav': 'audio', 'audio/ogg': 'audio' };
function saveFile(S, c, f, kind, refId, allow) {
  const type = FILE_TYPES[f?.type];
  if (!type || !allow.includes(type)) fail(`Jenis berkas tidak didukung. Gunakan ${allow.join(', ')}.`);
  if (typeof f.data !== 'string' || !/^[A-Za-z0-9+/]+=*$/.test(f.data)) fail('Berkas tidak terbaca. Pilih ulang berkasnya.');
  const size = Math.floor((f.data.length * 3) / 4);
  if (size > MAX_FILE) fail('Berkas lebih dari 3 MB. Kecilkan berkasnya atau simpan sebagai tautan.');
  return { row: S.put('files', { id: c.id(), kind, refId, name: str(f.name, 'Nama berkas', 200), type: f.type, size, data: f.data }), type };
}

function audit(S, c, action, detail) { S.put('audit', { id: c.id(), at: wib(c.now).stamp, userId: c.user?.id || null, userName: c.user?.name || 'Sistem', action, detail }); }
function nextNo(S, prefix, m) { const k = `${prefix}-${m.replace('-', '')}`; const counters = { ...cfg(S).counters }; counters[k] = (counters[k] || 0) + 1; setCfg(S, { counters }); return `${k}-${String(counters[k]).padStart(3, '0')}`; }

/* ---------- jadwal dan sesi ---------- */
const covers = (e, m) => e.startMonth <= m && (!e.endMonth || m <= e.endMonth);
const pkgOf = (S, e) => S.get('packages', e.packageId);
const nameOf = (S, e) => S.get('students', e.studentId)?.name;

// Mencari sesi yang bertabrakan pada tanggal tertentu.
function sessionClash(S, slot, studentId, tutorId, skipId) {
  return S.all('sessions').find((s) => s.id !== skipId && live(s) && s.date === slot.date && (s.tutorId === tutorId || s.studentId === studentId) && overlap(s, slot));
}
function clashMessage(S, x, studentId, when) {
  const who = x.studentId === studentId ? `${S.get('students', studentId)?.name}` : `Tutor ${S.get('tutors', x.tutorId)?.name}`;
  return `Jadwal bentrok: ${who} sudah punya les ${when} pukul ${x.start} sampai ${endTime(x)}${x.studentId === studentId ? '' : ` dengan ${S.get('students', x.studentId)?.name}`}. Pilih waktu lain.`;
}
function checkAvailable(S, tutor, wd, start, duration, force) {
  if (toMin(start) + duration > 1440) fail('Sesi melewati tengah malam. Pilih jam lebih awal.');
  const av = tutor.availability || [];
  if (force || !av.length) return;
  if (!av.some((a) => a.day === wd && toMin(a.from) <= toMin(start) && toMin(a.to) >= toMin(start) + duration))
    fail(`Waktu ini di luar ketersediaan ${tutor.name}. Ubah waktunya, atau centang "Abaikan ketersediaan tutor".`);
}
// Membuat sesi satu bulan dari jadwal mingguan sampai kuota paket terpenuhi.
function ensureSessions(S, c, e, m) {
  const now = wib(c.now), p = pkgOf(S, e), skipped = [];
  if (!covers(e, m) || e.status !== 'aktif' || m < now.month) return skipped;
  const sch = S.all('schedules').filter((x) => x.enrollmentId === e.id && x.active);
  if (!sch.length) return skipped;
  const mine = S.all('sessions').filter((s) => s.enrollmentId === e.id && s.date.startsWith(m) && s.status !== 'dihapus');
  let n = mine.filter((s) => !s.replacesId).length, busy = mine.filter((s) => s.charged || s.status === 'terjadwal').length;
  const taken = new Set(mine.map((s) => s.scheduleId + (s.movedFrom?.slice(0, 10) || s.date)));
  const slots = daysOf(m).flatMap((d) => sch.filter((x) => x.weekday === weekday(d)).map((x) => ({ x, date: d, start: x.start, duration: x.duration }))).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  for (const s of slots) {
    if (n >= p.sessions || busy >= p.sessions) break;
    if (startMs(s) < c.now || taken.has(s.x.id + s.date)) continue;
    if (sessionClash(S, s, e.studentId, s.x.tutorId)) { skipped.push(s.date); continue; }
    S.put('sessions', { id: c.id(), enrollmentId: e.id, studentId: e.studentId, tutorId: s.x.tutorId, scheduleId: s.x.id, date: s.date, start: s.start, duration: s.duration, mode: s.x.mode, link: s.x.link, status: 'terjadwal', charged: false, note: null, markedAt: null, markedBy: null, replacesId: null, replacedById: null, movedFrom: null });
    n++; busy++;
  }
  return skipped;
}
const dropFuture = (S, c, test) => S.all('sessions').filter((s) => s.status === 'terjadwal' && startMs(s) > c.now && test(s)).forEach((s) => {
  S.put('sessions', { id: s.id, status: 'dihapus' });
  if (s.replacesId) S.put('sessions', { id: s.replacesId, replacedById: null });
});

/* ---------- tagihan dan honor bulanan ---------- */
function issue(S, c, e, m) {
  const p = pkgOf(S, e), today = wib(c.now).date;
  let due = `${m}-${String(cfg(S).dueDay).padStart(2, '0')}`;
  if (due < today) due = addDays(today, 7);
  const inv = S.put('invoices', { id: c.id(), number: nextNo(S, 'INV', m), enrollmentId: e.id, studentId: e.studentId, month: m, description: `${S.get('programs', p.programId).name}, ${p.name}, ${p.sessions} sesi`, amount: p.price, paid: 0, due, issuedAt: today, cancelled: false, cancelReason: null });
  audit(S, c, 'Tagihan terbit', `${inv.number} ${nameOf(S, e)} ${rp(inv.amount)}`);
  return inv;
}
const openHonor = (S, c, t, m) => S.all('honors').some((h) => h.tutorId === t.id && h.month === m) || S.put('honors', { id: c.id(), tutorId: t.id, month: m, rate: t.rate, cutType: t.cutType, cutValue: t.cutValue, adjust: 0, adjustNote: null, status: 'belum', paidDate: null, done: null, missed: null, cut: null, total: null });

// Dijalankan otomatis saat bulan berganti. Aman dipanggil berulang.
export function monthly(S, c) {
  const cur = wib(c.now).month, last = cfg(S).lastMonth;
  if (last && last >= cur) return false;
  const sys = { ...c, user: null };
  for (const m of last ? monthsBetween(addMonths(last, 1), cur) : [cur]) {
    for (const e of S.all('enrollments')) if (covers(e, m) && (e.status === 'aktif' || e.endMonth) && pkgOf(S, e) && !S.all('invoices').some((i) => i.enrollmentId === e.id && i.month === m)) issue(S, sys, e, m);
    for (const t of S.all('tutors')) if (t.active) openHonor(S, sys, t, m);
  }
  for (const e of S.all('enrollments')) { ensureSessions(S, sys, e, cur); ensureSessions(S, sys, e, addMonths(cur, 1)); }
  setCfg(S, { lastMonth: cur });
  return true;
}
const honorLocked = (S, tutorId, m) => S.all('honors').some((h) => h.tutorId === tutorId && h.month === m && h.status === 'dibayar');
const guardHonor = (S, tutorId, m) => honorLocked(S, tutorId, m) && fail(`Honor ${S.get('tutors', tutorId).name} untuk ${fmtMonth(m)} sudah dibayar. Batalkan status bayarnya dulu sebelum mengubah sesi.`);

/* ---------- pengguna ---------- */
function putUser(S, c, u, password) {
  const e = email(u.email), p = phone(u.phone);
  if (!e && !p) fail('Isi email atau nomor HP untuk masuk.');
  const dupe = S.all('users').find((x) => x.id !== u.id && ((e && x.email === e) || (p && x.phone === p)));
  if (dupe) fail(`${e && dupe.email === e ? 'Email' : 'Nomor HP'} sudah dipakai akun ${dupe.name}.`);
  const row = { ...u, email: e, phone: p };
  if (password !== undefined) { checkPassword(password); row.hash = c.hash(password); row.mustChange = u.mustChange ?? true; }
  return S.put('users', row);
}
// Kontak untuk masuk mengikuti data wali atau tutor yang diubah admin.
function syncLogin(S, c, key, r) { const u = S.all('users').find((x) => x[key] === r.id); if (u && (u.name !== r.name || u.email !== r.email || u.phone !== r.phone)) putUser(S, c, { ...u, name: r.name, email: r.email, phone: r.phone }); }
export function checkPassword(p) { if (typeof p !== 'string' || p.length < 8) fail('Kata sandi minimal 8 karakter.'); if (p.length > 200) fail('Kata sandi terlalu panjang.'); }
export const makeOwner = (S, c, p) => putUser(S, c, { id: c.id(), name: str(p.name, 'Nama'), email: p.email, phone: p.phone, role: 'pemilik', tutorId: null, guardianId: null, active: true, mustChange: false }, p.password);

const STAFF = ['pemilik', 'admin'], OWNER = ['pemilik'];
const isStaff = (u) => STAFF.includes(u.role);
const teaches = (S, u, programId) => u.role === 'tutor' && (S.get('tutors', u.tutorId)?.programIds || []).includes(programId);

/* ---------- daftar tindakan: [peran yang boleh, fungsi] ---------- */
export const ACTIONS = {
  'program.simpan': [STAFF, (S, c, p) => {
    if (p.id) need(S, 'programs', p.id, 'Program');
    return S.put('programs', { id: p.id || c.id(), name: str(p.name, 'Nama program'), description: opt(p.description), active: p.active !== false }).id;
  }],
  'paket.simpan': [STAFF, (S, c, p) => {
    const old = p.id && need(S, 'packages', p.id, 'Paket');
    need(S, 'programs', p.programId, 'Program');
    const row = { id: p.id || c.id(), programId: p.programId, name: str(p.name, 'Nama paket'), sessions: int(p.sessions, 'Jumlah sesi', 1, 31), duration: int(p.duration, 'Durasi', 15, 300), price: int(p.price, 'Biaya bulanan', 1000), active: p.active !== false };
    if (old && S.all('enrollments').some((e) => e.packageId === old.id) && ['programId', 'sessions', 'duration'].some((k) => old[k] !== row[k])) fail('Paket ini sudah dipakai siswa, jadi program, jumlah sesi, dan durasinya tidak dapat diubah. Buat paket baru untuk perubahan itu.');
    if (old && old.price !== row.price) audit(S, c, 'Harga paket diubah', `${row.name}: ${rp(old.price)} menjadi ${rp(row.price)}`);
    return S.put('packages', row).id;
  }],
  'siswa.simpan': [STAFF, (S, c, p) => {
    const old = p.id && need(S, 'students', p.id, 'Siswa');
    let gid = p.guardianId;
    const g = p.guardian;
    if (gid) need(S, 'guardians', gid, 'Wali');
    if (g) {
      if (!gid && !p.consent) fail('Centang persetujuan wali sebelum menyimpan data anak.');
      const was = gid && S.get('guardians', gid);
      gid = S.put('guardians', { id: gid || c.id(), name: str(g.name, 'Nama wali'), phone: phone(g.phone, true), email: email(g.email), consentAt: was?.consentAt || wib(c.now).stamp }).id;
    }
    if (!gid) fail('Data wali wajib diisi.');
    syncLogin(S, c, 'guardianId', S.get('guardians', gid));
    const id = S.put('students', { id: p.id || c.id(), guardianId: gid, name: str(p.name, 'Nama siswa'), grade: int(p.grade, 'Kelas', 1, 6), address: opt(p.address), subjects: opt(p.subjects), note: opt(p.note), active: old ? old.active : true, createdAt: old?.createdAt || wib(c.now).date }).id;
    if (p.packageId) enroll(S, c, { studentId: id, packageId: p.packageId, existing: p.existing });
    return id;
  }],
  'siswa.status': [STAFF, (S, c, p) => {
    const s = need(S, 'students', p.id, 'Siswa');
    S.put('students', { id: s.id, active: !!p.active });
    if (!p.active) S.all('enrollments').filter((e) => e.studentId === s.id && e.status === 'aktif').forEach((e) => stopEnroll(S, c, e, true));
  }],
  'tutor.simpan': [STAFF, (S, c, p) => {
    const old = p.id && need(S, 'tutors', p.id, 'Tutor');
    const programIds = [...new Set(p.programIds || [])]; programIds.forEach((x) => need(S, 'programs', x, 'Program'));
    if (!programIds.length) fail('Pilih minimal satu program yang diajar.');
    const availability = (p.availability || []).map((a) => { const r = { day: int(a.day, 'Hari', 0, 6), from: time(a.from), to: time(a.to) }; if (r.from >= r.to) fail(`Jam selesai ${HARI[r.day]} harus setelah jam mulai.`); return r; });
    const cutType = oneOf(p.cutType || 'nominal', ['nominal', 'persen'], 'Jenis potongan');
    const row = { id: p.id || c.id(), name: str(p.name, 'Nama tutor'), phone: phone(p.phone, true), email: email(p.email), subjects: opt(p.subjects), programIds, availability, rate: int(p.rate, 'Tarif per bulan'), cutType, cutValue: int(p.cutValue || 0, 'Potongan', 0, cutType === 'persen' ? 100 : 1e9), active: old ? old.active : true, createdAt: old?.createdAt || wib(c.now).date };
    if (old && (old.rate !== row.rate || old.cutType !== cutType || old.cutValue !== row.cutValue)) audit(S, c, 'Tarif tutor diubah', `${row.name}: ${rp(old.rate)} menjadi ${rp(row.rate)}, berlaku mulai honor bulan depan`);
    S.put('tutors', row);
    syncLogin(S, c, 'tutorId', row);
    if (!old) openHonor(S, c, row, wib(c.now).month);
    return row.id;
  }],
  'tutor.status': [STAFF, (S, c, p) => {
    const t = need(S, 'tutors', p.id, 'Tutor');
    if (!p.active && S.all('schedules').some((x) => x.tutorId === t.id && x.active)) fail(`${t.name} masih punya jadwal mingguan. Pindahkan atau akhiri jadwalnya dulu.`);
    if (!p.active && S.all('sessions').some((x) => x.tutorId === t.id && x.status === 'terjadwal' && startMs(x) > c.now)) fail(`${t.name} masih punya sesi mendatang. Pindahkan sesinya ke tutor lain dulu.`);
    S.put('tutors', { id: t.id, active: !!p.active });
    S.all('users').filter((u) => u.tutorId === t.id).forEach((u) => S.put('users', { id: u.id, active: !!p.active }));
    if (p.active) openHonor(S, c, S.get('tutors', t.id), wib(c.now).month);
  }],
  'akun.buat': [STAFF, (S, c, p) => {
    let u;
    if (p.role === 'tutor') { const t = need(S, 'tutors', p.refId, 'Tutor'); u = { name: t.name, tutorId: t.id, guardianId: null, email: t.email, phone: t.phone }; }
    else if (p.role === 'wali') { const g = need(S, 'guardians', p.refId, 'Wali'); u = { name: g.name, guardianId: g.id, tutorId: null, email: g.email, phone: g.phone }; }
    else if (STAFF.includes(p.role)) { if (c.user.role !== 'pemilik') fail('Hanya pemilik yang dapat membuat akun admin.', 403); u = { name: str(p.name, 'Nama'), email: p.email, phone: p.phone, tutorId: null, guardianId: null }; }
    else fail('Peran belum dipilih.');
    if (p.refId && S.all('users').some((x) => x.tutorId === p.refId || x.guardianId === p.refId)) fail('Akun untuk orang ini sudah ada.');
    return putUser(S, c, { id: c.id(), role: p.role, active: true, ...u }, p.password).id;
  }],
  'akun.sandi': [STAFF, (S, c, p) => {
    const u = need(S, 'users', p.id, 'Akun');
    if (isStaff(u) && c.user.role !== 'pemilik') fail('Hanya pemilik yang dapat mengatur akun admin.', 403);
    checkPassword(p.password);
    S.put('users', { id: u.id, hash: c.hash(p.password), mustChange: true });
    c.revoke?.(u.id);
  }],
  'akun.status': [STAFF, (S, c, p) => {
    const u = need(S, 'users', p.id, 'Akun');
    if (isStaff(u) && c.user.role !== 'pemilik') fail('Hanya pemilik yang dapat mengatur akun admin.', 403);
    if (u.id === c.user.id) fail('Akun yang sedang dipakai tidak dapat dinonaktifkan.');
    S.put('users', { id: u.id, active: !!p.active });
    if (!p.active) c.revoke?.(u.id);
  }],
  'pendaftaran.buat': [STAFF, (S, c, p) => enroll(S, c, p)],
  'pendaftaran.akhiri': [STAFF, (S, c, p) => {
    const e = need(S, 'enrollments', p.id, 'Pendaftaran');
    if (e.status !== 'aktif') fail('Pendaftaran ini sudah berakhir.');
    stopEnroll(S, c, e, !!p.now);
  }],
  'jadwal.buat': [STAFF, (S, c, p) => {
    const e = need(S, 'enrollments', p.enrollmentId, 'Pendaftaran'), t = need(S, 'tutors', p.tutorId, 'Tutor'), pk = pkgOf(S, e);
    if (e.status !== 'aktif') fail('Pendaftaran siswa ini sudah berakhir.');
    if (!t.active) fail('Tutor ini tidak aktif.');
    if (!(t.programIds || []).includes(pk.programId)) fail(`${t.name} tidak mengajar program ${S.get('programs', pk.programId).name}.`);
    const slot = { weekday: int(p.weekday, 'Hari', 0, 6), start: time(p.start), duration: pk.duration };
    checkAvailable(S, t, slot.weekday, slot.start, slot.duration, p.force);
    const studentOf = (x) => S.get('enrollments', x.enrollmentId)?.studentId;
    const hit = S.all('schedules').find((x) => x.active && x.weekday === slot.weekday && overlap(x, slot) && (x.tutorId === t.id || studentOf(x) === e.studentId));
    if (hit) fail(clashMessage(S, { ...hit, studentId: studentOf(hit) }, e.studentId, `setiap ${HARI[hit.weekday]}`));
    const cur = wib(c.now).month;
    const s = S.all('sessions').find((x) => live(x) && startMs(x) > c.now && covers(e, x.date.slice(0, 7)) && weekday(x.date) === slot.weekday && (x.tutorId === t.id || x.studentId === e.studentId) && overlap(x, slot));
    if (s) fail(clashMessage(S, s, e.studentId, fmtDate(s.date, true)));
    const id = S.put('schedules', { id: c.id(), enrollmentId: e.id, tutorId: t.id, ...slot, mode: oneOf(p.mode || 'rumah', ['rumah', 'daring'], 'Tempat les'), link: p.mode === 'daring' ? link(p.link) : null, active: true }).id;
    ensureSessions(S, c, e, cur); ensureSessions(S, c, e, addMonths(cur, 1));
    return id;
  }],
  'jadwal.akhiri': [STAFF, (S, c, p) => {
    const x = need(S, 'schedules', p.id, 'Jadwal');
    S.put('schedules', { id: x.id, active: false });
    dropFuture(S, c, (s) => s.scheduleId === x.id);
  }],
  'sesi.pindah': [STAFF, (S, c, p) => {
    const s = need(S, 'sessions', p.id, 'Sesi'), m = s.date.slice(0, 7), e = S.get('enrollments', s.enrollmentId);
    const t = need(S, 'tutors', p.tutorId || s.tutorId, 'Tutor'), d = date(p.date), slot = { date: d, start: time(p.start), duration: s.duration };
    if (!d.startsWith(m)) fail(`Sesi harus tetap di ${fmtMonth(m)} karena kuota berlaku per bulan.`);
    if (!t.active) fail('Tutor ini tidak aktif.');
    if (!(t.programIds || []).includes(pkgOf(S, e).programId)) fail(`${t.name} tidak mengajar program ini.`);
    [s.tutorId, t.id].forEach((x) => guardHonor(S, x, m));
    checkAvailable(S, t, weekday(d), slot.start, slot.duration, p.force);
    const hit = sessionClash(S, slot, s.studentId, t.id, s.id);
    if (hit) fail(clashMessage(S, hit, s.studentId, fmtDate(d, true)));
    if (s.status === 'terjadwal') {
      S.put('sessions', { id: s.id, date: d, start: slot.start, tutorId: t.id, movedFrom: s.movedFrom || `${s.date} ${s.start}` });
      return s.id;
    }
    if (!['izin', 'batal_siswa', 'batal_tutor'].includes(s.status) || s.charged) fail('Sesi ini sudah memakai kuota, jadi tidak dapat diganti.');
    if (s.replacedById) fail('Sesi ini sudah punya jadwal pengganti.');
    if (quota(S.all('sessions'), e.id, m, pkgOf(S, e).sessions).free < 1) fail('Kuota sesi bulan ini sudah penuh.');
    const id = c.id();
    S.put('sessions', { ...s, id, date: d, start: slot.start, tutorId: t.id, status: 'terjadwal', charged: false, note: null, markedAt: null, markedBy: null, replacesId: s.id, replacedById: null, movedFrom: null });
    S.put('sessions', { id: s.id, replacedById: id });
    return id;
  }],
  'sesi.tambah': [STAFF, (S, c, p) => {
    const e = need(S, 'enrollments', p.enrollmentId, 'Pendaftaran'), t = need(S, 'tutors', p.tutorId, 'Tutor'), pk = pkgOf(S, e), d = date(p.date), m = d.slice(0, 7);
    if (!covers(e, m)) fail(`Pendaftaran ini tidak berlaku di ${fmtMonth(m)}.`);
    if (m < wib(c.now).month) fail('Sesi hanya dapat ditambah untuk bulan berjalan atau sesudahnya.');
    if (!t.active || !(t.programIds || []).includes(pk.programId)) fail(`${t.name} tidak mengajar program ini.`);
    guardHonor(S, t.id, m);
    const slot = { date: d, start: time(p.start), duration: pk.duration };
    checkAvailable(S, t, weekday(d), slot.start, slot.duration, p.force);
    if (quota(S.all('sessions'), e.id, m, pk.sessions).free < 1) fail(`Kuota ${pk.sessions} sesi di ${fmtMonth(m)} sudah terisi semua.`);
    const hit = sessionClash(S, slot, e.studentId, t.id);
    if (hit) fail(clashMessage(S, hit, e.studentId, fmtDate(d, true)));
    return S.put('sessions', { id: c.id(), enrollmentId: e.id, studentId: e.studentId, tutorId: t.id, scheduleId: null, ...slot, mode: oneOf(p.mode || 'rumah', ['rumah', 'daring'], 'Tempat les'), link: p.mode === 'daring' ? link(p.link) : null, status: 'terjadwal', charged: false, note: null, markedAt: null, markedBy: null, replacesId: null, replacedById: null, movedFrom: null }).id;
  }],
  'presensi.isi': [[...STAFF, 'tutor'], (S, c, p) => {
    const s = need(S, 'sessions', p.id, 'Sesi'), e = S.get('enrollments', s.enrollmentId), m = s.date.slice(0, 7), h = cfg(S).cancelHours;
    if (c.user.role === 'tutor') {
      if (s.tutorId !== c.user.tutorId) fail('Sesi ini bukan milik Anda.', 403);
      if (s.markedAt && c.now - (Date.parse(s.markedAt.replace(' ', 'T') + ':00Z') - 7 * 36e5) > 864e5) fail('Presensi sudah lewat 24 jam. Minta admin untuk mengoreksinya.');
    }
    if (s.status === 'dihapus') fail('Sesi ini sudah dihapus dari jadwal.');
    guardHonor(S, s.tutorId, m);
    if (s.replacedById) fail('Sesi ini sudah punya jadwal pengganti, jadi presensinya tidak dapat diubah.');
    const status = oneOf(p.status, ['hadir', 'izin', 'batal_siswa', 'batal_tutor'], 'Status presensi');
    const note = status === 'hadir' ? str(p.note, 'Catatan materi', 1000) : opt(p.note, 1000);
    let charged = status === 'hadir';
    if (charged && startMs(s) > c.now) fail('Sesi belum dimulai, jadi belum bisa ditandai hadir.');
    if (status === 'izin' || status === 'batal_siswa') {
      if (startMs(s) - c.now >= h * 36e5) charged = false;
      else { if (typeof p.late !== 'boolean') fail('Pilih kapan wali mengabari pembatalan.'); charged = p.late; }
    }
    if (charged && quota(S.all('sessions').filter((x) => x.id !== s.id), e.id, m, pkgOf(S, e).sessions).left < 1) fail('Kuota sesi bulan ini sudah habis.');
    if (s.markedAt) audit(S, c, 'Presensi dikoreksi', `${nameOf(S, e)} ${fmtDate(s.date)}: ${s.status} menjadi ${status}`);
    S.put('sessions', { id: s.id, status, charged, note, markedAt: s.markedAt || wib(c.now).stamp, markedBy: c.user.name });
  }],
  'tagihan.buat': [STAFF, (S, c, p) => {
    const e = need(S, 'enrollments', p.enrollmentId, 'Pendaftaran'), m = month(p.month);
    if (!covers(e, m)) fail(`Pendaftaran ini tidak berlaku di ${fmtMonth(m)}.`);
    if (S.all('invoices').some((i) => i.enrollmentId === e.id && i.month === m && !i.cancelled)) fail(`Tagihan ${fmtMonth(m)} untuk paket ini sudah ada.`);
    return issue(S, c, e, m).id;
  }],
  'tagihan.ubah': [STAFF, (S, c, p) => {
    const i = need(S, 'invoices', p.id, 'Tagihan'); if (i.cancelled) fail('Tagihan ini sudah dibatalkan.');
    const amount = int(p.amount, 'Nominal', 1), due = date(p.due), reason = str(p.reason, 'Alasan');
    if (amount < i.paid) fail(`Nominal tidak boleh kurang dari yang sudah dibayar (${rp(i.paid)}).`);
    S.put('invoices', { id: i.id, amount, due });
    audit(S, c, 'Tagihan diubah', `${i.number}: ${rp(i.amount)} jatuh tempo ${i.due} menjadi ${rp(amount)} jatuh tempo ${due}. Alasan: ${reason}`);
  }],
  'tagihan.batal': [STAFF, (S, c, p) => {
    const i = need(S, 'invoices', p.id, 'Tagihan'); if (i.cancelled) fail('Tagihan ini sudah dibatalkan.');
    if (i.paid > 0) fail('Tagihan ini sudah ada pembayarannya. Batalkan pembayarannya dulu.');
    const reason = str(p.reason, 'Alasan');
    S.put('invoices', { id: i.id, cancelled: true, cancelReason: reason });
    audit(S, c, 'Tagihan dibatalkan', `${i.number} ${rp(i.amount)}. Alasan: ${reason}`);
  }],
  'bayar.catat': [STAFF, (S, c, p) => {
    const i = need(S, 'invoices', p.invoiceId, 'Tagihan'), today = wib(c.now).date; if (i.cancelled) fail('Tagihan ini sudah dibatalkan.');
    const amount = int(p.amount, 'Nominal', 1), left = i.amount - i.paid, d = date(p.date);
    if (left <= 0) fail('Tagihan ini sudah lunas.');
    if (amount > left) fail(`Nominal melebihi sisa tagihan (${rp(left)}).`);
    if (d > today) fail('Tanggal bayar tidak boleh di masa depan.');
    const id = c.id(), method = oneOf(p.method, ['tunai', 'transfer'], 'Metode bayar');
    const proofId = p.proof ? saveFile(S, c, p.proof, 'bukti', id, ['gambar', 'pdf']).row.id : null;
    const pay = S.put('payments', { id, number: nextNo(S, 'KW', d.slice(0, 7)), invoiceId: i.id, studentId: i.studentId, amount, method, date: d, note: opt(p.note), proofId, recordedBy: c.user.name, createdAt: wib(c.now).stamp, voided: false, voidReason: null });
    S.put('invoices', { id: i.id, paid: i.paid + amount });
    audit(S, c, 'Pembayaran dicatat', `${pay.number} untuk ${i.number}, ${rp(amount)} ${method}`);
    return id;
  }],
  'bayar.batal': [STAFF, (S, c, p) => {
    const x = need(S, 'payments', p.id, 'Pembayaran'); if (x.voided) fail('Pembayaran ini sudah dibatalkan.');
    const reason = str(p.reason, 'Alasan'), i = need(S, 'invoices', x.invoiceId, 'Tagihan');
    S.put('payments', { id: x.id, voided: true, voidReason: reason });
    S.put('invoices', { id: i.id, paid: i.paid - x.amount });
    audit(S, c, 'Pembayaran dibatalkan', `${x.number} ${rp(x.amount)}. Alasan: ${reason}`);
  }],
  'honor.sesuaikan': [STAFF, (S, c, p) => {
    const h = need(S, 'honors', p.id, 'Honor'); if (h.status === 'dibayar') fail('Honor ini sudah dibayar.');
    const adjust = int(p.adjust, 'Penyesuaian', -1e9), adjustNote = adjust ? str(p.reason, 'Alasan') : null;
    S.put('honors', { id: h.id, adjust, adjustNote });
    audit(S, c, 'Honor disesuaikan', `${S.get('tutors', h.tutorId).name} ${fmtMonth(h.month)}: ${rp(adjust)}. ${adjustNote || ''}`);
  }],
  'honor.bayar': [STAFF, (S, c, p) => {
    const h = need(S, 'honors', p.id, 'Honor'); if (h.status === 'dibayar') fail('Honor ini sudah dibayar.');
    const now = wib(c.now), k = honorCalc(h, S.all('sessions'));
    if (S.all('sessions').some((s) => s.tutorId === h.tutorId && s.date.startsWith(h.month) && s.status === 'terjadwal')) fail('Masih ada sesi yang belum diisi presensinya di bulan ini. Lengkapi dulu agar potongan dihitung benar.');
    if (h.month === now.month && now.date < addDays(lastDay(h.month), -3)) fail('Honor bulan berjalan dapat dibayar mulai tiga hari sebelum akhir bulan.');
    S.put('honors', { id: h.id, status: 'dibayar', paidDate: now.date, done: k.done, missed: k.missed, cut: k.cut, total: k.total });
    audit(S, c, 'Honor dibayar', `${S.get('tutors', h.tutorId).name} ${fmtMonth(h.month)} ${rp(k.total)}`);
  }],
  'honor.batal': [STAFF, (S, c, p) => {
    const h = need(S, 'honors', p.id, 'Honor'); if (h.status !== 'dibayar') fail('Honor ini belum dibayar.');
    const reason = str(p.reason, 'Alasan');
    S.put('honors', { id: h.id, status: 'belum', paidDate: null, done: null, missed: null, cut: null, total: null });
    audit(S, c, 'Status bayar honor dibatalkan', `${S.get('tutors', h.tutorId).name} ${fmtMonth(h.month)} ${rp(h.total)}. Alasan: ${reason}`);
  }],
  'materi.simpan': [[...STAFF, 'tutor'], (S, c, p) => {
    const old = p.id && need(S, 'materials', p.id, 'Materi');
    need(S, 'programs', p.programId, 'Program');
    for (const pid of [p.programId, old?.programId].filter(Boolean)) if (!isStaff(c.user) && !teaches(S, c.user, pid)) fail('Anda hanya dapat mengelola materi program yang Anda ajar.', 403);
    if (old?.deleted) fail('Materi ini sudah dihapus.');
    const id = p.id || c.id(), row = { id, programId: p.programId, title: str(p.title, 'Judul'), grade: p.grade ? int(p.grade, 'Kelas', 1, 6) : null, level: opt(p.level, 60), topic: str(p.topic, 'Topik') };
    if (!row.grade && !row.level) fail('Isi kelas atau level materi.');
    if (p.file) { const f = saveFile(S, c, p.file, 'materi', id, ['pdf', 'gambar', 'audio']); if (old?.fileId) c.dropFile?.(old.fileId); Object.assign(row, { kind: f.type, fileId: f.row.id, fileName: f.row.name, url: null }); }
    else if (p.url) { if (old?.fileId) c.dropFile?.(old.fileId); Object.assign(row, { kind: 'tautan', url: link(p.url, true), fileId: null, fileName: null }); }
    else if (!old) fail('Pilih berkas atau isi tautan.');
    if (!old) Object.assign(row, { uploadedBy: c.user.id, uploaderName: c.user.name, createdAt: wib(c.now).date, deleted: false });
    return S.put('materials', row).id;
  }],
  'materi.hapus': [STAFF, (S, c, p) => {
    const m = need(S, 'materials', p.id, 'Materi');
    if (m.fileId) c.dropFile?.(m.fileId);
    S.put('materials', { id: m.id, deleted: true, fileId: null });
  }],
  'pengaturan.simpan': [OWNER, (S, c, p) => {
    const next = { name: str(p.name, 'Nama lembaga'), phone: phone(p.phone), address: opt(p.address), bank: opt(p.bank), dueDay: int(p.dueDay, 'Tanggal jatuh tempo', 1, 28), cancelHours: int(p.cancelHours, 'Batas pembatalan', 0, 72), warnDays: int(p.warnDays, 'Peringatan sesi hangus', 1, 20) };
    setCfg(S, next); audit(S, c, 'Pengaturan diubah', `Jatuh tempo tanggal ${next.dueDay}, batas batal ${next.cancelHours} jam, peringatan ${next.warnDays} hari`);
  }],
};

function enroll(S, c, p) {
  const s = need(S, 'students', p.studentId, 'Siswa'), pk = need(S, 'packages', p.packageId, 'Paket'), now = wib(c.now);
  if (!s.active) fail('Aktifkan siswa ini dulu.');
  if (!pk.active) fail('Paket ini sudah tidak ditawarkan.');
  if (S.all('enrollments').some((e) => e.studentId === s.id && e.packageId === pk.id && e.status === 'aktif')) fail(`${s.name} sudah terdaftar di paket ini.`);
  // Pendaftar tengah bulan mulai bulan berikutnya. Siswa lama (sudah les sebelum memakai aplikasi) atau pendaftar tanggal 1 mulai bulan ini.
  const startMonth = p.existing || now.date.endsWith('-01') ? now.month : addMonths(now.month, 1);
  const e = S.put('enrollments', { id: c.id(), studentId: s.id, packageId: pk.id, startMonth, endMonth: null, status: 'aktif' });
  if (startMonth === now.month) issue(S, c, e, now.month);
  return e.id;
}
function stopEnroll(S, c, e, immediately) {
  const cur = wib(c.now).month;
  const endMonth = e.startMonth > cur ? addMonths(e.startMonth, -1) : cur;
  S.put('enrollments', { id: e.id, status: 'berhenti', endMonth });
  S.all('schedules').filter((x) => x.enrollmentId === e.id && x.active).forEach((x) => S.put('schedules', { id: x.id, active: false }));
  dropFuture(S, c, (s) => s.enrollmentId === e.id && (immediately || s.date.slice(0, 7) > endMonth));
}

export function run(S, c, action, payload) {
  const a = Object.hasOwn(ACTIONS, action) && ACTIONS[action];
  if (!a) fail('Tindakan tidak dikenal.', 404);
  if (!c.user || !c.user.active || !a[0].includes(c.user.role)) fail('Anda tidak punya akses untuk tindakan ini.', 403);
  return a[1](S, c, payload && typeof payload === 'object' ? payload : {});
}

/* ---------- pembatasan data per peran ---------- */
const pick = (r, keys) => Object.fromEntries(keys.map((k) => [k, r[k]]));
const cleanUser = (u) => { const { hash, ...r } = u; return r; };
export function scope(S, u) {
  const c = cfg(S), settings = [{ id: 'main', ...pick(c, ['name', 'phone', 'address', 'bank', 'dueDay', 'cancelHours', 'warnDays']) }];
  const sessions = S.all('sessions'), out = { settings, programs: S.all('programs') };
  const mats = S.all('materials').filter((m) => !m.deleted);
  const matView = (m) => { const { uploadedBy, ...r } = m; return r; };
  if (isStaff(u)) {
    for (const t of ['guardians', 'students', 'tutors', 'packages', 'enrollments', 'schedules', 'sessions', 'invoices', 'payments', 'honors']) out[t] = S.all(t);
    out.materials = S.all('materials'); out.users = S.all('users').map(cleanUser);
    out.audit = u.role === 'pemilik' ? S.all('audit') : [];
    return out;
  }
  if (u.role === 'tutor') {
    const t = S.get('tutors', u.tutorId);
    if (!t) return { settings, programs: [] };
    out.tutors = [t];
    out.sessions = sessions.filter((s) => s.tutorId === t.id);
    out.schedules = S.all('schedules').filter((x) => x.tutorId === t.id);
    const eids = new Set([...out.sessions, ...out.schedules.filter((x) => x.active)].map((x) => x.enrollmentId));
    out.enrollments = S.all('enrollments').filter((e) => eids.has(e.id));
    const sids = new Set(out.enrollments.map((e) => e.studentId));
    out.students = S.all('students').filter((s) => sids.has(s.id));
    const gids = new Set(out.students.map((s) => s.guardianId));
    out.guardians = S.all('guardians').filter((g) => gids.has(g.id)).map((g) => pick(g, ['id', 'name', 'phone']));
    const pids = new Set(out.enrollments.map((e) => e.packageId));
    out.packages = S.all('packages').filter((p) => pids.has(p.id)).map((p) => pick(p, ['id', 'programId', 'name', 'sessions', 'duration']));
    out.programs = out.programs.filter((p) => (t.programIds || []).includes(p.id) || out.packages.some((k) => k.programId === p.id));
    out.honors = S.all('honors').filter((h) => h.tutorId === t.id);
    out.materials = mats.filter((m) => (t.programIds || []).includes(m.programId)).map(matView);
    return out;
  }
  if (u.role === 'wali') {
    out.guardians = S.all('guardians').filter((g) => g.id === u.guardianId);
    out.students = S.all('students').filter((s) => u.guardianId && s.guardianId === u.guardianId).map(({ note, ...s }) => s);
    const mine = new Set(out.students.map((s) => s.id)), own = (r) => mine.has(r.studentId);
    out.enrollments = S.all('enrollments').filter(own);
    const eids = new Set(out.enrollments.map((e) => e.id)), pids = new Set(out.enrollments.map((e) => e.packageId));
    out.packages = S.all('packages').filter((p) => pids.has(p.id));
    out.schedules = S.all('schedules').filter((x) => eids.has(x.enrollmentId));
    out.sessions = sessions.filter(own);
    const tids = new Set([...out.sessions, ...out.schedules].map((x) => x.tutorId));
    out.tutors = S.all('tutors').filter((t) => tids.has(t.id)).map((t) => pick(t, ['id', 'name']));
    out.invoices = S.all('invoices').filter(own);
    out.payments = S.all('payments').filter((p) => own(p) && !p.voided).map(({ proofId, note, recordedBy, ...p }) => p);
    const act = new Set(out.enrollments.filter((e) => e.status === 'aktif' || e.endMonth >= (c.lastMonth || '')).map((e) => out.packages.find((p) => p.id === e.packageId)?.programId));
    out.programs = out.programs.filter((p) => out.packages.some((k) => k.programId === p.id));
    out.materials = mats.filter((m) => act.has(m.programId)).map(matView);
    return out;
  }
  return {};
}
// Hanya baris yang berubah dan memang boleh dilihat pengguna ini.
export function patchFor(S, u) {
  const view = scope(S, u), out = {};
  for (const t in view) { const ch = S.changed[t]; if (ch?.size) { const rows = view[t].filter((r) => ch.has(r.id)); if (rows.length) out[t] = rows; } }
  return out;
}
export function canReadFile(S, u, f) {
  if (isStaff(u)) return true;
  return f.kind === 'materi' && (scope(S, u).materials || []).some((m) => m.fileId === f.id);
}
