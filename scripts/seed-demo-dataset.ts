import { prisma } from "../src/lib/prisma";

const risks = [
  {
    risiko: "Keterlambatan penyusunan kebutuhan kompetensi pegawai",
    penyebab: "Data kebutuhan dari unit kerja belum terkumpul tepat waktu",
    dampak: "Rencana pengembangan kompetensi tidak dapat disusun sesuai jadwal",
    kemungkinan: 3,
    dampakLevel: 4,
    response: "mengurangi",
    rtp: "Menyusun kalender pengumpulan kebutuhan dan melakukan pengingat berkala",
    output: "Rekap kebutuhan kompetensi tervalidasi",
    target: "30 Juni 2026",
    owner: "Bidang Perencanaan dan Evaluasi",
    monitoring: { status: "SUBMITTED", output: "Rekap kebutuhan kompetensi 2026", time: "25 Juni 2026", execution: "SELESAI" },
  },
  {
    risiko: "Materi pelatihan tidak sesuai dengan kebutuhan peserta",
    penyebab: "Validasi materi belum melibatkan seluruh pemangku kepentingan",
    dampak: "Manfaat pembelajaran dan relevansi pelatihan menurun",
    kemungkinan: 3,
    dampakLevel: 4,
    response: "mengurangi",
    rtp: "Melakukan review materi bersama pengajar dan pengguna layanan sebelum pelatihan",
    output: "Berita acara review materi pelatihan",
    target: "31 Juli 2026",
    owner: "Bidang Penyelenggaraan Pelatihan",
    monitoring: { status: "DRAFT", output: "", time: "", execution: "BELUM DIMULAI" },
  },
  {
    risiko: "Kehadiran peserta pada kegiatan pembelajaran tidak memenuhi target",
    penyebab: "Informasi jadwal dan kewajiban peserta belum tersampaikan secara konsisten",
    dampak: "Target jumlah peserta dan capaian pembelajaran tidak terpenuhi",
    kemungkinan: 2,
    dampakLevel: 3,
    response: "mengurangi",
    rtp: "Mengirim pengingat jadwal dan melakukan konfirmasi ke unit pengirim peserta",
    output: "Daftar hadir dan rekap konfirmasi peserta",
    target: "31 Agustus 2026",
    owner: "Panitia Penyelenggara",
  },
  {
    risiko: "Keterlambatan penyelesaian evaluasi pelatihan",
    penyebab: "Instrumen evaluasi belum disiapkan sebelum kegiatan berakhir",
    dampak: "Informasi perbaikan program tidak tersedia tepat waktu",
    kemungkinan: 3,
    dampakLevel: 3,
    response: "mengurangi",
    rtp: "Menetapkan checklist evaluasi dan penanggung jawab sebelum pelaksanaan",
    output: "Laporan evaluasi pelatihan",
    target: "30 September 2026",
    owner: "Bidang Evaluasi",
  },
  {
    risiko: "Gangguan pada layanan pembelajaran digital",
    penyebab: "Kapasitas dan pemantauan platform pembelajaran belum memadai",
    dampak: "Peserta kesulitan mengakses materi dan menyelesaikan pembelajaran",
    kemungkinan: 2,
    dampakLevel: 5,
    response: "mengurangi",
    rtp: "Melakukan uji kapasitas dan menyiapkan prosedur pemulihan layanan",
    output: "Laporan uji kapasitas dan prosedur pemulihan",
    target: "31 Oktober 2026",
    owner: "PTIP",
    monitoring: { status: "FINAL", output: "Laporan uji kapasitas platform", time: "20 Oktober 2026", execution: "SELESAI", score: 8, residualAcuan: 10 },
  },
  {
    risiko: "Interpretasi literatur kebijakan pembelajaran tidak tepat",
    penyebab: "Belum tersedia forum review dan dokumentasi interpretasi bersama",
    dampak: "Rancangan program dapat tidak selaras dengan ketentuan yang berlaku",
    kemungkinan: 2,
    dampakLevel: 4,
    response: "mengurangi",
    rtp: "Membuat forum review regulasi dan menyimpan notula hasil pembahasan",
    output: "Notula review regulasi",
    target: "30 November 2026",
    owner: "Tim Kurikulum",
  },
  {
    risiko: "Laporan studi semesteran tidak dikumpulkan",
    penyebab: "Pemantauan penyelesaian tugas peserta belum dilakukan secara berkala",
    dampak: "Akurasi evaluasi kinerja peserta pelatihan berkurang",
    kemungkinan: 3,
    dampakLevel: 3,
    response: "mengurangi",
    rtp: "Membuat daftar pantau pengumpulan dan menindaklanjuti peserta yang belum menyerahkan",
    output: "Rekap pengumpulan laporan studi",
    target: "15 Desember 2026",
    owner: "Pengelola Kelas",
  },
  {
    risiko: "Kurangnya kepedulian pegawai untuk memelihara barang dan jasa",
    penyebab: "Pengecekan penggunaan dan kondisi BMN belum dijadwalkan secara konsisten",
    dampak: "Barang lebih cepat rusak dan biaya pemeliharaan meningkat",
    kemungkinan: 3,
    dampakLevel: 3,
    response: "mengurangi",
    rtp: "Melakukan pengecekan minimal satu semester sekali dan menyusun laporan penggunaan BMN",
    output: "Laporan pengecekan BMN Semester II 2026",
    target: "31 Desember 2026",
    owner: "Rumah Tangga dan PTIP",
    monitoring: { status: "RETURNED", output: "Laporan pengecekan BMN", time: "", execution: "SELESAI" },
  },
  {
    risiko: "Dokumentasi hasil inovasi pembelajaran tidak tersimpan dengan baik",
    penyebab: "Belum ada standar penamaan dan lokasi penyimpanan dokumen",
    dampak: "Praktik baik sulit digunakan kembali dan ditelusuri",
    kemungkinan: 2,
    dampakLevel: 3,
    response: "mengurangi",
    rtp: "Menetapkan struktur repositori dan metadata minimum untuk setiap dokumen",
    output: "Standar repositori dan daftar dokumen inovasi",
    target: "30 November 2026",
    owner: "PTIP",
  },
  {
    risiko: "Koordinasi lintas unit dalam pelaksanaan program tidak terdokumentasi",
    penyebab: "Keputusan rapat dan pembagian tugas belum dicatat pada satu media bersama",
    dampak: "Tindak lanjut berpotensi terlambat atau dikerjakan berulang",
    kemungkinan: 2,
    dampakLevel: 3,
    response: "mengurangi",
    rtp: "Menggunakan notula standar dan daftar tindak lanjut bersama",
    output: "Notula dan daftar tindak lanjut program",
    target: "31 Desember 2026",
    owner: "Sekretariat Pusdiklat",
  },
] as const;

