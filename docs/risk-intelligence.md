# Risk Intelligence

Fitur ini memberi **saran awal**, bukan keputusan resmi. Pengguna tetap memeriksa identifikasi, skor matriks BPS, RTP, bukti, dan hasil pemantauan. Saran AI tidak otomatis disimpan atau mengubah status persetujuan.

## Alur

- Form Risk Register: AI menyarankan klasifikasi dan level awal dari uraian risiko. Skor tetap dihitung oleh matriks resmi aplikasi. Alternatif RTP tersedia pada langkah evaluasi.
- Pemantauan: AI membandingkan target dan realisasi. Untuk bukti yang sudah tersimpan di penyimpanan aplikasi, teks PDF dan TXT dapat dibaca hingga 5 MB, maksimal lima berkas dan 6.000 karakter per berkas. Tautan luar, berkas tanpa teks, dan unggahan yang belum disimpan memerlukan pemeriksaan manual.
- Dashboard: briefing keputusan membaca seluruh risiko aktif yang terlihat oleh pengguna, termasuk risiko di atas ambang yang belum memiliki RTP. Skor residual berasal dari lookup matriks BPS; batas keputusan memakai selera risiko yang tersimpan dengan toleransi maksimum 11. Hasil pemantauan final terbaru dipakai untuk kondisi terkini dan dibandingkan dengan residual acuannya jika tersedia. Briefing tetap tampil tanpa pemantauan dan tanpa layanan AI. Tanggal target yang tidak berbentuk tanggal lengkap ditandai untuk pemeriksaan manual. Telaah bukti AI hanya ditampilkan jika masih cocok dengan target, realisasi, dan berkas yang ditelaah; isi dokumen tetap perlu diverifikasi manusia. Ringkasan AI hanya merangkum fakta dan prioritas yang dihitung ulang di server; setiap item menautkan ID risiko sumber pada register.
- Dashboard hanya menampilkan sorotan singkat. Daftar keputusan, telaah bukti, dan tombol ringkasan AI tersedia di menu **Briefing Pimpinan** (`/briefing-pimpinan`).
- WhatsApp: job mengirim template pengingat RTP yang sudah ada untuk target 14 hari mendatang sampai 30 hari terlewati, bila hasil terbaru belum final. Maksimal 20 RTP per eksekusi; pengiriman berhasil tidak diulang selama tujuh hari. Log dicatat di `ReminderLog`.

## Konfigurasi dan jadwal

Siapkan `GROQ_API_KEY`, konfigurasi penyedia WhatsApp aplikasi, dan `REMINDER_JOB_SECRET`. AI tetap menampilkan pesan tidak tersedia jika kunci model belum diatur.

Untuk melihat calon penerima, panggil `GET /api/risk-intelligence/reminders` dengan header `x-reminder-secret: <REMINDER_JOB_SECRET>`. Untuk mengirim, panggil `POST` ke URL yang sama. Jalankan POST dari scheduler hosting, misalnya sekali sehari. Job ini **tidak** berjalan otomatis sampai scheduler hosting dikonfigurasi. Tanggal target yang didukung: `YYYY-MM-DD` atau `DD/MM/YYYY`; format bebas diabaikan agar tidak salah mengirim.

Hanya admin yang login atau pemegang secret job dapat mengakses endpoint tersebut. Proses pengiriman menggunakan template dan pemilihan penerima WhatsApp yang sudah ada. Periksa status `configured`, `sent`, dan `errors` pada respons job. Log sukses mengurangi duplikasi, tetapi pengiriman serentak dari dua job belum dijamin tepat satu kali karena skema log tidak memiliki kunci unik untuk penguncian.
