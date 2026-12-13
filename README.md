# Finance for You

Aplikasi mandiri berbahasa Indonesia untuk mencatat keuangan pribadi dalam Rupiah. Satu instalasi melayani satu pengguna.

- Dashboard merangkum saldo kantong, arus kas menurut periode, distribusi saldo, dan transaksi terbaru.
- Kantong mencatat saldo awal dan riwayat untuk tunai, rekening, dompet digital, dan tabungan. Kantong mendukung target, ikon, warna, logo opsional, serta arsip dan pemulihan.
- Transaksi mencatat pemasukan, pengeluaran, dan transfer dengan biaya opsional. Gunakan filter, pencarian, dan paginasi untuk meninjau riwayat.
- Kategori dapat ditambahkan, diubah, diarsipkan, dan dipulihkan.
- Menu Aksi menyediakan ekspor JSON dan reset data dengan konfirmasi `RESET`.

Nominal disimpan sebagai Rupiah utuh. Aplikasi menolak transaksi yang akan membuat saldo kantong negatif pada titik mana pun dalam riwayat. Nilai transfer pokok tidak dihitung sebagai pendapatan atau pengeluaran. Biaya transfer dihitung sebagai pengeluaran.

## Jalankan secara lokal

Siapkan Node.js 26, npm, dan database PostgreSQL kosong milik Anda. PostgreSQL lokal dan Neon didukung.

```sh
npm ci
cp .env.example .env.local
```

Isi `DATABASE_URL` untuk koneksi aplikasi dan `DATABASE_URL_UNPOOLED` untuk migrasi. Kedua URL harus menuju database yang sama. Pada Neon, gunakan endpoint pooled untuk aplikasi, endpoint direct untuk migrasi, dan `sslmode=verify-full` pada kedua URL. Untuk PostgreSQL lokal tanpa pooler, gunakan URL direct pada kedua pengaturan. Simpan kredensial hanya di lingkungan lokal atau pengelola rahasia hosting Anda.

```sh
npm run db:migrate
npm run db:check
npm run dev
```

Buka <http://127.0.0.1:3000>. Gunakan `npm run build` dan `npm start` untuk menjalankan build produksi secara lokal. Aplikasi ini tidak menyertakan login. Batasi akses ke jaringan atau perangkat yang Anda kendalikan karena pengguna yang dapat membuka aplikasi dapat membaca dan mengubah seluruh data.

## Cara memakai

1. Buat kantong dengan saldo awal dan waktu pembukaan. Waktu transaksi tidak boleh mendahului waktu pembukaan kantong.
2. Catat pemasukan, pengeluaran, atau transfer. Masukkan nominal tanpa pemisah ribuan, seperti `15000`.
3. Pilih periode di Dashboard atau gunakan pencarian dan filter di Transaksi. Pulihkan kantong atau kategori dari daftar arsip.
4. Pilih **Aksi → Ekspor data** untuk menyimpan seluruh transaksi aktif, kantong, kategori, dan metadata yang didukung. Reset menghapus seluruh transaksi, kantong, dan kategori secara permanen setelah konfirmasi.

## Pemeriksaan

```sh
npm run lint
npm run typecheck
npm run format:check
npm run test:unit
npm run build
```

Untuk integrasi, tetapkan `TEST_DATABASE_URL` ke database PostgreSQL kosong dan khusus dengan nama berawalan `finance_for_you_test_`, lalu jalankan `npm run test:integration`. Pengujian mengosongkan tabel di database tersebut. Gunakan database yang terpisah dari data yang Anda gunakan sehari-hari.

## Lisensi

Kode proyek tersedia dengan lisensi MIT. Dibuat oleh [franzxml](https://github.com/franzxml). Ikon antarmuka menggunakan [Lucide](https://lucide.dev/license). Dependensi yang dipasang lewat npm mengikuti lisensinya masing-masing. [Lihat lisensi proyek](LICENSE).
