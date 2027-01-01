import { NextResponse } from 'next/server';
import * as srv from '../../../lib/server.js';
import { UserError } from '../../../lib/core.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (data, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const signIn = (token) => { const r = json({ ok: true }); r.cookies.set(srv.COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' && process.env.INSECURE_COOKIE !== '1', path: '/', maxAge: 30 * 86400 }); return r; };

async function guard(fn) {
  try { return await fn(); } catch (e) {
    if (e instanceof UserError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: 'Server gagal memproses permintaan. Coba lagi sebentar.' }, 500);
  }
}
export const GET = (req, { params }) => guard(async () => {
  const [a, b] = (await params).path, token = req.cookies.get(srv.COOKIE)?.value;
  if (a === 'state') return json(await srv.state(token, new URL(req.url).searchParams.get('from')));
  if (a === 'audit') return json(await srv.auditLog(token));
  if (a === 'cadangan') return new Response(JSON.stringify(await srv.backup(token), null, 1), { headers: { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="cadangan-bloomora.json"', 'Cache-Control': 'no-store' } });
  if (a === 'cron') {
    const key = process.env.CRON_SECRET;
    if (!key || req.headers.get('authorization') !== `Bearer ${key}`) return json({ error: 'Tidak diizinkan.' }, 401);
    await srv.runMonthly(); return json({ ok: true });
  }
  if (a === 'berkas' && b) {
    const f = await srv.getFile(token, b);
    return new Response(f.data, { headers: { 'Content-Type': f.type, 'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(f.name)}`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=300' } });
  }
  return json({ error: 'Alamat tidak ditemukan.' }, 404);
});
export const POST = (req, { params }) => guard(async () => {
  const [a] = (await params).path, token = req.cookies.get(srv.COOKIE)?.value;
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== (req.headers.get('x-forwarded-host') || req.headers.get('host'))) return json({ error: 'Permintaan ditolak.' }, 403);
  if (!req.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'Permintaan ditolak.' }, 415);
  const p = await req.json().catch(() => null);
  if (!p || typeof p !== 'object') return json({ error: 'Permintaan tidak terbaca.' }, 400);
  if (a === 'masuk') return signIn(await srv.login(p.id, p.password, (req.headers.get('x-forwarded-for') || 'lokal').split(',')[0].trim()));
  if (a === 'pasang') return signIn(await srv.setup(p));
  if (a === 'keluar') { await srv.logout(token); const r = json({ ok: true }); r.cookies.delete(srv.COOKIE); return r; }
  if (a === 'sandi') { await srv.changePassword(token, p.old, p.next); return json({ ok: true }); }
  if (a === 'aksi') return json(await srv.call(token, p.action, p.payload, p.from));
  return json({ error: 'Alamat tidak ditemukan.' }, 404);
});
