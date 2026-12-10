# Rencana pengembangan PILOK Armada Kapal

## Kondisi saat ini dan cakupan

React/Vite memakai Vercel Functions, Google Sheets, dan Google Drive. `master_distributor` memasok identitas distributor. `submission` dan `submission_kapal` menyimpan satu state yang dapat diperbarui per distributor. Dokumen kapal menggunakan sesi upload, verifikasi, dan cleanup di Drive. Tambahkan admin pemilih periode serta kontrol buka/tutup. Periode pada situs Armada Kapal digunakan untuk mengendalikan jadwal pengisian dan memberi konteks pada tampilan.

## Aturan periode dan akses

- Gunakan ID periode `YYYY-QN` (contoh `2026-Q4`). Tampilkan sebagai “Kuartal 4 2026”. Rencana memakai kuartal kalender dalam WIB (`Asia/Jakarta`) untuk label dan rekomendasi awal. Aktivasi periode dan status buka/tutup dilakukan manual oleh admin.
- Simpan `activePeriod`, `isOpen`, `revision`, dan `updatedAt` secara persisten per website. Konfigurasi awal disiapkan dalam keadaan tertutup. Admin bisa menutup dan membuka kembali periode yang sama. Perpindahan hanya ke periode lebih baru dan selalu menghasilkan status tertutup. Admin memeriksa periode yang dipilih lalu membukanya secara eksplisit.
- `GET /api/form-status` mengembalikan periode, status, dan revisi dengan `Cache-Control: no-store`. Frontend memeriksa status sebelum memuat form dan saat pengguna kembali ke tab. Saat konfigurasi gagal dimuat, tampilkan pesan gangguan dan tombol “Coba lagi”. Server menolak perubahan data selama konfigurasi belum bisa diverifikasi.
- Frontend menyertakan periode dan revisi saat meminta sesi unggah atau menyimpan. Server menentukan target dari konfigurasi aktif dan memeriksa ulang keduanya di batas penulisan. Form yang tertutup menghasilkan `FORM_CLOSED` (HTTP 409). Periode atau revisi yang sudah berubah menghasilkan `PERIOD_CHANGED` (HTTP 409). UI meminta muat ulang sebelum data dapat dikirim lagi. Perubahan konfigurasi termasuk tutup lalu buka membuat revisi lama kedaluwarsa.
- Urutkan perubahan admin dan penulisan submission melalui koordinasi server per website. Usulan implementasi adalah PostgreSQL khusus tiap website untuk konfigurasi, riwayat perubahan admin, dan koordinasi mutasi lintas instance Vercel. Simpan submission di Google Sheets dan dokumen di Drive sesuai proyek. Gunakan lock database yang sama untuk perubahan konfigurasi dan tahap baca ulang/rencana tulis/commit Sheets, dengan jurnal operasi persisten untuk deduplikasi dan rekonsiliasi respons Sheets yang ambigu. Operasi yang belum terkonfirmasi ditinjau melalui read-back sebelum retry atau perpindahan periode dilanjutkan. Lindungi sheet transaksi dari penulis lain selama aplikasi aktif agar serialisasi berlaku. Uji juga duplikasi dan retry dengan identitas yang sama.
- Pisahkan deployment, konfigurasi admin, penyimpanan pengaturan, dan namespace data tiap website. Setiap dokumen dapat diimplementasikan sendiri.

## Halaman publik dan admin

- Tambahkan `/admin` dengan login dan layar pengaturan. Gunakan `PILOK_ADMIN_USERNAME`, `PILOK_ADMIN_PASSWORD`, `PILOK_ADMIN_SESSION_SECRET`, dan `PILOK_SETTINGS_DATABASE_URL` dari environment server. Cantumkan nama variabel dengan nilai kosong di contoh konfigurasi. Nilai lokal diisi melalui `.env` sesuai loader proyek dan nilai deploy melalui environment project Vercel. Hindari prefix `VITE_`.
- Tambahkan `POST /api/admin/login`, `POST /api/admin/logout`, dan `GET/PUT /api/admin/settings`. Gunakan cookie sesi bertanda tangan dengan masa berlaku pendek, `HttpOnly`, `Secure` di HTTPS, dan `SameSite`. Validasi origin atau token CSRF untuk mutasi admin, batasi percobaan login secara persisten, terapkan `no-store`, dan pastikan API settings memeriksa sesi. Catat waktu dan perubahan nilai sebelum/sesudah. Hindari kata sandi, secret, dan data form di log.
- Admin melihat periode berjalan, status “Terbuka” atau “Tertutup”, dan waktu perubahan terakhir dalam WIB. Gunakan pemilih tahun dan kuartal, tombol “Simpan perubahan”, serta konfirmasi saat menutup form, membuka form, atau mengganti periode. Kirim revisi pengaturan saat menyimpan agar dua tab admin tidak saling menimpa.
- Saat tertutup, halaman publik menampilkan “Pengisian PILOK untuk periode ini sudah ditutup. Silakan tunggu periode pengisian kuartal berikutnya.” Tampilkan label periode dan tombol “Cek status”. Saat terbuka, tampilkan periode di atas form dan pada konfirmasi simpan. Pertahankan state input di memori saat ada konflik agar user sempat meninjau sebelum memuat ulang.
- Gunakan shell, logo SIG/PILOK, kartu, warna, field, tombol, dan dialog dari [panduan UI repo](ui-guidelines.md). Tampilkan status menggunakan teks, gunakan label dan fokus keyboard yang jelas, umumkan pesan error, dan uji lebar 320 px. Pastikan `/admin` bisa dibuka dan di-refresh langsung pada lingkungan lokal dan deploy tanpa mengganggu `/api/*`.

