import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { getDb, loadRows, readAudit, saveChanges } from './db.js';
import { canReadFile, checkPassword, createStore, isMonth, makeOwner, monthly, patchFor, run, scope, UserError } from './core.js';
import { addMonths, phoneNorm, wib } from './util.js';
import { TABLES } from './schema.js';

export const COOKIE = 'bloomora_sesi';
const DAYS = 30;
const sha = (s) => createHash('sha256').update(s).digest('hex');
export const hash = (pw) => { const s = randomBytes(16); return `scrypt$${s.toString('hex')}$${scryptSync(pw, s, 64).toString('hex')}`; };
export const verify = (pw, h) => { const [, s, k] = h.split('$'); const b = Buffer.from(k, 'hex'); return timingSafeEqual(scryptSync(pw, Buffer.from(s, 'hex'), 64), b); };
const DUMMY = hash('tidak-dipakai');
const pub = ({ hash: _, ...u }) => u;
const context = (user, extra = {}) => ({ user, now: Date.now(), id: randomUUID, hash, ...extra });

async function userOf(q, token) {
  if (!token) return null;
  const [r] = await q('select u.* from login_sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > $2', [sha(token), Date.now()]);
  return r && r.active ? { id: r.id, name: r.name, email: r.email, phone: r.phone, role: r.role, tutorId: r.tutor_id, guardianId: r.guardian_id, mustChange: r.must_change, active: true, hash: r.hash } : null;
}
const mustUser = async (q, token) => (await userOf(q, token)) || (() => { throw new UserError('Silakan masuk dulu.', 401); })();
const ready = (u) => { if (u.mustChange) throw new UserError('Ganti kata sandi awal dulu.', 403); return u; };
const windowFrom = (from) => { const prev = addMonths(wib(Date.now()).month, -1); return isMonth(from) && from < prev ? from : prev; };

// Semua perubahan berjalan satu per satu, jadi pemeriksaan bentrok dan nomor kuitansi tidak bisa balapan.
async function mutate(fn, from, token) {
  const db = await getDb();
  return db.tx(async (q) => {
    await q('select pg_advisory_xact_lock(7201)');
    const user = token === undefined ? null : ready(await mustUser(q, token));
    const [st] = await q("select data->>'lastMonth' as m from settings where id = 'main'");
    let f = windowFrom(from); if (st?.m && st.m < f) f = st.m;
    const S = createStore(await loadRows(q, f)), drop = [], revoke = [];
    const c = context(user, { dropFile: (id) => drop.push(id), revoke: (id) => revoke.push(id) });
    monthly(S, c);
    const out = await fn(S, c, user);
    await saveChanges(q, S.changed);
    for (const id of drop) await q('delete from files where id = $1', [id]);
    for (const id of revoke) await q('delete from login_sessions where user_id = $1', [id]);
    return out;
  });
}
const monthDue = async (db) => { const [r] = await db.query("select data->>'lastMonth' as m from settings where id = 'main'"); return !r?.m || r.m < wib(Date.now()).month; };
export const runMonthly = async () => { const db = await getDb(); if (await monthDue(db)) await mutate(() => null); };

export async function state(token, from) {
  const db = await getDb();
  const u = await userOf(db.query, token);
  if (!u) { const [r] = await db.query('select count(*)::int as n from users'); return { user: null, setup: r.n === 0, setupKey: r.n === 0 && process.env.NODE_ENV === 'production' }; }
  if (u.mustChange) return { user: pub(u), data: {}, now: Date.now() };
  await runMonthly();
  const f = windowFrom(from), rows = await loadRows(db.query, f);
  return { user: pub(u), data: scope(createStore(rows), u), from: f, now: Date.now() };
}
export const call = (token, action, payload, from) => mutate(async (S, c, u) => { const result = run(S, c, action, payload); return { result: result ?? null, patch: patchFor(S, u) }; }, from, token);

export async function newSession(q, userId) {
  const token = randomBytes(32).toString('base64url');
  await q('delete from login_sessions where expires_at < $1', [Date.now()]);
  await q('insert into login_sessions values ($1, $2, $3)', [sha(token), userId, Date.now() + DAYS * 864e5]);
  return token;
}
export async function login(id, password, ip) {
  const db = await getDb(), name = String(id || '').trim().toLowerCase().slice(0, 200), keys = [['id:' + (name.includes('@') ? name : phoneNorm(name)), 8], ['ip:' + ip, 40]];
  for (const [k, max] of keys) { const [r] = await db.query('select * from login_attempts where key = $1', [k]); if (r && r.count >= max && Number(r.until) > Date.now()) throw new UserError('Terlalu banyak percobaan masuk. Coba lagi 15 menit lagi.', 429); }
  const [r] = name.includes('@') ? await db.query('select * from users where email = $1', [name]) : await db.query('select * from users where phone = $1', [phoneNorm(name) || '-']);
  const ok = verify(String(password || '').slice(0, 200), r?.hash || DUMMY) && r?.active;
  if (!ok) {
    for (const [k] of keys) await db.query('insert into login_attempts values ($1, 1, $2) on conflict (key) do update set count = case when login_attempts.until < $3 then 1 else login_attempts.count + 1 end, until = $2', [k, Date.now() + 9e5, Date.now()]);
    throw new UserError('Email, nomor HP, atau kata sandi salah.', 401);
  }
  await db.query('delete from login_attempts where key = $1', [keys[0][0]]);
  return newSession(db.query, r.id);
}
export async function logout(token) { if (token) await (await getDb()).query('delete from login_sessions where token_hash = $1', [sha(token)]); }
export async function setup(p) {
  const key = process.env.SETUP_KEY;
  if (process.env.NODE_ENV === 'production' && (!key || sha(String(p.key || '')) !== sha(key))) throw new UserError(key ? 'Kode pemasangan salah.' : 'SETUP_KEY belum diisi di server.', 403);
  const u = await mutate((S, c) => { if (S.all('users').length) throw new UserError('Akun pemilik sudah ada.', 403); return makeOwner(S, c, p); });
  return newSession((await getDb()).query, u.id);
}
export async function changePassword(token, old, next) {
  const db = await getDb(), u = await mustUser(db.query, token);
  if (!verify(String(old || '').slice(0, 200), u.hash)) throw new UserError('Kata sandi lama salah.');
  checkPassword(next);
  if (old === next) throw new UserError('Kata sandi baru harus berbeda dari yang lama.');
  await db.query('update users set hash = $1, must_change = false where id = $2', [hash(next), u.id]);
  await db.query('delete from login_sessions where user_id = $1 and token_hash <> $2', [u.id, sha(token)]);
}
export async function getFile(token, id) {
  const db = await getDb(), u = ready(await mustUser(db.query, token));
  const [f] = await db.query('select * from files where id = $1', [id]);
  if (!f || !canReadFile(createStore(await loadRows(db.query, windowFrom())), u, f)) throw new UserError('Berkas tidak ditemukan.', 404);
  return f;
}
async function owner(token) { const db = await getDb(), u = ready(await mustUser(db.query, token)); if (u.role !== 'pemilik') throw new UserError('Hanya pemilik yang dapat membuka ini.', 403); return db; }
export const auditLog = async (token) => readAudit((await owner(token)).query);
export async function backup(token) {
  const db = await owner(token), out = { dibuat: wib(Date.now()).stamp, catatan: 'Tanpa kata sandi dan isi berkas.' };
  for (const t in TABLES) if (t !== 'files') out[t] = (await db.query(`select * from ${t}`)).map(({ hash: _, ...r }) => r);
  return out;
}
