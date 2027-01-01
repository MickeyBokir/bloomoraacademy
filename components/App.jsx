'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Btn, Ctx, Dialog, F, Form, Icon, useForm, useIndex } from './ui.jsx';
import { addMonths, wib } from '../lib/util.js';
import { Beranda, Laporan, Akun, Pengaturan, Tagihan, Honor } from './kantor.jsx';
import { Jadwal, Siswa, SiswaDetail, Tutor, Paket } from './data.jsx';
import { Materi } from './materi.jsx';
import { TutorJadwal, TutorPresensi, TutorHonor, WaliBeranda, WaliJadwal, WaliHadir, WaliTagihan } from './portal.jsx';

const NAV = {
  staf: [['beranda', 'Beranda', 'home', Beranda], ['jadwal', 'Jadwal', 'cal', Jadwal], ['siswa', 'Siswa', 'users', Siswa], ['tagihan', 'Tagihan', 'bill', Tagihan], ['tutor', 'Tutor', 'tutor', Tutor], ['paket', 'Program & paket', 'box', Paket], ['materi', 'Materi', 'book', Materi], ['honor', 'Honor tutor', 'purse', Honor], ['laporan', 'Laporan', 'chart', Laporan], ['akun', 'Akun', 'key', Akun], ['pengaturan', 'Pengaturan', 'gear', Pengaturan]],
  tutor: [['jadwal', 'Jadwal saya', 'cal', TutorJadwal], ['presensi', 'Presensi', 'check', TutorPresensi], ['materi', 'Materi', 'book', Materi], ['honor', 'Honor saya', 'purse', TutorHonor]],
  wali: [['beranda', 'Program anak', 'home', WaliBeranda], ['jadwal', 'Jadwal', 'cal', WaliJadwal], ['kehadiran', 'Kehadiran', 'check', WaliHadir], ['materi', 'Materi', 'book', Materi], ['tagihan', 'Tagihan', 'bill', WaliTagihan]],
};
const ROLE = { pemilik: 'Pemilik', admin: 'Admin', tutor: 'Tutor', wali: 'Wali murid' };
const hash = () => location.hash.slice(1);

export default function App({ api }) {
  const [st, setSt] = useState(null), [fatal, setFatal] = useState(''), [route, setRoute] = useState(''), [toast, setToast] = useState(null), [modal, setModal] = useState(null);
  const from = useRef(null), timer = useRef();
  const load = useCallback(async (f) => { try { const s = await api.state(f || from.current); from.current = s.from || null; setSt(s); setFatal(''); return s; } catch (e) { setFatal(e.message); throw e; } }, [api]);
  useEffect(() => {
    load().catch(() => {}); setRoute(hash());
    const h = () => { setRoute(hash()); window.scrollTo(0, 0); }; let last = Date.now();
    const v = () => { if (document.visibilityState === 'visible' && Date.now() - last > 60000) { last = Date.now(); load().catch(() => {}); } };
    addEventListener('hashchange', h); document.addEventListener('visibilitychange', v);
    return () => { removeEventListener('hashchange', h); document.removeEventListener('visibilitychange', v); };
  }, [load]);
  const say = useCallback((text, bad) => { clearTimeout(timer.current); setToast({ text, bad }); timer.current = setTimeout(() => setToast(null), bad ? 6000 : 3500); }, []);
  const ix = useIndex(st?.data || {});
  const app = useMemo(() => {
    if (!st?.user) return null;
    const now = Date.now();
    return {
      api, ix, say, user: st.user, cfg: st.data.settings?.[0] || {}, staff: ['pemilik', 'admin'].includes(st.user.role), now, today: wib(now).date, month: wib(now).month, from: st.from,
      open: (title, body) => setModal({ title, body, key: Math.random() }), close: () => setModal(null),
      go: (h) => { location.hash = h; },
      reload: load, need: (m) => { if (from.current && m < from.current) load(m).catch((e) => say(e.message, true)); },
      act: async (action, payload, msg) => {
        try {
          const r = await api.call(action, payload, from.current);
          setSt((o) => { const data = { ...o.data }; for (const t in r.patch) { const m = new Map((data[t] || []).map((x) => [x.id, x])); r.patch[t].forEach((x) => m.set(x.id, x)); data[t] = [...m.values()]; } return { ...o, data }; });
          if (msg) say(msg);
          return r.result;
        } catch (e) { if (e.status === 401) load().catch(() => {}); throw e; }
      },
      save: async (name, blob) => { try { await api.save(name, blob); } catch (e) { say(e.message, true); } },
    };
  }, [st, ix, api, say, load]);

  if (fatal && !st) return <div className="login" style={{ display: 'grid', placeItems: 'center' }}><div className="stackv"><h1>Belum bisa memuat data</h1><p>{fatal}</p><Btn main onClick={() => load().catch(() => {})}>Coba lagi</Btn></div></div>;
  if (!st) return <div className="login" style={{ display: 'grid', placeItems: 'center', gridTemplateColumns: '1fr' }}><img src={api.emblem} alt="Memuat Bloomora Academy" width="200" /></div>;
  if (!st.user) return <Masuk api={api} st={st} done={() => { from.current = null; location.hash = ''; load().catch(() => {}); }} />;
  if (st.user.mustChange) return <Sandi api={api} first done={() => load()} />;

  const nav = NAV[app.staff ? 'staf' : st.user.role].filter(([k]) => k !== 'pengaturan' || st.user.role === 'pemilik');
  const cur = nav.find(([k]) => route === k || route.startsWith(k + '-')) || nav[0], Page = cur[3], arg = route.startsWith(cur[0] + '-') ? route.slice(cur[0].length + 1) : null;
  const logout = async () => { setModal(null); await api.logout().catch(() => {}); from.current = null; load().catch(() => {}); };
  const menu = () => app.open('Menu', <div className="stackv"><nav className="stackv" style={{ gap: 4 }}>{(nav.length > 5 ? nav.slice(4) : []).map(([k, l, i]) => <a key={k} className="btn plain" style={{ justifyContent: 'flex-start' }} href={'#' + k} onClick={() => setModal(null)}><Icon n={i} />{l}</a>)}</nav><p className="mute">{st.user.name}, {ROLE[st.user.role]}</p><div className="row"><Btn onClick={() => app.open('Ganti kata sandi', <Sandi api={api} done={() => { setModal(null); say('Kata sandi diganti.'); }} />)}>Ganti kata sandi</Btn><Btn icon="out" onClick={logout}>Keluar</Btn></div></div>);
  const link = ([k, l, i], short) => <a key={k} href={'#' + k} aria-current={k === cur[0] ? 'page' : undefined}><Icon n={i} />{short ? l.replace(' saya', '').replace('Program anak', 'Anak') : l}</a>;
  return <Ctx.Provider value={app}>
    {api.banner && <api.banner onSwitch={() => { from.current = null; setModal(null); location.hash = ''; load(); }} user={st.user} />}
    <div className="shell">
      <aside className="side"><div className="brand"><img src={api.emblem} alt="" /><b>Bloomora Academy</b></div><nav className="stackv" style={{ gap: 2 }}>{nav.map((n) => link(n))}</nav>
        <div className="who"><b>{st.user.name}</b>{ROLE[st.user.role]}<div style={{ margin: '6px -14px 0' }}><a href="#" onClick={(e) => { e.preventDefault(); menu(); }}><Icon n="key" />Akun saya</a><a href="#" onClick={(e) => { e.preventDefault(); logout(); }}><Icon n="out" />Keluar</a></div></div></aside>
      <div><header className="top"><img src={api.emblem} alt="" /><b className="grow">Bloomora Academy</b><button className="icon" aria-label="Menu" onClick={menu}><Icon n="more" /></button></header>
        <main className="page" key={cur[0]}>{cur[0] === 'siswa' && arg ? <SiswaDetail id={arg} key={arg} /> : <Page />}</main></div>
      <nav className="bottom">{(nav.length > 5 ? nav.slice(0, 4) : nav).map((n) => link(n, true))}{nav.length > 5 && <button type="button" onClick={menu}><Icon n="more" />Lainnya</button>}</nav>
    </div>
    {modal && <Dialog key={modal.key} title={modal.title} onClose={() => setModal(null)}>{modal.body}</Dialog>}
    {toast && <div className={'toast ' + (toast.bad ? 'bad' : '')} role="status">{toast.text}</div>}
  </Ctx.Provider>;
}

