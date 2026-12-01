# Risk Intelligence

Fitur ini memberi **saran awal**, bukan keputusan resmi. Pengguna tetap memeriksa identifikasi, skor matriks BPS, RTP, bukti, dan hasil pemantauan. Insight pimpinan dan telaah bukti tersimpan untuk dibaca kembali; keduanya tidak mengubah status persetujuan.

## Penyimpanan Insight Risiko

- `LeadershipInsight` menyimpan hasil terakhir per tahun dan cakupan akses. Pengguna dengan cakupan yang sama memakai hasil yang sama. Jika pembatasan tim diaktifkan, snapshot dipisahkan berdasarkan kumpulan tim; akses tetap diperiksa oleh API.
- GET hanya membaca data operasional dan snapshot database, tanpa memanggil model. Fakta operasional tetap dihitung ulang; narasi AI diambil dari penyimpanan, bukan dibuat setiap kunjungan.
- Tombol **Buat insight AI / Perbarui insight AI** memanggil POST `action: summary`. Jika fingerprint sumber sama, hasil lama dipakai kembali tanpa panggilan AI. Jika berubah, hasil baru disimpan hanya setelah model berhasil. Tidak ada regenerasi otomatis di latar belakang.
- Tampilan membedakan waktu pembuatan AI, waktu pembacaan sumber, dan timestamp perubahan terbaru pada sumber yang dibaca (register, sasaran, evaluasi, RTP, pemantauan, unggahan bukti, matriks, selera). Waktu ditampilkan dalam WIB. Timestamp sumber bukan jaminan kelengkapan atau verifikasi data.
- Fingerprint mencakup sumber dan prioritas hasil perhitungan, sehingga penghapusan data atau perubahan sinyal tenggat juga terdeteksi. Hasil lama tetap terlihat dengan peringatan saat berbeda dari sumber terbaru, termasuk perubahan selama AI sedang bekerja.
- Lease database 120 detik mencegah dua pembaruan bersamaan per cakupan/tahun. Timeout model 20 detik. Kegagalan mempertahankan hasil sebelumnya dan tombol dapat dicoba kembali. Snapshot terakhir ditimpa ketika berhasil; ini bukan arsip seluruh versi.
- Terapkan migrasi `20261201000000_add_leadership_insight` sebelum merilis kode; jalankan Prisma generate untuk client baru. Tabel menggunakan RLS tanpa policy publik dan hanya diakses oleh backend terautentikasi.

Penempatan: status penyimpanan singkat di dashboard, narasi dan tombol pembaruan di halaman Insight Risiko. Pola Mantine yang ada dipertahankan agar dashboard tetap ringkas. Tidak ada animasi atau dekorasi baru.

## Alur

- Form Risk Register: AI menyarankan klasifikasi dan level awal dari uraian risiko. Skor tetap dihitung oleh matriks resmi aplikasi. Alternatif RTP tersedia pada langkah evaluasi.
- Pemantauan: AI membandingkan target dan realisasi. Untuk bukti yang sudah tersimpan di penyimpanan aplikasi, teks PDF dan TXT dapat dibaca hingga 5 MB, maksimal lima berkas dan 6.000 karakter per berkas. Tautan luar, berkas tanpa teks, dan unggahan yang belum disimpan memerlukan pemeriksaan manual.
- Insight Risiko membaca seluruh risiko aktif yang terlihat oleh pengguna, termasuk risiko di atas ambang yang belum memiliki RTP. Skor residual berasal dari lookup matriks BPS; batas keputusan memakai selera risiko yang tersimpan dengan toleransi maksimum 11. Hasil pemantauan final terbaru dipakai untuk kondisi terkini dan dibandingkan dengan residual acuannya jika tersedia. Insight tetap tampil tanpa pemantauan dan tanpa layanan AI. Tanggal target yang tidak berbentuk tanggal lengkap ditandai untuk pemeriksaan manual. Telaah bukti AI hanya ditampilkan jika masih cocok dengan target, realisasi, dan berkas yang ditelaah; isi dokumen tetap perlu diverifikasi manusia. Ringkasan AI hanya merangkum fakta dan prioritas yang dihitung ulang di server; setiap item menautkan ID risiko sumber pada register.
- Dashboard hanya menampilkan sorotan singkat. Daftar keputusan, telaah bukti, dan tombol ringkasan AI tersedia di menu **Insight Risiko** (`/briefing-pimpinan`).
- WhatsApp: job mengirim template pengingat RTP yang sudah ada untuk target 14 hari mendatang sampai 30 hari terlewati, bila hasil terbaru belum final. Maksimal 20 RTP per eksekusi; pengiriman berhasil tidak diulang selama tujuh hari. Log dicatat di `ReminderLog`.

## Konfigurasi dan jadwal

Siapkan `GROQ_API_KEY`, konfigurasi penyedia WhatsApp aplikasi, dan `REMINDER_JOB_SECRET`. AI tetap menampilkan pesan tidak tersedia jika kunci model belum diatur.

Untuk melihat calon penerima, panggil `GET /api/risk-intelligence/reminders` dengan header `x-reminder-secret: <REMINDER_JOB_SECRET>`. Untuk mengirim, panggil `POST` ke URL yang sama. Jalankan POST dari scheduler hosting, misalnya sekali sehari. Job ini **tidak** berjalan otomatis sampai scheduler hosting dikonfigurasi. Tanggal target yang didukung: `YYYY-MM-DD` atau `DD/MM/YYYY`; format bebas diabaikan agar tidak salah mengirim.

Hanya admin yang login atau pemegang secret job dapat mengakses endpoint tersebut. Proses pengiriman menggunakan template dan pemilihan penerima WhatsApp yang sudah ada. Periksa status `configured`, `sent`, dan `errors` pada respons job. Log sukses mengurangi duplikasi, tetapi pengiriman serentak dari dua job belum dijamin tepat satu kali karena skema log tidak memiliki kunci unik untuk penguncian.
