// Koneksi PostgreSQL. Tanpa DATABASE_URL, aplikasi memakai PGlite (PostgreSQL lokal di folder .data) untuk pengembangan.
import { TABLES, col, ddl } from './schema.js';
import { seedBase } from './core.js';

const G = globalThis;
async function connect() {
  const url = process.env.DATABASE_URL;
  let db;
  if (url) {
    const { default: pg } = await import('pg');
    const u = new URL(url), local = ['localhost', '127.0.0.1', 'db', 'postgres'].includes(u.hostname);
    u.searchParams.delete('sslmode');
    const ca = process.env.DATABASE_CA;
    const pool = new pg.Pool({ connectionString: u.toString(), max: 5, ssl: local ? false : ca ? { ca: ca.replace(/\\n/g, '\n') } : { rejectUnauthorized: false } });
    db = {
      query: async (q, a) => (await pool.query(q, a)).rows,
      tx: async (fn) => {
        const cl = await pool.connect();
        try { await cl.query('begin'); const r = await fn(async (q, a) => (await cl.query(q, a)).rows); await cl.query('commit'); return r; }
        catch (e) { await cl.query('rollback').catch(() => {}); throw e; } finally { cl.release(); }
      },
    };
  } else {
    if (process.env.VERCEL || (process.env.NODE_ENV === 'production' && !process.env.PGLITE_DIR)) throw new Error('DATABASE_URL belum diisi.');
    const { PGlite } = await import('@electric-sql/pglite');
    const lite = await PGlite.create(process.env.PGLITE_DIR || '.data');
    db = { query: async (q, a) => (await lite.query(q, a)).rows, tx: (fn) => lite.transaction((t) => fn(async (q, a) => (await t.query(q, a)).rows)) };
  }
  // Tabel hanya dibuat sekali. Kunci mencegah beberapa server yang menyala bersamaan saling berebut.
  const siap = async (q) => (await q("select to_regclass('public.login_attempts') is not null as ada"))[0].ada;
  if (!(await siap(db.query))) await db.tx(async (q) => {
    await q('select pg_advisory_xact_lock(7201)');
    if (await siap(q)) return;
    for (const s of ddl().split(/;\n?/)) if (s.trim()) await q(s);
    const s = seedBase(); for (const t in s) for (const r of s[t]) await upsert(q, t, r);
  });
  return db;
}
export const getDb = () => (G.__bloomora ||= connect().catch((e) => { G.__bloomora = null; throw e; }));

const toRow = (t, r) => { const o = { id: r.id }; for (const c in TABLES[t]) o[c] = r[col(c)]; return o; };
export async function upsert(q, t, r) {
  const cols = Object.keys(TABLES[t]).filter((c) => r[c] !== undefined);
  const vals = cols.map((c) => (TABLES[t][c].startsWith('jsonb') ? JSON.stringify(r[c]) : TABLES[t][c].startsWith('bytea') ? Buffer.from(r[c], 'base64') : r[c]));
  const names = cols.map((c) => `"${col(c)}"`);
  await q(`insert into ${t} (id, ${names.join(', ')}) values ($1, ${cols.map((_, i) => `$${i + 2}${TABLES[t][cols[i]].startsWith('jsonb') ? '::jsonb' : ''}`).join(', ')}) on conflict (id) do update set ${names.map((n) => `${n} = excluded.${n}`).join(', ')}`, [r.id, ...vals]);
}
// Urutan simpan mengikuti ketergantungan antartabel.
export async function saveChanges(q, changed) { for (const t in TABLES) if (changed[t]) for (const r of changed[t].values()) await upsert(q, t, r); }

const all = (t) => `select * from ${t}`;
export async function loadRows(q, from) {
  const inv = `select * from invoices where month >= $1 or (not cancelled and paid < amount)`;
  const jobs = {
    settings: [all('settings')], programs: [all('programs')], guardians: [all('guardians')], tutors: [all('tutors')], packages: [all('packages')], students: [all('students')], users: [all('users')], enrollments: [all('enrollments')], schedules: [all('schedules')], materials: [all('materials')],
    sessions: ['select * from sessions where date >= $1', [from + '-01']],
    invoices: [inv, [from]],
    payments: [`select * from payments where date >= $2 or invoice_id in (select id from (${inv}) i)`, [from, from + '-01']],
    honors: [`select * from honors where month >= $1`, [from]],
  };
  const out = {};
  for (const t in jobs) out[t] = (await q(...jobs[t])).map((r) => toRow(t, r));
  return out;
}
export const readAudit = async (q) => (await q('select * from audit order by at desc, id limit 500')).map((r) => toRow('audit', r));
