# Lemboor

[Tracking lembur pribadi](https://budife.github.io/lemboor/) dengan penyimpanan lokal dan dukungan offline setelah kunjungan pertama. Tidak ada akun atau sinkronisasi server.

## Mulai

1. Di **Settings**, masukkan gaji dan pilih bulan mulai berlaku. Atur target bulanan dalam jam atau rupiah. Target 0 menonaktifkan indikator. Saat dibuka, aplikasi menyembunyikan nominal kecuali opsi ini dimatikan.
2. Klik **+ Catat Lembur** dari Ringkasan, Kalender, atau Riwayat untuk mengisi formulir. Gunakan widget Timer untuk mencatat waktu secara langsung. Jeda mengurangi jam aktif. Timer memakai waktu perangkat dan tetap berjalan saat browser ditutup. Selesaikan sebelum 24 jam. Periksa draf yang dibulatkan ke menit lalu simpan.
3. Di **Riwayat**, cari, urutkan, filter atau duplikat catatan. Periksa tanggal salinan. Hapus satu catatan di sini atau pilih bulan/tahun di **Settings**. Tersedia 10 detik untuk mengurungkan selama belum ada perubahan lain. Hapus semua data bersifat permanen.
4. Di **Ringkasan**, pilih bulan untuk membandingkan jam dengan bulan sebelumnya. Buka **Rekap** untuk melihat 12 bulan dan berpindah tahun.
5. **Kalender** menandai libur nasional sesuai daftar [Setneg 2026](https://www.setneg.go.id/baca/index/inilah_skb_3_menteri_libur_nasional_dan_cuti_bersama_2026) dan [Setneg 2027](https://setneg.go.id/baca/index/inilah_skb_3_menteri_libur_nasional_dan_cuti_bersama_2027). Data offline di `js/data.js` tidak mencakup cuti bersama. Di luar tahun tersebut hanya akhir pekan yang terdeteksi otomatis. Pilih kategori secara manual untuk penyesuaian.

## Estimasi

- Tarif sejam dihitung dari gaji pokok dibagi 173. Hari kerja dan cuti memakai 1,5× pada jam pertama dan 2× setelahnya. Akhir pekan dan libur memakai 2× untuk tujuh jam pertama, 3× untuk jam kedelapan, lalu 4×.
- Aplikasi memakai tanggal mulai untuk sesi lintas tengah malam. Catatan menyimpan gaji saat dibuat. Mengedit dalam bulan yang sama mempertahankan gaji itu. Pemindahan ke bulan lain atau duplikasi memakai riwayat gaji bulan tujuan. Perubahan gaji tidak menghitung ulang catatan lama.
- Untuk data lama, gaji awal berlaku sebelum perubahan pertama. Tanpa gaji yang berlaku, estimasi bisa bernilai nol.

Jika catatan lama bernilai Rp 0, tampilkan nominal di Kalender atau Riwayat dan pilih **Hitung Ulang Nominal**. Periksa estimasi sebelum menyetujui. Aplikasi memakai tarif yang berlaku di bulan catatan dan hanya memperbarui catatan yang dipilih.

## Data dan backup

Catatan dan pengaturan disimpan di IndexedDB. Saat pertama dibuka, aplikasi memindahkan catatan dan pengaturan lama dari localStorage setelah transaksi berhasil. Draf aktif memiliki salinan per tab di sessionStorage. Jika ada konflik, simpan draf sebelum menutup tab. Salinan pemulihan draf, timer dan preferensi tampilan memakai localStorage. Data terikat pada browser, profil dan alamat situs. Buat cadangan sebelum membersihkan data browser atau pindah perangkat.

- **Export → Download Backup** menyimpan JSON termasuk gaji, draf dan timer. Opsi enkripsi memakai Web Crypto (AES-GCM 256, PBKDF2-SHA-256, 600.000 iterasi). Gunakan HTTPS atau localhost dan simpan kata sandi sendiri. Aplikasi tidak bisa memulihkannya. Enkripsi ini hanya untuk file cadangan. Menyembunyikan nominal hanya mengubah tampilan.
- Tanggal backup diperbarui setelah file berhasil ditulis. Jika browser memakai unduhan biasa, periksa folder unduhan sebelum memilih **Sudah tersimpan**. Pilih **Belum** jika unduhan dibatalkan atau gagal. Pengingat muncul ketika catatan, pengaturan, draf atau timer berubah dan backup terakhir sudah tujuh hari atau belum pernah dilakukan.
- **Pulihkan dari File** menampilkan pratinjau. **Gabung** hanya menambah catatan baru tanpa ID sama atau waktu tumpang tindih. Jika waktu dalam file bertabrakan, gunakan **Gabung** atau perbaiki file. Durasi yang tidak sesuai dengan waktu dan jeda akan ditolak. **Ganti semua** menimpa catatan dan memulihkan pengaturan, draf, timer dan preferensi yang disertakan.
- Laporan Excel bulanan dibuat lokal tanpa nominal gaji atau uang lembur. Gunakan JSON untuk memulihkan data.

## Pengembangan

Gunakan Node.js 24, jalankan `npm ci` dan `npm run build`. Sajikan direktori root lewat server HTTP lokal. GitHub Pages memakai root cabang main.

- `js/app.js` berisi kalkulasi, validasi dan generator XLSX. `js/data.js` menangani penyimpanan dan libur nasional.
- `js/views.js` menangani navigasi dan tampilan, dibantu `js/features.js`, `js/backup.js` dan `js/timer.js`. Edit gaya di `css/style.css`.
- Build menghasilkan JS dan CSS minified, menyalin font Inter lokal beserta lisensinya dan memperbarui versi cache `sw.js` berdasarkan isi aset. Sertakan hasil build saat merilis. Pengguna bisa memperbarui dari pemberitahuan aplikasi.
- Jalankan `npm test` setelah build. Tes memakai Edge dalam profil sementara. Atur `BROWSER_CHANNEL=chrome` untuk Chrome.

## Lisensi

MIT. Inter menggunakan SIL Open Font License 1.1, lihat `fonts/Inter-LICENSE.txt`.
