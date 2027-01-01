'use client';
import { useState } from 'react';
import { Btn, Empty, F, Form, Icon, Tag, readUpload, useApp, useForm } from './ui.jsx';
import { Yakin } from './data.jsx';
import { fmtDate } from '../lib/util.js';

const K = { pdf: ['file', 'PDF'], gambar: ['pic', 'Gambar'], audio: ['note', 'Audio'], tautan: ['play', 'Tautan'] };
export function Materi() {
  const app = useApp(), { ix, open, user, staff, act, api } = app, progs = ix.list('programs').filter((p) => p.active || staff), [p, setP] = useState(progs[0]?.id), [q, setQ] = useState(''), [g, setG] = useState('');
  const teach = user.role === 'tutor' ? ix.tutor(user.tutorId)?.programIds || [] : [], can = staff || teach.includes(p), all = ix.list('materials').filter((m) => !m.deleted);
  const inP = all.filter((m) => m.programId === p), groups = [...new Set(inP.map((m) => (m.grade ? `Kelas ${m.grade} SD` : m.level)))].sort();
  const rows = inP.filter((m) => (!q || `${m.title} ${m.topic} ${m.level || ''}`.toLowerCase().includes(q.toLowerCase())) && (!g || (m.grade ? `Kelas ${m.grade} SD` : m.level) === g)).sort((a, b) => (a.grade || 9) - (b.grade || 9) || (a.level || '').localeCompare(b.level || '') || a.topic.localeCompare(b.topic));
  if (!progs.length) return <><div className="head"><h1>Materi</h1></div><Empty>Materi muncul di sini setelah ada program yang diikuti.</Empty></>;
  return <><div className="head"><h1>Materi</h1>{can && <Btn main icon="plus" onClick={() => open('Unggah materi', <MateriForm pid={p} />)}>Unggah materi</Btn>}</div>
    <div className="progs">{progs.map((x) => <button key={x.id} type="button" className={ix.pc(x.id)} aria-pressed={x.id === p} onClick={() => { setP(x.id); setG(''); }}>{x.name}<small>{all.filter((m) => m.programId === x.id).length} materi</small></button>)}</div>
    <div className="bar"><input type="search" aria-label="Cari materi" placeholder="Cari judul atau topik" value={q} onChange={(e) => setQ(e.target.value)} /><select aria-label="Kelas atau level" value={g} onChange={(e) => setG(e.target.value)}><option value="">Semua kelas dan level</option>{groups.map((x) => <option key={x}>{x}</option>)}</select></div>
    {rows.length ? <div className="mats">{rows.map((m) => <article key={m.id} className={'mat ' + ix.pc(m.programId)}><span className="k"><Icon n={K[m.kind][0]} s={22} /></span><div><h3>{m.title}</h3><p className="small mute">{[m.topic, m.grade && `kelas ${m.grade} SD`, m.level].filter(Boolean).join(', ')}</p><p className="small mute">{K[m.kind][1]} dari {m.uploaderName}, {fmtDate(m.createdAt)}</p>
      <div className="row" style={{ gap: 0, marginLeft: -10 }}>{m.kind === 'tautan' ? <a className="btn plain" href={m.url} target="_blank" rel="noreferrer">Buka tautan</a> : <Btn plain onClick={() => api.openFile(m.fileId, app, m)}>{m.kind === 'pdf' ? 'Buka PDF' : m.kind === 'audio' ? 'Putar' : 'Lihat'}</Btn>}{can && <Btn plain onClick={() => open('Ubah materi', <MateriForm m={m} />)}>Ubah</Btn>}{staff && <Btn plain onClick={() => open('Hapus materi', <Yakin label="Hapus materi" info={`"${m.title}" dan berkasnya dihapus permanen.`} onOk={() => act('materi.hapus', { id: m.id }, 'Materi dihapus.')} />)}>Hapus</Btn>}</div></div></article>)}</div>
      : <Empty>{q || g ? 'Tidak ada materi yang cocok.' : `Belum ada materi untuk ${ix.prog(p)?.name}.`}</Empty>}</>;
}
function MateriForm({ m, pid }) {
  const { act, close, ix, staff, user } = useApp(), progs = ix.list('programs').filter((p) => staff || ix.tutor(user.tutorId).programIds.includes(p.id)), { v, set, bind } = useForm({ programId: m?.programId || pid, title: m?.title || '', grade: m?.grade || '', level: m?.level || '', topic: m?.topic || '', url: m?.url || '', src: m?.kind === 'tautan' ? 'tautan' : 'berkas' }), [file, setFile] = useState(null);
  return <Form label={m ? 'Simpan perubahan' : 'Unggah materi'} onSubmit={async () => { if (v.src === 'berkas' && !file && !m?.fileId) throw new Error('Pilih berkasnya dulu.'); await act('materi.simpan', { id: m?.id, programId: v.programId, title: v.title, grade: +v.grade || null, level: v.level, topic: v.topic, url: v.src === 'tautan' ? v.url : undefined, file: v.src === 'berkas' && file ? await readUpload(file) : undefined }, m ? 'Materi tersimpan.' : 'Materi diunggah.'); close(); }}>
    <F l="Program"><select {...bind('programId')}>{progs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></F><F l="Judul"><input required {...bind('title')} /></F><F l="Topik"><input required {...bind('topic')} /></F>
    <div className="two keep"><F l="Kelas"><select {...bind('grade')}><option value="">Tanpa kelas</option>{[1, 2, 3, 4, 5, 6].map((x) => <option key={x} value={x}>{x} SD</option>)}</select></F><F l="Level" h="Wajib jika tanpa kelas."><input required={!v.grade} {...bind('level')} /></F></div>
    <div className="pick">{[['berkas', 'Berkas'], ['tautan', 'Tautan video']].map(([k, l]) => <button key={k} type="button" aria-pressed={v.src === k} onClick={() => set('src', k)}>{l}</button>)}</div>
    {v.src === 'berkas' ? <F l="Berkas" h={`PDF, gambar, atau audio, maksimal 3 MB. Berkas lebih besar disimpan sebagai tautan.${m?.fileName ? ` Berkas sekarang: ${m.fileName}.` : ''}`}><input type="file" accept="application/pdf,image/png,image/jpeg,image/webp,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/ogg" onChange={(e) => setFile(e.target.files[0] || null)} /></F> : <F l="Alamat tautan"><input type="url" required placeholder="https://" {...bind('url')} /></F>}</Form>;
}
export const Lihat = ({ url, type, name }) => (type.startsWith('image') ? <img src={url} alt={name} style={{ maxWidth: '100%', display: 'block', margin: 'auto' }} /> : <audio controls src={url} style={{ width: '100%' }} />);
