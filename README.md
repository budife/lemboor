# Lemboor

Catat jam lembur, lihat estimasi upah, dan pantau target bulanan tanpa membuat akun. Lemboor menyimpan data di browser dan bisa digunakan secara offline setelah kunjungan pertama.

**[Buka Lemboor](https://budife.github.io/lemboor/)** · [Riwayat perubahan](https://github.com/budife/lemboor/commits/main/) · [Saran dan laporan masalah](https://github.com/budife/lemboor/issues)

## Mulai dalam tiga langkah

1. Buka **Settings**. Masukkan gaji pokok dan pilih bulan mulai berlaku. Jika ingin memantau target, masukkan jumlah jam atau rupiah per bulan. Isi 0 untuk menonaktifkannya.
2. Pilih **+ Catat Lembur** di Ringkasan, Kalender, atau Riwayat. Isi tanggal, jam mulai, jam selesai, dan kegiatan. Jika sudah ada draf, pilih **Lanjutkan draf** untuk mempertahankan tanggal aslinya atau **Catatan baru** untuk menghapus draf dan mulai dari awal.
3. Simpan catatan, lalu buka **Ringkasan** untuk melihat total jam dan estimasi upah. Gunakan ikon mata untuk menampilkan atau menyembunyikan nominal. Secara default, nominal disembunyikan saat aplikasi dibuka.

## Fitur di versi 1.0.0

| Fitur | Cara menggunakan |
| --- | --- |
| Timer | Mulai, jeda, atau lanjutkan sesi. Estimasi mengikuti waktu aktif. Timer memakai jam perangkat dan tetap berjalan saat browser ditutup. Selesaikan sebelum 24 jam, lalu periksa draf yang dibulatkan ke menit. |
| Kalender | Pilih tanggal untuk menambah, memeriksa, atau menghapus catatan. Tampilan mingguan menyesuaikan tinggi blok dengan durasi, menandai waktu sekarang, dan menggulir ke sesi pertama. |
| Riwayat | Cari kegiatan, filter bulan atau kategori, urutkan, edit, atau duplikat catatan. Periksa tanggal salinan sebelum menyimpan. Ikon mata berada di samping **Uang**. |
| Rekap tahunan | Buka **Rekap** di Ringkasan untuk membandingkan jam dan estimasi upah selama 12 bulan. |
| Notifikasi | Buka lonceng untuk melanjutkan draf, melihat waktu backup terakhir, atau memperbarui aplikasi. |
| Export | Unduh laporan bulanan Excel tanpa nominal atau buat backup JSON untuk memulihkan data. |

**Hari libur Indonesia.** Kalender memakai daftar libur nasional dari [Setneg 2026](https://www.setneg.go.id/baca/index/inilah_skb_3_menteri_libur_nasional_dan_cuti_bersama_2026) dan [Setneg 2027](https://setneg.go.id/baca/index/inilah_skb_3_menteri_libur_nasional_dan_cuti_bersama_2027). Daftar di `src/js/data.js` tidak mencakup cuti bersama. Di luar dua tahun tersebut, aplikasi hanya mendeteksi akhir pekan secara otomatis. Kategori bisa diubah secara manual.

**Di bagian bawah halaman**, ketuk salah satu kucing agar melompat atau usap kepalanya untuk memunculkan hati.

## Cara Lemboor menghitung estimasi

- Tarif sejam dihitung dari gaji pokok dibagi 173. Hari kerja dan cuti memakai 1,5× pada jam pertama dan 2× setelahnya. Akhir pekan dan libur memakai 2× untuk tujuh jam pertama, 3× untuk jam kedelapan, lalu 4×.
- Aplikasi memakai tanggal mulai untuk sesi lintas tengah malam. Catatan menyimpan gaji saat dibuat. Mengedit dalam bulan yang sama mempertahankan gaji itu. Pemindahan ke bulan lain atau duplikasi memakai riwayat gaji bulan tujuan. Perubahan gaji tidak menghitung ulang catatan lama.
- Untuk data lama, gaji awal berlaku sebelum perubahan pertama. Tanpa gaji yang berlaku, estimasi bisa bernilai nol.

Jika catatan lama bernilai Rp 0, tampilkan nominal di Kalender atau Riwayat dan pilih **Hitung Ulang Nominal**. Periksa estimasi sebelum menyetujui. Aplikasi memakai tarif yang berlaku di bulan catatan dan hanya memperbarui catatan yang dipilih.

## Data dan backup

**Buat backup sebelum pindah perangkat atau menghapus data browser.** Lemboor tidak menyinkronkan catatan ke server. Saat membuka **Tentang**, aplikasi meminta riwayat commit publik dari GitHub untuk bagian **Apa yang baru?**

### Penyimpanan lokal

Catatan dan pengaturan disimpan di IndexedDB. Saat pertama dibuka, aplikasi memindahkan catatan dan pengaturan lama dari localStorage setelah transaksi berhasil. Draf aktif memiliki salinan per tab di sessionStorage. Jika ada konflik, simpan draf sebelum menutup tab. Salinan pemulihan draf, timer dan preferensi tampilan memakai localStorage. Data terikat pada browser, profil dan alamat situs.

### Backup dan pemulihan

- **Export → Download Backup** menyimpan catatan, pengaturan termasuk gaji, draf di tab aktif, timer, dan preferensi dalam file JSON. Jika ada draf berbeda di tab lain, simpan draf itu sebagai catatan atau buat backup terpisah dari tab tersebut.
- **Enkripsi aktif secara default** dan memakai Web Crypto (AES-GCM 256, PBKDF2-SHA-256, 600.000 iterasi). Gunakan HTTPS atau localhost dan simpan kata sandi sendiri. Aplikasi tidak bisa memulihkannya. Enkripsi ini hanya untuk file cadangan. Menyembunyikan nominal hanya mengubah tampilan.
- Tanggal backup diperbarui setelah file berhasil ditulis. Jika browser memakai unduhan biasa, periksa folder unduhan sebelum memilih **Sudah tersimpan**. Pilih **Belum** jika unduhan dibatalkan atau gagal. Pengingat di lonceng muncul segera setelah ada perubahan yang belum dicadangkan.
- **Pulihkan dari File** menampilkan pratinjau. **Gabung** hanya menambah catatan baru tanpa ID sama atau waktu tumpang tindih. Jika waktu dalam file bertabrakan, gunakan **Gabung** atau perbaiki file. Durasi yang tidak sesuai dengan waktu dan jeda akan ditolak. **Ganti semua** menimpa catatan dan memulihkan pengaturan, draf, timer dan preferensi yang disertakan.
- Untuk menghapus satu periode, pilih bulan atau tahun di **Settings**. Penghapusan catatan atau periode bisa diurungkan dalam 10 detik selama belum ada perubahan lain. **Hapus Semua Data** bersifat permanen.

## Struktur proyek

| Lokasi | Isi |
| --- | --- |
| `src/js/` dan `src/css/` | Kode sumber aplikasi dan gaya tampilan |
| `scripts/build.cjs` | Skrip untuk menyiapkan file yang dipublikasikan |
| `js/`, `css/` dan `fonts/` | Hasil build untuk GitHub Pages. Edit sumber di `src/`, lalu jalankan build ulang. |
| `tests/` | Pengujian aplikasi di browser |
| `docs/archive/` | Arsip rancangan awal |

`index.html`, `manifest.json` dan `sw.js` berada di direktori utama agar alamat aplikasi dan cakupan mode offline tetap sama. File HTML lain mengarahkan tautan lama ke tampilan yang sesuai.

## Pengembangan

Gunakan Node.js 24, jalankan `npm ci` dan `npm run build`. Sajikan direktori root lewat server HTTP lokal. GitHub Pages memakai root cabang main.

- `src/js/app.js` berisi kalkulasi, validasi dan generator XLSX. `src/js/data.js` menangani penyimpanan dan libur nasional.
- `src/js/views.js` menangani navigasi dan tampilan, dibantu `src/js/features.js`, `src/js/backup.js` dan `src/js/timer.js`. Animasi kucing ada di `src/js/cat.js`. Edit gaya di `src/css/style.css`.
- Build menghasilkan JS dan CSS minified, menyalin font Inter lokal beserta lisensinya dan memperbarui versi cache `sw.js` berdasarkan isi aset. Sertakan hasil build saat merilis. Pengguna bisa memperbarui dari pemberitahuan aplikasi.
- Jalankan `npm test` setelah build. Tes memakai Edge dalam profil sementara. Atur `BROWSER_CHANNEL=chrome` untuk Chrome.

## Lisensi

MIT. Inter menggunakan SIL Open Font License 1.1, lihat `fonts/Inter-LICENSE.txt`.
