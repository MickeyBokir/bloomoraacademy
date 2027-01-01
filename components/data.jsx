'use client';
import { useEffect, useState } from 'react';
import { Btn, Empty, F, Form, Icon, INV_K, Money, Petals, PetalLegend, ST_K, Table, Tag, useApp, useForm } from './ui.jsx';
import { addDays, addMonths, endTime, fmtDate, fmtMonth, fmtShort, HARI, INV, invoiceState, phoneShow, quota, rp, ST, startMs, weekday } from '../lib/util.js';
import { waAkun, waJadwal, waLink } from '../lib/dokumen.js';
import { TagihanDialog } from './kantor.jsx';

const TODAY_DAYS = [1, 2, 3, 4, 5, 6, 0];
export const Alasan = ({ action, id, msg, info, label, extra }) => { const { act, close } = useApp(), { v, bind } = useForm({ reason: '' }); return <Form bad label={label} onSubmit={async () => { await act(action, { id, ...v, ...extra }, msg); close(); }}><p>{info}</p><F l="Alasan"><input required {...bind('reason')} /></F></Form>; };
export const Yakin = ({ info, label, onOk, bad = true }) => { const { close } = useApp(); return <Form bad={bad} label={label} onSubmit={async () => { await onOk(); close(); }}><p>{info}</p></Form>; };

