// Demo: antarmuka dan aturan yang sama, tetapi datanya contoh dan hanya hidup di memori peramban.
import { createRoot } from 'react-dom/client';
import { jsPDF } from 'jspdf';
import App from '../components/App.jsx';
import { Lihat } from '../components/materi.jsx';
import { canReadFile, createStore, monthly, patchFor, run, scope } from '../lib/core.js';
import { buildSample } from '../lib/contoh.js';

const id = () => crypto.randomUUID();
function filler(title, kind) {
  if (kind === 'gambar') {
    const c = document.createElement('canvas'); c.width = 900; c.height = 560; const x = c.getContext('2d'); x.fillStyle = '#f7eef0'; x.fillRect(0, 0, 900, 560); x.fillStyle = '#1b2d47'; x.font = '44px Georgia'; x.fillText(title, 60, 110);
    x.font = '26px sans-serif'; const rows = title.includes('nun') ? ['Izhar: dibaca jelas', 'Idgham: dilebur', 'Iqlab: berubah menjadi mim', 'Ikhfa: disamarkan'] : ['Padi', 'Belalang', 'Katak', 'Ular', 'Elang'];
    rows.forEach((r, i) => { x.fillStyle = i % 2 ? '#efdde1' : '#fff'; x.fillRect(60, 160 + i * 68, 780, 56); x.fillStyle = '#1b2d47'; x.fillText(`${i + 1}. ${r}`, 84, 198 + i * 68); });
    return { name: title + '.png', type: 'image/png', data: c.toDataURL('image/png').split(',')[1] };
  }
  const d = new jsPDF(); d.setFont('times'); d.setFontSize(26); d.text(title, 20, 32); d.setFont('helvetica'); d.setFontSize(12); d.text('Berkas contoh untuk demo Bloomora Academy.', 20, 44);
  for (let i = 0; i < 10; i++) { d.text(`${i + 1}.`, 20, 64 + i * 20); d.line(30, 65 + i * 20, 188, 65 + i * 20); }
  return { name: title + '.pdf', type: 'application/pdf', data: d.output('datauristring').split(',')[1] };
}
const sample = buildSample({ now: Date.now(), id, hash: (p) => 'demo:' + p, filler }), S = sample.S;
let uid = null;
const me = () => S.get('users', uid), clean = ({ hash, ...u }) => u, wait = () => new Promise((r) => setTimeout(r, 120));
const ctx = () => ({ user: me(), now: Date.now(), id, hash: (p) => 'demo:' + p });
const err = (m, status) => Object.assign(new Error(m), { status });
const toBlob = (f) => new Blob([Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0))], { type: f.type });
const ROLES = [['pemilik', 'Pemilik', 'Semua menu, log keuangan, dan pengaturan'], ['admin', 'Admin', 'Siswa, jadwal, tagihan, honor, dan laporan'], ['tutor', 'Tutor', 'Jadwal, presensi, materi, dan honor sendiri'], ['wali', 'Wali murid', 'Jadwal, kehadiran, dan tagihan anak sendiri']];
const pick = (r) => { uid = r === 'tutor' ? sample.ids.tu : r === 'wali' ? sample.ids.wa : S.all('users').find((u) => u.role === r).id; };

const api = {
  emblem: 'emblem.png', logo: 'logo.png',
  emblemData: async () => { const b = await (await fetch('emblem.png')).blob(); return new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); }); },
  state: async () => { const u = me(); if (!u?.active) return { user: null }; monthly(S, { ...ctx(), user: null }); return { user: clean({ ...u, mustChange: false }), data: scope(S, u), from: null }; },
  call: async (a, p) => { await wait(); if (!me()) throw err('Silakan masuk dulu.', 401); for (const t in S.changed) S.changed[t].clear(); const result = run(S, ctx(), a, structuredClone(p)); return { result: result ?? null, patch: structuredClone(patchFor(S, me())) }; },
  logout: async () => { uid = null; },
  password: async (o, n) => { const u = me(); if (u.hash !== 'demo:' + o) throw err('Kata sandi lama salah. Di demo ini: bloomora'); if (n.length < 8) throw err('Kata sandi minimal 8 karakter.'); S.put('users', { id: u.id, hash: 'demo:' + n }); },
  audit: async () => S.all('audit').slice().reverse().sort((a, b) => b.at.localeCompare(a.at)).slice(0, 500),
  backup: async () => { const o = {}; for (const t of ['programs', 'guardians', 'students', 'tutors', 'packages', 'enrollments', 'schedules', 'sessions', 'invoices', 'payments', 'honors']) o[t] = S.all(t); return new Blob([JSON.stringify(o, null, 1)], { type: 'application/json' }); },
  openFile: async (fid, app, m) => {
    const f = S.get('files', fid); if (!f || !canReadFile(S, me(), f)) return app.say('Berkas tidak ditemukan.', true);
    if (f.type === 'application/pdf') return app.save(f.name, toBlob(f));
    app.open(m?.title || 'Bukti transfer', <Lihat url={`data:${f.type};base64,${f.data}`} type={f.type} name={f.name} />);
  },
  save: async (name, blob) => {
    if (window.claude?.use) { const d = await window.claude.use('downloads'); if (!d) throw new Error('Unduhan tidak tersedia di tampilan demo ini.'); try { await d.save({ filename: name, data: blob }); } catch { throw new Error('Unduhan dibatalkan.'); } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  },
  demoLogin: ({ done }) => <div className="stackv" style={{ maxWidth: 440 }}>{ROLES.map(([k, l, d]) => <button key={k} type="button" className="btn" style={{ justifyContent: 'space-between', textAlign: 'left', borderRadius: '6px 28px 6px 6px', padding: '14px 20px' }} onClick={() => { pick(k); done(); }}><span>{l}<br /><span className="small mute" style={{ fontWeight: 400 }}>{d}</span></span></button>)}<p className="small mute">Ini demo dengan data contoh. Pilih peran untuk melihat menunya.</p></div>,
  banner: ({ user, onSwitch }) => <div className="demo"><label className="row" style={{ gap: 8 }}>Lihat sebagai <select id="demo-peran" value={user.role} onChange={(e) => { pick(e.target.value); onSwitch(); }}>{ROLES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label><span>Data contoh. Perubahan hilang saat halaman dimuat ulang.</span></div>,
};
createRoot(document.getElementById('root')).render(<App api={api} />);