async function main() {
  const unit = await prisma.unitKerja.findFirstOrThrow({ where: { kode: "2600" } });
  const jenis = await prisma.jenisRisiko.findFirstOrThrow({ where: { nama: "Negatif" } });
  const sumber = await prisma.sumberRisiko.findFirstOrThrow({ where: { nama: "Internal" } });
  const kategori = await prisma.kategoriRisiko.findFirstOrThrow({ where: { nama: "Gangguan Terhadap Layanan Organisasi" } });
  const area = await prisma.areaDampak.findFirstOrThrow({ where: { kode: "D05" } });
  const sasaranName = "Terwujudnya Pengembangan Kompetensi Aparatur, Kebijakan, dan Inovasi Pembelajaran";
  const sasaran = await prisma.sasaran.findFirst({ where: { nama: sasaranName, unitKerjaId: unit.id } }) ?? await prisma.sasaran.create({
    data: { nama: sasaranName, unitKerjaId: unit.id },
  });
  const kegiatan = await prisma.kegiatan.findFirst({ where: { nama: "Pengelolaan program pengembangan kompetensi", unitKerjaId: unit.id, sasaranId: sasaran.id } }) ?? await prisma.kegiatan.create({
    data: { nama: "Pengelolaan program pengembangan kompetensi", unitKerjaId: unit.id, sasaranId: sasaran.id },
  });
  const proses = await prisma.prosesBisnis.findFirst({ where: { nama: "Pelaksanaan dan evaluasi program pembelajaran", kegiatanId: kegiatan.id } }) ?? await prisma.prosesBisnis.create({
    data: { nama: "Pelaksanaan dan evaluasi program pembelajaran", kegiatanId: kegiatan.id },
  });
  const currentAppetite = await prisma.seleraRisikoGlobal.findFirst({ orderBy: { id: "desc" } });
  if (currentAppetite) {
    await prisma.seleraRisikoGlobal.update({ where: { id: currentAppetite.id }, data: { nilai: 11 } });
  } else {
    await prisma.seleraRisikoGlobal.create({ data: { nilai: 11 } });
  }

  // The demo deployment should be repeatable without accumulating duplicate risks.
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "PemantauanDokumen", "PemantauanRisiko", "RencanaPenanganan", "EvaluasiRisiko", "AnalisisRisiko", "IdentifikasiRisiko" RESTART IDENTITY CASCADE',
  );

  for (const [index, item] of risks.entries()) {
    const risk = await prisma.identifikasiRisiko.create({
      data: {
        risiko: item.risiko,
        penyebab: item.penyebab,
        dampak: item.dampak,
        jenisRisikoId: jenis.id,
        sumberRisikoId: sumber.id,
        kategoriRisikoId: kategori.id,
        areaDampakId: area.id,
        unitKerjaId: unit.id,
        sasaranId: sasaran.id,
        kegiatanId: kegiatan.id,
        prosesBisnisId: proses.id,
        tahun: 2026,
      },
    });
    const levelRisiko = Math.min(5, Math.max(1, Math.ceil((item.kemungkinan * item.dampakLevel) / 5)));
    await prisma.analisisRisiko.create({
      data: {
        identifikasiRisikoId: risk.id,
        levelKemungkinanId: item.kemungkinan,
        levelDampakId: item.dampakLevel,
        levelRisikoId: levelRisiko,
        pengendalianUraian: "Pemantauan berkala dan koordinasi penanggung jawab.",
        pengendalianEfektivitas: index % 3 === 0 ? "Sebagian efektif" : "Efektif",
      },
    });
    await prisma.evaluasiRisiko.create({
      data: {
        identifikasiRisikoId: risk.id,
        responRisiko: item.response,
        prioritasRisiko: index + 1,
        residualLevelKemungkinanId: Math.max(1, item.kemungkinan - 1),
        residualLevelDampakId: Math.max(1, item.dampakLevel - 1),
        residualLevelRisikoId: Math.max(1, levelRisiko - 1),
      },
    });
    const rtp = await prisma.rencanaPenanganan.create({
      data: {
        identifikasiRisikoId: risk.id,
        rencanaTidakPenanganan: item.rtp,
        targetOutput: item.output,
        targetWaktu: item.target,
        penanggungJawab: item.owner,
        jenisPenanganan: "Mitigasi",
        targetResidualLevelKemungkinanId: Math.max(1, item.kemungkinan - 1),
        targetResidualLevelDampakId: Math.max(1, item.dampakLevel - 1),
      },
    });
    if (item.monitoring) {
      await prisma.pemantauanRisiko.create({
        data: {
          riskId: risk.id,
          rtpId: rtp.id,
          tahun: 2026,
          triwulan: 4,
          status: item.monitoring.status,
          targetOutput: item.output,
          targetWaktu: item.target,
          penanggungJawab: item.owner,
          statusPelaksanaan: item.monitoring.execution,
          realisasiOutput: item.monitoring.output || null,
          realisasiWaktu: item.monitoring.time || null,
          besaran: "score" in item.monitoring ? item.monitoring.score : null,
          residualAcuan: "residualAcuan" in item.monitoring ? item.monitoring.residualAcuan : null,
          createdBy: "admin@mr.com",
          submittedBy: item.monitoring.status === "SUBMITTED" ? "admin@mr.com" : null,
          submittedAt: item.monitoring.status === "SUBMITTED" ? new Date() : null,
        },
      });
    }
  }
  console.log(`Seeded ${risks.length} demo risks for ${unit.nama}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