/* ================= Jadwal ================= */
export function Slot({ s, onClick, tutorView }) {
  const { ix } = useApp(), p = ix.progOf(s), t = ix.tutor(s.tutorId);
  return <button type="button" className={`slot ${ix.pc(p?.id)} ${s.status.startsWith('batal') || s.status === 'izin' ? 'off' : ''}`} onClick={onClick}><span className="num">{s.start}</span><b>{ix.student(s.studentId)?.name}</b>{tutorView ? p?.name : t?.name}{s.status !== 'terjadwal' && <><br /><Tag k={ST_K[s.status]}>{ST[s.status]}</Tag></>}</button>;
}
export function WeekView({ sessions, tutorView, onPick }) {
  const { today, need, from } = useApp(), [mon, setMon] = useState(addDays(today, -((weekday(today) + 6) % 7))), [sel, setSel] = useState(today);
  const days = [...Array(7)].map((_, i) => addDays(mon, i)), move = (n) => { const m = addDays(mon, n * 7); setMon(m); setSel(addDays(m, 0)); need(m.slice(0, 7)); };
  const of = (d) => sessions.filter((s) => s.date === d).sort((a, b) => a.start.localeCompare(b.start));
  return <><div className="row between" style={{ marginBottom: 14 }}><h2>{fmtShort(mon)} sampai {fmtDate(days[6])}</h2><div className="row" style={{ gap: 2 }}><button className="icon" aria-label="Pekan sebelumnya" onClick={() => move(-1)}><Icon n="left" /></button><Btn plain onClick={() => { setMon(addDays(today, -((weekday(today) + 6) % 7))); setSel(today); }}>Pekan ini</Btn><button className="icon" aria-label="Pekan berikutnya" onClick={() => move(1)}><Icon n="right" /></button></div></div>
    <div className="strip">{days.map((d) => <button key={d} aria-pressed={d === sel} className={d === today ? 'now' : ''} onClick={() => setSel(d)}>{HARI[weekday(d)].slice(0, 3)}<b>{+d.slice(8)}</b>{of(d).length ? `${of(d).length} sesi` : ''}</button>)}</div>
    <div className="week">{days.map((d) => <section key={d} className={`day ${d === today ? 'now' : ''} ${d === sel ? 'sel' : ''}`}><h3>{HARI[weekday(d)]}<b>{+d.slice(8)}</b></h3>{of(d).map((s) => <Slot key={s.id} s={s} tutorView={tutorView} onClick={() => onPick(s)} />)}{!of(d).length && <p className="mute small" style={{ padding: '4px 2px' }}>Tidak ada sesi</p>}</section>)}</div></>;
}
export const Legenda = () => { const { ix } = useApp(); return <div className="legend" style={{ marginTop: 18 }}>{ix.list('programs').map((p) => <span key={p.id} className={ix.pc(p.id)} style={{ background: 'none' }}><i className="dot" style={{ margin: 0 }} />{p.name}</span>)}</div>; };
export function Jadwal() {
  const { ix, open } = useApp(), [t, setT] = useState(''), [p, setP] = useState('');
  const list = ix.sessions.filter((s) => (!t || s.tutorId === t) && (!p || ix.progOf(s)?.id === p));
  return <><div className="head"><h1>Jadwal</h1><div className="row"><Btn icon="plus" onClick={() => open('Tambah satu sesi', <SesiForm />)}>Sesi tunggal</Btn><Btn main icon="plus" onClick={() => open('Jadwal mingguan baru', <JadwalForm />)}>Jadwal mingguan</Btn></div></div>
    <div className="bar"><select aria-label="Tutor" value={t} onChange={(e) => setT(e.target.value)}><option value="">Semua tutor</option>{ix.list('tutors').filter((x) => x.active).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select><select aria-label="Program" value={p} onChange={(e) => setP(e.target.value)}><option value="">Semua program</option>{ix.list('programs').map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
    <WeekView sessions={list} onPick={(s) => open('Detail sesi', <SesiDetail id={s.id} />)} /><Legenda /></>;
}
export function SesiDetail({ id }) {
  const { ix, open, now, staff, user, cfg } = useApp(), s = ix.sessions.find((x) => x.id === id);
  if (!s) return <p>Sesi ini sudah tidak ada di jadwal.</p>;
  const st = ix.student(s.studentId), g = ix.guard(st?.guardianId), t = ix.tutor(s.tutorId), rep = s.replacedById && ix.sessions.find((x) => x.id === s.replacedById);
  const canMove = staff && (s.status === 'terjadwal' || (['izin', 'batal_siswa', 'batal_tutor'].includes(s.status) && !s.charged && !s.replacedById));
  const canMark = !s.replacedById && (staff || (user.role === 'tutor'));
  return <div className="stackv"><div><h3>{st?.name}, kelas {st?.grade}</h3><p className="mute">{ix.progOf(s)?.name}{staff ? ` bersama ${t?.name}` : ''}</p></div>
    <p><b className="num">{fmtDate(s.date, true)}, {s.start} sampai {endTime(s)}</b><br />{s.mode === 'daring' ? <>Daring{s.link && <>, <a href={s.link} target="_blank" rel="noreferrer">buka ruang les</a></>}</> : `Di rumah siswa${st?.address ? `, ${st.address}` : ''}`}{s.movedFrom && <><br /><span className="mute">Dipindah dari {fmtDate(s.movedFrom.slice(0, 10))} {s.movedFrom.slice(11)}</span></>}</p>
    <div className="row"><Tag k={ST_K[s.status]}>{ST[s.status]}</Tag>{s.status !== 'terjadwal' && s.status !== 'hadir' && <Tag>{s.charged ? 'Kuota terpakai' : 'Kuota tidak terpakai'}</Tag>}{s.replacesId && <Tag k="gold">Sesi pengganti</Tag>}</div>
    {s.note && <p className="note rose">{s.note}</p>}{s.markedBy && <p className="small mute">Presensi diisi {s.markedBy}, {fmtDate(s.markedAt)} {s.markedAt.slice(11)}</p>}
    {rep && <p>Diganti ke {fmtDate(rep.date, true)} pukul {rep.start}.</p>}
    <div className="df">{g?.phone && <a className="btn" href={waLink(g.phone, waJadwal(cfg, s, st, t, g))} target="_blank" rel="noreferrer">Ingatkan lewat WhatsApp</a>}
      {canMove && <Btn onClick={() => open(s.status === 'terjadwal' ? 'Pindahkan sesi' : 'Buat sesi pengganti', <PindahForm s={s} />)}>{s.status === 'terjadwal' ? 'Pindahkan' : 'Buat pengganti'}</Btn>}
      {canMark && <Btn main onClick={() => open('Isi presensi', <Presensi s={s} />)}>{s.status === 'terjadwal' ? 'Isi presensi' : 'Koreksi presensi'}</Btn>}</div></div>;
}
export function Presensi({ s }) {
  const { act, close, now, cfg, ix } = useApp(), started = startMs(s) <= now, early = startMs(s) - now >= cfg.cancelHours * 36e5;
  const { v, set, bind } = useForm({ status: s.status === 'terjadwal' ? (started ? 'hadir' : '') : s.status, note: s.note || '', late: s.status === 'terjadwal' || s.status === 'hadir' || s.status === 'batal_tutor' ? null : s.charged });
  const K = [['hadir', 'Hadir'], ['izin', 'Izin siswa'], ['batal_siswa', 'Batal oleh siswa'], ['batal_tutor', 'Batal oleh tutor']], ask = ['izin', 'batal_siswa'].includes(v.status) && !early;
  return <Form label="Simpan presensi" onSubmit={async () => { if (!v.status) throw new Error('Pilih status kehadiran.'); await act('presensi.isi', { id: s.id, status: v.status, note: v.note, ...(ask && v.late !== null ? { late: v.late } : {}) }, 'Presensi tersimpan.'); close(); }}>
    <p><b>{ix.student(s.studentId)?.name}</b>, {fmtDate(s.date, true)} pukul {s.start}</p>
    <div className="pick">{K.map(([k, l]) => <button type="button" key={k} aria-pressed={v.status === k} disabled={k === 'hadir' && !started} onClick={() => set('status', k)}>{l}</button>)}</div>
    {!started && <p className="hint">Hadir baru bisa dipilih setelah sesi dimulai.</p>}
    {ask && <fieldset><legend>Kapan wali mengabari?</legend><div className="stackv" style={{ gap: 6 }}><label className="chk"><input type="radio" name="late" checked={v.late === false} onChange={() => set('late', false)} /><span>{cfg.cancelHours} jam atau lebih sebelum les (kuota tidak terpakai)</span></label><label className="chk"><input type="radio" name="late" checked={v.late === true} onChange={() => set('late', true)} /><span>Kurang dari {cfg.cancelHours} jam (kuota terpakai 1 sesi)</span></label></div></fieldset>}
    {v.status === 'batal_tutor' && <p className="note">Kuota siswa tidak terpakai. Admin perlu membuat sesi pengganti di bulan yang sama.</p>}
    <F l={v.status === 'hadir' || !v.status ? 'Catatan materi' : 'Keterangan (boleh kosong)'} h="Wali murid dapat membaca catatan ini."><textarea {...bind('note')} required={v.status === 'hadir'} placeholder={v.status === 'hadir' ? 'Contoh: pecahan senilai, latihan halaman 34' : ''} /></F></Form>;
}
const Force = ({ check }) => <label className="chk"><input type="checkbox" {...check('force')} /><span>Abaikan ketersediaan tutor</span></label>;
function PindahForm({ s }) {
  const { act, close, ix } = useApp(), { v, bind, check } = useForm({ date: s.date, start: s.start, tutorId: s.tutorId, force: false }), pid = ix.progOf(s)?.id, m = s.date.slice(0, 7);
  return <Form label={s.status === 'terjadwal' ? 'Pindahkan sesi' : 'Buat sesi pengganti'} onSubmit={async () => { await act('sesi.pindah', { id: s.id, ...v }, s.status === 'terjadwal' ? 'Sesi dipindahkan.' : 'Sesi pengganti dibuat.'); close(); }}>
    <p>{ix.student(s.studentId)?.name}, semula {fmtDate(s.date, true)} pukul {s.start}. Tanggal baru harus tetap di {fmtMonth(m)}.</p>
    <div className="two keep"><F l="Tanggal"><input type="date" required min={m + '-01'} max={addDays(addMonths(m, 1) + '-01', -1)} {...bind('date')} /></F><F l="Jam mulai"><input type="time" required {...bind('start')} /></F></div>
    <F l="Tutor"><select {...bind('tutorId')}>{ix.list('tutors').filter((t) => t.active && t.programIds.includes(pid)).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></F><Force check={check} /></Form>;
}
const useEnrOptions = (only) => { const { ix } = useApp(); return ix.list('enrollments').filter((e) => e.status === 'aktif' && (!only || e.id === only)).map((e) => ({ e, p: ix.pack(e.packageId), l: `${ix.student(e.studentId)?.name}, ${ix.prog(ix.pack(e.packageId)?.programId)?.name} (${ix.pack(e.packageId)?.name})` })).sort((a, b) => a.l.localeCompare(b.l)); };
function TempatFields({ v, bind }) { return <><F l="Tempat les"><select {...bind('mode')}><option value="rumah">Di rumah siswa</option><option value="daring">Daring</option></select></F>{v.mode === 'daring' && <F l="Tautan ruang daring" h="Boleh dikosongkan."><input type="url" placeholder="https://" {...bind('link')} /></F>}</>; }
export function JadwalForm({ enr }) {
  const { act, close, ix, open } = useApp(), opts = useEnrOptions(enr), { v, set, bind, check } = useForm({ enrollmentId: enr || '', tutorId: '', weekday: 1, start: '15:00', mode: 'rumah', link: '', force: false });
  const o = opts.find((x) => x.e.id === v.enrollmentId), tutors = ix.list('tutors').filter((t) => t.active && (!o || t.programIds.includes(o.p.programId))), t = ix.tutor(v.tutorId), av = (t?.availability || []).filter((a) => a.day === +v.weekday);
  const count = o ? ix.list('schedules').filter((x) => x.active && x.enrollmentId === o.e.id).length : 0;
  return <Form label="Simpan jadwal" onSubmit={async () => { await act('jadwal.buat', { ...v, weekday: +v.weekday }, 'Jadwal tersimpan dan sesinya sudah dibuat.'); close(); }}>
    {!enr && <F l="Siswa dan paket"><select required {...bind('enrollmentId')}><option value="">Pilih siswa</option>{opts.map((x) => <option key={x.e.id} value={x.e.id}>{x.l}</option>)}</select></F>}
    {o && <p className="hint">{enr ? o.l + '. ' : ''}Paket ini {o.p.sessions} sesi sebulan, {o.p.duration} menit per sesi. Jadwal mingguan yang sudah ada: {count}.</p>}
    <F l="Tutor"><select required {...bind('tutorId')}><option value="">Pilih tutor</option>{tutors.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></F>
    <div className="two keep"><F l="Hari"><select {...bind('weekday')}>{TODAY_DAYS.map((d) => <option key={d} value={d}>{HARI[d]}</option>)}</select></F><F l="Jam mulai"><input type="time" required {...bind('start')} /></F></div>
    {t && <p className="hint">{av.length ? `${t.name} tersedia ${HARI[v.weekday]} ${av.map((a) => `${a.from} sampai ${a.to}`).join(', ')}.` : t.availability?.length ? `${t.name} tidak tersedia di hari ${HARI[v.weekday]}.` : `Ketersediaan ${t.name} belum diisi.`}</p>}
    <TempatFields v={v} bind={bind} /><Force check={check} /></Form>;
}
function SesiForm({ enr }) {
  const { act, close, ix, today } = useApp(), opts = useEnrOptions(enr), { v, bind, check } = useForm({ enrollmentId: enr || '', tutorId: '', date: today, start: '15:00', mode: 'rumah', link: '', force: false }), o = opts.find((x) => x.e.id === v.enrollmentId);
  const q = o && quota(ix.sessions, o.e.id, v.date.slice(0, 7), o.p.sessions);
  return <Form label="Tambah sesi" onSubmit={async () => { await act('sesi.tambah', v, 'Sesi ditambahkan.'); close(); }}><p className="hint">Untuk memakai sisa kuota di luar jadwal mingguan.</p>
    <F l="Siswa dan paket"><select required {...bind('enrollmentId')}><option value="">Pilih siswa</option>{opts.map((x) => <option key={x.e.id} value={x.e.id}>{x.l}</option>)}</select></F>{q && <p className="hint">Sisa kuota yang belum dijadwalkan di {fmtMonth(v.date.slice(0, 7))}: {q.free} sesi.</p>}
    <F l="Tutor"><select required {...bind('tutorId')}><option value="">Pilih tutor</option>{ix.list('tutors').filter((t) => t.active && (!o || t.programIds.includes(o.p.programId))).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></F>
    <div className="two keep"><F l="Tanggal"><input type="date" required {...bind('date')} /></F><F l="Jam mulai"><input type="time" required {...bind('start')} /></F></div><TempatFields v={v} bind={bind} /><Force check={check} /></Form>;
}

/* ================= Siswa ================= */
const newPw = () => { const a = 'abcdefghjkmnpqrstuvwxyz23456789', r = crypto.getRandomValues(new Uint32Array(10)); return [...r].map((n) => a[n % a.length]).join(''); };
export function Kredensial({ name, login, phone, pw }) {
  const { close, cfg, say } = useApp();
  return <div className="stackv"><p>Kata sandi ini hanya tampil sekali. Kirim ke {name} sekarang. Kata sandi wajib diganti saat pertama masuk.</p><div className="note rose num"><p>Masuk dengan: <b>{login}</b></p><p>Kata sandi awal: <b>{pw}</b></p></div>
    <div className="df"><Btn onClick={() => navigator.clipboard.writeText(`Masuk dengan: ${login}\nKata sandi awal: ${pw}`).then(() => say('Disalin.'), () => say('Browser menolak menyalin. Salin secara manual.', true))}>Salin</Btn>{phone && <a className="btn" href={waLink(phone, waAkun(cfg, name, login, pw))} target="_blank" rel="noreferrer">Kirim lewat WhatsApp</a>}<Btn main onClick={close}>Selesai</Btn></div></div>;
}
export function useAkun() {
  const { act, open, ix, say } = useApp();
  const show = (u, pw) => open('Akun siap dipakai', <Kredensial name={u.name} login={u.email && !u.phone ? u.email : phoneShow(u.phone)} phone={u.phone} pw={pw} />);
  return {
    buat: async (role, ref) => { const pw = newPw(); await act('akun.buat', { role, refId: ref.id, password: pw }); show(ref, pw); },
    buatStaf: async (d) => { const pw = newPw(); await act('akun.buat', { ...d, password: pw }); show({ ...d, phone: d.phone ? d.phone.replace(/\D/g, '').replace(/^0/, '62') : '' }, pw); },
    reset: (u) => open('Buat kata sandi baru', <Yakin bad={false} label="Buat kata sandi baru" info={`Kata sandi lama ${u.name} tidak berlaku lagi dan ia akan keluar dari semua perangkat.`} onOk={async () => { const pw = newPw(); await act('akun.sandi', { id: u.id, password: pw }); setTimeout(() => show(u, pw)); }} />),
  };
}
export function Siswa() {
  const { ix, open, go, today, month } = useApp(), [q, setQ] = useState(''), [p, setP] = useState(''), [on, setOn] = useState('aktif');
  const rows = ix.list('students').filter((s) => (on === 'aktif') === !!s.active).map((s) => ({ ...s, g: ix.guard(s.guardianId), en: ix.list('enrollments').filter((e) => e.studentId === s.id && e.status === 'aktif'), due: ix.list('invoices').filter((i) => i.studentId === s.id && !i.cancelled && i.paid < i.amount) }))
    .filter((s) => (!q || (s.name + ' ' + s.g?.name).toLowerCase().includes(q.toLowerCase())) && (!p || s.en.some((e) => ix.pack(e.packageId)?.programId === p))).sort((a, b) => a.name.localeCompare(b.name));
  return <><div className="head"><h1>Siswa</h1><Btn main icon="plus" onClick={() => open('Daftarkan siswa', <SiswaForm />)}>Daftarkan siswa</Btn></div>
    <div className="bar"><input type="search" placeholder="Cari nama siswa atau wali" aria-label="Cari" value={q} onChange={(e) => setQ(e.target.value)} /><select aria-label="Program" value={p} onChange={(e) => setP(e.target.value)}><option value="">Semua program</option>{ix.list('programs').map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select><select aria-label="Status" value={on} onChange={(e) => setOn(e.target.value)}><option value="aktif">Aktif</option><option value="non">Nonaktif</option></select></div>
    {rows.length ? <><Table onRow={(s) => go('siswa-' + s.id)} rows={rows} cols={[['Nama', (s) => <a className="link" href={'#siswa-' + s.id}>{s.name}</a>, 't'], ['Kelas', (s) => `${s.grade} SD`], ['Wali', (s) => s.g?.name], [`Sesi ${fmtMonth(month).split(' ')[0]}`, (s) => <div className="stackv" style={{ gap: 4 }}>{s.en.map((e) => { const k = ix.pack(e.packageId); return <div key={e.id} className="row" style={{ gap: 8 }}>{e.startMonth > month ? <span className="small mute">Mulai {fmtMonth(e.startMonth)}</span> : <Petals q={quota(ix.sessions, e.id, month, k.sessions)} size={11} />}<span className="small mute">{ix.prog(k.programId).name}</span></div>; })}{!s.en.length && <span className="mute small">Belum ada paket</span>}</div>], ['Tunggakan', (s) => s.due.length ? <Tag k={s.due.some((i) => i.due < today) ? 'bad' : 'gold'}>{rp(s.due.reduce((a, i) => a + i.amount - i.paid, 0))}</Tag> : <span className="mute">Tidak ada</span>]]} /><div style={{ marginTop: 16 }}><PetalLegend /></div></>
      : <Empty>{q || p ? 'Tidak ada siswa yang cocok. Ubah kata pencarian atau filternya.' : 'Belum ada siswa. Siapkan paket di menu Program & paket, lalu daftarkan siswa pertama.'}</Empty>}</>;
}
const PaketSelect = ({ bind, skip = [] }) => { const { ix } = useApp(); return <select {...bind('packageId')}><option value="">Pilih paket</option>{ix.list('programs').map((p) => <optgroup key={p.id} label={p.name}>{ix.list('packages').filter((k) => k.programId === p.id && k.active && !skip.includes(k.id)).map((k) => <option key={k.id} value={k.id}>{k.name}, {k.sessions} sesi, {rp(k.price)} sebulan</option>)}</optgroup>)}</select>; };
const Lama = ({ check }) => { const { month } = useApp(); return <label className="chk"><input type="checkbox" {...check('existing')} /><span>Siswa lama, sudah les bulan ini. <span className="mute">Tagihan {fmtMonth(month)} langsung terbit. Jika tidak dicentang, les dan tagihan mulai {fmtMonth(addMonths(month, 1))}.</span></span></label>; };
export function SiswaForm({ s }) {
  const { act, close, ix, go, open } = useApp(), akun = useAkun(), g = s && ix.guard(s.guardianId);
  const { v, bind, check } = useForm({ name: s?.name || '', grade: s?.grade || 1, address: s?.address || '', subjects: s?.subjects || '', note: s?.note || '', guardianId: s?.guardianId || '', gname: g?.name || '', gphone: phoneShow(g?.phone) || '', gemail: g?.email || '', consent: false, packageId: '', existing: false, akun: true });
  const isNew = !v.guardianId, showG = isNew || s;
  return <Form label={s ? 'Simpan perubahan' : 'Daftarkan siswa'} onSubmit={async () => {
    const id = await act('siswa.simpan', { id: s?.id, name: v.name, grade: +v.grade, address: v.address, subjects: v.subjects, note: v.note, guardianId: v.guardianId || undefined, guardian: showG ? { name: v.gname, phone: v.gphone, email: v.gemail } : undefined, consent: v.consent, packageId: v.packageId || undefined, existing: v.existing }, s ? 'Data siswa tersimpan.' : 'Siswa terdaftar.');
    close(); if (s) return; go('siswa-' + id);
    if (isNew && v.akun) pending = { id };
  }}>
    <div className="two"><F l="Nama siswa"><input required {...bind('name')} /></F><F l="Kelas"><select {...bind('grade')}>{[1, 2, 3, 4, 5, 6].map((x) => <option key={x} value={x}>{x} SD</option>)}</select></F></div>
    <F l="Alamat"><input {...bind('address')} /></F><F l="Mata pelajaran" h="Contoh: Matematika, IPAS"><input {...bind('subjects')} /></F>{s && <F l="Catatan admin" h="Hanya terlihat oleh admin dan tutor."><input {...bind('note')} /></F>}
    {!s && ix.list('guardians').length > 0 && <F l="Wali"><select {...bind('guardianId')}><option value="">Wali baru</option>{ix.list('guardians').slice().sort((a, b) => a.name.localeCompare(b.name)).map((x) => <option key={x.id} value={x.id}>{x.name}, {phoneShow(x.phone)}</option>)}</select></F>}
    {showG && <><div className="two"><F l="Nama wali"><input required {...bind('gname')} /></F><F l="Nomor HP wali"><input required inputMode="tel" {...bind('gphone')} /></F></div><F l="Email wali (boleh kosong)"><input type="email" {...bind('gemail')} /></F></>}
    {!s && isNew && <><label className="chk"><input type="checkbox" required {...check('consent')} /><span>Wali sudah menyetujui penyimpanan data anak untuk keperluan les.</span></label><label className="chk"><input type="checkbox" {...check('akun')} /><span>Buatkan akun wali setelah disimpan</span></label></>}
    {!s && <><F l="Paket"><PaketSelect bind={bind} /></F>{v.packageId && <Lama check={check} />}</>}</Form>;
}
let pending = null; // pembuatan akun wali dilanjutkan di halaman siswa setelah data masuk
export function SiswaDetail({ id }) {
  const { ix, open, act, go, today, month } = useApp(), akun = useAkun(), s = ix.student(id), g = s && ix.guard(s.guardianId), user = g && ix.list('users').find((u) => u.guardianId === g.id);
  useEffect(() => { if (pending?.id === id && g && !user) { pending = null; akun.buat('wali', g).catch((e) => open('Akun wali belum dibuat', <p>{e.message}</p>)); } }, [id, g]);
  if (!s) return <Empty action={<Btn onClick={() => go('siswa')}>Kembali ke daftar siswa</Btn>}>Siswa tidak ditemukan.</Empty>;
  const en = ix.list('enrollments').filter((e) => e.studentId === id).sort((a, b) => a.status.localeCompare(b.status)), inv = ix.list('invoices').filter((i) => i.studentId === id).sort((a, b) => b.month.localeCompare(a.month));
  const next = ix.sessions.filter((x) => x.studentId === id && x.status === 'terjadwal' && x.date >= today).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)).slice(0, 5);
  return <><p style={{ marginBottom: 10 }}><a href="#siswa">Semua siswa</a></p><div className="head"><div><h1>{s.name}</h1><p className="mute">Kelas {s.grade} SD{s.subjects ? `, ${s.subjects}` : ''}{!s.active && ' '}{!s.active && <Tag>Nonaktif</Tag>}</p></div><div className="row"><Btn onClick={() => open('Ubah data siswa', <SiswaForm s={s} />)}>Ubah data</Btn><Btn bad={!!s.active} onClick={() => open(s.active ? 'Nonaktifkan siswa' : 'Aktifkan siswa', <Yakin bad={!!s.active} label={s.active ? 'Nonaktifkan siswa' : 'Aktifkan siswa'} info={s.active ? `Semua paket ${s.name} berakhir dan sesi mendatang dihapus dari jadwal. Riwayat presensi dan tagihan tetap tersimpan.` : `${s.name} dapat didaftarkan ke paket lagi.`} onOk={() => act('siswa.status', { id, active: !s.active }, 'Status siswa diperbarui.')} />)}>{s.active ? 'Nonaktifkan' : 'Aktifkan'}</Btn></div></div>
    <div className="cols"><div className="gap"><section><div className="row between"><h2>Paket dan jadwal</h2>{s.active && <Btn plain icon="plus" onClick={() => open('Tambah paket', <DaftarForm s={s} />)}>Tambah paket</Btn>}</div>
      {!en.length && <Empty>Belum ada paket. Tambahkan paket agar jadwal dan tagihan bisa dibuat.</Empty>}
      <ul className="list">{en.map((e) => { const k = ix.pack(e.packageId), on = e.status === 'aktif', m = e.startMonth > month ? e.startMonth : month, qt = quota(ix.sessions, e.id, m, k.sessions), sch = ix.list('schedules').filter((x) => x.active && x.enrollmentId === e.id); return <li key={e.id} style={{ display: 'block' }}><div className="row between"><h3 className={ix.pc(k.programId)}><i className="dot" />{ix.prog(k.programId).name}</h3>{!on && <Tag>Berakhir {fmtMonth(e.endMonth)}</Tag>}</div>
        <p className="mute small">{k.name}, {k.sessions} sesi, {k.duration} menit, {rp(k.price)} sebulan. {e.startMonth > month ? `Mulai ${fmtMonth(e.startMonth)}.` : ''}</p>
        {on && <><div className="row" style={{ margin: '10px 0' }}><Petals q={qt} /><span className="small">{qt.used} terpakai, {qt.planned} terjadwal di {fmtMonth(m)}</span></div>
          {sch.map((x) => <div key={x.id} className="row between"><span>{HARI[x.weekday]} {x.start} sampai {endTime(x)}, {ix.tutor(x.tutorId)?.name}{x.mode === 'daring' ? ', daring' : ''}</span><Btn plain onClick={() => open('Akhiri jadwal', <Yakin label="Akhiri jadwal" info={`Sesi mendatang setiap ${HARI[x.weekday]} pukul ${x.start} dihapus dari jadwal. Presensi yang sudah terisi tetap ada.`} onOk={() => act('jadwal.akhiri', { id: x.id }, 'Jadwal diakhiri.')} />)}>Akhiri</Btn></div>)}
          {sch.length * 4 < k.sessions && <p className="note small" style={{ marginTop: 6 }}>{sch.length ? `${sch.length} jadwal mingguan belum cukup untuk ${k.sessions} sesi sebulan.` : 'Belum ada jadwal mingguan.'}</p>}
          <div className="row" style={{ marginTop: 10 }}><Btn icon="plus" onClick={() => open('Jadwal mingguan baru', <JadwalForm enr={e.id} />)}>Tambah jadwal</Btn><Btn plain onClick={() => open('Akhiri paket', <Yakin label="Akhiri paket" info={`${k.name} berakhir setelah ${fmtMonth(e.startMonth > month ? addMonths(e.startMonth, -1) : month)}. Sesi bulan ini tetap berjalan dan tagihan bulan depan tidak terbit.`} onOk={() => act('pendaftaran.akhiri', { id: e.id }, 'Paket diakhiri.')} />)}>Akhiri paket</Btn></div></>}</li>; })}</ul></section>
      <section><h2>Tagihan</h2>{inv.length ? <ul className="list">{inv.map((i) => { const x = invoiceState(i, today); return <li key={i.id}><div className="grow"><button className="link" onClick={() => open('Tagihan ' + i.number, <TagihanDialog id={i.id} />)}>{fmtMonth(i.month)}</button><p className="small mute">{i.description}</p></div><span className="num">{rp(i.amount)}</span><Tag k={INV_K[x]}>{INV[x]}</Tag></li>; })}</ul> : <p className="mute" style={{ marginTop: 8 }}>Belum ada tagihan. Tagihan terbit otomatis setiap tanggal 1.</p>}</section></div>
      <div className="gap"><section><h2>Wali</h2><p style={{ marginTop: 8 }}><b>{g.name}</b><br /><span className="num">{phoneShow(g.phone)}</span>{g.email && <><br />{g.email}</>}</p>{s.address && <p className="mute" style={{ marginTop: 6 }}>{s.address}</p>}{s.note && <p className="note small" style={{ marginTop: 10 }}>{s.note}</p>}
        <div className="row" style={{ marginTop: 12 }}>{user ? <Btn onClick={() => akun.reset(user)}>Buat kata sandi baru</Btn> : <Btn icon="key" onClick={() => akun.buat('wali', g).catch((e) => open('Akun wali belum dibuat', <p>{e.message}</p>))}>Buat akun wali</Btn>}</div>{g.consentAt && <p className="small mute" style={{ marginTop: 10 }}>Persetujuan data anak dicatat {fmtDate(g.consentAt)}.</p>}</section>
        <section><h2>Sesi berikutnya</h2>{next.length ? <ul className="list">{next.map((x) => <li key={x.id}><span className="time">{x.start}</span><div className="grow"><button className="link" onClick={() => open('Detail sesi', <SesiDetail id={x.id} />)}>{fmtDate(x.date, true)}</button><p className="small mute">{ix.progOf(x)?.name}, {ix.tutor(x.tutorId)?.name}</p></div></li>)}</ul> : <p className="mute" style={{ marginTop: 8 }}>Belum ada sesi mendatang.</p>}</section></div></div></>;
}
function DaftarForm({ s }) {
  const { act, close, ix } = useApp(), { v, bind, check } = useForm({ packageId: '', existing: false }), skip = ix.list('enrollments').filter((e) => e.studentId === s.id && e.status === 'aktif').map((e) => e.packageId);
  return <Form label="Tambah paket" onSubmit={async () => { await act('pendaftaran.buat', { studentId: s.id, ...v }, 'Paket ditambahkan.'); close(); }}><F l="Paket"><PaketSelect bind={bind} skip={skip} /></F><Lama check={check} /></Form>;
}

/* ================= Tutor ================= */
export function Tutor() {
  const { ix, open, act, month } = useApp(), akun = useAkun(), [on, setOn] = useState('aktif');
  const rows = ix.list('tutors').filter((t) => (on === 'aktif') === !!t.active).sort((a, b) => a.name.localeCompare(b.name));
  return <><div className="head"><h1>Tutor</h1><Btn main icon="plus" onClick={() => open('Tambah tutor', <TutorForm />)}>Tambah tutor</Btn></div><div className="bar"><select aria-label="Status" value={on} onChange={(e) => setOn(e.target.value)}><option value="aktif">Aktif</option><option value="non">Nonaktif</option></select></div>
    {rows.length ? <Table rows={rows} cols={[['Nama', (t) => <><button className="link" onClick={() => open('Ubah data tutor', <TutorForm t={t} />)}>{t.name}</button><div className="small mute num">{phoneShow(t.phone)}</div></>, 't'], ['Program', (t) => t.programIds.map((p) => <div key={p} className={'small ' + ix.pc(p)}><i className="dot" />{ix.prog(p)?.name}</div>)], ['Mata pelajaran', (t) => t.subjects], ['Siswa', (t) => new Set(ix.list('schedules').filter((x) => x.active && x.tutorId === t.id).map((x) => ix.enr(x.enrollmentId)?.studentId)).size], ['Tarif sebulan', (t) => <><span className="num">{rp(t.rate)}</span><div className="small mute">Potongan {t.cutValue ? (t.cutType === 'persen' ? `${t.cutValue}%` : rp(t.cutValue)) + ' per sesi' : 'belum diatur'}</div></>, ''], ['', (t) => { const u = ix.list('users').find((x) => x.tutorId === t.id); return <>{u ? <Btn plain onClick={() => akun.reset(u)}>Sandi baru</Btn> : <Btn plain onClick={() => akun.buat('tutor', t).catch((e) => open('Akun tutor belum dibuat', <p>{e.message}</p>))}>Buat akun</Btn>}<Btn plain onClick={() => open(t.active ? 'Nonaktifkan tutor' : 'Aktifkan tutor', <Yakin bad={!!t.active} label={t.active ? 'Nonaktifkan tutor' : 'Aktifkan tutor'} info={t.active ? `${t.name} tidak bisa masuk atau dijadwalkan lagi. Riwayatnya tetap tersimpan.` : `${t.name} dapat dijadwalkan lagi.`} onOk={() => act('tutor.status', { id: t.id, active: !t.active }, 'Status tutor diperbarui.')} />)}>{t.active ? 'Nonaktifkan' : 'Aktifkan'}</Btn></>; }, 'a']]} /> : <Empty>{on === 'aktif' ? 'Belum ada tutor. Tambahkan tutor beserta program yang diajar dan tarifnya.' : 'Tidak ada tutor nonaktif.'}</Empty>}</>;
}
function TutorForm({ t }) {
  const { act, close, ix } = useApp(), { v, set, bind } = useForm({ name: t?.name || '', phone: phoneShow(t?.phone) || '', email: t?.email || '', subjects: t?.subjects || '', programIds: t?.programIds || [], rate: t?.rate ?? '', cutType: t?.cutType || 'nominal', cutValue: t?.cutValue ?? '', availability: t?.availability || [] });
  const tog = (p) => set('programIds', v.programIds.includes(p) ? v.programIds.filter((x) => x !== p) : [...v.programIds, p]), av = v.availability, setA = (i, k, x) => set('availability', av.map((a, j) => (j === i ? { ...a, [k]: x } : a)));
  return <Form label={t ? 'Simpan perubahan' : 'Tambah tutor'} onSubmit={async () => { await act('tutor.simpan', { id: t?.id, ...v, cutValue: +v.cutValue || 0, availability: av.map((a) => ({ ...a, day: +a.day })) }, 'Data tutor tersimpan.'); close(); }}>
    <F l="Nama tutor"><input required {...bind('name')} /></F><div className="two"><F l="Nomor HP"><input required inputMode="tel" {...bind('phone')} /></F><F l="Email (boleh kosong)"><input type="email" {...bind('email')} /></F></div>
    <fieldset><legend>Program yang diajar</legend>{ix.list('programs').filter((p) => p.active).map((p) => <label key={p.id} className="chk"><input type="checkbox" checked={v.programIds.includes(p.id)} onChange={() => tog(p.id)} /><span>{p.name}</span></label>)}</fieldset>
    <F l="Mata pelajaran"><input {...bind('subjects')} /></F>
    <F l="Tarif tetap per bulan" h={t ? 'Tarif baru berlaku mulai honor bulan depan.' : ''}><Money required value={v.rate} onChange={(x) => set('rate', x)} /></F>
    <div className="two"><F l="Jenis potongan"><select {...bind('cutType')}><option value="nominal">Rupiah per sesi</option><option value="persen">Persen honor per sesi</option></select></F><F l="Besar potongan"><Money value={v.cutValue} onChange={(x) => set('cutValue', x)} /></F></div><p className="hint">Potongan dihitung untuk tiap sesi yang dibatalkan tutor dan tidak diganti di bulan yang sama.</p>
    <fieldset><legend>Ketersediaan waktu</legend><div className="stackv" style={{ gap: 8 }}>{av.map((a, i) => <div key={i} className="row" style={{ flexWrap: 'nowrap', gap: 6 }}><select aria-label="Hari" value={a.day} onChange={(e) => setA(i, 'day', e.target.value)}>{TODAY_DAYS.map((d) => <option key={d} value={d}>{HARI[d]}</option>)}</select><input type="time" aria-label="Mulai" required value={a.from} onChange={(e) => setA(i, 'from', e.target.value)} /><input type="time" aria-label="Selesai" required value={a.to} onChange={(e) => setA(i, 'to', e.target.value)} /><button type="button" className="icon" aria-label="Hapus baris" onClick={() => set('availability', av.filter((_, j) => j !== i))}><Icon n="x" /></button></div>)}<div><Btn icon="plus" onClick={() => set('availability', [...av, { day: av.length ? (+av[av.length - 1].day + 1) % 7 : 1, from: av[0]?.from || '14:00', to: av[0]?.to || '20:00' }])}>Tambah waktu</Btn></div>{!av.length && <p className="hint">Jika kosong, tutor dianggap bisa kapan saja.</p>}</div></fieldset></Form>;
}

/* ================= Program dan paket ================= */
export function Paket() {
  const { ix, open } = useApp();
  return <><div className="head"><h1>Program dan paket</h1><Btn main icon="plus" onClick={() => open('Paket baru', <PaketForm />)}>Paket baru</Btn></div><div className="gap">{ix.list('programs').map((p) => { const rows = ix.list('packages').filter((k) => k.programId === p.id).sort((a, b) => b.active - a.active || a.price - b.price); return <section key={p.id}><div className="row between"><h2 className={ix.pc(p.id)}><i className="dot" />{p.name}</h2><Btn plain onClick={() => open('Ubah program', <ProgramForm p={p} />)}>Ubah program</Btn></div><p className="mute" style={{ marginBottom: 8 }}>{p.description}</p>
    {rows.length ? <Table rows={rows} cols={[['Paket', (k) => <><button className="link" onClick={() => open('Ubah paket', <PaketForm k={k} />)}>{k.name}</button>{!k.active && <> <Tag>Tidak ditawarkan</Tag></>}</>, 't'], ['Sesi sebulan', (k) => k.sessions], ['Durasi', (k) => `${k.duration} menit`], ['Siswa aktif', (k) => ix.list('enrollments').filter((e) => e.packageId === k.id && e.status === 'aktif').length], ['Biaya sebulan', (k) => <span className="num">{rp(k.price)}</span>]]} /> : <Empty action={<Btn onClick={() => open('Paket baru', <PaketForm pid={p.id} />)}>Buat paket</Btn>}>Belum ada paket untuk {p.name}.</Empty>}</section>; })}</div></>;
}
function ProgramForm({ p }) { const { act, close } = useApp(), { v, bind } = useForm({ name: p.name, description: p.description || '' }); return <Form onSubmit={async () => { await act('program.simpan', { id: p.id, ...v, active: p.active }, 'Program tersimpan.'); close(); }}><F l="Nama program"><input required {...bind('name')} /></F><F l="Keterangan"><textarea {...bind('description')} /></F></Form>; }
function PaketForm({ k, pid }) {
  const { act, close, ix } = useApp(), used = k && ix.list('enrollments').some((e) => e.packageId === k.id), { v, set, bind, check } = useForm({ programId: k?.programId || pid || ix.list('programs')[0].id, name: k?.name || '', sessions: k?.sessions || 8, duration: k?.duration || 60, price: k?.price ?? '', active: k ? k.active : true });
  return <Form label={k ? 'Simpan perubahan' : 'Buat paket'} onSubmit={async () => { await act('paket.simpan', { id: k?.id, ...v, sessions: +v.sessions, duration: +v.duration }, 'Paket tersimpan.'); close(); }}>
    <F l="Program"><select disabled={used} {...bind('programId')}>{ix.list('programs').map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></F><F l="Nama paket"><input required {...bind('name')} /></F>
    <div className="two keep"><F l="Sesi sebulan"><input type="number" min="1" max="31" required disabled={used} {...bind('sessions')} /></F><F l="Durasi (menit)"><input type="number" min="15" max="300" required disabled={used} {...bind('duration')} /></F></div>
    <F l="Biaya sebulan" h={k ? 'Harga baru berlaku untuk tagihan yang terbit setelah ini.' : ''}><Money required value={v.price} onChange={(x) => set('price', x)} /></F>{used && <p className="hint">Paket sudah dipakai siswa, jadi program, jumlah sesi, dan durasinya dikunci.</p>}<label className="chk"><input type="checkbox" {...check('active')} /><span>Ditawarkan ke siswa baru</span></label></Form>;
}
