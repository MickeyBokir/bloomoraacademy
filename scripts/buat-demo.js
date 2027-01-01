// Membuat demo mandiri di demo/hasil (tanpa server).
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('demo/hasil', { recursive: true });
await build({ entryPoints: ['demo/demo.jsx'], bundle: true, outfile: 'demo/hasil/app.js', jsx: 'automatic', format: 'iife', target: 'es2021', define: { 'process.env.NODE_ENV': '"production"' }, external: ['html2canvas', 'canvg', 'dompurify'], logLevel: 'warning', legalComments: 'none', charset: 'utf8' });
for (const f of ['emblem.png', 'logo.png']) copyFileSync('public/' + f, 'demo/hasil/' + f);
copyFileSync('app/globals.css', 'demo/hasil/app.css');
writeFileSync('demo/hasil/index.html', `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><title>Bloomora Academy</title>
<meta name="claude:search" content="Demo aplikasi administrasi les privat Bloomora Academy: jadwal, presensi, tagihan, honor tutor, materi, laporan, dan portal wali murid. Pengunjung memilih peran pemilik, admin, tutor, atau wali murid lalu mencoba menunya dengan data contoh. Berwarna biru tua, mawar, dan emas. Private tutoring admin dashboard, tutoring management app.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Marcellus&display=swap">
<link rel="stylesheet" href="app.css"></head>
<body><div id="root"><p style="padding:24px">Memuat Bloomora Academy…</p></div><script src="app.js"></script></body></html>
`);
