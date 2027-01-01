'use client';
import { useState } from 'react';
import { Btn, Empty, INV_K, Petals, PetalLegend, ST_K, Table, Tag, useApp } from './ui.jsx';
import { addMonths, endTime, fmtDate, fmtMonth, fmtShort, HARI, honorCalc, INV, invoiceState, lastDay, nearMonthEnd, quota, rp, ST, startMs } from '../lib/util.js';
import { Legenda, Presensi, SesiDetail, WeekView } from './data.jsx';
import { MonthNav, TagihanDialog, unduhKuitansi } from './kantor.jsx';

const asc = (a, b) => (a.date + a.start).localeCompare(b.date + b.start);

/* ================= Tutor ================= */
export function TutorJadwal() {
  const { ix, open, today, user, now } = useApp(), hari = ix.sessions.filter((s) => s.date === today).sort(asc), next = ix.sessions.filter((s) => s.status === 'terjadwal' && startMs(s) > now).sort(asc)[0];
  return <><div className="head"><div><h1>Halo, {user.name.split(' ')[0]}</h1><p className="mute">{hari.length ? `${hari.length} sesi hari ini.` : next ? `Tidak ada les hari ini. Berikutnya ${fmtDate(next.date, true)} pukul ${next.start}, ${ix.student(next.studentId)?.name}.` : 'Belum ada sesi mendatang.'}</p></div></div><WeekView sessions={ix.sessions} tutorView onPick={(s) => open('Detail sesi', <SesiDetail id={s.id} />)} /><Legenda /></>;
}
export function TutorPresensi() {
  const { ix, open, now } = useApp(), todo = ix.sessions.filter((s) => s.status === 'terjadwal' && startMs(s) <= now).sort(asc), done = ix.sessions.filter((s) => s.status !== 'terjadwal').sort((a, b) => asc(b, a));
  return <><div className="head"><h1>Presensi</h1></div><div className="gap"><section><h2>Belum diisi</h2>{todo.length ? <ul className="list">{todo.map((s) => <li key={s.id}><span className="time">{s.start}</span><div className="grow"><b>{ix.student(s.studentId)?.name}</b><p className="small mute">{fmtDate(s.date, true)}, {ix.progOf(s)?.name}</p></div><Btn main onClick={() => open('Isi presensi', <Presensi s={s} />)}>Isi</Btn></li>)}</ul> : <p className="note rose" style={{ marginTop: 10 }}>Semua presensi sudah terisi.</p>}</section>
    <section><h2>Sudah diisi</h2>{done.length ? <Table page={20} rows={done} cols={[['Siswa', (s) => <button className="link" onClick={() => open('Detail sesi', <SesiDetail id={s.id} />)}>{ix.student(s.studentId)?.name}</button>, 't'], ['Tanggal', (s) => <span className="num">{fmtShort(s.date)} {s.start}</span>], ['Status', (s) => <Tag k={ST_K[s.status]}>{ST[s.status]}</Tag>], ['Catatan', (s) => s.note]]} /> : <p className="mute" style={{ marginTop: 8 }}>Belum ada presensi.</p>}</section></div></>;
}
export function TutorHonor() {
  const { ix, month } = useApp(), rows = ix.list('honors').map((h) => ({ ...h, k: honorCalc(h, ix.sessions) })).sort((a, b) => b.month.localeCompare(a.month)), h = rows.find((x) => x.month === month);
  return <><div className="head"><h1>Honor saya</h1></div>{h && <div className="figs num" style={{ marginBottom: 26 }}><div><b>{rp(h.k.total)}</b><span>Perkiraan {fmtMonth(month)}</span></div><div><b>{rp(h.rate)}</b><span>Tarif tetap sebulan</span></div><div><b>{h.k.done}</b><span>Sesi terlaksana</span></div><div><b>{rp(h.k.cut)}</b><span>Potongan dari {h.k.missed} sesi</span></div></div>}
    {rows.length ? <Table rows={rows} cols={[['Bulan', (x) => <b>{fmtMonth(x.month)}</b>, 't'], ['Sesi', (x) => x.k.done], ['Potongan', (x) => <span className="num">{rp(x.k.cut)}</span>], ['Penyesuaian', (x) => x.adjust ? <>{rp(x.adjust)}<div className="small mute">{x.adjustNote}</div></> : ''], ['Total', (x) => <b className="num">{rp(x.k.total)}</b>], ['Status', (x) => x.status === 'dibayar' ? <Tag k="ok">Dibayar {fmtShort(x.paidDate)}</Tag> : <Tag k="gold">Belum dibayar</Tag>]]} /> : <Empty>Belum ada rekap honor.</Empty>}
    <p className="hint" style={{ marginTop: 16 }}>Potongan berlaku untuk sesi yang Anda batalkan dan tidak diganti di bulan yang sama.</p></>;
}

