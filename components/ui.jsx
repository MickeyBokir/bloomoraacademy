'use client';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { live } from '../lib/util.js';
import { PROGRAMS } from '../lib/core.js';

export const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const P = {
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z', cal: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-7 7-7s7 3 7 7M16 4a4 4 0 0 1 0 7M18 14c3 1 4 4 4 7',
  tutor: 'M3 8l9-4 9 4-9 4zM7 10v5c0 2 10 2 10 0v-5M21 8v6', book: 'M12 6c-2-2-6-2-9-1v14c3-1 7-1 9 1 2-2 6-2 9-1V5c-3-1-7-1-9 1zM12 6v14', box: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8',
  bill: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', purse: 'M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7l12-4v4M16 13h2', chart: 'M4 20h16M7 20v-7M12 20V5M17 20v-10', key: 'M8 15a4 4 0 1 1 3-7l9 0v4h-3v3h-3v-3h-3a4 4 0 0 1-3 3z',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3', x: 'M6 6l12 12M18 6 6 18', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', check: 'M4 12l5 5L20 6', more: 'M4 7h16M4 12h16M4 17h16', out: 'M10 4H4v16h6M9 12h11M16 8l4 4-4 4', plus: 'M12 5v14M5 12h14', down: 'M12 4v11M7 11l5 5 5-5M4 20h16', play: 'M7 4l13 8-13 8z', pic: 'M4 5h16v14H4zM4 16l5-5 5 5 2-2 4 4M15 9h1', note: 'M9 18a3 3 0 1 1-3-3h3zM9 15V4l10 2v10M19 16a3 3 0 1 1-3-2h3', file: 'M6 3h8l4 4v14H6zM14 3v5h4M9 13h6M9 17h6',
};
export const Icon = ({ n, s = 20 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>;

export function Btn({ main, bad, plain, icon, children, ...p }) { return <button type="button" className={`btn ${main ? 'main' : ''} ${bad ? 'bad' : ''} ${plain ? 'plain' : ''}`} {...p}>{icon && <Icon n={icon} s={18} />}{children}</button>; }
export const Tag = ({ k = '', children }) => <span className={'tag ' + k}>{children}</span>;
export const INV_K = { belum: '', sebagian: 'gold', lunas: 'ok', terlambat: 'bad', batal: '' };
export const ST_K = { terjadwal: '', hadir: 'ok', izin: 'gold', batal_siswa: 'rose', batal_tutor: 'bad' };

export function Dialog({ title, onClose, children }) {
  const ref = useRef();
  useEffect(() => { const d = ref.current; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return <dialog ref={ref} aria-label={title} onCancel={(e) => { if (e.target === ref.current) { e.preventDefault(); onClose(); } }}>
    <div className="dh"><h2>{title}</h2><button className="icon" type="button" aria-label="Tutup" onClick={onClose}><Icon n="x" /></button></div>
    <div className="db">{children}</div>
  </dialog>;
}
export function useForm(init) {
  const [v, setV] = useState(init);
  const set = (k, x) => setV((o) => (typeof k === 'object' ? { ...o, ...k } : { ...o, [k]: x }));
  const bind = (k) => ({ value: v[k] ?? '', onChange: (e) => set(k, e.target.value) });
  const check = (k) => ({ checked: !!v[k], onChange: (e) => set(k, e.target.checked) });
  return { v, set, bind, check };
}
export function Form({ onSubmit, label = 'Simpan', bad, children, extra }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  return <form className="stackv" onSubmit={async (e) => { e.preventDefault(); if (busy) return; setBusy(true); setErr(''); try { await onSubmit(); } catch (x) { if (alive.current) setErr(x.message); } if (alive.current) setBusy(false); }}>
    {children}
    {err && <p className="note bad" role="alert">{err}</p>}
    <div className="df" style={{ marginTop: 4 }}>{extra}<button className={'btn ' + (bad ? 'bad' : 'main')} disabled={busy}>{busy ? 'Menyimpan…' : label}</button></div>
  </form>;
}
export const F = ({ l, h, children }) => <label className="f"><span>{l}</span>{children}{h && <small>{h}</small>}</label>;
export function Money({ value, onChange, ...p }) { const s = value === '' || value == null ? '' : String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return <input inputMode="numeric" value={s} onChange={(e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 10); onChange(d ? Number(d) : ''); }} {...p} />; }
export const Empty = ({ children, action }) => <div className="empty"><p>{children}</p>{action}</div>;
export const Tabs = ({ list, value, onChange }) => <div className="tabs" role="tablist">{list.map(([k, l]) => <button type="button" key={k} role="tab" aria-selected={k === value} onClick={() => onChange(k)}>{l}</button>)}</div>;

// Tabel yang berubah menjadi daftar bertumpuk di ponsel. cols: [judul, isi(baris), kelas]
export function Table({ cols, rows, foot, onRow, page = 60 }) {
  const [n, setN] = useState(page);
  return <><div className="scroll"><table className="stack"><thead><tr>{cols.map(([h, , k], i) => <th key={i} className={k === 'r' ? 'r' : ''}>{h}</th>)}</tr></thead>
    <tbody>{rows.slice(0, n).map((r) => <tr key={r.id} className={onRow ? 'go' : ''} onClick={onRow && ((e) => { if (!e.target.closest('button,a,input')) onRow(r); })}>{cols.map(([h, f, k], i) => { const x = f(r); return <td key={i} data-l={h} className={k || ''}>{x == null || x === '' || x === false ? null : <div className="c">{x}</div>}</td>; })}</tr>)}</tbody>
    {foot && <tfoot><tr>{foot.map((x, i) => <td key={i} data-l={cols[i][0]} className={cols[i][2] || ''}>{x || null}</td>)}</tr></tfoot>}</table></div>
    {rows.length > n && <p style={{ marginTop: 14 }}><Btn onClick={() => setN(n + page)}>Tampilkan {Math.min(page, rows.length - n)} baris lagi</Btn></p>}</>;
}

const Petal = ({ k, s }) => <svg width={s} height={s * 1.3} viewBox="0 0 20 26" aria-hidden="true"><path d="M10 1C16 7 19 12 18 17c-1 4-4 7-8 8-4-1-7-4-8-8C1 12 4 7 10 1z" fill={{ used: '#8c4559', plan: '#e2c0c8', none: '#fff' }[k]} stroke={{ used: '#8c4559', plan: '#8c4559', none: '#8b7d83' }[k]} strokeWidth="1.3" strokeDasharray={k === 'none' ? '2.5 2.5' : undefined} />{k === 'used' && <path d="M10 5v16" stroke="#d9b0ba" strokeWidth="1" />}</svg>;
export function Petals({ q, size = 15 }) {
  const list = [...Array(Math.min(q.used, q.total)).fill('used'), ...Array(Math.min(q.planned, Math.max(0, q.total - q.used))).fill('plan')];
  while (list.length < q.total) list.push('none');
  return <span className="petals" role="img" aria-label={`${q.used} dari ${q.total} sesi terpakai, ${q.planned} terjadwal`}>{list.map((k, i) => <Petal key={i} k={k} s={size} />)}</span>;
}
export const PetalLegend = () => <div className="legend"><span><Petal k="used" s={11} />Terpakai</span><span><Petal k="plan" s={11} />Terjadwal</span><span><Petal k="none" s={11} />Belum dijadwalkan</span></div>;

const URUT = PROGRAMS.map(([id]) => id);
// Pencarian cepat antardata.
export function useIndex(data) {
  return useMemo(() => {
    const m = {}; const by = (t) => (m[t] ||= new Map((data[t] || []).map((r) => [r.id, r])));
    const g = (t) => (id) => by(t).get(id);
    const ix = { student: g('students'), tutor: g('tutors'), pack: g('packages'), prog: g('programs'), enr: g('enrollments'), guard: g('guardians'), inv: g('invoices') };
    ix.progOf = (x) => ix.prog(ix.pack(ix.enr(x.enrollmentId)?.packageId)?.programId);
    ix.pc = (id) => { const i = URUT.indexOf(id); return 'p' + (i < 0 ? [...(id || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % 4 : i); };
    const progs = (data.programs || []).slice().sort((a, b) => ((URUT.indexOf(a.id) + 1 || 9) - (URUT.indexOf(b.id) + 1 || 9)) || a.name.localeCompare(b.name));
    ix.list = (t) => (t === 'programs' ? progs : data[t] || []);
    ix.sessions = (data.sessions || []).filter((s) => s.status !== 'dihapus');
    ix.live = ix.sessions.filter(live);
    return ix;
  }, [data]);
}
const loadImg = (f) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(f); });
// Membaca berkas untuk diunggah. Foto diperkecil dulu supaya hemat kuota.
export async function readUpload(f) {
  let blob = f, type = f.type, name = f.name;
  if (/^image\//.test(type) && f.size > 7e5) {
    const i = await loadImg(f).catch(() => { throw new Error('Gambar tidak terbaca. Gunakan JPG, PNG, atau WebP.'); }), k = Math.min(1, 1800 / Math.max(i.width, i.height)), c = document.createElement('canvas');
    c.width = i.width * k; c.height = i.height * k; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height);
    blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85)); type = 'image/jpeg'; name = name.replace(/\.\w+$/, '') + '.jpg';
  }
  if (blob.size > 3 * 1024 * 1024) throw new Error('Berkas lebih dari 3 MB. Kecilkan berkasnya atau simpan sebagai tautan.');
  const data = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(',')[1]); fr.readAsDataURL(blob); });
  return { name, type, data };
}
