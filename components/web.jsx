'use client';
import App from './App.jsx';
import { Lihat } from './materi.jsx';

async function req(path, body) {
  let r;
  try { r = await fetch('/api/' + path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw new Error('Tidak ada sambungan internet. Periksa jaringan lalu coba lagi.'); }
  const d = await r.json().catch(() => ({ error: r.status === 413 ? 'Berkas terlalu besar.' : 'Server tidak merespons dengan benar.' }));
  if (!r.ok) throw Object.assign(new Error(d.error || 'Permintaan gagal.'), { status: r.status });
  return d;
}
const blobOf = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error('Berkas tidak dapat diunduh.'); return r.blob(); };
const api = {
  emblem: '/emblem.png', logo: '/logo.png',
  emblemData: async () => { const b = await blobOf('/emblem.png'); return new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); }); },
  state: (from) => req('state' + (from ? `?from=${from}` : '')),
  call: (action, payload, from) => req('aksi', { action, payload, from }),
  login: (id, password) => req('masuk', { id, password }), logout: () => req('keluar', {}), setup: (p) => req('pasang', p), password: (old, next) => req('sandi', { old, next }),
  audit: () => req('audit'), backup: () => blobOf('/api/cadangan'),
  openFile: async (id, app, m) => { const url = '/api/berkas/' + id; if (!m || m.kind === 'pdf') { const w = window.open(url, '_blank', 'noopener'); return w; } app.open(m.title, <div className="stackv"><Lihat url={url} type={m.kind === 'gambar' ? 'image' : 'audio'} name={m.title} /><div className="df"><Btn2 url={url} name={m.fileName} /></div></div>); },
  save: async (name, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); },
};
const Btn2 = ({ url, name }) => <a className="btn main" href={url} download={name}>Unduh</a>;
export default function Web() { return <App api={api} />; }