/* ================= Wali murid ================= */
export function WaliBeranda() {
  const { ix, today, month, cfg, open, user, now } = useApp(), warn = nearMonthEnd(today, cfg.warnDays), due = ix.list('invoices').filter((i) => !i.cancelled && i.paid < i.amount).sort((a, b) => a.due.localeCompare(b.due));
  const kids = ix.list('students').filter((s) => s.active);
  return <><div className="head"><div><h1>Halo, {user.name.split(' ')[0]}</h1><p className="mute">{fmtDate(today, true)}</p></div></div>
    {due.map((i) => { const x = invoiceState(i, today); return <div key={i.id} className={'note ' + (x === 'terlambat' ? 'bad' : '')} style={{ marginBottom: 14 }}><div className="row between"><span><b>Tagihan {fmtMonth(i.month)}, {ix.student(i.studentId)?.name}</b><br />Sisa {rp(i.amount - i.paid)}, {x === 'terlambat' ? 'sudah lewat jatuh tempo' : 'jatuh tempo'} {fmtDate(i.due)}</span><Btn onClick={() => open('Tagihan ' + i.number, <TagihanDialog id={i.id} />)}>Lihat tagihan</Btn></div></div>; })}
    {!kids.length && <Empty>Belum ada anak yang terdaftar aktif. Hubungi admin.</Empty>}
    {kids.map((s) => { const en = ix.list('enrollments').filter((e) => e.studentId === s.id && (e.status === 'aktif' || e.endMonth >= month)), next = ix.sessions.filter((x) => x.studentId === s.id && x.status === 'terjadwal' && startMs(x) + x.duration * 6e4 > now).sort(asc)[0];
      return <section key={s.id} className="child"><h2 style={{ fontSize: 28 }}>{s.name}</h2><p>Kelas {s.grade} SD. {next ? <>Les berikutnya <b>{fmtDate(next.date, true)} pukul {next.start}</b>, {ix.progOf(next)?.name}.</> : 'Belum ada les berikutnya.'}</p>
        <div className="cols" style={{ marginTop: 20, gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,300px),1fr))', gap: 24 }}>{en.map((e) => { const k = ix.pack(e.packageId), begun = e.startMonth <= month, m = begun ? month : e.startMonth, q = quota(ix.sessions, e.id, m, k.sessions), sch = ix.list('schedules').filter((x) => x.active && x.enrollmentId === e.id); return <div key={e.id}><h3>{ix.prog(k.programId)?.name}</h3><Petals q={q} size={26} />
          <p>{begun ? <><b>{q.left} sesi tersisa</b> dari {q.total} sesi {fmtMonth(m)}</> : <>Mulai <b>{fmtMonth(m)}</b>, {q.total} sesi sebulan</>}</p>{sch.map((x) => <p key={x.id} className="small">{HARI[x.weekday]} {x.start} sampai {endTime(x)}, {ix.tutor(x.tutorId)?.name}</p>)}
          {warn && begun && q.left > 0 && <p className="note" style={{ marginTop: 12 }}>{q.left} sesi hangus jika tidak dipakai sampai {fmtDate(lastDay(month))}. {q.free > 0 ? `${q.free} sesi belum dijadwalkan, hubungi admin untuk mengaturnya.` : 'Semuanya sudah dijadwalkan.'}</p>}</div>; })}{!en.length && <p className="mute">Belum mengikuti program.</p>}</div></section>; })}
    {kids.length > 0 && <div style={{ marginTop: 18 }}><PetalLegend /></div>}</>;
}
const Anak = ({ v, set }) => { const { ix } = useApp(), l = ix.list('students'); return l.length > 1 && <div className="bar"><select aria-label="Anak" value={v} onChange={(e) => set(e.target.value)}><option value="">Semua anak</option>{l.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>; };
export function WaliJadwal() {
  const { ix, now, cfg } = useApp(), [a, setA] = useState(''), l = ix.sessions.filter((s) => (!a || s.studentId === a) && (startMs(s) + s.duration * 6e4 > now)).filter((s) => s.status !== 'hadir').sort(asc), months = [...new Set(l.map((s) => s.date.slice(0, 7)))];
  return <><div className="head"><h1>Jadwal les</h1></div><Anak v={a} set={setA} /><p className="note" style={{ marginBottom: 24 }}>Kabari admin paling lambat {cfg.cancelHours} jam sebelum les jika berhalangan. Lewat dari itu, sesi tetap terhitung.</p>
    {!l.length && <Empty>Belum ada les yang dijadwalkan.</Empty>}<div className="gap">{months.map((m) => <section key={m}><h2>{fmtMonth(m)}</h2><ul className="list">{l.filter((s) => s.date.startsWith(m)).map((s) => <li key={s.id}><span className="time">{s.start}</span><div className="grow"><b>{fmtDate(s.date, true)}</b><p className="small mute">{ix.student(s.studentId)?.name}, {ix.progOf(s)?.name}, {ix.tutor(s.tutorId)?.name}</p>{s.mode === 'daring' && s.link && <a className="small" href={s.link} target="_blank" rel="noreferrer">Buka ruang les daring</a>}</div>{s.status !== 'terjadwal' ? <Tag k={ST_K[s.status]}>{ST[s.status]}</Tag> : s.replacesId ? <Tag k="gold">Pengganti</Tag> : null}</li>)}</ul></section>)}</div></>;
}
export function WaliHadir() {
  const { ix, month } = useApp(), [a, setA] = useState(''), [m, setM] = useState(month), l = ix.sessions.filter((s) => (!a || s.studentId === a) && s.date.startsWith(m) && s.status !== 'terjadwal').sort((x, y) => asc(y, x));
  return <><div className="head"><h1>Kehadiran</h1><MonthNav m={m} set={setM} /></div><Anak v={a} set={setA} />
    {l.length ? <Table rows={l} cols={[['Tanggal', (s) => <b>{fmtDate(s.date, true)}</b>, 't'], ['Anak', (s) => ix.student(s.studentId)?.name], ['Program', (s) => ix.progOf(s)?.name], ['Status', (s) => <><Tag k={ST_K[s.status]}>{ST[s.status]}</Tag>{s.status !== 'hadir' && <div className="small mute">{s.charged ? 'Kuota terpakai' : 'Kuota tidak terpakai'}</div>}</>], ['Catatan materi', (s) => s.note]]} /> : <Empty>Belum ada catatan kehadiran di {fmtMonth(m)}.</Empty>}</>;
}
export function WaliTagihan() {
  const app = useApp(), { ix, open, today } = app, [a, setA] = useState(''), inv = ix.list('invoices').filter((i) => !a || i.studentId === a).sort((x, y) => y.month.localeCompare(x.month)), pays = ix.list('payments').filter((p) => !a || p.studentId === a).sort((x, y) => y.date.localeCompare(x.date));
  return <><div className="head"><h1>Tagihan</h1></div><Anak v={a} set={setA} /><div className="gap">{inv.length ? <Table onRow={(i) => open('Tagihan ' + i.number, <TagihanDialog id={i.id} />)} rows={inv} cols={[['Bulan', (i) => <button className="link" onClick={() => open('Tagihan ' + i.number, <TagihanDialog id={i.id} />)}>{fmtMonth(i.month)}</button>, 't'], ['Anak', (i) => ix.student(i.studentId)?.name], ['Paket', (i) => i.description], ['Jatuh tempo', (i) => fmtShort(i.due)], ['Nominal', (i) => <span className="num">{rp(i.amount)}</span>], ['Status', (i) => { const x = invoiceState(i, today); return <Tag k={INV_K[x]}>{INV[x]}</Tag>; }]]} /> : <Empty>Belum ada tagihan. Tagihan pertama terbit tanggal 1.</Empty>}
    {pays.length > 0 && <section><h2>Riwayat pembayaran</h2><Table rows={pays} cols={[['Nomor', (p) => <b className="num">{p.number}</b>, 't'], ['Tanggal', (p) => fmtDate(p.date)], ['Anak', (p) => ix.student(p.studentId)?.name], ['Cara bayar', (p) => (p.method === 'tunai' ? 'Tunai' : 'Transfer')], ['Nominal', (p) => <span className="num">{rp(p.amount)}</span>], ['', (p) => <Btn plain icon="down" onClick={() => unduhKuitansi(app, p)}>Unduh kuitansi</Btn>, 'a']]} /></section>}
    <RiwayatLama /></div></>;
}
function RiwayatLama() { const { need, from } = useApp(); return from ? <div><Btn onClick={() => need(addMonths(from, -6))}>Muat 6 bulan sebelumnya</Btn></div> : null; }