## Perubahan khusus Armada Kapal

| Area | Rencana |
| --- | --- |
| Lookup | `GET /api/submissions/by-distributor` tetap membaca state berdasarkan distributor. Gate lookup publik saat form tertutup sesuai alur publik. |
| Penyimpanan | Pertahankan distributor sebagai identitas di `submission` dan `submission_kapal`. `POST/PUT /api/submissions` memeriksa periode/revisi pengisian dan menyimpan ke state distributor yang sama. Pertahankan aturan bukti kepemilikan dan timestamp existing. |
| Pergantian periode | Pembukaan periode baru menampilkan state terakhir untuk distributor. Tampilan konfirmasi menjelaskan bahwa simpan akan memperbarui data kapal distributor. Fitur snapshot, pemilih riwayat, backfill, dan kolom `period_key` berada di luar cakupan situs ini. |
| Dokumen | Gate `POST /api/uploads/session` dan alur verifikasi untuk pengisian aktif. Sesi Drive yang sudah diterbitkan mungkin masih menyelesaikan transfer setelah form ditutup. Aplikasi tetap menolak commit dari periode/revisi lama. Biarkan `/api/uploads/cleanup` menangani file staging tak terpakai dengan token dan pemeriksaan referensi, termasuk setelah penutupan. |
| Konkurensi | Gateway membangun ulang kedua tabel saat menulis. Serialisasikan baca ulang, rencana tulis, dan commit untuk seluruh situs, termasuk dua distributor berbeda. Jika hasil write ambigu, cek referensi Sheets sebelum menandai atau membuang file staging. |

## Urutan implementasi

1. Buat route admin/status dan modul konfigurasi pada batas server. Tambahkan route baru ke mapping `server/devApiPlugin.ts` dan uji deep link `/admin` di Vite dan Vercel.
2. Integrasikan guard dan koordinasi penulisan di `api/submissions`, `api/uploads`, `server/services/submissionService.ts`, dan `server/services/uploadService.ts`. Bawa periode/revisi lewat repository HTTP dan upload client.
3. Tambahkan gate publik dan banner periode pada `src/App.tsx` dan `src/ArmadaKapalForm.tsx` sesuai alur pemilihan distributor, kepemilikan kapal, dan unggah bukti.
4. Uji dengan salinan Sheets serta Drive privat. Backup data/config, hentikan jalur penulisan versi lama saat cutover, deploy dengan form tertutup, lalu aktifkan periode melalui admin. Saat pemulihan, tutup form terlebih dahulu dan pertahankan data serta referensi file yang tersimpan.

## Kriteria penerimaan bersama

- User melihat label periode yang tepat. Penutupan berlaku pada halaman publik dan penulisan API langsung. Login admin, refresh `/admin`, logout, kedaluwarsa sesi, percobaan login berulang, dan sesi pengguna biasa diuji.
- Admin dapat membuka, menutup, membuka ulang periode yang sama, dan menyiapkan periode berikutnya dalam keadaan tertutup. Revisi lama dari tab user/admin ditolak. Simulasikan simpan dan penutupan serentak serta gangguan konfigurasi atau Sheets.

- Buka periode berikutnya dan pastikan distributor yang sudah ada masih memuat data yang sama. Simpan perubahan, lalu verifikasi jumlah parent tetap satu, hubungan dokumen benar, dan skema dua sheet tetap kompatibel.
- Uji upload yang selesai setelah form ditutup, cleanup, dua distributor menyimpan serentak, dan retry setelah hasil commit ambigu. File yang masih dirujuk harus tetap tersedia.
- Jalankan `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`, dan `npm run verify:google` pada konfigurasi uji.