function Masuk({ api, st, done }) {
  const { v, bind } = useForm({ id: '', password: '', name: '', email: '', phone: '', key: '' });
  return <div className="login"><div className="art"><img src={api.logo} alt="Bloomora Academy. Learn, grow, achieve." /></div>
    <div className="form">{st.setup ? <><h1>Buat akun pemilik</h1><p className="mute">Akun pertama ini memegang semua akses. Akun admin, tutor, dan wali dibuat dari dalam aplikasi.</p>
      <Form label="Buat akun" onSubmit={async () => { await api.setup(v); done(); }}><F l="Nama"><input required {...bind('name')} autoComplete="name" /></F><F l="Email"><input type="email" required {...bind('email')} autoComplete="email" /></F><F l="Kata sandi" h="Minimal 8 karakter."><input type="password" required minLength={8} {...bind('password')} autoComplete="new-password" /></F>{st.setupKey && <F l="Kode pemasangan" h="Nilai SETUP_KEY yang diisi di server."><input type="password" required {...bind('key')} autoComplete="off" /></F>}</Form></>
      : <><h1>Masuk ke Bloomora</h1><p className="mute">Jadwal, presensi, materi, dan tagihan les dalam satu tempat.</p>
        {api.demoLogin ? <api.demoLogin done={done} /> : <><Form label="Masuk" onSubmit={async () => { await api.login(v.id, v.password); done(); }}><F l="Email atau nomor HP"><input required {...bind('id')} autoComplete="username" /></F><F l="Kata sandi"><input type="password" required {...bind('password')} autoComplete="current-password" /></F></Form><p className="small mute">Lupa kata sandi? Hubungi admin untuk dibuatkan yang baru.</p></>}</>}</div></div>;
}
function Sandi({ api, first, done }) {
  const { v, bind } = useForm({ old: '', next: '', again: '' });
  const form = <Form label="Ganti kata sandi" onSubmit={async () => { if (v.next !== v.again) throw new Error('Kedua kata sandi baru belum sama.'); await api.password(v.old, v.next); await done(); }}><F l={first ? 'Kata sandi awal' : 'Kata sandi lama'}><input type="password" required {...bind('old')} autoComplete="current-password" /></F><F l="Kata sandi baru" h="Minimal 8 karakter."><input type="password" required minLength={8} {...bind('next')} autoComplete="new-password" /></F><F l="Ulangi kata sandi baru"><input type="password" required {...bind('again')} autoComplete="new-password" /></F></Form>;
  return first ? <div className="login"><div className="art"><img src={api.logo} alt="Bloomora Academy" /></div><div className="form"><h1>Ganti kata sandi awal</h1><p className="mute">Buat kata sandi yang hanya Anda ketahui sebelum melanjutkan.</p>{form}</div></div> : form;
}
