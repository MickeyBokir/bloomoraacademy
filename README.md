# Bloomora Academy

Aplikasi web administrasi les privat sesuai PRD v0.1. Dibuat dengan Next.js dan PostgreSQL.

## Mencoba di komputer sendiri

Perlu Node.js 24. PostgreSQL tidak perlu dipasang; data uji disimpan di folder `.data`.

```
npm install
npm run contoh    # mengisi data contoh, boleh dilewati
npm run dev       # buka http://localhost:3000
```

Akun data contoh, kata sandi semuanya `bloomora`:

| Peran | Masuk dengan |
|---|---|
| Pemilik | pemilik@contoh.id |
| Admin | admin@contoh.id |
| Tutor | 081290010001 |
| Wali murid | 081390020001 |

Untuk mulai dari kosong, hapus folder `.data`.

## Memasang di internet

1. Buat proyek di Supabase, lalu salin alamat *Transaction pooler* dari tombol Connect.
2. Unggah kode ini ke repositori GitHub privat, lalu impor repositorinya di Vercel.
3. Isi variabel lingkungan di Vercel sesuai `.env.example`. Buat `SETUP_KEY` dan `CRON_SECRET` dengan `openssl rand -hex 24`.
4. Pilih wilayah Singapura (`ap-southeast-1`) saat membuat proyek Supabase. `vercel.json` sudah menjalankan server di Singapura (`sin1`) agar dekat dengan basis data. Jika wilayahnya lain, sesuaikan `regions`.
5. Pasang. Tabel dibuat otomatis saat halaman pertama kali dibuka.
6. Buka situsnya, masukkan `SETUP_KEY`, lalu buat akun pemilik. Halaman ini hilang setelah akun pertama ada.

Jangan menjalankan `npm run contoh` pada basis data yang akan dipakai sungguhan.

Sebelum dipakai, periksa paket layanannya. Vercel membatasi paket gratis untuk pemakaian nonkomersial. Cadangan harian Supabase tersedia di paket berbayar; uji pemulihannya secara berkala. Tombol cadangan di Pengaturan tidak memuat isi berkas dan kata sandi.

## Urutan mengisi data awal

1. Pengaturan: nomor HP admin, alamat, dan cara pembayaran.
2. Program & paket: paket beserta jumlah sesi, durasi, dan biaya.
3. Tutor: program yang diajar, ketersediaan, tarif, dan potongan.
4. Siswa: centang "Siswa lama" untuk siswa yang sudah les bulan ini.
5. Jadwal mingguan dari halaman tiap siswa.

## Keputusan yang diambil di luar PRD

- **Potongan honor.** Diatur per tutor, bisa rupiah per sesi atau persen honor per sesi. Nilai awalnya nol.
- **Izin siswa** mengikuti aturan yang sama dengan pembatalan oleh siswa: kurang dari 3 jam, kuota terpakai.
- **Sesi dibuat otomatis** dari jadwal mingguan untuk bulan ini dan bulan depan, berhenti saat kuota paket penuh.
- **Tagihan yang terbit setelah tanggal 8** jatuh tempo 7 hari kemudian.
- **Tarif tutor yang diubah** berlaku mulai honor bulan depan.
- **Presensi** dapat dikoreksi tutor selama 24 jam, setelah itu oleh admin. Presensi terkunci setelah honor bulan itu dibayar.
- **Ukuran berkas** dibatasi 3 MB karena batas permintaan di Vercel. Foto diperkecil otomatis; berkas besar disimpan sebagai tautan.

## Belum ada

WhatsApp otomatis, pembayaran online, dan laporan perkembangan belajar masuk fase 2 PRD. Impor data lama dari spreadsheet juga belum ada; data awal dimasukkan lewat formulir.

## Susunan kode

| Berkas | Isi |
|---|---|
| `lib/core.js` | Semua aturan bisnis dan pembatasan data per peran |
| `lib/util.js` | Tanggal WIB, kuota, perhitungan honor |
| `lib/schema.js`, `lib/db.js` | Tabel dan akses PostgreSQL |
| `lib/server.js`, `app/api` | Login, transaksi, berkas, cadangan |
| `components/` | Tampilan admin, tutor, dan wali murid |
| `tests/` | Uji aturan, hak akses, dan alur server (`npm test`) |
| `demo/` | Demo tanpa server (`npm run demo`) |
